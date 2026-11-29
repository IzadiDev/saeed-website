import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { fa, toman } from "@/lib/format";
import { breakdown, byCategory, daily, faDay, kpis, ordersIn, topProducts } from "@/lib/reports";
import { funnelReport } from "@/lib/funnel";
import { shippingSettings } from "@/lib/shippingSettings";
import { Shell } from "../Shell";
import { resolveRange } from "./range";
import { RevenueChart } from "./RevenueChart";
import { ShamsiDate } from "@/components/ShamsiDate";

const GW: Record<string, string> = { zarinpal: "زرین‌پال", snapppay: "اسنپ‌پی", torobpay: "ترب‌پی", mock: "آزمایشی" };

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev) return now ? <small className="delta up">جدید</small> : <small className="delta">—</small>;
  const p = Math.round(((now - prev) / prev) * 100);
  return <small className={`delta ${p > 0 ? "up" : p < 0 ? "down" : ""}`}>{p > 0 ? "▲" : p < 0 ? "▼" : ""} {fa(Math.abs(p))}٪ نسبت به دوره قبل</small>;
}
function Bars({ rows, total }: { rows: { label: string; revenue: number; orders?: number }[]; total: number }) {
  if (!rows.length) return <p className="adm-hint">داده‌ای نیست.</p>;
  return (
    <div className="rep-bars">{rows.map((r) => (
      <div className="adm-bar" key={r.label}>
        <div className="adm-bar-top"><span>{r.label}</span><span>{toman(r.revenue)}{r.orders != null && <small> · {fa(r.orders)} سفارش</small>} · {fa(total ? Math.round((r.revenue / total) * 100) : 0)}٪</span></div>
        <div className="adm-bar-track"><i style={{ width: `${total ? (r.revenue / total) * 100 : 0}%` }} /></div>
      </div>
    ))}</div>
  );
}

