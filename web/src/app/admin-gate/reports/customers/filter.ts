import { addDays, tehranDay } from "@/lib/reports";
import type { BuyerFilter } from "@/lib/buyers";

const DAY = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export type BuyerQuery = { from?: string; fromTime?: string; to?: string; toTime?: string; product?: string; province?: string; q?: string; all?: string; view?: string };

/** Query string → filter (Tehran local date+time, inclusive). Default: last 30 days. */
export function parseBuyerQuery(sp: BuyerQuery) {
  const today = tehranDay(new Date());
  let from = sp.from && DAY.test(sp.from) ? sp.from : addDays(today, -29);
  let to = sp.to && DAY.test(sp.to) ? sp.to : today;
  const fromTime = sp.fromTime && TIME.test(sp.fromTime) ? sp.fromTime : "00:00";
  const toTime = sp.toTime && TIME.test(sp.toTime) ? sp.toTime : "23:59";
  if (`${from}T${fromTime}` > `${to}T${toTime}`) [from, to] = [to, from];
  const f: BuyerFilter = {
    fromIso: new Date(`${from}T${fromTime}:00+03:30`).toISOString(),
    toIso: new Date(`${to}T${toTime}:59.999+03:30`).toISOString(),
    product: sp.product && /^(\d+|pack\d+)$/.test(sp.product) ? sp.product : undefined,
    province: sp.province?.slice(0, 40) || undefined,
    q: sp.q?.slice(0, 40) || undefined,
    includeVoid: sp.all === "1",
  };
  const qs = new URLSearchParams(Object.entries({ from, fromTime, to, toTime, product: f.product ?? "", province: f.province ?? "", q: f.q ?? "", all: f.includeVoid ? "1" : "" }).filter(([, v]) => v)).toString();
  return { f, from, to, fromTime, toTime, view: sp.view === "orders" ? "orders" : "customers", today, qs };
}
