import type { Metadata } from "next";
import Link from "next/link";
import { BlogCards } from "@/components/BlogCards";
import { Hero } from "@/components/Hero";
import { HomeShop } from "@/components/HomeShop";
import { Lab, Orbit } from "@/components/Lab";
import { Reveal } from "@/components/Reveal";
import { Faq, Marquee, Packs } from "@/components/Sections";
import { allPosts } from "@/lib/blog";
import { FAQ } from "@/data/catalog";
import { instaPosts, socialSettings } from "@/lib/social";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  const posts = allPosts().slice(0, 3);
  const insta = instaPosts({ limit: 8 });
  const ig = socialSettings().instagram.replace(/^@/, "");
  return (
    <main id="top">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      }).replace(/</g, "\\u003c") }} />
      <Hero />
      <Marquee />
      <Lab />
      <Orbit />
      <HomeShop />
      <Packs />
      {posts.length > 0 && (
        <section className="section" id="blog">
          <Reveal className="shop-head">
            <div>
              <p className="eyebrow"><span className="dot" />مجله سامر اسکین</p>
              <h2>رازهای <em>مراقبت</em></h2>
            </div>
            <Link href="/blog" className="btn btn-ghost">همه مقالات</Link>
          </Reveal>
          <BlogCards posts={posts} />
        </section>
      )}
      {insta.length > 0 && (
        <section className="section insta" id="instagram">
          <Reveal className="shop-head">
            <div>
              <p className="eyebrow"><span className="dot" />{ig ? <span dir="ltr">@{ig}</span> : "اینستاگرام"}</p>
              <h2>ما در <em>اینستاگرام</em></h2>
            </div>
            {ig && <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer" className="btn btn-ghost">دنبال کنید</a>}
          </Reveal>
          <div className="insta-grid" style={{ ["--n" as string]: Math.min(4, insta.length) }}>
            {insta.map((p, i) => (
              <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="insta-tile" style={{ animationDelay: `${i * 0.05}s` }} aria-label={p.caption ? p.caption.slice(0, 80) : "پست اینستاگرام"}>
                <img src={p.image} alt={p.caption.slice(0, 120)} loading="lazy" decoding="async" />
                {p.caption && <span>{p.caption.slice(0, 90)}{p.caption.length > 90 ? "…" : ""}</span>}
              </a>
            ))}
          </div>
        </section>
      )}
      <Faq />
    </main>
  );
}
