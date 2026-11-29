import "server-only";
import { SEED_PRODUCTS, SEED_SLUGS, type Product } from "@/data/catalog";
import { db } from "./db";
import { imageSize } from "./imageSize";
import { slugify } from "./slug";

/* Products live in SQLite (editable in the admin panel). On first run the
   table is filled from SEED_PRODUCTS in src/data/catalog.ts. */

let seeded = false;
function ensureSeeded() {
  if (seeded) return;
  const d = db();
  const n = Number((d.prepare("SELECT COUNT(*) AS n FROM products").get() as { n: number }).n);
  if (n === 0) {
    const ins = d.prepare("INSERT INTO products (id, data_json, hidden, added, updated) VALUES (?, ?, 0, ?, ?)");
    for (const p of SEED_PRODUCTS) ins.run(p.id, JSON.stringify({ ...p, slug: SEED_SLUGS[p.id] ?? slugify(p.name) }), p.added, p.added);
  }
  // one-time backfill for databases created before slugs existed
  const rows = d.prepare("SELECT id, data_json FROM products").all() as { id: number; data_json: string }[];
  const upd = d.prepare("UPDATE products SET data_json = ? WHERE id = ?");
  const taken = new Set<string>();
  for (const r of rows) {
    const data = JSON.parse(r.data_json);
    if (!data.slug) {
      let slug = SEED_SLUGS[r.id] ?? slugify(data.name);
      while (taken.has(slug)) slug = `${slug}-${r.id}`;
      upd.run(JSON.stringify({ ...data, slug }), r.id);
      taken.add(slug);
    } else taken.add(data.slug);
  }
  seeded = true;
}

type Row = { id: number; data_json: string; hidden: number; added: string; updated: string };

function ratings(): Map<number, { avg: number; count: number }> {
  const rows = db().prepare("SELECT product_id, AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE status = 'approved' GROUP BY product_id").all() as { product_id: number; avg: number; n: number }[];
  return new Map(rows.map((r) => [Number(r.product_id), { avg: Math.round(Number(r.avg) * 10) / 10, count: Number(r.n) }]));
}
/**
 * Apply a timed sale. While live, `price` becomes the sale price and `old` the
 * higher of the regular price / stored "before" price, so every consumer
 * (cards, cart, checkout pricing, Torob, Snapp export, JSON-LD) sees it with
 * no special handling. `updated` moves to the start/end moment so Torob's
 * date_updated sort picks the price change up.
 */
export function applySale(p: Product, now = Date.now()): Product {
  const s = p.sale;
  if (!s) return p;
  const start = Date.parse(s.start), end = Date.parse(s.end);
  if (!(start < end)) return p;
  const bump = (t: number) => { const iso = new Date(t).toISOString(); if (!p.updated || iso > p.updated) p.updated = iso; };
  if (now < start) { p.saleStarts = s.start; return p; }
  bump(now >= end ? end : start);
  if (now >= end || s.price >= p.price) return p;
  p.old = Math.max(p.old ?? 0, p.price);
  p.price = s.price;
  p.saleEnds = s.end;
  return p;
}

const toProduct = (r: Row, rt?: Map<number, { avg: number; count: number }>, raw = false): Product => {
  const p: Product = { ...JSON.parse(r.data_json), id: r.id, hidden: !!r.hidden, added: r.added, updated: r.updated };
  // computed from the file, never trusted from storage (it is not part of ProductInput)
  delete p.imgW; delete p.imgH;
  const shot = imageSize(p.img);
  if (shot) { p.imgW = shot.w; p.imgH = shot.h; }
  const x = rt?.get(r.id);
  if (x) p.rating = x; else delete p.rating;
  if (!raw) applySale(p);
  // counted stock at 0 → shown and sold as out of stock (the manual flag stays in `out`)
  if (p.stock != null && p.stock <= 0 && !p.out) { p.out = true; p.autoOut = true; }
  return p;
};

/** Public catalog (hidden products excluded). */
/** `raw` = stored prices, sale not applied (admin editing). */
type GetOpts = { includeHidden?: boolean; raw?: boolean };

