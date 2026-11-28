import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { allPosts, faDate } from "@/lib/blog";
import { Shell } from "../Shell";

export default async function BlogAdmin() {
  await requireAdmin();
  const base = adminBase();
  const posts = allPosts({ includeDrafts: true });
  return (
    <Shell active="/blog" title="مجله" actions={<Link className="adm-btn primary" href={`${base}/blog/new`}>+ مقاله جدید</Link>}>
      <section className="adm-card">
        {posts.length === 0 ? <p className="adm-empty">هنوز مقاله‌ای نیست.</p> : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th></th><th>عنوان</th><th>تاریخ</th><th>وضعیت</th></tr></thead>
              <tbody>
                {posts.map((p) => (
                  <tr key={p.slug} className={p.published ? "" : "dim"}>
                    <td><div className="adm-thumb"><img src={p.cover} alt="" /></div></td>
                    <td><Link href={`${base}/blog/${p.slug}`}>{p.title}</Link><small dir="ltr">/blog/{p.slug}</small></td>
                    <td>{faDate(p.date)}</td>
                    <td>{p.published ? <span className="adm-pill ok">منتشر شده</span> : <span className="adm-pill">پیش‌نویس</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Shell>
  );
}
