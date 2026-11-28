import { addDays, tehranDay } from "@/lib/reports";

export type RangeKey = "7" | "30" | "90" | "month" | "custom";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Resolve ?range / ?from / ?to into Tehran days, plus the previous period of the same length. */
export function resolveRange(sp: { range?: string; from?: string; to?: string }) {
  const today = tehranDay(new Date());
  let key = (["7", "30", "90", "month", "custom"].includes(sp.range ?? "") ? sp.range : "30") as RangeKey;
  let from: string, to = today;
  if (key === "custom" && sp.from && sp.to && DAY.test(sp.from) && DAY.test(sp.to) && sp.from <= sp.to) { from = sp.from; to = sp.to > today ? today : sp.to; }
  else if (key === "month") {
    // first day of the current Persian month
    let d = today;
    for (let i = 0; i < 31; i++) { const dd = Number(new Date(`${d}T12:00:00+03:30`).toLocaleDateString("en-US-u-ca-persian", { timeZone: "Asia/Tehran", day: "numeric" })); if (dd === 1) break; d = addDays(d, -1); }
    from = d;
  } else { if (key === "custom") key = "30"; from = addDays(today, -(Number(key) - 1)); }
  const days = Math.round((new Date(`${to}T12:00:00Z`).getTime() - new Date(`${from}T12:00:00Z`).getTime()) / 864e5) + 1;
  if (days > 400) from = addDays(to, -399);
  const prevTo = addDays(from, -1), prevFrom = addDays(prevTo, -(Math.min(days, 400) - 1));
  return { key, from, to, prevFrom, prevTo, days: Math.min(days, 400), today };
}
