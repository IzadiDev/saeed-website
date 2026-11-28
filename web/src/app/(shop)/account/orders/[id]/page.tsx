import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CopyCode } from "@/components/CopyCode";
import { Icon } from "@/components/Icons";
import { OrderActions } from "@/components/OrderActions";
import { OrderEvents, OrderProgress, statusLabel, statusTone } from "@/components/OrderTimeline";
import { ProductArt } from "@/components/ProductArt";
import { currentCustomer } from "@/lib/customers";
import { getOrder, orderEvents } from "@/lib/db";
import { fa, toman } from "@/lib/format";
import { lineArt } from "@/lib/lineArt";
import { deliveryEstimate, faDay, trackingUrl } from "@/lib/shipping";
import { reviewableProducts } from "@/lib/reviews";
import { ReviewForm } from "@/components/ReviewForm";

export const metadata: Metadata = { title: "پیگیری سفارش", robots: { index: false } };
const RETURN_DAYS = 7;

const HERO: Record<string, [keyof typeof Icon, string]> = {
  new: ["clock", "سفارش شما ثبت شد و به‌زودی تأیید می‌شود."], confirmed: ["check", "سفارش تأیید شد و در صف آماده‌سازی است."],
  processing: ["box", "سفارش شما با دقت در حال بسته‌بندی است."], shipped: ["truck", "بسته در راه شماست."],
  delivered: ["home", "سفارش به دست شما رسید. امیدواریم لذت ببرید!"], returned: ["undo", "این سفارش مرجوع شده است."],
};

