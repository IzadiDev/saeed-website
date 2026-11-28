import "server-only";
import { db, toOrder, type Order, type Row } from "./db";

/* "Who bought in this period?" — customers (grouped by phone) whose payment
   falls inside a date+time range, with contact details and what they bought. */

export interface BuyerFilter { fromIso: string; toIso: string; product?: string; province?: string; q?: string; includeVoid?: boolean }
export interface Buyer {
  phone: string; name: string; province: string | null; city: string; address: string; postalCode: string | null;
  account: { id: number; verified: boolean; since: string } | null;
  orders: Order[]; units: number; total: number; items: { name: string; qty: number }[]; first: string; last: string; returning: boolean;
}

const digits = (s: string) => s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));

export function buyerOrders(f: BuyerFilter): Order[] {
  const rows = db().prepare(`SELECT * FROM orders WHERE paid_at IS NOT NULL AND paid_at >= ? AND paid_at <= ? AND status IN ('paid','cancelled') ORDER BY paid_at`).all(f.fromIso, f.toIso) as Row[];
  const q = digits(f.q ?? "").trim().toLowerCase();
  return rows.map(toOrder).filter((o) =>
    (f.includeVoid || (o.status === "paid" && o.fulfilment !== "returned")) &&
    (!f.product || o.items.some((l) => l.id === f.product)) &&
    (!f.province || o.customer.province === f.province) &&
    (!q || o.customer.name.toLowerCase().includes(q) || o.customer.phone.includes(q) || o.id.toLowerCase().includes(q)));
}

export function groupBuyers(orders: Order[], fromIso: string): Buyer[] {
  const acc = db().prepare("SELECT id, phone_verified_at, created_at FROM customers WHERE phone = ?");
  const before = db().prepare("SELECT COUNT(*) AS n FROM orders WHERE phone = ? AND status = 'paid' AND paid_at < ?");
  const m = new Map<string, Buyer>();
  for (const o of orders) {
    let b = m.get(o.customer.phone);
    if (!b) {
      const a = acc.get(o.customer.phone) as Row | undefined;
      b = { phone: o.customer.phone, name: o.customer.name, province: o.customer.province, city: o.customer.city, address: o.customer.address, postalCode: o.customer.postalCode,
        account: a ? { id: Number(a.id), verified: !!a.phone_verified_at, since: String(a.created_at) } : null,
        orders: [], units: 0, total: 0, items: [], first: o.paidAt!, last: o.paidAt!, returning: Number((before.get(o.customer.phone, fromIso) as Row).n) > 0 };
      m.set(o.customer.phone, b);
    }
    // latest order wins for contact details
    Object.assign(b, { name: o.customer.name, province: o.customer.province, city: o.customer.city, address: o.customer.address, postalCode: o.customer.postalCode ?? b.postalCode, last: o.paidAt! });
    b.orders.push(o);
    const counts = o.status === "paid" && o.fulfilment !== "returned";
    if (counts) {
      b.total += o.total;
      for (const l of o.items) {
        b.units += l.qty;
        const it = b.items.find((x) => x.name === l.name);
        if (it) it.qty += l.qty; else b.items.push({ name: l.name, qty: l.qty });
      }
    }
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}