export default async function Reports(props: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const rg = resolveRange(await props.searchParams);
  const list = ordersIn(rg.from, rg.to), prevList = ordersIn(rg.prevFrom, rg.prevTo);
  const k = kpis(list, rg.from), pk = kpis(prevList, rg.prevFrom);
  const days = daily(list, rg.from, rg.to).map((d) => ({ ...d, label: faDay(d.day) }));
  const top = topProducts(list, 10);
  const funnel = funnelReport(rg.from, rg.to);
  const ship = new Map(shippingSettings().methods.map((m) => [m.id, m.name]));
  const q = `from=${rg.from}&to=${rg.to}`;
  const preset = (key: string, label: string) => <Link key={key} href={`${base}/reports?range=${key}`} className={`chip ${rg.key === key ? "active" : ""}`}>{label}</Link>;

  return (
    <Shell active="/reports" title="گزارش فروش" actions={<><Link className="adm-btn" href={`${base}/reports/customers?from=${rg.from}&to=${rg.to}`}>گزارش خریداران</Link> <a className="adm-btn primary" href={`${base}/reports/export?${q}`}>⤓ خروجی اکسل</a></>}>
      <form className="rep-filters" action={`${base}/reports`}>
        {preset("7", "۷ روز")}{preset("30", "۳۰ روز")}{preset("90", "۹۰ روز")}{preset("month", "ماه جاری")}
        <span className="rep-custom">
          <input type="hidden" name="range" value="custom" />
          <span>از</span><ShamsiDate name="from" defaultValue={rg.from} max={rg.today} required />
          <span>تا</span><ShamsiDate name="to" defaultValue={rg.to} max={rg.today} required />
          <button className="adm-btn">نمایش</button>
        </span>
        <span className="rep-period">{faDay(rg.from, { year: "numeric", month: "long", day: "numeric" })} تا {faDay(rg.to, { year: "numeric", month: "long", day: "numeric" })} · {fa(rg.days)} روز</span>
      </form>

      <div className="adm-stats">
        <div className="adm-stat"><span>فروش خالص</span><b>{toman(k.revenue)}</b><Delta now={k.revenue} prev={pk.revenue} /></div>
        <div className="adm-stat"><span>سفارش موفق</span><b>{fa(k.orders)}</b><Delta now={k.orders} prev={pk.orders} /></div>
        <div className="adm-stat"><span>میانگین هر سفارش</span><b>{toman(k.aov)}</b><Delta now={k.aov} prev={pk.aov} /></div>
        <div className="adm-stat"><span>مشتریان</span><b>{fa(k.newCustomers + k.returning)}</b><small>{fa(k.newCustomers)} جدید · {fa(k.returning)} قدیمی</small></div>
      </div>
      <div className="adm-stats rep-minor">
        <div className="adm-stat"><span>کالای فروخته‌شده</span><b>{fa(k.units)}</b></div>
        <div className="adm-stat"><span>تخفیف و امتیاز داده‌شده</span><b>{toman(k.discounts)}</b></div>
        <div className="adm-stat"><span>هزینه ارسال دریافتی</span><b>{toman(k.shipping)}</b></div>
        <div className="adm-stat"><span>مرجوعی / لغو</span><b>{toman(k.returned + k.cancelled)}</b><small>در فروش خالص حساب نشده</small></div>
      </div>

      <section className="adm-card">
        <div className="adm-card-head"><h2>قیف خرید</h2><span className="adm-hint">از دیدن محصول تا پرداخت موفق</span></div>
        <div className="rep-bars rep-funnel">
          {funnel.map((r) => (
            <div className="adm-bar" key={r.key} data-step={r.key} data-count={r.count}>
              <div className="adm-bar-top">
                <span>{r.label} <small>{r.unit === "visitor" ? "بازدیدکننده یکتا" : "سفارش"}</small></span>
                <span>{fa(r.count)} {r.unit === "visitor" ? "نفر" : "سفارش"}
                  {r.ofPrevious == null ? "" : ` · ${fa(r.ofPrevious)}٪ از مرحله قبل`}
                </span>
              </div>
              <div className="adm-bar-track"><i style={{ width: `${r.ofFirst}%` }} /></div>
            </div>
          ))}
        </div>
        <p className="adm-hint">«بازدید محصول»، «افزودن به سبد» و «شروع تسویه» از مرورگر خریدار شمرده می‌شوند — بدون اسکریپت شخص ثالث، و بدون شمردن پیش‌بارگذاری صفحه یا ربات. «ثبت سفارش» و «پرداخت موفق» از خود سفارش‌ها می‌آیند. هر نفر در هر مرحله یک‌بار شمرده می‌شود و شناسه‌ها ناشناس و یک‌ساله‌اند.</p>
      </section>

      <section className="adm-card">
        <div className="adm-card-head"><h2>فروش روزانه (تومان)</h2></div>
        <RevenueChart data={days} />
        <details className="rep-table"><summary>نمایش جدول</summary>
          <div className="adm-table-wrap"><table className="adm-table compact"><thead><tr><th>روز</th><th>سفارش</th><th>فروش</th></tr></thead>
            <tbody>{[...days].reverse().map((d) => <tr key={d.day}><td>{faDay(d.day, { weekday: "short", month: "short", day: "numeric" })}</td><td>{fa(d.orders)}</td><td>{toman(d.revenue)}</td></tr>)}</tbody></table></div>
        </details>
      </section>

      <div className="adm-cols">
        <section className="adm-card">
          <h2>پرفروش‌ترین‌ها</h2>
          {top.length === 0 ? <p className="adm-hint">در این بازه فروشی ثبت نشده است.</p> : (
            <div className="adm-table-wrap"><table className="adm-table compact">
              <thead><tr><th>#</th><th>محصول</th><th>تعداد</th><th>فروش</th></tr></thead>
              <tbody>{top.map((p, i) => (
                <tr key={p.id}><td>{fa(i + 1)}</td><td>{/^\d+$/.test(p.id) ? <Link href={`${base}/products/${p.id}`}>{p.name}</Link> : p.name}<small>{p.cat}</small></td><td>{fa(p.units)}</td><td>{toman(p.revenue)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
        <div className="adm-stack">
          <section className="adm-card"><h2>سهم دسته‌ها</h2><Bars rows={byCategory(list)} total={byCategory(list).reduce((s, r) => s + r.revenue, 0)} /></section>
          <section className="adm-card"><h2>درگاه پرداخت</h2><Bars rows={breakdown(list, (o) => GW[o.provider] ?? o.provider)} total={k.revenue} /></section>
        </div>
      </div>
      <div className="adm-cols">
        <section className="adm-card"><h2>استان‌ها</h2><Bars rows={breakdown(list, (o) => o.customer.province).slice(0, 8)} total={k.revenue} /></section>
        <div className="adm-stack">
          <section className="adm-card"><h2>روش ارسال</h2><Bars rows={breakdown(list, (o) => (o.shippingMethod ? ship.get(o.shippingMethod) ?? o.shippingMethod : null))} total={k.revenue} /></section>
          <section className="adm-card"><h2>کدهای تخفیف</h2><Bars rows={breakdown(list.filter((o) => o.coupon), (o) => o.coupon)} total={k.revenue} /></section>
        </div>
      </div>
    </Shell>
  );
}