export default async function AccountOrder(props: { params: Promise<{ id: string }> }) {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const o = getOrder((await props.params).id);
  if (!o || !(o.customerId === c.id || (c.verified && o.customer.phone === c.phone))) notFound();
  const events = orderEvents(o.id);
  const checkpoints = events.filter((e) => e.type === "tracking");
  const tone = statusTone(o);
  const [heroIcon, heroText] = o.status === "paid" ? HERO[o.fulfilment]
    : o.status === "cancelled" ? (["x", "این سفارش لغو شده است. در صورت پرداخت، مبلغ به حساب شما بازگشت داده می‌شود."] as const)
      : o.status === "pending" ? (["clock", "پرداخت این سفارش تکمیل نشده است."] as const) : (["x", "پرداخت ناموفق بود."] as const);

  const shippedAt = [...events].reverse().find((e) => e.type === "fulfilment" && e.value === "shipped")?.createdAt;
  const deliveredAt = [...events].reverse().find((e) => e.type === "fulfilment" && e.value === "delivered")?.createdAt;
  const est = o.status === "paid" && ["new", "confirmed", "processing", "shipped"].includes(o.fulfilment) && o.paidAt
    ? deliveryEstimate(shippedAt ?? o.paidAt, o.carrier, o.customer.city) : null;
  const returnDaysLeft = deliveredAt ? Math.ceil(RETURN_DAYS - (Date.now() - Date.parse(deliveredAt)) / 864e5) : 0;
  const track = trackingUrl(o.carrier);

  return (
    <main className="page ord">
      <nav className="crumbs"><Link href="/account">حساب کاربری</Link> / <span>سفارش‌ها</span> / <span dir="ltr">{o.id}</span></nav>

      <section className={`ord-hero tone-${tone}`}>
        <div className="ord-hero-icon">{Icon[heroIcon]}</div>
        <div className="ord-hero-text">
          <span className="ord-chip" dir="ltr">#{o.id}</span>
          <h1>{statusLabel(o)}</h1>
          <p>{heroText}</p>
        </div>
        {est && (
          <div className="ord-eta">
            <small>تحویل تخمینی</small>
            <b>{faDay(est.from)}</b>
            {est.to.getTime() !== est.from.getTime() && <span>تا {faDay(est.to)}</span>}
          </div>
        )}
        {o.request && <div className="ord-request">{Icon.undo} درخواست {o.request === "cancel" ? "لغو" : "مرجوعی"} شما در حال بررسی است</div>}
      </section>

      <OrderProgress order={o} />

      <div className="ord-grid">
        <div className="ord-main">
          {o.status === "paid" && (o.trackingCode || o.fulfilment === "shipped") && (
            <section className="glass-card ord-ship">
              <div className="ord-card-head"><h2>{Icon.truck} اطلاعات مرسوله</h2><span className="ord-carrier">{o.carrier ?? "پست پیشتاز"}</span></div>
              {o.trackingCode ? (
                <>
                  <p className="muted">کد رهگیری ۲۴ رقمی مرسوله:</p>
                  <CopyCode code={o.trackingCode} />
                  {track && <a className="ord-track-link" href={track} target="_blank" rel="noreferrer">پیگیری در سامانه {o.carrier?.startsWith("پست") || !o.carrier ? "رهگیری پست" : o.carrier} ↗<small>کد را کپی و در سامانه وارد کنید</small></a>}
                </>
              ) : <p className="muted">کد رهگیری به‌زودی ثبت می‌شود.</p>}
              {checkpoints.length > 0 && (
                <ul className="checkpoints">
                  {[...checkpoints].reverse().map((e, i) => (
                    <li key={e.id} className={i === 0 ? "latest" : ""}><i />{e.note}<time>{new Date(e.createdAt).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" })}</time></li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="glass-card">
            <div className="ord-card-head"><h2>{Icon.bag} اقلام سفارش</h2><Link href={`/account/orders/${o.id}/invoice`} className="ord-invoice">{Icon.doc} فاکتور</Link></div>
            <div className="ord-items">
              {lineArt(o.items).map(({ line, art }) => (
                <div className="ord-item" key={line.id}>
                  <div className={`ord-thumb ${art.img ? "photo" : ""}`}><ProductArt p={art} /></div>
                  <div><b>{line.name}</b><small>{fa(line.qty)} عدد × {toman(line.unitPrice)}</small></div>
                  <b className="ord-price">{toman(line.unitPrice * line.qty)}</b>
                </div>
              ))}
            </div>
            <div className="ord-sum">
              <div><span>جمع کالاها</span><span>{toman(o.subtotal)}</span></div>
              {o.discount > 0 && <div><span>تخفیف {o.coupon && <bdi dir="ltr">({o.coupon})</bdi>}</span><span>{toman(o.discount)}</span></div>}
              {o.pointsValue > 0 && <div><span>امتیاز باشگاه ({fa(o.pointsUsed)})</span><span>{toman(o.pointsValue)}</span></div>}
              <div><span>هزینه ارسال</span><span>{o.shipping ? toman(o.shipping) : "رایگان"}</span></div>
              <div className="total"><span>مبلغ پرداخت‌شده</span><b>{toman(o.total)}</b></div>
            </div>
          </section>

          {(() => {
            const can = new Set(reviewableProducts(c.id, c.verified ? c.phone : null).filter((x) => x.orderId === o.id).map((x) => x.productId));
            const items = lineArt(o.items).filter(({ line }) => line.productId && can.has(line.productId));
            return items.length > 0 && (
              <section className="glass-card rv-ask" id="reviews">
                <h2>★ نظر شما درباره این محصولات</h2>
                <p className="muted">تجربه‌ی شما به خریداران دیگر کمک می‌کند. نظرها پس از بررسی با نشان «خریدار» منتشر می‌شوند.</p>
                {items.map(({ line, art }) => <ReviewForm key={line.id} productId={line.productId!} name={line.name} art={art} />)}
              </section>
            );
          })()}
          <OrderActions id={o.id}
            canCancel={o.status === "paid" && ["new", "confirmed", "processing"].includes(o.fulfilment) && !o.request}
            canConfirm={o.status === "paid" && o.fulfilment === "shipped"}
            canReturn={o.status === "paid" && o.fulfilment === "delivered" && !o.request && returnDaysLeft > 0}
            returnDaysLeft={returnDaysLeft} />
        </div>

        <aside className="ord-side">
          <section className="glass-card">
            <h2>{Icon.pin} ارسال به</h2>
            <p className="ord-addr"><b>{o.customer.name}</b><span dir="ltr">{o.customer.phone}</span>{o.customer.province && o.customer.province !== o.customer.city ? `${o.customer.province}، ` : ""}{o.customer.city}، {o.customer.address}{o.customer.postalCode && <span>کد پستی: <span dir="ltr">{o.customer.postalCode}</span></span>}</p>
          </section>
          <section className="glass-card">
            <h2>{Icon.clock} تاریخچه</h2>
            <OrderEvents events={events} carrier={o.carrier} customer />
          </section>
        </aside>
      </div>
    </main>
  );
}