export function getProducts(opts: GetOpts = {}): Product[] {
  ensureSeeded();
  const rt = ratings();
  const rows = db().prepare(`SELECT * FROM products ${opts.includeHidden ? "" : "WHERE hidden = 0"} ORDER BY id`).all() as Row[];
  return rows.map((r) => toProduct(r, rt, opts.raw));
}

export function getProduct(id: number, opts: GetOpts = {}): Product | null {
  ensureSeeded();
  const r = db().prepare("SELECT * FROM products WHERE id = ?").get(id) as Row | undefined;
  if (!r || (r.hidden && !opts.includeHidden)) return null;
  return toProduct(r, ratings(), opts.raw);
}

/** Products whose sale starts or ends in (since, until] — Torob must re-fetch them. */
export function saleTransitions(sinceMs: number, untilMs: number): Product[] {
  const hit = (iso: string) => { const t = Date.parse(iso); return t > sinceMs && t <= untilMs; };
  return getProducts({ raw: true }).filter((p) => p.sale && (hit(p.sale.start) || hit(p.sale.end)));
}

/** Lookup by slug (or numeric id, for old/short links). */
export function getProductBySlug(slugOrId: string): Product | null {
  ensureSeeded();
  if (/^\d+$/.test(slugOrId)) return getProduct(Number(slugOrId));
  const r = db().prepare("SELECT * FROM products WHERE json_extract(data_json, '$.slug') = ? AND hidden = 0").get(slugOrId) as Row | undefined;
  return r ? toProduct(r, ratings()) : null;
}

export type ProductInput = Omit<Product, "id" | "added" | "updated" | "rating" | "autoOut" | "saleEnds" | "saleStarts" | "imgW" | "imgH">;

/** Returns an error message if the barcode is already on another product (Snapp
 *  Market matches items by it, so duplicates would ship the wrong SKU). */
export function barcodeError(barcode: string, selfId: number | null): string | null {
  if (!barcode) return null;
  const r = db().prepare("SELECT id FROM products WHERE json_extract(data_json, '$.barcode') = ?").get(barcode) as { id: number } | undefined;
  return r && r.id !== selfId ? "این بارکد برای محصول دیگری ثبت شده است" : null;
}

/** Returns an error message if the slug is invalid or used by another product. */
export function slugError(slug: string, selfId: number | null): string | null {
  if (!slug || slug !== slugify(slug)) return "نامک فقط حروف، عدد و خط تیره (بدون فاصله)";
  if (/^\d+$/.test(slug)) return "نامک نباید فقط عدد باشد";
  const r = db().prepare("SELECT id FROM products WHERE json_extract(data_json, '$.slug') = ?").get(slug) as { id: number } | undefined;
  return r && r.id !== selfId ? "این نامک برای محصول دیگری استفاده شده است" : null;
}

export function saveProduct(id: number | null, input: ProductInput): Product {
  ensureSeeded();
  const t = new Date().toISOString();
  const { hidden, ...rest } = input;
  // the live stock count is only changed through setStock()/orders, never overwritten by an edit
  const { stock: _ignored, ...data } = rest as ProductInput & { stock?: unknown };
  void _ignored;
  if (id != null) {
    const cur = db().prepare("SELECT json_extract(data_json, '$.stock') AS stock FROM products WHERE id = ?").get(id) as { stock: number | null } | undefined;
    if (cur?.stock != null) (data as Record<string, unknown>).stock = cur.stock;
  }
  if (id == null) {
    const next = Number((db().prepare("SELECT COALESCE(MAX(id), 0) + 1 AS n FROM products").get() as { n: number }).n);
    db().prepare("INSERT INTO products (id, data_json, hidden, added, updated) VALUES (?, ?, ?, ?, ?)").run(next, JSON.stringify(data), hidden ? 1 : 0, t, t);
    return getProduct(next, { includeHidden: true })!;
  }
  db().prepare("UPDATE products SET data_json = ?, hidden = ?, updated = ? WHERE id = ?").run(JSON.stringify(data), hidden ? 1 : 0, t, id);
  return getProduct(id, { includeHidden: true })!;
}
