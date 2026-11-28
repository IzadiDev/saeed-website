import type { Metadata } from "next";
import Link from "next/link";
import { timingSafeEqual } from "node:crypto";
import { db, getOrder } from "@/lib/db";
import { getCoupon } from "@/lib/coupons";
import { orderKey, orderPath } from "@/lib/orderKey";
import { recoverySettings } from "@/lib/recovery";
import { Resume } from "./Resume";

export const metadata: Metadata = { title: "ادامه خرید", robots: { index: false } };

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Link from the abandoned-cart SMS: refills the cart and continues to checkout. */
export default async function ResumeCart(props: { params: Promise<{ id: string }>; searchParams: Promise<{ k?: string }> }) {
  const { id } = await props.params;
  const { k = "" } = await props.searchParams;
  const o = getOrder(id);
  if (!o || !same(k, orderKey(id))) return (
    <main className="page"><div className="empty-state"><h1>این لینک معتبر نیست</h1><Link className="btn btn-gold" href="/#shop">مشاهده محصولات</Link></div></main>
  );
  const later = db().prepare("SELECT id FROM orders WHERE phone = ? AND status = 'paid' AND seq > ? ORDER BY seq DESC LIMIT 1").get(o.customer.phone, o.seq) as { id: string } | undefined;
  if (later) return (
    <main className="page"><div className="empty-state"><h1>خرید شما ثبت شده است 🌿</h1><p className="muted">سفارش بعدی‌تان را با موفقیت پرداخت کرده‌اید.</p><Link className="btn btn-gold" href={orderPath(later.id)}>پیگیری سفارش</Link></div></main>
  );
  if (o.status === "paid") return (
    <main className="page"><div className="empty-state"><h1>این سفارش پرداخت شده است</h1><Link className="btn btn-gold" href={orderPath(o.id)}>پیگیری سفارش</Link></div></main>
  );
  const code = recoverySettings().coupon;
  const c = code ? getCoupon(code) : null;
  return (
    <Resume
      items={o.items.map((l) => ({ id: l.id, qty: l.qty }))}
      prefill={{ name: o.customer.name, phone: o.customer.phone, province: o.customer.province ?? "", city: o.customer.city, address: o.customer.address, postalCode: o.customer.postalCode ?? "" }}
      coupon={c?.active ? c.code : ""}
    />
  );
}
