import Link from "next/link";
import { Stars } from "@/components/Stars";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { fa } from "@/lib/format";
import { getProducts } from "@/lib/products";
import { listReviews, type Review } from "@/lib/reviews";
import { moderateReviewAction } from "../actions";
import { Shell } from "../Shell";
import { dt } from "../orders/OrderRows";

const TABS: [Review["status"] | "all", string][] = [["pending", "در انتظار تأیید"], ["approved", "منتشر شده"], ["rejected", "رد شده"], ["all", "همه"]];

export default async function Reviews(props: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const want = (await props.searchParams).status;
  const st = (TABS.find(([k]) => k === want)?.[0] ?? "pending") as Review["status"] | "all";
  const list = listReviews(st);
  const names = new Map(getProducts({ includeHidden: true }).map((p) => [p.id, p.name]));
  return (
    <Shell active="/reviews" title="نظرات خریداران">
      <div className="adm-tabs">{TABS.map(([k, l]) => <Link key={k} href={`${base}/reviews?status=${k}`} className={st === k ? "on" : ""}>{l}</Link>)}</div>
      <p className="adm-hint" style={{ marginBottom: 14 }}>فقط خریدارانی که سفارششان «تحویل داده شد» است می‌توانند نظر بدهند. نظرهای تأییدشده با ستاره در نتایج گوگل نمایش داده می‌شوند — هرگز نظر ساختگی منتشر نکنید.</p>
      {list.length === 0 ? <section className="adm-card"><p className="adm-empty">نظری در این بخش نیست.</p></section> : list.map((r) => (
        <section className="adm-card adm-review" key={r.id}>
          <div className="adm-card-head">
            <div><b>{r.author}</b> <Stars value={r.rating} /> <span className="adm-hint">· {names.get(r.productId) ?? `#${r.productId}`} · سفارش <Link href={`${base}/orders/${r.orderId}`} dir="ltr">{r.orderId}</Link> · {dt(r.createdAt)}</span></div>
            <span className={`adm-pill ${r.status === "approved" ? "ok" : r.status === "rejected" ? "bad" : "wait"}`}>{TABS.find(([k]) => k === r.status)?.[1]}</span>
          </div>
          <p>{r.body}</p>
          {r.reply && <p className="adm-hint">پاسخ: {r.reply}</p>}
          <form action={moderateReviewAction} className="adm-row" style={{ marginTop: 12 }}>
            <input type="hidden" name="id" value={r.id} />
            <input name="reply" className="adm-search" style={{ flex: 1 }} defaultValue={r.reply ?? ""} placeholder="پاسخ فروشگاه (اختیاری، عمومی)" />
            {r.status !== "approved" && <button name="decision" value="approve" className="adm-btn primary">تأیید و انتشار</button>}
            {r.status !== "rejected" && <button name="decision" value="reject" className="adm-btn danger">رد</button>}
          </form>
        </section>
      ))}
      <p className="adm-hint">{fa(list.length)} مورد</p>
    </Shell>
  );
}
