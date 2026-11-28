import { getPacks } from "@/lib/packs";
import { getProducts } from "@/lib/products";
import { search } from "@/lib/search";
import { postDocs } from "@/lib/searchPosts";
import { catalogDocs } from "@/lib/searchDocs";
import { logSearch } from "@/lib/searchStats";

export const dynamic = "force-dynamic";

/** Articles matching a query (products are searched in the browser). `log=1` records the search for the admin report. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").slice(0, 80);
  const posts = search(postDocs(), q, 4);
  if (u.searchParams.get("log") === "1") {
    const all = search(catalogDocs(getProducts(), getPacks()), q, 50).length + posts.length;
    logSearch(q, all);
  }
  return Response.json({ posts });
}
