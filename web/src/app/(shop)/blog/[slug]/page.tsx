import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND } from "@/data/catalog";
import { ProductArt } from "@/components/ProductArt";
import { faDate, getPost } from "@/lib/blog";
import { fa } from "@/lib/format";
import { getProducts } from "@/lib/products";
import { abs } from "@/lib/site";
import { productPath } from "@/lib/slug";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const post = getPost((await props.params).slug);
  if (!post) return {};
  return {
    title: post.title, description: post.description, alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", publishedTime: post.date, images: [post.cover] },
  };
}

export default async function PostPage(props: Props) {
  const post = getPost((await props.params).slug);
  if (!post) notFound();
  const products = getProducts().filter((p) => post.products.includes(p.id));
  const jsonLd = {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description: post.description,
    datePublished: post.date, image: abs(post.cover), author: { "@type": "Organization", name: post.author },
    publisher: { "@type": "Organization", name: BRAND }, mainEntityOfPage: abs(`/blog/${post.slug}`),
  };
  return (
    <main className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="post">
        <nav className="crumbs"><Link href="/">خانه</Link> / <Link href="/blog">مجله</Link></nav>
        <header>
          <div className="blog-meta">{post.tags.map((t) => <span key={t} className="blog-tag">{t}</span>)}</div>
          <h1>{post.title}</h1>
          <p className="post-lead">{post.description}</p>
          <div className="blog-meta"><span>{post.author}</span><span>{faDate(post.date)}</span><span>{fa(post.readingMinutes)} دقیقه مطالعه</span></div>
        </header>
        <div className="post-cover"><img src={post.cover} alt="" /></div>
        {/* Post bodies are written by shop admins in the admin panel (trusted). */}
        <div className="prose" dangerouslySetInnerHTML={{ __html: post.html }} />
        {products.length > 0 && (
          <aside className="post-products">
            <h3>محصولات پیشنهادی این مقاله</h3>
            <div className="post-products-row">
              {products.map((p) => (
                <Link key={p.id} href={productPath(p)} className="mini-product">
                  <div className={`thumb ${p.img ? "photo" : ""}`}><ProductArt p={p} /></div>
                  <div><b>{p.name}</b><span>{fa(p.price)} تومان</span></div>
                </Link>
              ))}
            </div>
          </aside>
        )}
      </article>
    </main>
  );
}
