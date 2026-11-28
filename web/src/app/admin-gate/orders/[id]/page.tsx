import Link from "next/link";
import { notFound } from "next/navigation";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { FULFILMENT, getOrder, orderEvents } from "@/lib/db";
import { OrderEvents } from "@/components/OrderTimeline";
import { fa, toman } from "@/lib/format";
import { cancelOrderAction, resolveRequestAction, trackingUpdateAction, updateOrderStatusAction } from "../../actions";
import { CARRIERS } from "@/lib/shipping";
import { shippingSettings } from "@/lib/shippingSettings";
const shipName = (id: string | null) => (id ? shippingSettings().methods.find((m) => m.id === id)?.name ?? id : null);
import { ActionForm, ConfirmButton, FieldError, Submit } from "../../Forms";
import { Shell } from "../../Shell";
import { FULFIL, GATEWAY, STATUS, dt } from "../OrderRows";

export default async function OrderDetail(props: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const o = getOrder((await props.params).id);
  if (!o) notFound();
  return (
    <Shell active="/orders" title={`سفارش ${o.id}`} actions={<>
      <Link className="adm-btn" href={`${base}/orders/${o.id}/print?what=invoice`}>🖨 فاکتور</Link>
      <Link className="adm-btn" href={`${base}/orders/${o.id}/print?what=label`}>🏷 برچسب پستی</Link>
      <Link className="adm-btn" href={`${base}/orders`}>بازگشت</Link></>}>
      {o.request && (
        <div className="adm-request">
          <div><b>🔔 درخواست {o.request === "cancel" ? "لغو سفارش" : "مرجوعی"} از مشتری</b><p>دلیل: {o.requestReason}</p>
            <small className="adm-hint">{o.request === "cancel" ? "با تأیید، سفارش لغو می‌شود (و به ترب گزارش می‌شود). بازپرداخت وجه را از پنل درگاه انجام دهید." : "با تأیید، وضعیت سفارش «مرجوع شد» می‌شود. پس از دریافت کالا، وجه را بازگردانید."}</small></div>
          <form action={resolveRequestAction} className="adm-row">
            <input type="hidden" name="id" value={o.id} />
            <input name="note" className="adm-search" placeholder="پیام به مشتری (اختیاری)" />
            <button name="decision" value="approve" className="adm-btn primary">تأیید درخواست</button>
            <button name="decision" value="reject" className="adm-btn danger">رد درخواست</button>
          </form>
        </div>
      )}
      <div className="adm-cols">
        <section className="adm-card">
          <h2>اقلام</h2>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead>
              <tbody>
                {o.items.map((l) => <tr key={l.id}><td>{l.name}</td><td>{fa(l.qty)}</td><td>{toman(l.unitPrice)}</td><td>{toman(l.unitPrice * l.qty)}</td></tr>)}
                {o.discount > 0 && <tr><td colSpan={3}>تخفیف <span className="adm-pill wait" dir="ltr">{o.coupon}</span></td><td>{toman(o.discount)}</td></tr>}
                {o.discount === 0 && o.coupon && <tr><td colSpan={3}>کد <span className="adm-pill wait" dir="ltr">{o.coupon}</span></td><td>ارسال رایگان</td></tr>}
                {o.pointsValue > 0 && <tr><td colSpan={3}>امتیاز باشگاه <span className="adm-pill wait">{fa(o.pointsUsed)} امتیاز</span></td><td>{toman(o.pointsValue)}</td></tr>}
                <tr><td colSpan={3}>ارسال</td><td>{o.shipping ? toman(o.shipping) : "رایگان"}</td></tr>
                <tr className="total"><td colSpan={3}>مبلغ کل</td><td>{toman(o.total)}</td></tr>
              </tbody>
            </table>
          </div>
          <h2 style={{ marginTop: 24 }}>ارسال به</h2>
          <dl className="adm-dl">
            <div><dt>نام</dt><dd>{o.customer.name}</dd></div>
            <div><dt>موبایل</dt><dd dir="ltr">{o.customer.phone}</dd></div>
            <div><dt>استان / شهر</dt><dd>{o.customer.province ? `${o.customer.province} / ` : ""}{o.customer.city}</dd></div>
            <div><dt>روش ارسال</dt><dd>{shipName(o.shippingMethod) ?? "—"}</dd></div>
            <div><dt>کد پستی</dt><dd dir="ltr">{o.customer.postalCode ?? "—"}</dd></div>
            <div className="wide"><dt>آدرس</dt><dd>{o.customer.address}</dd></div>
          </dl>
        </section>
        <div className="adm-stack">
          <section className="adm-card">
            <h2>پرداخت</h2>
            <dl className="adm-dl">
              <div><dt>وضعیت</dt><dd><span className={`adm-pill ${STATUS[o.status][1]}`}>{STATUS[o.status][0]}</span></dd></div>
              <div><dt>درگاه</dt><dd>{GATEWAY[o.provider] ?? o.provider}</dd></div>
              <div><dt>ثبت</dt><dd>{dt(o.createdAt)}</dd></div>
              {o.paidAt && <div><dt>پرداخت</dt><dd>{dt(o.paidAt)}</dd></div>}
              {o.paymentRef && <div className="wide"><dt>کد پیگیری</dt><dd dir="ltr" className="mono">{o.paymentRef}</dd></div>}
              {o.error && <div className="wide"><dt>خطا</dt><dd className="adm-err">{o.error}</dd></div>}
              {o.trackingCode && <div className="wide"><dt>رهگیری ({o.carrier ?? "—"})</dt><dd dir="ltr" className="mono">{o.trackingCode}</dd></div>}
              <div><dt>حساب کاربری</dt><dd>{o.customerId ? `#${o.customerId}` : "مهمان"}</dd></div>
              <div className="wide"><dt>ترب</dt><dd>{o.torobClid ? <span className="mono" dir="ltr">{o.torobClid}</span> : "—"}</dd></div>
            </dl>
          </section>
          {o.status === "paid" && (
            <section className="adm-card">
              <h2>وضعیت سفارش</h2>
              <ActionForm action={updateOrderStatusAction}>
                <input type="hidden" name="id" value={o.id} />
                <div className="adm-flow">
                  {FULFILMENT.map((f) => (
                    <label key={f} className={`adm-flow-step ${f === o.fulfilment ? "current" : ""}`}>
                      <input type="radio" name="fulfilment" value={f} defaultChecked={f === o.fulfilment} />{FULFIL[f]}
                    </label>
                  ))}
                </div>
                <div className="adm-grid2">
                  <label className="adm-field"><span>کد رهگیری مرسوله</span><input name="trackingCode" dir="ltr" defaultValue={o.trackingCode ?? ""} /><FieldError name="trackingCode" /></label>
                  <label className="adm-field"><span>شرکت حمل</span>
                    <select name="carrier" defaultValue={o.carrier ?? "پست پیشتاز"}>{CARRIERS.map((c) => <option key={c}>{c}</option>)}</select>
                  </label>
                </div>
                <label className="adm-field"><span>یادداشت داخلی (اختیاری)</span><input name="note" /></label>
                <label className="adm-check"><input type="checkbox" name="notify" defaultChecked /> اطلاع‌رسانی پیامکی به مشتری</label>
                <Submit>ثبت وضعیت</Submit>
              </ActionForm>
              <form action={cancelOrderAction} style={{ marginTop: 16 }}>
                <input type="hidden" name="id" value={o.id} />
                <ConfirmButton message="سفارش لغو شود؟ اگر از ترب آمده باشد، لغو به ترب گزارش می‌شود. بازگشت وجه را از پنل درگاه انجام دهید.">لغو سفارش</ConfirmButton>
              </form>
            </section>
          )}
          {o.status === "paid" && ["shipped", "processing", "confirmed"].includes(o.fulfilment) && (
            <section className="adm-card">
              <h2>به‌روزرسانی مرسوله</h2>
              <p className="adm-hint">برای مشتری در بخش «اطلاعات مرسوله» نمایش داده می‌شود (مثلاً: «مرسوله در مرکز مبادلات تهران پردازش شد»).</p>
              <ActionForm action={trackingUpdateAction} className="adm-row">
                <input type="hidden" name="id" value={o.id} />
                <input name="note" className="adm-search" style={{ flex: 1 }} placeholder="متن به‌روزرسانی…" />
                <Submit className="adm-btn">ثبت</Submit>
                <FieldError name="note" />
              </ActionForm>
            </section>
          )}
          <section className="adm-card adm-timeline">
            <h2>تاریخچه</h2>
            <OrderEvents events={orderEvents(o.id)} carrier={o.carrier} />
          </section>
        </div>
      </div>
    </Shell>
  );
}
