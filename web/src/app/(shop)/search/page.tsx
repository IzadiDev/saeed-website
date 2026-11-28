import type { Metadata } from "next";
import Link from "next/link";
import { ProductArt } from "@/components/ProductArt";
import { getPacks } from "@/lib/packs";
import { getProducts } from "@/lib/products";
import { fa } from "@/lib/format";
import { POPULAR, search } from "@/lib/search";
import { catalogDocs } from "@/lib/searchDocs";
import { logSearch } from "@/lib/searchStats";
import { postDocs } from "@/lib/searchPosts";

// result pages shouldn't be indexed (thin / duplicate content), but their links should be followed
export const metadata: Metadata = { title: "جستجو", robots: { index: false, follow: true } };

export default async function SearchPage(props: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await props.searchParams).q ?? "").slice(0, 80).trim();
  const products = getProducts(), packs = getPacks();
  const found = q ? search(catalogDocs(products, packs), q, 50) : [];
  const posts = q ? search(postDocs(), q, 6) : [];
  if (q) logSearch(q, found.length + posts.length);
  const byHref = new Map(products.map((p) => [`p${p.id}`, p]));
  return (
    <main className="page">
      <header className="page-head">
        <h1>{q ? <>نتایج جستجو برای <em>«{q}»</em></> : <>جستجو</>}</h1>
        <form action="/search" className="search-page-form" role="search">
          <input name="q" defaultValue={q} placeholder="جستجو در محصولات و مقاله‌ها" aria-label="عبارت جستجو" enterKeyHint="search" />
          <button className="btn btn-gold">جستجو</button>
        </form>
        {q && <p className="muted">{fa(found.length + posts.length)} نتیجه</p>}
      </header>
      {q && found.length + posts.length === 0 && (
        <div className="empty-state">
          <h2>چیزی پیدا نشد</h2>
          <p className="muted">یکی از این‌ها را امتحان کنید:</p>
          <div className="search-chips">{POPULAR.map((p) => <Link key={p} className="chip" href={`/search?q=${encodeURIComponent(p)}`}>{p}</Link>)}</div>
          <Link className="btn btn-ghost" href="/quiz">تست پوست و مو</Link>
        </div>
      )}
      {found.length > 0 && (
        <div className="grid search-grid">
          {found.map((d) => {
            const p = byHref.get(d.id);
            return (
              <Link key={d.id} href={d.href} className="p-card" style={p ? { ["--glow" as string]: p.glow } : undefined}>
                <div className={`p-art ${d.img ? "photo" : ""}`}>{p ? <ProductArt p={p} /> : d.img ? <img src={d.img} alt="" /> : <span className="search-cat">▦</span>}</div>
                <div className="p-cat">{d.kind === "product" ? d.sub : d.kind === "pack" ? "پکیج" : "دسته‌بندی"}{d.unavailable ? " · ناموجود" : ""}</div>
                <h3 className="p-name">{d.title}</h3>
                {d.price != null && <div className="p-price"><b>{fa(d.price)}</b><small>تومان</small></div>}
              </Link>
            );
          })}
        </div>
      )}
      {posts.length > 0 && (
        <section className="section" style={{ paddingTop: 50 }}>
          <h2 style={{ fontSize: 24, marginBottom: 16 }}>مقاله‌های <em>مرتبط</em></h2>
          <ul className="search-posts">{posts.map((d) => <li key={d.id}><Link href={d.href}>{d.title} ←</Link></li>)}</ul>
        </section>
      )}
    </main>
  );
}
