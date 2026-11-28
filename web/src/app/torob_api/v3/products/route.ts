import { verifyTorobRequest } from "@/lib/torob/auth";
import { PAGE_SIZE, listed, toTorob } from "@/lib/torob/feed";
import type { Product } from "@/data/catalog";

/* Torob Product API v3 — Torob POSTs here to crawl our catalog.
   Register this URL with Torob: {SITE_URL}/torob_api/v3/products
   Spec: https://github.com/torob/Torob-Sync/blob/main/product_api_v3.md */

export const dynamic = "force-dynamic";

const bad = (error: string) => Response.json({ error }, { status: 400 });
const ok = (products: Product[], meta: { current_page?: number | null; total: number | null; max_pages: number | null; next_cursor?: string | null }) =>
  Response.json({ api_version: "torob_api_v3", ...meta, products: products.map(toTorob) });

const SORTS = ["date_added_desc", "date_updated_desc", "product_id_desc"] as const;
const byDateDesc = (a: Product, b: Product) => b.added.localeCompare(a.added) || b.id - a.id;
const byUpdatedDesc = (a: Product, b: Product) => (b.updated ?? b.added).localeCompare(a.updated ?? a.added) || b.id - a.id;
const byIdDesc = (a: Product, b: Product) => b.id - a.id;
const isStrList = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string");

export async function POST(req: Request) {
  const auth = await verifyTorobRequest(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  let body: Record<string, unknown>;
  try {
    const j = await req.json();
    if (!j || typeof j !== "object" || Array.isArray(j)) return bad("request body must be a JSON object");
    body = j;
  } catch {
    return bad("invalid JSON body");
  }
  const keys = Object.keys(body);
  if (keys.length === 0) return bad("empty request body");
  const all = listed();

  // Option 1/2: look up specific products (no defaults, no extra params)
  if ("page_urls" in body || "page_uniques" in body) {
    if (keys.length !== 1) return bad("page_urls / page_uniques must be sent alone");
    if ("page_urls" in body) {
      if (!isStrList(body.page_urls)) return bad("page_urls must be a non-empty list of strings");
      // accept /product/{slug} (current) and /product/{id} (legacy) URLs
      const keys = new Set(body.page_urls.map((u) => {
        try { return decodeURIComponent(/\/product\/([^/]+)\/?$/.exec(new URL(u).pathname)?.[1] ?? ""); } catch { return ""; }
      }).filter(Boolean));
      const found = all.filter((p) => keys.has(String(p.id)) || (p.slug && keys.has(p.slug)));
      return ok(found, { total: found.length, max_pages: 1 });
    }
    if (!isStrList(body.page_uniques)) return bad("page_uniques must be a non-empty list of strings");
    const want = new Set(body.page_uniques);
    const found = all.filter((p) => want.has(String(p.id)));
    return ok(found, { total: found.length, max_pages: 1 });
  }

  if (!("sort" in body)) return bad("sort parameter is not provided");
  const sort = body.sort as (typeof SORTS)[number];
  if (!SORTS.includes(sort)) return bad(`sort must be one of ${SORTS.join(", ")}`);

  // Option 4: cursor pagination (product_id_desc only, fixed size, no page/limit/size)
  if (sort === "product_id_desc") {
    if (keys.some((k) => !["sort", "cursor"].includes(k))) return bad("cursor mode accepts only sort and cursor");
    let after = Infinity;
    if ("cursor" in body) {
      if (typeof body.cursor !== "string" || !/^\d+$/.test(body.cursor)) return bad("cursor must be a numeric string");
      after = Number(body.cursor);
    }
    const rest = all.filter((p) => p.id < after).sort(byIdDesc);
    const page = rest.slice(0, PAGE_SIZE);
    const next = rest.length > PAGE_SIZE ? String(page[page.length - 1].id) : null;
    return ok(page, { total: null, max_pages: null, next_cursor: next });
  }

  // Option 3: page-based
  if ("cursor" in body) return bad("cursor is only valid with sort=product_id_desc");
  if (keys.some((k) => !["sort", "page"].includes(k))) return bad("unexpected parameters");
  if (!("page" in body)) return bad("page parameter is not provided");
  const pageNo = body.page;
  if (typeof pageNo !== "number" || !Number.isInteger(pageNo) || pageNo < 1) return bad("page must be an integer ≥ 1");
  const sorted = [...all].sort(sort === "date_updated_desc" ? byUpdatedDesc : byDateDesc);
  const maxPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  return ok(sorted.slice((pageNo - 1) * PAGE_SIZE, pageNo * PAGE_SIZE), { current_page: pageNo, total: sorted.length, max_pages: maxPages });
}
