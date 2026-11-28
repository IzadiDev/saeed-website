import { listTorobOrders } from "@/lib/db";
import { verifyTorobRequest } from "@/lib/torob/auth";
import { getProviderPsp } from "@/lib/payments/psp";
import { abs } from "@/lib/site";

/* Torob Order Tracking API — Torob polls this to attribute sales to its clicks.
   Register with Torob: {SITE_URL}/api/torob/v1/orders
   Spec: https://github.com/torob/Torob-Sync/blob/main/order_tracking_api.md */

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  // Must be off by default and switchable per shop
  if (process.env.TOROB_ORDER_TRACKING_ENABLED !== "true") return Response.json({ success: false, error: "order tracking is disabled" }, { status: 403 });
  const auth = await verifyTorobRequest(req);
  if (!auth.ok) return Response.json({ success: false, error: auth.error }, { status: auth.status });

  const q = new URL(req.url).searchParams;
  const gt = q.get("purchase_timestamp_gt"), limitRaw = q.get("limit");
  if (!gt || Number.isNaN(Date.parse(gt))) return Response.json({ success: false, error: "purchase_timestamp_gt (ISO 8601) is required" }, { status: 400 });
  if (!limitRaw || !/^\d+$/.test(limitRaw) || +limitRaw < 1 || +limitRaw > 1000) return Response.json({ success: false, error: "limit must be an integer in 1..1000" }, { status: 400 });

  const orders = listTorobOrders(new Date(gt).toISOString(), +limitRaw);
  return Response.json({
    success: true,
    data: orders.map((o) => ({
      purchase_timestamp: o.paidAt,
      last_updated_timestamp: o.status === "cancelled" ? o.updatedAt : o.paidAt,
      torob_clid: o.torobClid,
      status: o.status === "cancelled" ? "cancelled" : "completed",
      psp: getProviderPsp(o.provider),
      order_value: o.subtotal - o.discount - o.pointsValue,          // Toman, excl. shipping, after discounts
      shipping_amount: o.shipping,
      phone_number: o.customer.phone,
      products: o.items.map((l) => ({ product_url: abs(l.url), product_price: l.unitPrice, quantity: l.qty })),
    })),
  });
}
