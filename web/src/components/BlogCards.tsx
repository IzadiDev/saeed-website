import Link from "next/link";
import type { PostMeta } from "@/lib/blog";
import { fa } from "@/lib/format";

const faDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });

export function BlogCards({ posts }: { posts: PostMeta[] }) {
  return (
    <div className="blog-grid">
      {posts.map((p) => (
        <Link key={p.slug} href={`/blog/${p.slug}`} className="blog-card">
          <div className="blog-cover"><img src={p.cover} alt="" loading="lazy" /></div>
          <div className="blog-body">
            <div className="blog-meta">{p.tags[0] && <span className="blog-tag">{p.tags[0]}</span>}<span>{faDate(p.date)}</span><span>{fa(p.readingMinutes)} دقیقه مطالعه</span></div>
            <h3>{p.title}</h3>
            <p>{p.description}</p>
            <span className="blog-more">ادامه مطلب ←</span>
          </div>
        </Link>
      ))}
    </div>
  );
}
