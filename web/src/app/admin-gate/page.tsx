import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { listOrders, orderStats, revenueByProvider } from "@/lib/db";
import { fa, toman } from "@/lib/format";
import { allProviders, enabledProviders } from "@/lib/payments";
import { getProducts } from "@/lib/products";
import { SITE_URL } from "@/lib/site";
import { Shell } from "./Shell";
import { getSetting } from "@/lib/db";
import { searchReport } from "@/lib/searchStats";
import { CONCERNS } from "@/data/catalog";
import type { QuizStats } from "@/app/api/quiz/route";
import { OrderRows } from "./orders/OrderRows";
import { KEEP, listSnapshots, listUploads } from "@/lib/backup";
import { mirrorInfo } from "@/lib/marketplace";

const fileSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const when = (iso: string) => new Date(iso).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "short", timeStyle: "short" });

export default async function Dashboard() {
  await requireAdmin();
  const base = adminBase();
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const month = new Date(Date.now() - 30 * 864e5);
  const today = orderStats(day.toISOString()), last30 = orderStats(month.toISOString());
  const byProvider = revenueByProvider(month.toISOString());
  const { orders } = listOrders({ limit: 8 });
  const products = getProducts({ includeHidden: true });
  const enabled = enabledProviders().map((p) => p.id);
  const backups = listSnapshots();
  const uploads = listUploads();
  const mirror = mirrorInfo();
  const uploadBytes = uploads.reduce((n, u) => n + u.size, 0);

  const checks: [boolean, string][] = [
    [SITE_URL.startsWith("https://"), "SITE_URL روی https تنظیم شده"],
    [enabled.includes("zarinpal"), "درگاه کارت بانکی (زرین‌پال) فعال است"],
    [enabled.includes("torobpay"), "درگاه ترب‌پی فعال و پیکربندی شده"],
    [enabled.includes("snapppay"), "درگاه اسنپ‌پی فعال و پیکربندی شده"],
    [!enabled.includes("mock"), "درگاه آزمایشی در محیط واقعی غیرفعال است"],
    [Boolean(process.env.TOROB_WEBHOOK_TOKEN), "توکن وب‌هوک ترب تنظیم شده"],
    [process.env.TOROB_ORDER_TRACKING_ENABLED === "true", "رهگیری سفارش ترب فعال است"],
    [products.every((p) => p.img), "همه محصولات عکس دارند"],
    [(process.env.SMS_PROVIDER || "console") !== "console", "سرویس پیامک (کد تأیید مشتریان) تنظیم شده"],
  ];

  return (
    <Shell active="" title="داشبورد">
      <div className="adm-stats">
        <div className="adm-stat"><span>فروش امروز</span><b>{toman(today.revenue)}</b><small>{fa(today.paid)} سفارش</small></div>
        <div className="adm-stat"><span>فروش ۳۰ روز</span><b>{toman(last30.revenue)}</b><small>{fa(last30.paid)} سفارش موفق</small></div>
        <Link href={`${base}/orders?status=paid`} className="adm-stat warn"><span>آماده ارسال</span><b>{fa(last30.toShip)}</b><small>سفارش پرداخت‌شده</small></Link>
        <div className="adm-stat"><span>از طریق ترب (۳۰ روز)</span><b>{fa(last30.fromTorob)}</b><small>سفارش</small></div>
      </div>
      <div className="adm-cols">
        <section className="adm-card">
          <div className="adm-card-head"><h2>آخرین سفارش‌ها</h2><Link href={`${base}/orders`}>همه ←</Link></div>
          {orders.length ? <OrderRows orders={orders} base={base} /> : <p className="adm-empty">هنوز سفارشی ثبت نشده است.</p>}
        </section>
        <div className="adm-stack">
          <section className="adm-card">
            <h2>سهم درگاه‌ها (۳۰ روز)</h2>
            {byProvider.length === 0 ? <p className="adm-empty">—</p> : byProvider.map((r) => {
              const label = allProviders().find((p) => p.id === r.provider)?.label ?? r.provider;
              const pct = last30.revenue ? Math.round((r.sum / last30.revenue) * 100) : 0;
              return (
                <div className="adm-bar" key={r.provider}>
                  <div className="adm-bar-top"><span>{label}</span><span>{fa(r.count)} سفارش · {toman(r.sum)}</span></div>
                  <div className="adm-bar-track"><i style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </section>
          {(() => {
            const low = getProducts({ includeHidden: false }).filter((p) => p.stock != null && p.stock <= (p.lowStock ?? 3)).sort((x, y) => (x.stock ?? 0) - (y.stock ?? 0));
            return low.length > 0 && (
              <section className="adm-card adm-lowstock">
                <div className="adm-card-head"><h2>⚠ هشدار موجودی</h2><Link href={`${base}/products/stock`}>انبارگردانی ←</Link></div>
                <ul className="adm-checks">{low.map((p) => (
                  <li key={p.id} className={p.stock! <= 0 ? "no" : ""}><Link href={`${base}/products/${p.id}`}>{p.name}</Link> — {p.stock! <= 0 ? <b>تمام شد</b> : <>{fa(p.stock!)} عدد باقی مانده</>}</li>
                ))}</ul>
              </section>
            );
          })()}
          {(() => {
            const q = getSetting<QuizStats>("quiz_stats", { total: 0, concerns: {}, answers: {} });
            const rows = CONCERNS.map((c) => [c.label, q.concerns[c.key] ?? 0] as const).sort((a, b) => b[1] - a[1]);
            const max = Math.max(1, ...rows.map((x) => x[1]));
            return (
              <section className="adm-card">
                <div className="adm-card-head"><h2>تست پوست و مو</h2><a href="/quiz" target="_blank" rel="noreferrer">مشاهده ↗</a></div>
                {q.total === 0 ? <p className="adm-hint">هنوز کسی تست را کامل نکرده است.</p> : <>
                  <p className="adm-hint" style={{ marginBottom: 10 }}>{fa(q.total)} نفر تست را کامل کرده‌اند. مشکلات پرتکرار:</p>
                  {rows.map(([label, n]) => (
                    <div className="adm-bar" key={label}>
                      <div className="adm-bar-top"><span>{label}</span><span>{fa(n)} نفر</span></div>
                      <div className="adm-bar-track"><i style={{ width: `${(n / max) * 100}%` }} /></div>
                    </div>
                  ))}
                </>}
              </section>
            );
          })()}
          {(() => {
            const r = searchReport(6);
            return (
              <section className="adm-card">
                <div className="adm-card-head"><h2>جستجوی مشتریان</h2>{r.total > 0 && <span className="adm-hint">{fa(r.total)} جستجو</span>}</div>
                {r.total === 0 ? <p className="adm-hint">هنوز جستجویی ثبت نشده است.</p> : <>
                  <h3>پرتکرار</h3>
                  <div className="adm-tags">{r.top.map((x) => <a key={x.q} href={`/search?q=${encodeURIComponent(x.q)}`} target="_blank" rel="noreferrer" className="adm-pill">{x.q} · {fa(x.n)}</a>)}</div>
                  {r.zero.length > 0 && <>
                    <h3>بدون نتیجه <small className="adm-hint">— محصول یا مقاله‌ای که مشتری دنبالش بود و پیدا نکرد</small></h3>
                    <div className="adm-tags">{r.zero.map((x) => <span key={x.q} className="adm-pill bad">{x.q} · {fa(x.n)}</span>)}</div>
                  </>}
                </>}
              </section>
            );
          })()}
          <section className="adm-card">
            <div className="adm-card-head"><h2>آمادگی راه‌اندازی</h2><Link href={`${base}/integrations`}>جزئیات ←</Link></div>
            <ul className="adm-checks">{checks.map(([ok, t]) => <li key={t} className={ok ? "ok" : "no"}>{ok ? "✓" : "○"} {t}</li>)}</ul>
          </section>
          <section className="adm-card">
            <div className="adm-card-head"><h2>پشتیبان‌گیری</h2><span className="adm-hint">{backups.length} نسخه</span></div>
            <p className="adm-hint" style={{ marginBottom: 10 }}>یک کپی کامل از دیتابیس (سفارش‌ها، محصولات، مشتریان و تنظیمات) گرفته و دانلود می‌شود؛ آخرین {KEEP} نسخه روی سرور می‌ماند.</p>
            <div className="adm-row">
              <a className="adm-btn primary" href={`${base}/backup/new`} download>پشتیبان‌گیری و دانلود</a>
              <a className="adm-btn" href={`${base}/backup/full`} download>دانلود کامل (دیتابیس + تصاویر)</a>
            </div>
            <p className="adm-hint" style={{ marginTop: 8 }}>«دانلود کامل» یک فایل <span dir="ltr">.tar.gz</span> با دیتابیس و {uploads.length ? `${uploads.length} تصویر آپلودشده (${fileSize(uploadBytes)})` : "تصاویر آپلودشده"} می‌سازد و روی سرور نگه داشته نمی‌شود؛ فایل <span dir="ltr">shop.db</span> تنها همان دیتابیس است.</p>
            {backups.length > 0 && <>
              <h3>آخرین نسخه‌ها</h3>
              <ul className="adm-checks">{backups.map((b) => (
                <li key={b.name} className="ok"><a href={`${base}/backup/${b.name}`} download>{b.name}</a> — {fileSize(b.size)} · {when(b.createdAt)}</li>
              ))}</ul>
            </>}
          </section>
          <section className="adm-card">
            <div className="adm-card-head"><h2>فایل بازارگاه</h2><span className="adm-hint">{mirror ? `به‌روزرسانی ${when(mirror.mtime.toISOString())}` : "هنوز ساخته نشده"}</span></div>
            <p className="adm-hint" style={{ marginBottom: 10 }}>CSV محصولات برای آپلود در پنل بازارگاه‌ها. هر بار که این فایل گرفته شود، نسخه‌ی روی سرور (<span dir="ltr">data/marketplace-products.csv</span>) هم بازنویسی می‌شود{mirror ? ` — ${fileSize(mirror.size)}` : ""}، پس دیگر کهنه نمی‌ماند.</p>
            <div className="adm-row"><a className="adm-btn" href="/feeds/marketplace.csv">به‌روزرسانی و دانلود CSV</a></div>
          </section>
        </div>
      </div>
    </Shell>
  );
}
