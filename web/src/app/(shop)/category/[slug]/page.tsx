import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CATS } from "@/data/catalog";
import { BlogCards } from "@/components/BlogCards";
import { ProductArt } from "@/components/ProductArt";
import { Stars } from "@/components/Stars";
import { allPosts, renderMarkdown } from "@/lib/blog";
import { discount, fa } from "@/lib/format";
import { getProducts } from "@/lib/products";
import { categoryBySlug, categorySeo, findRedirect } from "@/lib/seo";
import { abs } from "@/lib/site";
import { encodePath, decodeParam, productPath } from "@/lib/slug";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const k = categoryBySlug(decodeParam((await props.params).slug));
  if (!k) return {};
  const s = categorySeo()[k];
  return { title: s.metaTitle, description: s.metaDescription, alternates: { canonical: `/category/${s.slug}` } };
}

export default async function CategoryPage(props: Props) {
  const raw = decodeParam((await props.params).slug);
  const k = categoryBySlug(raw);
  if (!k) { const to = findRedirect(`/category/${raw}`); if (to) permanentRedirect(encodePath(to)); notFound(); }
  const s = categorySeo()[k];
  const products = getProducts().filter((p) => p.cat === k);
  const posts = allPosts().filter((p) => p.products.some((id) => products.some((x) => x.id === id))).slice(0, 3);
  const ld = [{
    "@context": "https://schema.org", "@type": "CollectionPage", name: s.h1, description: s.metaDescription, url: abs(`/category/${s.slug}`),
    mainEntity: { "@type": "ItemList", itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(productPath(p)), name: p.name })) },
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "خانه", item: abs("/") }, { "@type": "ListItem", position: 2, name: CATS[k], item: abs(`/category/${s.slug}`) }],
  }];
  return (
    <main className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <nav className="crumbs"><Link href="/">خانه</Link> / <span>{CATS[k]}</span></nav>
      <header className="cat-hero">
        <p className="eyebrow"><span className="dot" />{CATS[k]}</p>
        <h1>{s.h1}</h1>
        <div className="cat-intro prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.intro) }} />
        <span className="muted">{fa(products.length)} محصول</span>
      </header>
      <div className="grid">
        {products.map((p) => {
          const off = discount(p.price, p.old);
          return (
            <Link key={p.id} href={productPath(p)} className="p-card" style={{ ["--glow" as string]: p.glow }}>
              {p.soon ? <span className="badge soon">به‌زودی</span> : p.out ? <span className="badge out">ناموجود</span> : off ? <span className="badge">{fa(off)}٪</span> : null}
              <div className={`p-art ${p.img ? "photo" : ""}`}><ProductArt p={p} /></div>
              <h2 className="p-name" style={{ marginTop: 12, fontSize: 16 }}>{p.name}</h2>
              {p.rating && <span className="card-rating"><Stars value={p.rating.avg} /> {fa(p.rating.count)}</span>}
              <div className="p-price">{p.old && <s>{fa(p.old)}</s>}<b>{fa(p.price)}</b><small>تومان</small></div>
            </Link>
          );
        })}
      </div>
      {posts.length > 0 && (
        <section className="section" style={{ paddingTop: 80 }}>
          <h2 style={{ fontSize: 26, marginBottom: 20 }}>مقالات <em>مرتبط</em></h2>
          <BlogCards posts={posts} />
        </section>
      )}
    </main>
  );
}
