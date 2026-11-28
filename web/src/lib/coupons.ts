import "server-only";
import { db } from "./db";

/* Discount codes. Kinds:
     percent  → value % off the items (optionally capped by maxDiscount)
     fixed    → value Toman off the items
     shipping → free shipping
   Usage counts paid orders plus orders still waiting at the gateway (30 min),
   so a limited code can't be oversold by people paying at the same time. */

export type CouponKind = "percent" | "fixed" | "shipping";
export interface Coupon {
  code: string; kind: CouponKind; value: number; minTotal: number; maxDiscount: number | null;
  startsAt: string | null; endsAt: string | null; usageLimit: number | null;
  oncePerCustomer: boolean; firstOrderOnly: boolean; active: boolean; note: string; createdAt: string;
}
type Row = Record<string, string | number | null>;
const toCoupon = (r: Row): Coupon => ({
  code: String(r.code), kind: r.kind as CouponKind, value: Number(r.value), minTotal: Number(r.min_total),
  maxDiscount: r.max_discount == null ? null : Number(r.max_discount),
  startsAt: (r.starts_at as string) ?? null, endsAt: (r.ends_at as string) ?? null,
  usageLimit: r.usage_limit == null ? null : Number(r.usage_limit),
  oncePerCustomer: !!r.once_per_customer, firstOrderOnly: !!r.first_order_only, active: !!r.active,
  note: String(r.note ?? ""), createdAt: String(r.created_at),
});

export const normCode = (c: string) =>
  c.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/\s+/g, "").toUpperCase().slice(0, 30);

const HOLD = "(status = 'paid' OR (status = 'pending' AND created_at > ?))";
const holdSince = () => new Date(Date.now() - 30 * 60_000).toISOString();

export function couponUses(code: string): number {
  return Number((db().prepare(`SELECT COUNT(*) AS n FROM orders WHERE coupon = ? AND ${HOLD}`).get(code, holdSince()) as Row).n);
}

export function listCoupons(): (Coupon & { used: number; revenue: number; discountGiven: number })[] {
  const rows = db().prepare("SELECT * FROM coupons ORDER BY created_at DESC").all() as Row[];
  const stats = new Map((db().prepare("SELECT coupon, COUNT(*) AS n, SUM(total) AS rev, SUM(discount) AS disc FROM orders WHERE status = 'paid' AND coupon IS NOT NULL GROUP BY coupon").all() as Row[])
    .map((r) => [String(r.coupon), r]));
  return rows.map(toCoupon).map((c) => {
    const s = stats.get(c.code);
    return { ...c, used: Number(s?.n ?? 0), revenue: Number(s?.rev ?? 0), discountGiven: Number(s?.disc ?? 0) };
  });
}
export function getCoupon(code: string): Coupon | null {
  const r = db().prepare("SELECT * FROM coupons WHERE code = ?").get(normCode(code)) as Row | undefined;
  return r ? toCoupon(r) : null;
}
export function saveCoupon(c: Omit<Coupon, "createdAt">, originalCode: string | null) {
  const d = db();
  if (originalCode && originalCode !== c.code) d.prepare("DELETE FROM coupons WHERE code = ?").run(originalCode);
  d.prepare(`INSERT INTO coupons (code, kind, value, min_total, max_discount, starts_at, ends_at, usage_limit, once_per_customer, first_order_only, active, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET kind = excluded.kind, value = excluded.value, min_total = excluded.min_total, max_discount = excluded.max_discount,
      starts_at = excluded.starts_at, ends_at = excluded.ends_at, usage_limit = excluded.usage_limit, once_per_customer = excluded.once_per_customer,
      first_order_only = excluded.first_order_only, active = excluded.active, note = excluded.note`)
    .run(c.code, c.kind, c.value, c.minTotal, c.maxDiscount, c.startsAt, c.endsAt, c.usageLimit, c.oncePerCustomer ? 1 : 0, c.firstOrderOnly ? 1 : 0, c.active ? 1 : 0, c.note, new Date().toISOString());
}
export const deleteCoupon = (code: string) => db().prepare("DELETE FROM coupons WHERE code = ?").run(code);
export const setCouponActive = (code: string, on: boolean) => db().prepare("UPDATE coupons SET active = ? WHERE code = ?").run(on ? 1 : 0, code);

const faNum = (n: number) => n.toLocaleString("fa-IR");

export interface CouponResult { code: string; discount: number; freeShipping: boolean; label: string }

/**
 * Validate a code for a cart. `phone`/`customerId` are optional at preview time;
 * the checkout always passes them so per-customer rules are enforced there.
 */
export function applyCoupon(raw: string, subtotal: number, who: { phone?: string; customerId?: number | null } = {}): CouponResult | { error: string } {
  const code = normCode(raw);
  if (!code) return { error: "کد تخفیف را وارد کنید" };
  const c = getCoupon(code);
  const now = new Date().toISOString();
  if (!c || !c.active) return { error: "این کد تخفیف معتبر نیست" };
  if (c.startsAt && now < c.startsAt) return { error: "این کد تخفیف هنوز فعال نشده است" };
  if (c.endsAt && now > c.endsAt) return { error: "مهلت استفاده از این کد تمام شده است" };
  if (subtotal < c.minTotal) return { error: `این کد برای خریدهای بالای ${faNum(c.minTotal)} تومان است` };
  if (c.usageLimit != null && couponUses(code) >= c.usageLimit) return { error: "ظرفیت این کد تخفیف تکمیل شده است" };

  const phone = who.phone && /^09\d{9}$/.test(who.phone) ? who.phone : null;
  const byCustomer = (extra: string, ...args: (string | number)[]) => {
    const conds = [phone ? "phone = ?" : null, who.customerId ? "customer_id = ?" : null].filter(Boolean).join(" OR ");
    if (!conds) return 0;
    const params = [...(phone ? [phone] : []), ...(who.customerId ? [who.customerId] : [])];
    return Number((db().prepare(`SELECT COUNT(*) AS n FROM orders WHERE (${conds}) AND ${extra}`).get(...params, ...args) as Row).n);
  };
  if (c.firstOrderOnly && byCustomer("status = 'paid'") > 0) return { error: "این کد فقط برای اولین خرید است" };
  if (c.oncePerCustomer && byCustomer(`coupon = ? AND ${HOLD}`, code, holdSince()) > 0) return { error: "شما قبلاً از این کد استفاده کرده‌اید" };

  if (c.kind === "shipping") return { code, discount: 0, freeShipping: true, label: "ارسال رایگان" };
  let discount = c.kind === "percent" ? Math.floor((subtotal * c.value) / 100 / 1000) * 1000 : c.value;
  if (c.maxDiscount != null) discount = Math.min(discount, c.maxDiscount);
  discount = Math.max(0, Math.min(discount, subtotal - 1000)); // never a free or negative order
  return { code, discount, freeShipping: false, label: c.kind === "percent" ? `${faNum(c.value)}٪ تخفیف` : "تخفیف" };
}

/* Light brute-force guard for the public preview endpoint. */
const tries = new Map<string, { n: number; at: number }>();
export function couponThrottled(ip: string): boolean {
  const t = Date.now(), r = tries.get(ip);
  if (!r || t - r.at > 10 * 60_000) { tries.set(ip, { n: 1, at: t }); return false; }
  r.n += 1;
  return r.n > 30;
}
