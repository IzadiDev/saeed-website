import "server-only";
import { addEvent, db, getOrder, getSetting, PAYMENT_HOLD_MS, setSetting, type Order } from "./db";
import { orderKey } from "./orderKey";
import { sendCartSms, smsReady } from "./sms";
import { SITE_URL } from "./site";

/* Abandoned-cart recovery: a buyer reached the gateway but didn't pay
   (order still "pending" or "failed"). After `delayMin` we text them a link
   that refills their cart (optionally with a discount code). Rules:
   - at most one reminder per phone every 7 days, and only for their latest attempt
   - never if they have paid since
   - only 09:00–21:00 Tehran time; attempts older than 24h are dropped */

export interface RecoverySettings { enabled: boolean; delayMin: number; coupon: string }
export const recoverySettings = (): RecoverySettings => ({ enabled: true, delayMin: 60, coupon: "", ...getSetting<Partial<RecoverySettings>>("recovery", {}) });
export const saveRecoverySettings = (s: RecoverySettings) => setSetting("recovery", s);

type Row = Record<string, string | number | null>;
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
const H = 3_600_000;

export function tehranHour(d = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hour: "numeric", hourCycle: "h23" }).format(d));
}
export const inSendingHours = (d = new Date()) => { const h = tehranHour(d); return h >= 9 && h < 21; };

/** Signed link that refills the cart: /r/<order>?k=<hmac> */
export const resumePath = (id: string) => `/r/${id}?k=${orderKey(id)}`;

/** Orders that should get a reminder now. */
export function dueReminders(s = recoverySettings()): Order[] {
  const rows = db().prepare(`
    SELECT o.id FROM orders o
    WHERE o.status IN ('pending','failed') AND o.reminded_at IS NULL
      AND o.created_at < ? AND o.created_at > ?
      -- they paid (or tried again) later → skip; only their latest attempt counts
      AND NOT EXISTS (SELECT 1 FROM orders x WHERE x.phone = o.phone AND x.seq > o.seq)
      AND NOT EXISTS (SELECT 1 FROM orders x WHERE x.phone = o.phone AND x.status = 'paid' AND x.created_at > ?)
      -- one reminder per phone per week
      AND NOT EXISTS (SELECT 1 FROM orders x WHERE x.phone = o.phone AND x.reminded_at > ?)
    ORDER BY o.seq LIMIT 50`).all(iso(s.delayMin * 60_000), iso(24 * H), iso(24 * H), iso(7 * 24 * H)) as Row[];
  return rows.map((r) => getOrder(String(r.id))!).filter(Boolean);
}

export async function sendReminder(o: Order, actor = "system", note = "پیامک یادآوری سبد خرید"): Promise<string | null> {
  if (!smsReady("cart")) return "قالب پیامک یادآوری سبد تنظیم نشده است";
  const link = `${SITE_URL.replace(/\/$/, "")}${resumePath(o.id)}`;
  try { await sendCartSms(o.customer.phone, o.customer.name.split(/\s+/)[0] ?? "", link); }
  catch (e) { return `ارسال ناموفق: ${(e as Error).message}`; }
  db().prepare("UPDATE orders SET reminded_at = ? WHERE id = ?").run(new Date().toISOString(), o.id);
  addEvent(o.id, "reminder", null, note, actor);
  return null;
}

let running = false;
/** Called every few minutes by the timer in src/instrumentation.ts. */
export async function sweepAbandoned(): Promise<number> {
  const s = recoverySettings();
  if (running || !s.enabled || !smsReady("cart") || !inSendingHours()) return 0;
  running = true;
  let n = 0;
  try { for (const o of dueReminders(s)) if (!(await sendReminder(o))) n++; }
  finally { running = false; }
  return n;
}

/** How long before the payment window shuts a shopper is nudged: long enough to pay, short enough to be about this order. */
export const REMIND_AHEAD_MS = 8 * 60_000;

/** Pending orders inside the last stretch of their payment window — the ones whose cart still exists. */
export function endingSoon(): Order[] {
  const rows = db().prepare(`
    SELECT o.id FROM orders o
    WHERE o.status = 'pending' AND o.reminded_at IS NULL
      -- inside the final REMIND_AHEAD_MS of the same window the sweep will close
      AND o.created_at <= ? AND o.created_at > ?
      AND NOT EXISTS (SELECT 1 FROM orders x WHERE x.phone = o.phone AND x.seq > o.seq)
      AND NOT EXISTS (SELECT 1 FROM orders x WHERE x.phone = o.phone AND x.status = 'paid' AND x.created_at > ?)
      AND NOT EXISTS (SELECT 1 FROM orders x WHERE x.phone = o.phone AND x.reminded_at > ?)
    ORDER BY o.seq LIMIT 50`)
    .all(iso(PAYMENT_HOLD_MS - REMIND_AHEAD_MS), iso(PAYMENT_HOLD_MS), iso(24 * H), iso(7 * 24 * H)) as Row[];
  return rows.map((r) => getOrder(String(r.id))!).filter(Boolean);
}

/* Not gated by inSendingHours: this is about an order the shopper placed minutes ago
   and can still pay, not a marketing blast — skipping it would just lose the sale. */
export async function sweepEndingSoon(): Promise<number> {
  const s = recoverySettings();
  if (running || !s.enabled || !smsReady("cart")) return 0;
  running = true;
  let n = 0;
  try { for (const o of endingSoon()) if (!(await sendReminder(o, "system", "یادآوری پیش از پایان مهلت پرداخت"))) n++; }
  finally { running = false; }
  return n;
}

/** Reminded orders and whether the same phone paid within 3 days afterwards. */
export function recoveryReport(days = 30) {
  const rows = db().prepare(`
    SELECT o.id, o.reminded_at,
      (SELECT x.id FROM orders x WHERE x.phone = o.phone AND x.status = 'paid' AND x.created_at > o.reminded_at
         AND x.created_at < strftime('%Y-%m-%dT%H:%M:%fZ', o.reminded_at, '+3 days') ORDER BY x.seq LIMIT 1) AS won
    FROM orders o WHERE o.reminded_at > ? ORDER BY o.reminded_at DESC`).all(iso(days * 24 * H)) as Row[];
  const wins = rows.filter((r) => r.won).map((r) => getOrder(String(r.won))!).filter(Boolean);
  return { sent: rows.length, recovered: wins.length, revenue: wins.reduce((s, o) => s + o.total, 0), wonBy: new Map(rows.filter((r) => r.won).map((r) => [String(r.id), String(r.won)])) };
}

/** Recent unpaid attempts (for the admin list). */
export function recentAbandoned(days = 7): Order[] {
  const rows = db().prepare(`SELECT id FROM orders WHERE status IN ('pending','failed') AND created_at > ? AND created_at < ? ORDER BY seq DESC LIMIT 100`)
    .all(iso(days * 24 * H), iso(15 * 60_000)) as Row[];
  return rows.map((r) => getOrder(String(r.id))!).filter(Boolean);
}
