import "server-only";
import { randomBytes } from "node:crypto";
import { db, getSetting, setSetting, type Order } from "./db";

/* Customer club: points + invite-a-friend.
   - Points are earned on every order (rate fixed when the order is placed) and
     become spendable `holdDays` (default 7) after delivery — once the return
     window has closed; returned orders earn nothing.
   - Spent points count while the order is paid, or still at the gateway (30 min);
     failed / cancelled / abandoned payments give them back automatically.
   - Referral bonuses are granted once, when the invited friend's first order is
     delivered, and also wait `holdDays`; returning that order cancels them. */

export interface LoyaltySettings {
  enabled: boolean;
  /** Toman spent per 1 point earned */
  earnPer: number;
  /** Toman value of 1 point when spending */
  pointValue: number;
  /** minimum balance before points can be spent */
  minRedeem: number;
  /** max share of the items total payable with points (%) */
  maxPercent: number;
  referrerBonus: number;
  refereeBonus: number;
  /** days after delivery before earned points / invite bonuses can be spent (= return window) */
  holdDays: number;
}
export const DEFAULT_LOYALTY: LoyaltySettings = { enabled: true, earnPer: 10_000, pointValue: 100, minRedeem: 100, maxPercent: 30, referrerBonus: 500, refereeBonus: 300, holdDays: 7 };
export const loyaltySettings = (): LoyaltySettings => ({ ...DEFAULT_LOYALTY, ...getSetting<Partial<LoyaltySettings>>("loyalty", {}) });
export const saveLoyaltySettings = (s: LoyaltySettings) => setSetting("loyalty", s);

type Row = Record<string, string | number | null>;
const holdSince = () => new Date(Date.now() - 30 * 60_000).toISOString();
const mine = "(customer_id = ? OR (? IS NOT NULL AND phone = ?))";

export function pointsFor(amountToman: number, s = loyaltySettings()) {
  return s.enabled ? Math.floor(Math.max(0, amountToman) / s.earnPer) : 0;
}

/** When each order was (last) marked delivered. */
const DELIVERED_AT = "(SELECT MAX(e.created_at) FROM order_events e WHERE e.order_id = orders.id AND e.type = 'fulfilment' AND e.value = 'delivered')";
const cutoff = (s = loyaltySettings()) => new Date(Date.now() - s.holdDays * 864e5).toISOString();

export interface Balance { available: number; pending: number; earnedTotal: number; spentTotal: number; bonus: number }
export function balance(customerId: number, verifiedPhone: string | null): Balance {
  const d = db(), p = verifiedPhone, cut = cutoff(), now = new Date().toISOString();
  const q = (sql: string, ...extra: (string | number)[]) => Number((d.prepare(sql).get(customerId, p, p, ...extra) as Row).n ?? 0);
  const ready = `status = 'paid' AND fulfilment = 'delivered' AND ${DELIVERED_AT} <= ?`;
  const earnedTotal = q(`SELECT SUM(points_earned) AS n FROM orders WHERE ${mine} AND ${ready}`, cut);
  const pendingOrders = q(`SELECT SUM(points_earned) AS n FROM orders WHERE ${mine} AND status = 'paid' AND fulfilment != 'returned' AND NOT (${ready})`, cut);
  const spentTotal = q(`SELECT SUM(points_used) AS n FROM orders WHERE ${mine} AND (status = 'paid' OR (status = 'pending' AND created_at > ?))`, holdSince());
  const bonus = Number((d.prepare("SELECT SUM(delta) AS n FROM points_ledger WHERE customer_id = ? AND (available_at IS NULL OR available_at <= ?)").get(customerId, now) as Row).n ?? 0);
  const pendingBonus = Number((d.prepare("SELECT SUM(delta) AS n FROM points_ledger WHERE customer_id = ? AND available_at > ?").get(customerId, now) as Row).n ?? 0);
  return { available: Math.max(0, earnedTotal + bonus - spentTotal), pending: pendingOrders + pendingBonus, earnedTotal, spentTotal, bonus };
}

export interface HistoryItem { at: string; delta: number; label: string; orderId?: string; pending?: boolean; /** when pending points become spendable */ until?: string }
export function history(customerId: number, verifiedPhone: string | null): HistoryItem[] {
  const d = db(), p = verifiedPhone;
  const s = loyaltySettings(), now = Date.now();
  const orders = d.prepare(`SELECT id, created_at, status, fulfilment, points_used, points_earned, ${DELIVERED_AT} AS delivered_at FROM orders WHERE ${mine} AND (points_used > 0 OR points_earned > 0) AND status IN ('paid','pending') ORDER BY seq DESC LIMIT 50`)
    .all(customerId, p, p) as Row[];
  const out: HistoryItem[] = [];
  for (const o of orders) {
    if (o.status === "pending" && String(o.created_at) < holdSince()) continue;
    if (Number(o.points_used)) out.push({ at: String(o.created_at), delta: -Number(o.points_used), label: "خرج در سفارش", orderId: String(o.id) });
    if (Number(o.points_earned) && o.status === "paid" && o.fulfilment !== "returned") {
      const until = o.delivered_at ? new Date(Date.parse(String(o.delivered_at)) + s.holdDays * 864e5).toISOString() : undefined;
      const ready = !!until && Date.parse(until) <= now;
      out.push({ at: String(o.created_at), delta: Number(o.points_earned), orderId: String(o.id), pending: !ready, until: ready ? undefined : until,
        label: ready ? "خرید" : until ? "خرید (پایان مهلت مرجوعی)" : "خرید (پس از تحویل سفارش)" });
    }
  }
  const LABEL: Record<string, string> = { referral: "هدیه دعوت دوست", referred: "هدیه عضویت با دعوت", manual: "اصلاح توسط فروشگاه" };
  for (const l of d.prepare("SELECT * FROM points_ledger WHERE customer_id = ? ORDER BY id DESC LIMIT 50").all(customerId) as Row[]) {
    const wait = l.available_at && Date.parse(String(l.available_at)) > now ? String(l.available_at) : undefined;
    out.push({ at: String(l.created_at), delta: Number(l.delta), pending: !!wait, until: wait, label: l.reason === "manual" && l.ref ? `${LABEL.manual}: ${String(l.ref).replace(/#\d+$/, "")}` : LABEL[String(l.reason)] ?? String(l.reason) });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50);
}

