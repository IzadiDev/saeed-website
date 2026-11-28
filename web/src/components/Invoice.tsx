import { BRAND } from "@/data/catalog";
import type { Order } from "@/lib/db";
import { fa, toman } from "@/lib/format";
import { PrintButton } from "./PrintButton";

/* Seller details for invoices/labels — set SHOP_ADDRESS / SHOP_PHONE / SHOP_POSTAL_CODE in env. */
export const seller = () => ({
  name: BRAND,
  address: process.env.SHOP_ADDRESS || "آدرس فروشگاه (در SHOP_ADDRESS تنظیم کنید)",
  phone: process.env.SHOP_PHONE || "—",
  postalCode: process.env.SHOP_POSTAL_CODE || "—",
});
const GW: Record<string, string> = { zarinpal: "زرین‌پال", torobpay: "ترب‌پی (اقساطی)", snapppay: "اسنپ‌پی (اقساطی)", mock: "آزمایشی" };

export function Invoice({ order: o }: { order: Order }) {
  const s = seller();
  const date = new Date(o.paidAt ?? o.createdAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  return (
    <article className="invoice">
      <header className="inv-head">
        <div className="inv-brand"><b>{s.name}</b><small>صورتحساب فروش کالا</small></div>
        <dl><div><dt>شماره فاکتور</dt><dd dir="ltr">{o.id}</dd></div><div><dt>تاریخ</dt><dd>{date}</dd></div></dl>
        <PrintButton />
      </header>
      <section className="inv-parties">
        <div><h3>فروشنده</h3><p>{s.name}<br />{s.address}<br />تلفن: <span dir="ltr">{s.phone}</span> · کد پستی: <span dir="ltr">{s.postalCode}</span></p></div>
        <div><h3>خریدار</h3><p>{o.customer.name}<br />{o.customer.province && o.customer.province !== o.customer.city ? `${o.customer.province}، ` : ""}{o.customer.city}، {o.customer.address}<br />موبایل: <span dir="ltr">{o.customer.phone}</span>{o.customer.postalCode && <> · کد پستی: <span dir="ltr">{o.customer.postalCode}</span></>}</p></div>
      </section>
      <table className="inv-table">
        <thead><tr><th>#</th><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد (تومان)</th><th>مبلغ (تومان)</th></tr></thead>
        <tbody>
          {o.items.map((l, i) => <tr key={l.id}><td>{fa(i + 1)}</td><td>{l.name}</td><td>{fa(l.qty)}</td><td>{fa(l.unitPrice)}</td><td>{fa(l.unitPrice * l.qty)}</td></tr>)}
        </tbody>
        <tfoot>
          <tr><td colSpan={4}>جمع کالاها</td><td>{fa(o.subtotal)}</td></tr>
          {o.discount > 0 && <tr><td colSpan={4}>تخفیف{o.coupon ? ` (${o.coupon})` : ""}</td><td>{fa(o.discount)}</td></tr>}
          {o.pointsValue > 0 && <tr><td colSpan={4}>امتیاز باشگاه مشتریان</td><td>{fa(o.pointsValue)}</td></tr>}
          <tr><td colSpan={4}>هزینه ارسال</td><td>{o.shipping ? fa(o.shipping) : "رایگان"}</td></tr>
          <tr className="grand"><td colSpan={4}>مبلغ کل</td><td>{toman(o.total)}</td></tr>
        </tfoot>
      </table>
      <footer className="inv-foot">
        <span>روش پرداخت: {GW[o.provider] ?? o.provider}</span>
        {o.paymentRef && <span>کد پیگیری پرداخت: <span dir="ltr">{o.paymentRef}</span></span>}
        <span>وضعیت: {o.status === "paid" ? "پرداخت‌شده" : o.status === "cancelled" ? "لغو شده" : "پرداخت‌نشده"}</span>
      </footer>
    </article>
  );
}

/** 10×15cm-style shipping label for the parcel. */
export function ShippingLabel({ order: o }: { order: Order }) {
  const s = seller();
  return (
    <article className="ship-label">
      <div className="sl-row sl-top"><b>{s.name}</b><span dir="ltr">#{o.id}</span></div>
      <div className="sl-block"><small>فرستنده</small><p>{s.address}<br />تلفن: <span dir="ltr">{s.phone}</span> · کد پستی: <span dir="ltr">{s.postalCode}</span></p></div>
      <div className="sl-block sl-to"><small>گیرنده</small><p><b>{o.customer.name}</b><br />{o.customer.province && o.customer.province !== o.customer.city ? `${o.customer.province}، ` : ""}{o.customer.city}، {o.customer.address}</p>
        <div className="sl-row"><span>موبایل: <b dir="ltr">{o.customer.phone}</b></span><span>کد پستی: <b dir="ltr">{o.customer.postalCode ?? "—"}</b></span></div></div>
      <div className="sl-row sl-bottom"><span>{fa(o.items.reduce((n, l) => n + l.qty, 0))} قلم کالا</span><span>{o.carrier ?? "پست پیشتاز"}</span>{o.trackingCode && <span dir="ltr">{o.trackingCode}</span>}</div>
    </article>
  );
}
