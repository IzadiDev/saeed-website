import type { Metadata } from "next";
import { BlogCards } from "@/components/BlogCards";
import { allPosts } from "@/lib/blog";

export const metadata: Metadata = { title: "مجله", description: "مقالات تخصصی مراقبت از پوست و مو", alternates: { canonical: "/blog" } };

export default function BlogIndex() {
  const posts = allPosts();
  return (
    <main className="page">
      <header className="page-head">
        <p className="eyebrow center"><span className="dot" />مجله سامر اسکین</p>
        <h1>رازهای <em>مراقبت از پوست و مو</em></h1>
        <p className="muted">راهنماهای کاربردی، معرفی مواد مؤثره و روتین‌های ساده برای هر روز.</p>
      </header>
      {posts.length ? <BlogCards posts={posts} /> : <p className="muted" style={{ textAlign: "center" }}>هنوز مقاله‌ای منتشر نشده است.</p>}
    </main>
  );
}
