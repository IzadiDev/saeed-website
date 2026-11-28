import "server-only";
import { db, customerOrders } from "./db";

/* Product reviews — only verified buyers (a delivered order containing the
   product) can review; every review is moderated before it is published.
   Only approved reviews feed the AggregateRating shown to Google. */

export interface Review { id: number; productId: number; author: string; rating: number; body: string; status: "pending" | "approved" | "rejected"; reply: string | null; createdAt: string; orderId: string }
type Row = Record<string, string | number | null>;
const toReview = (r: Row): Review => ({
  id: Number(r.id), productId: Number(r.product_id), author: String(r.author), rating: Number(r.rating), body: String(r.body),
  status: r.status as Review["status"], reply: (r.reply as string) ?? null, createdAt: String(r.created_at), orderId: String(r.order_id),
});

export const approvedReviews = (productId: number) =>
  (db().prepare("SELECT * FROM reviews WHERE product_id = ? AND status = 'approved' ORDER BY id DESC LIMIT 50").all(productId) as Row[]).map(toReview);

/** Products this customer may review: in a delivered order, not yet reviewed. */
export function reviewableProducts(customerId: number, verifiedPhone: string | null): { productId: number; orderId: string }[] {
  const done = new Set((db().prepare("SELECT product_id FROM reviews WHERE customer_id = ?").all(customerId) as Row[]).map((r) => Number(r.product_id)));
  const out = new Map<number, string>();
  for (const o of customerOrders(customerId, verifiedPhone)) {
    if (o.status !== "paid" || o.fulfilment !== "delivered") continue;
    for (const l of o.items) if (l.productId && !done.has(l.productId) && !out.has(l.productId)) out.set(l.productId, o.id);
  }
  return [...out].map(([productId, orderId]) => ({ productId, orderId }));
}

export function addReview(r: { productId: number; customerId: number; orderId: string; author: string; rating: number; body: string }): string | null {
  try {
    db().prepare("INSERT INTO reviews (product_id, customer_id, order_id, author, rating, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(r.productId, r.customerId, r.orderId, r.author.slice(0, 40), r.rating, r.body.slice(0, 1000), new Date().toISOString());
    return null;
  } catch {
    return "برای این محصول قبلاً نظر ثبت کرده‌اید";
  }
}

export function listReviews(status: Review["status"] | "all" = "pending") {
  const rows = status === "all" ? db().prepare("SELECT * FROM reviews ORDER BY id DESC LIMIT 200").all() : db().prepare("SELECT * FROM reviews WHERE status = ? ORDER BY id DESC LIMIT 200").all(status);
  return (rows as Row[]).map(toReview);
}
export const pendingReviewCount = () => Number((db().prepare("SELECT COUNT(*) AS n FROM reviews WHERE status = 'pending'").get() as Row).n);
export function moderateReview(id: number, status: "approved" | "rejected", reply: string | null) {
  db().prepare("UPDATE reviews SET status = ?, reply = ? WHERE id = ?").run(status, reply, id);
}
