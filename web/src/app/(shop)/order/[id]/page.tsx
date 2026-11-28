import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { ClearCartOnPaid } from "@/components/Checkout";
import { getOrder } from "@/lib/db";
import { fa, toman } from "@/lib/format";
import { orderKey } from "@/lib/orderKey";
import { allProviders } from "@/lib/payments";

export const metadata: Metadata = { title: "وضعیت سفارش", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ k?: string }> };

export default async function OrderPage(props: Props) {
  const { id } = await props.params;
  const { k = "" } = await props.searchParams;
  const order = getOrder(id);
  const expected = Buffer.from(orderKey(id)), given = Buffer.from(k);
  if (!order || given.length !== expected.length || !timingSafeEqual(given, expected)) notFound();
  const gateway = allProviders().find((p) => p.id === order.provider)?.label ?? order.provider;

  const status = {
    paid: { icon: "✓", cls: "ok", title: "پرداخت موفق بود", text: "سفارش شما ثبت شد و به‌زودی ارسال می‌شود. جزئیات را برای پیگیری نگه دارید." },
    pending: { icon: "…", cls: "wait", title: "در انتظار پرداخت", text: "پرداخت هنوز تأیید نشده است." },
    failed: { icon: "✕", cls: "bad", title: "پرداخت انجام نشد", text: "مبلغی از حساب شما کسر نشده است؛ در صورت کسر، طی ۷۲ ساعت بازمی‌گردد." },
    cancelled: { icon: "✕", cls: "bad", title: "سفارش لغو شد", text: "این سفارش لغو شده است." },
  }[order.status];

  return (
    <main className="page">
      {order.status === "paid" && <ClearCartOnPaid />}
      <section className="order-box">
        <div className={`order-icon ${status.cls}`}>{status.icon}</div>
        <h1>{status.title}</h1>
        <p className="muted">{status.text}</p>
        {order.status === "failed" && order.error && <p className="co-error">{order.error}</p>}
        <dl className="order-dl">
          <div><dt>شماره سفارش</dt><dd dir="ltr">{order.id}</dd></div>
          <div><dt>روش پرداخت</dt><dd>{gateway}</dd></div>
          {order.paymentRef && <div><dt>کد پیگیری</dt><dd dir="ltr">{order.paymentRef}</dd></div>}
          <div><dt>مبلغ</dt><dd>{toman(order.total)}</dd></div>
        </dl>
        <div className="order-items">
          {order.items.map((l) => <div key={l.id}><span>{l.name} × {fa(l.qty)}</span><span>{toman(l.unitPrice * l.qty)}</span></div>)}
          {order.discount > 0 && <div><span>تخفیف {order.coupon && <bdi dir="ltr">({order.coupon})</bdi>}</span><span>{toman(order.discount)}</span></div>}
          {order.pointsValue > 0 && <div><span>امتیاز باشگاه ({fa(order.pointsUsed)})</span><span>{toman(order.pointsValue)}</span></div>}
          <div><span>ارسال</span><span>{order.shipping ? toman(order.shipping) : "رایگان"}</span></div>
        </div>
        <div className="order-actions">
          {order.status === "failed" ? <Link className="btn btn-gold" href="/checkout">تلاش دوباره</Link> : <Link className="btn btn-gold" href="/">بازگشت به فروشگاه</Link>}
        </div>
      </section>
    </main>
  );
}