/** How many points this cart may use, and their Toman value. */
export function redeemable(bal: number, itemsAfterCoupon: number, s = loyaltySettings()): { points: number; value: number } {
  if (!s.enabled || bal < s.minRedeem) return { points: 0, value: 0 };
  const capToman = Math.floor((itemsAfterCoupon * s.maxPercent) / 100);
  const points = Math.max(0, Math.min(bal, Math.floor(capToman / s.pointValue)));
  return { points, value: points * s.pointValue };
}

/* ---------------- referrals ---------------- */
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function referralCode(customerId: number): string {
  const r = db().prepare("SELECT referral_code FROM customers WHERE id = ?").get(customerId) as Row | undefined;
  if (r?.referral_code) return String(r.referral_code);
  for (;;) {
    const code = Array.from(randomBytes(6), (b) => ALPHA[b % ALPHA.length]).join("");
    try { db().prepare("UPDATE customers SET referral_code = ? WHERE id = ?").run(code, customerId); return code; } catch { /* clash → retry */ }
  }
}
export function referrerByCode(code: string): number | null {
  const r = db().prepare("SELECT id FROM customers WHERE referral_code = ?").get(code.toUpperCase().slice(0, 12)) as Row | undefined;
  return r ? Number(r.id) : null;
}
/** Link a new account to whoever invited it (only for phones that never ordered before). */
export function attachReferrer(customerId: number, phone: string, code: string | undefined) {
  if (!code) return;
  const by = referrerByCode(code);
  if (!by || by === customerId) return;
  const prior = Number((db().prepare("SELECT COUNT(*) AS n FROM orders WHERE phone = ? AND status = 'paid'").get(phone) as Row).n);
  if (prior > 0) return;
  db().prepare("UPDATE customers SET referred_by = ? WHERE id = ? AND referred_by IS NULL").run(by, customerId);
}

/** Call when an order is marked delivered: grants referral bonuses on the friend's first delivered order. */
export function onDelivered(o: Order) {
  const s = loyaltySettings();
  if (!s.enabled) return;
  const c = (o.customerId
    ? db().prepare("SELECT id, referred_by, phone FROM customers WHERE id = ?").get(o.customerId)
    : db().prepare("SELECT id, referred_by, phone FROM customers WHERE phone = ? AND phone_verified_at IS NOT NULL").get(o.customer.phone)) as Row | undefined;
  if (!c?.referred_by) return;
  const ins = db().prepare("INSERT OR IGNORE INTO points_ledger (customer_id, delta, reason, ref, created_at, available_at) VALUES (?, ?, ?, ?, ?, ?)");
  const t = new Date().toISOString(), at = new Date(Date.now() + s.holdDays * 864e5).toISOString();
  ins.run(Number(c.referred_by), s.referrerBonus, "referral", String(c.id), t, at);
  ins.run(Number(c.id), s.refereeBonus, "referred", String(c.referred_by), t, at);
}

export function referralStats(customerId: number) {
  const rows = db().prepare("SELECT id FROM customers WHERE referred_by = ?").all(customerId) as Row[];
  const rewarded = Number((db().prepare("SELECT COUNT(*) AS n FROM points_ledger WHERE customer_id = ? AND reason = 'referral'").get(customerId) as Row).n);
  return { joined: rows.length, rewarded };
}

export function adjustPoints(customerId: number, delta: number, note: string) {
  db().prepare("INSERT INTO points_ledger (customer_id, delta, reason, ref, created_at) VALUES (?, ?, 'manual', ?, ?)")
    .run(customerId, delta, `${note.slice(0, 80)}#${Date.now()}`, new Date().toISOString());
}

/** Admin overview. */
export function loyaltyOverview() {
  const d = db();
  const n = (sql: string) => Number((d.prepare(sql).get() as Row).n ?? 0);
  return {
    earned: n("SELECT SUM(points_earned) AS n FROM orders WHERE status = 'paid' AND fulfilment = 'delivered'"),
    holdDays: loyaltySettings().holdDays,
    spent: n("SELECT SUM(points_used) AS n FROM orders WHERE status = 'paid'"),
    spentToman: n("SELECT SUM(points_value) AS n FROM orders WHERE status = 'paid'"),
    bonus: n("SELECT SUM(delta) AS n FROM points_ledger"),
    referred: n("SELECT COUNT(*) AS n FROM customers WHERE referred_by IS NOT NULL"),
    referralsRewarded: n("SELECT COUNT(*) AS n FROM points_ledger WHERE reason = 'referral'"),
    topReferrers: d.prepare("SELECT c.name, c.phone, COUNT(*) AS n FROM points_ledger l JOIN customers c ON c.id = l.customer_id WHERE l.reason = 'referral' GROUP BY l.customer_id ORDER BY n DESC LIMIT 5").all() as { name: string; phone: string; n: number }[],
  };
}
