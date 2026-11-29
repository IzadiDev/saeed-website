import "server-only";
import { db } from "./db";
import { addDays, dayStart } from "./reports";
import { isVisitorId, VISITOR_COOKIE } from "./visitor";

/* Purchase funnel, measured by the shop itself (no third-party tracker, which is
   also why it works behind Iranian filtering).
 *
 * Steps 1–3 come from the shopper's own browser — a real page being opened, not a
 * prefetch or a crawler — and are counted as distinct visitor cookies. Steps 4–5
 * are read from the orders table, so they can never disagree with what the shop
 * actually took money for. */

export const RECORDED_STEPS = ["product", "cart", "checkout"] as const;
export type RecordedStep = (typeof RECORDED_STEPS)[number];
export const isRecordedStep = (v: unknown): v is RecordedStep =>
  typeof v === "string" && (RECORDED_STEPS as readonly string[]).includes(v);

export { isVisitorId, VISITOR_COOKIE };

const KEEP_MS = 365 * 864e5;
let prunedAt = 0;

/** One row per step. A shopper who looks at the same product twice writes two rows;
    the report counts distinct visitors, so that stays one person. */
export function recordFunnel(step: RecordedStep, visitor: string, subject: string | null) {
  const now = Date.now();
  db().prepare("INSERT INTO funnel_events (step, visitor, subject, created_at) VALUES (?, ?, ?, ?)")
    .run(step, visitor, subject, new Date(now).toISOString());
  // one DELETE an hour keeps a year of history and drops the rest
  if (now - prunedAt > 36e5) {
    prunedAt = now;
    db().prepare("DELETE FROM funnel_events WHERE created_at < ?").run(new Date(now - KEEP_MS).toISOString());
  }
}

export interface FunnelRow {
  key: "product" | "cart" | "checkout" | "order" | "paid";
  label: string;
  unit: "visitor" | "order";
  count: number;
  /** count as a share of the first step (product views) */
  ofFirst: number;
  /** count as a share of the step above it; null for the first step */
  ofPrevious: number | null;
}

/** The funnel for [from, to] (Tehran days, inclusive). */
export function funnelReport(from: string, to: string): FunnelRow[] {
  const a = dayStart(from).toISOString(), b = dayStart(addDays(to, 1)).toISOString();
  const d = db();
  const visitors = (step: RecordedStep) =>
    Number((d.prepare("SELECT COUNT(DISTINCT visitor) AS n FROM funnel_events WHERE step = ? AND created_at >= ? AND created_at < ?").get(step, a, b) as { n: number }).n);
  const rows = (sql: string) => Number((d.prepare(sql).get(a, b) as { n: number }).n);

  const steps: [FunnelRow["key"], string, FunnelRow["unit"], number][] = [
    ["product", "بازدید محصول", "visitor", visitors("product")],
    ["cart", "افزودن به سبد", "visitor", visitors("cart")],
    ["checkout", "شروع تسویه", "visitor", visitors("checkout")],
    ["order", "ثبت سفارش", "order", rows("SELECT COUNT(*) AS n FROM orders WHERE created_at >= ? AND created_at < ?")],
    ["paid", "پرداخت موفق", "order", rows("SELECT COUNT(*) AS n FROM orders WHERE paid_at IS NOT NULL AND paid_at >= ? AND paid_at < ?")],
  ];
  const first = steps[0][3];
  const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
  return steps.map(([key, label, unit, count], i) => ({
    key, label, unit, count,
    ofFirst: share(count, first),
    ofPrevious: i === 0 ? null : share(count, steps[i - 1][3]),
  }));
}
