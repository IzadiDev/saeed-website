import "server-only";
import { CATS } from "@/data/catalog";
import { db, toOrder, type Order } from "./db";
import { getProducts } from "./products";

/* Sales reports. Days are counted in Tehran time (UTC+03:30). Revenue =
   paid orders that were not cancelled or returned, by payment date. */

export const tehranDay = (iso: string | Date) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Tehran" });
export const dayStart = (day: string) => new Date(`${day}T00:00:00+03:30`);
export const addDays = (day: string, n: number) => tehranDay(new Date(dayStart(day).getTime() + n * 864e5 + 12 * 36e5));
export const faDay = (day: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) => dayStart(day).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran", ...opts });
export const jalali = (iso: string) => new Date(iso).toLocaleDateString("fa-IR-u-nu-latn", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" });
export const jalaliTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" });

type Row = Record<string, string | number | null>;
/** Paid (incl. later cancelled) orders whose payment falls in [from, to] (Tehran days, inclusive). */
export function ordersIn(from: string, to: string): Order[] {
  const a = dayStart(from).toISOString(), b = dayStart(addDays(to, 1)).toISOString();
  const rows = db().prepare("SELECT * FROM orders WHERE paid_at IS NOT NULL AND paid_at >= ? AND paid_at < ? AND status IN ('paid','cancelled') ORDER BY paid_at").all(a, b) as Row[];
  // reuse the normal mapper
  return rows.map(toOrder);
}

export const counted = (o: Order) => o.status === "paid" && o.fulfilment !== "returned";

export interface Kpis { revenue: number; orders: number; aov: number; units: number; discounts: number; shipping: number; returned: number; cancelled: number; newCustomers: number; returning: number }
export function kpis(list: Order[], from: string): Kpis {
  const ok = list.filter(counted);
  const revenue = ok.reduce((s, o) => s + o.total, 0);
  const firstPaid = db().prepare("SELECT MIN(paid_at) AS t FROM orders WHERE phone = ? AND paid_at IS NOT NULL AND status IN ('paid','cancelled')");
  const phones = [...new Set(ok.map((o) => o.customer.phone))];
  const start = dayStart(from).toISOString();
  const returning = phones.filter((p) => String((firstPaid.get(p) as Row).t) < start).length;
  return {
    revenue, orders: ok.length, aov: ok.length ? Math.round(revenue / ok.length) : 0,
    units: ok.reduce((s, o) => s + o.items.reduce((n, l) => n + l.qty, 0), 0),
    discounts: ok.reduce((s, o) => s + o.discount + o.pointsValue, 0),
    shipping: ok.reduce((s, o) => s + o.shipping, 0),
    returned: list.filter((o) => o.status === "paid" && o.fulfilment === "returned").reduce((s, o) => s + o.total, 0),
    cancelled: list.filter((o) => o.status === "cancelled").reduce((s, o) => s + o.total, 0),
    newCustomers: phones.length - returning, returning,
  };
}

export function daily(list: Order[], from: string, to: string) {
  const map = new Map<string, { revenue: number; orders: number }>();
  for (let d = from; d <= to; d = addDays(d, 1)) map.set(d, { revenue: 0, orders: 0 });
  for (const o of list.filter(counted)) { const k = tehranDay(o.paidAt!); const x = map.get(k); if (x) { x.revenue += o.total; x.orders++; } }
  return [...map].map(([day, v]) => ({ day, ...v }));
}

export function topProducts(list: Order[], limit = 10) {
  const prods = new Map(getProducts({ includeHidden: true }).map((p) => [String(p.id), p]));
  const m = new Map<string, { id: string; name: string; units: number; revenue: number; orders: number; cat: string }>();
  for (const o of list.filter(counted)) for (const l of o.items) {
    const x = m.get(l.id) ?? { id: l.id, name: prods.get(l.id)?.name ?? l.name, units: 0, revenue: 0, orders: 0, cat: l.id.startsWith("pack") ? "پکیج" : CATS[prods.get(l.id)?.cat ?? "hair"] };
    x.units += l.qty; x.revenue += l.unitPrice * l.qty; x.orders++;
    m.set(l.id, x);
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

/** Share by any order attribute (gateway, province, shipping method, category…). */
export function breakdown(list: Order[], key: (o: Order) => string | null) {
  const m = new Map<string, { orders: number; revenue: number }>();
  for (const o of list.filter(counted)) { const k = key(o) ?? "—"; const x = m.get(k) ?? { orders: 0, revenue: 0 }; x.orders++; x.revenue += o.total; m.set(k, x); }
  return [...m].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.revenue - a.revenue);
}
export function byCategory(list: Order[]) {
  const prods = new Map(getProducts({ includeHidden: true }).map((p) => [String(p.id), p]));
  const m = new Map<string, number>();
  for (const o of list.filter(counted)) for (const l of o.items) {
    const k = l.id.startsWith("pack") ? "پکیج‌ها" : CATS[prods.get(l.id)?.cat ?? "hair"];
    m.set(k, (m.get(k) ?? 0) + l.unitPrice * l.qty);
  }
  return [...m].map(([label, revenue]) => ({ label, revenue })).sort((a, b) => b.revenue - a.revenue);
}
