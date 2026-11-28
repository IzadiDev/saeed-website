import Link from "next/link";
import { ShamsiDate } from "@/components/ShamsiDate";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { buyerOrders, groupBuyers } from "@/lib/buyers";
import { fa, toman } from "@/lib/format";
import { getPacks } from "@/lib/packs";
import { getProducts } from "@/lib/products";
import { jalali, jalaliTime } from "@/lib/reports";
import { PROVINCES } from "@/lib/shippingMethods";
import { Shell } from "../../Shell";
import { parseBuyerQuery, type BuyerQuery } from "./filter";

const STATE: Record<string, string> = { new: "جدید", confirmed: "تأیید شده", processing: "آماده‌سازی", shipped: "ارسال شده", delivered: "تحویل شده", returned: "مرجوعی" };
const wa = (p: string) => `https://wa.me/${p.replace(/^0/, "98")}`;

export default async function Buyers(props: { searchParams: Promise<BuyerQuery> }) {
  await requireAdmin();
  const base = adminBase();
  const sp = await props.searchParams;
  const { f, from, to, fromTime, toTime, view, today, qs } = parseBuyerQuery(sp);
  const orders = buyerOrders(f), buyers = groupBuyers(orders, f.fromIso);
  const revenue = buyers.reduce((s, b) => s + b.total, 0);
  const products = getProducts({ includeHidden: true }), packs = getPacks({ includeHidden: true });
  const faD = (s: string) => s.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  const when = (iso: string) => faD(`${jalali(iso)} — ساعت ${jalaliTime(iso)}`);
  const tab = (v: string, label: string) => <Link href={`${base}/reports/customers?${qs}${v === "orders" ? "&view=orders" : ""}`} className={`chip ${view === v ? "active" : ""}`}>{label}</Link>;

  return (
    <Shell active="/reports" title="گزارش خریداران" actions={<><Link className="adm-btn" href={`${base}/reports`}>گزارش فروش</Link> <a className="adm-btn primary" href={`${base}/reports/customers/export?${qs}`}>⤓ خروجی اکسل</a></>}>
      <form className="adm-card buyers-filter" action={`${base}/reports/customers`}>
        <div className="bf-range">
          <ShamsiDate label="از تاریخ و ساعت" name="from" defaultValue={from} timeName="fromTime" defaultTime={fromTime} max={today} required />
          <ShamsiDate label="تا تاریخ و ساعت" name="to" defaultValue={to} timeName="toTime" defaultTime={toTime} max={today} required />
        </div>
        <div className="bf-more">
          <label><span>محصول</span><select name="product" defaultValue={f.product ?? ""}><option value="">همه محصولات</option>
            {products.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            {packs.map((k) => <option key={`k${k.id}`} value={`pack${k.id}`}>پکیج: {k.name}</option>)}</select></label>
          <label><span>استان</span><select name="province" defaultValue={f.province ?? ""}><option value="">همه</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label><span>جستجو</span><input name="q" defaultValue={f.q ?? ""} placeholder="نام، موبایل یا شماره سفارش" /></label>
          <label className="adm-check"><input type="checkbox" name="all" value="1" defaultChecked={f.includeVoid} /> شامل لغو و مرجوعی</label>
          {view === "orders" && <input type="hidden" name="view" value="orders" />}
          <button className="adm-btn primary">نمایش</button>
        </div>
      </form>

      <div className="adm-stats">
        <div className="adm-stat"><span>خریدار</span><b>{fa(buyers.length)}</b><small>{fa(buyers.filter((b) => !b.returning).length)} خرید اول · {fa(buyers.filter((b) => b.returning).length)} قدیمی</small></div>
        <div className="adm-stat"><span>سفارش</span><b>{fa(orders.length)}</b></div>
        <div className="adm-stat"><span>جمع خرید</span><b>{toman(revenue)}</b></div>
        <div className="adm-stat"><span>بازه</span><b className="bf-period">{when(f.fromIso)}</b><small>تا {when(f.toIso)}</small></div>
      </div>

      <section className="adm-card">
        <div className="adm-card-head"><div className="rep-filters" style={{ margin: 0 }}>{tab("customers", "به تفکیک مشتری")}{tab("orders", "به تفکیک سفارش")}</div></div>
        {orders.length === 0 ? <p className="adm-hint">در این بازه خریدی پیدا نشد.</p> : view === "customers" ? (
          <div className="adm-table-wrap"><table className="adm-table buyers">
            <thead><tr><th>مشتری</th><th>موبایل</th><th>آدرس</th><th>خریدها</th><th>جمع</th><th>آخرین خرید</th></tr></thead>
            <tbody>{buyers.map((b) => (
              <tr key={b.phone}>
                <td><b>{b.name}</b><small>{b.account ? (b.account.verified ? "✓ عضو تأییدشده" : "عضو (تأیید نشده)") : "مهمان"}{!b.returning && " · خرید اول"}</small></td>
                <td><a href={`tel:${b.phone}`} dir="ltr">{b.phone}</a><small><a href={wa(b.phone)} target="_blank" rel="noreferrer">واتساپ</a></small></td>
                <td className="b-addr">{[b.province, b.city].filter(Boolean).join("، ")}<small>{b.address}{b.postalCode && ` · کد پستی ${b.postalCode}`}</small></td>
                <td>
                  <details><summary>{fa(b.orders.length)} سفارش · {fa(b.units)} کالا</summary>
                    <ul className="b-items">{b.items.map((i) => <li key={i.name}>{i.name} × {fa(i.qty)}</li>)}</ul>
                    <ul className="b-orders">{b.orders.map((o) => <li key={o.id}><Link href={`${base}/orders/${o.id}`} dir="ltr">{o.id}</Link> · {when(o.paidAt!)} · {toman(o.total)}{(o.status === "cancelled" || o.fulfilment === "returned") && <span className="adm-pill bad">{o.status === "cancelled" ? "لغو" : "مرجوعی"}</span>}</li>)}</ul>
                  </details>
                </td>
                <td>{toman(b.total)}</td>
                <td><small>{when(b.last)}</small></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : (
          <div className="adm-table-wrap"><table className="adm-table buyers">
            <thead><tr><th>زمان خرید</th><th>سفارش</th><th>مشتری</th><th>موبایل</th><th>آدرس</th><th>کالاها</th><th>مبلغ</th><th>وضعیت</th></tr></thead>
            <tbody>{[...orders].reverse().map((o) => (
              <tr key={o.id}>
                <td><small>{when(o.paidAt!)}</small></td>
                <td><Link href={`${base}/orders/${o.id}`} dir="ltr">{o.id}</Link></td>
                <td>{o.customer.name}</td>
                <td><a href={`tel:${o.customer.phone}`} dir="ltr">{o.customer.phone}</a></td>
                <td className="b-addr">{[o.customer.province, o.customer.city].filter(Boolean).join("، ")}<small>{o.customer.address}{o.customer.postalCode && ` · ${o.customer.postalCode}`}</small></td>
                <td><small>{o.items.map((l) => `${l.name} × ${fa(l.qty)}`).join("، ")}</small></td>
                <td>{toman(o.total)}</td>
                <td>{o.status === "cancelled" ? <span className="adm-pill bad">لغو</span> : <span className={`adm-pill ${o.fulfilment === "returned" ? "bad" : o.fulfilment === "delivered" ? "ok" : "wait"}`}>{STATE[o.fulfilment]}</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </Shell>
  );
}
