import { ipFrom } from "@/lib/ip";
import { cookies, headers } from "next/headers";
import { createOrder, expirePendingPayments, heldUnits, markFailed, orderUnits, PAYMENT_HOLD_MS, setPaymentToken } from "@/lib/db";
import { getProducts } from "@/lib/products";
import { currentCustomer, updateProfile } from "@/lib/customers";
import { getProvider } from "@/lib/payments";
import { priceLine, type PricedLine } from "@/lib/pricing";
import { PROVINCES, quoteAll } from "@/lib/shippingMethods";
import { shippingSettings } from "@/lib/shippingSettings";
import { abs } from "@/lib/site";
import { withCheckoutLock } from "@/lib/lock";
import { db } from "@/lib/db";
import { applyCoupon, type CouponResult } from "@/lib/coupons";
import { balance, pointsFor, redeemable } from "@/lib/loyalty";
import { TOROB_CLID_COOKIE } from "@/lib/torob/clid";

export const dynamic = "force-dynamic";

type Body = {
  items?: { id?: unknown; qty?: unknown }[];
  customer?: { name?: unknown; phone?: unknown; province?: unknown; city?: unknown; address?: unknown; postalCode?: unknown };
  shipping?: unknown;
  provider?: unknown;
  coupon?: unknown;
  usePoints?: unknown;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const faToEn = (s: string) => s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

export async function POST(req: Request) {
  let body: Body;
  try { body = await req.json(); } catch { return Response.json({ error: "درخواست نامعتبر است" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "درخواست نامعتبر است" }, { status: 400 });

  // anti-hoarding: unpaid checkouts hold stock for 30 min, so cap how many one visitor can open
  const h = await headers();
  const ip = ipFrom(h);
  if (tooManyCheckouts(ip)) return Response.json({ error: "تعداد درخواست‌ها زیاد است؛ چند دقیقه دیگر دوباره امتحان کنید" }, { status: 429 });

  // checks + reservation run one request at a time (see src/lib/lock.ts)
  const reserved = await withCheckoutLock(() => reserve(body));
  if (reserved instanceof Response) return reserved;
  const { order, provider } = reserved;
  try {
    const { redirectUrl, token } = await provider.start(order, abs(`/api/payment/${provider.id}/callback?order=${order.id}`));
    setPaymentToken(order.id, token);
    return Response.json({ orderId: order.id, redirectUrl });
  } catch (e) {
    console.error(`[checkout] ${provider.id} start failed for ${order.id}:`, e);
    markFailed(order.id, (e as Error).message);
    return Response.json({ error: `اتصال به ${provider.label} برقرار نشد. لطفاً روش دیگری را امتحان کنید.` }, { status: 502 });
  }
}

/** Validate the cart, customer, discounts and stock, then create the pending order. */
async function reserve(body: Body) {
  // ---- housekeeping first: a pending order whose payment window closed can no longer
  //      be paid, so close it instead of counting its stock hold (and its "stale" badge) forever
  expirePendingPayments();
  // ---- cart: re-price everything server-side
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) return Response.json({ error: "سبد خرید خالی است" }, { status: 400 });
  const lines: PricedLine[] = [];
  for (const it of body.items) {
    const r = priceLine(String(it.id), Number(it.qty));
    if ("error" in r) return Response.json({ error: r.error }, { status: 400 });
    lines.push(r);
  }
  // ---- stock: counted products must have enough units (minus those held by people paying right now)
  {
    const held = heldUnits();
    const byId = new Map(getProducts().map((p) => [p.id, p]));
    for (const [pid, need] of orderUnits(lines)) {
      const p = byId.get(pid);
      if (p?.stock == null) continue;
      const left = Math.max(0, p.stock - (held.get(pid) ?? 0));
      if (need > left) return Response.json({ error: left > 0 ? `از «${p.name}» فقط ${left.toLocaleString("fa-IR")} عدد موجود است` : `«${p.name}» همین الان تمام شد` }, { status: 409 });
    }
  }
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  // ---- customer
  const c = body.customer ?? {};
  const phone = faToEn(str(c.phone, 20)).replace(/[\s-]/g, "").replace(/^\+98/, "0").replace(/^0098/, "0");
  const customer = { name: str(c.name, 80), phone, province: str(c.province, 40), city: str(c.city, 60), address: str(c.address, 400), postalCode: faToEn(str(c.postalCode, 10)) || null };
  const errors: Record<string, string> = {};
  if (customer.name.length < 3) errors.name = "نام و نام خانوادگی را وارد کنید";
  if (!/^09\d{9}$/.test(phone)) errors.phone = "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود";
  if (!(PROVINCES as readonly string[]).includes(customer.province)) errors.province = "استان را انتخاب کنید";
  if (customer.city.length < 2) errors.city = "شهر را وارد کنید";
  if (customer.address.length < 10) errors.address = "آدرس کامل را وارد کنید";
  if (customer.postalCode && !/^\d{10}$/.test(customer.postalCode)) errors.postalCode = "کد پستی ۱۰ رقمی است";
  if (Object.keys(errors).length) return Response.json({ error: "لطفاً اطلاعات را بررسی کنید", fields: errors }, { status: 400 });
  if (pendingFor(phone) >= 3) return Response.json({ error: "چند سفارش پرداخت‌نشده دارید؛ آن‌ها را پرداخت کنید یا ۳۰ دقیقه دیگر دوباره امتحان کنید" }, { status: 429 });

  // ---- discount code (re-validated here with the buyer's phone/account)
  const account = await currentCustomer();
  let coupon: CouponResult | null = null;
  const code = str(body.coupon, 40);
  if (code) {
    const c = applyCoupon(code, subtotal, { phone, customerId: account?.id ?? null });
    if ("error" in c) return Response.json({ error: c.error, fields: { coupon: c.error } }, { status: 400 });
    coupon = c;
  }
  const discount = coupon?.discount ?? 0;
  // ---- club points (verified accounts only; amount recomputed here, never trusted from the browser)
  let pointsUsed = 0, pointsValue = 0;
  if (body.usePoints === true && account?.verified) {
    const r = redeemable(balance(account.id, account.phone).available, subtotal - discount);
    pointsUsed = r.points; pointsValue = r.value;
  }
  // ---- shipping method (price depends on destination; recomputed here)
  const ship = quoteAll(shippingSettings(), customer, subtotal, !!coupon?.freeShipping).find((q) => q.id === str(body.shipping, 30));
  if (!ship) return Response.json({ error: "روش ارسال را انتخاب کنید", fields: { shipping: "این روش برای آدرس شما در دسترس نیست" } }, { status: 400 });
  const shipping = ship.price;
  const total = subtotal - discount - pointsValue + shipping;
  const pointsEarned = pointsFor(subtotal - discount - pointsValue);

  // ---- gateway
  const provider = getProvider(String(body.provider));
  if (!provider) return Response.json({ error: "روش پرداخت در دسترس نیست" }, { status: 400 });
  if (provider.eligible) {
    try {
      const e = await provider.eligible(total);
      if (!e.eligible) return Response.json({ error: e.title || "این مبلغ شامل خرید اقساطی نمی‌شود" }, { status: 400 });
    } catch {
      return Response.json({ error: `${provider.label} در حال حاضر در دسترس نیست` }, { status: 502 });
    }
  }

  const torobClid = (await cookies()).get(TOROB_CLID_COOKIE)?.value ?? null;
  // first purchase while logged in → remember the address for next time
  if (account && !account.address?.address) updateProfile(account.id, { address: { province: customer.province, city: customer.city, address: customer.address, postalCode: customer.postalCode ?? "" } });
  const order = createOrder({ provider: provider.id, customer, items: lines, subtotal, shipping, total, torobClid, customerId: account?.id ?? null, discount, coupon: coupon?.code ?? null, pointsUsed, pointsValue, pointsEarned, shippingMethod: ship.id, carrier: ship.carrier });
  return { order, provider };
}

/* ---- anti-hoarding limits ---- */
const pendingFor = (phone: string) =>
  Number((db().prepare("SELECT COUNT(*) AS n FROM orders WHERE phone = ? AND status = 'pending' AND created_at > ?").get(phone, new Date(Date.now() - PAYMENT_HOLD_MS).toISOString()) as { n: number }).n);
const hits = new Map<string, number[]>();
function tooManyCheckouts(ip: string): boolean {
  const now = Date.now(), list = (hits.get(ip) ?? []).filter((t) => t > now - 10 * 60_000);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) for (const k of hits.keys()) { hits.delete(k); if (hits.size < 4000) break; }
  return list.length > 10;
}
