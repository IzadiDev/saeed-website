import "server-only";
import { db } from "./db";
import { sendRestockSms, smsReady } from "./sms";
import { SITE_URL } from "./site";

/* "Tell me when it's back" sign-ups. When the admin switches a product from
   out-of-stock / coming-soon to active, everyone waiting gets one SMS. */

type Row = Record<string, string | number | null>;

export function addStockAlert(productId: number, phone: string): "added" | "exists" {
  const r = db().prepare("INSERT INTO stock_alerts (product_id, phone, created_at) VALUES (?, ?, ?) ON CONFLICT(product_id, phone) DO UPDATE SET notified_at = NULL WHERE notified_at IS NOT NULL")
    .run(productId, phone, new Date().toISOString());
  return Number(r.changes) > 0 ? "added" : "exists";
}

/** Waiting (not yet notified) sign-ups per product. */
export function waitingCounts(): Map<number, number> {
  const rows = db().prepare("SELECT product_id, COUNT(*) AS n FROM stock_alerts WHERE notified_at IS NULL GROUP BY product_id").all() as Row[];
  return new Map(rows.map((r) => [Number(r.product_id), Number(r.n)]));
}
export const waitingFor = (productId: number) => waitingCounts().get(productId) ?? 0;
export const notifiedCount = (productId: number) =>
  Number((db().prepare("SELECT COUNT(*) AS n FROM stock_alerts WHERE product_id = ? AND notified_at IS NOT NULL").get(productId) as Row).n);

/** Text everyone waiting for this product. Returns how many were sent / failed. */
export async function notifyRestock(p: { id: number; name: string }): Promise<{ sent: number; failed: number; skipped: boolean }> {
  const waiting = db().prepare("SELECT id, phone FROM stock_alerts WHERE product_id = ? AND notified_at IS NULL").all(p.id) as Row[];
  if (!waiting.length) return { sent: 0, failed: 0, skipped: false };
  if (!smsReady("restock")) return { sent: 0, failed: 0, skipped: true };
  const link = `${SITE_URL.replace(/\/$/, "")}/p/${p.id}`; // short ASCII link fits in an SMS
  const done = db().prepare("UPDATE stock_alerts SET notified_at = ? WHERE id = ?");
  let sent = 0, failed = 0;
  for (const w of waiting) {
    try { await sendRestockSms(String(w.phone), p.name, link); done.run(new Date().toISOString(), w.id); sent++; }
    catch (e) { failed++; console.error("[restock] sms failed:", (e as Error).message); }
  }
  return { sent, failed, skipped: false };
}

const tries = new Map<string, { n: number; at: number }>();
export function restockThrottled(ip: string): boolean {
  const t = Date.now(), r = tries.get(ip);
  if (!r || t - r.at > 60 * 60_000) { tries.set(ip, { n: 1, at: t }); return false; }
  return ++r.n > 20;
}
