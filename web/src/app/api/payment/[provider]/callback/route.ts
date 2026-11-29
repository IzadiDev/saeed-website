import { NextResponse } from "next/server";
import { getOrder, markFailed, markPaid, PAYMENT_EXPIRED_ERROR, paymentWindowOpen } from "@/lib/db";
import { getProvider } from "@/lib/payments";
import { orderPath } from "@/lib/orderKey";
import { sendPaidSms } from "@/lib/sms";
import { abs } from "@/lib/site";

/* Gateways send the shopper back here (GET or POST depending on gateway).
   We always confirm with the gateway server-side before marking an order paid. */

export const dynamic = "force-dynamic";

async function handle(req: Request, params: Promise<{ provider: string }>) {
  const { provider: providerId } = await params;
  const url = new URL(req.url);
  const cb: Record<string, string> = Object.fromEntries(url.searchParams);
  if (req.method === "POST") {
    const ct = req.headers.get("content-type") || "";
    try {
      if (ct.includes("application/json")) { const j = await req.json().catch(() => null); if (j && typeof j === "object") Object.assign(cb, Object.fromEntries(Object.entries(j).map(([k, v]) => [k, String(v)]))); }
      else Object.assign(cb, Object.fromEntries([...(await req.formData()).entries()].map(([k, v]) => [k, String(v)])));
    } catch { /* empty body */ }
  }

  const order = cb.order ? getOrder(cb.order) : null;
  if (!order || order.provider !== providerId) return NextResponse.redirect(abs("/checkout?error=order"), 303);
  const to = NextResponse.redirect(abs(orderPath(order.id)), 303);
  if (order.status !== "pending") return to; // already handled (refresh / duplicate callback)

  // An unpaid order holds stock for exactly the window it may be paid in; a callback
  // that arrives after that lapses must not settle it (nothing is verified either, so
  // no money is taken), or it would sell a unit someone else has since bought.
  if (!paymentWindowOpen(order.createdAt)) {
    markFailed(order.id, PAYMENT_EXPIRED_ERROR);
    return to;
  }

  // Gateways that echo a transactionId must echo *this* order
  if (cb.transactionId && cb.transactionId !== order.id) {
    markFailed(order.id, "transactionId mismatch in callback");
    return to;
  }

  const provider = getProvider(providerId);
  if (!provider) { markFailed(order.id, "gateway disabled"); return to; }
  const result = await provider.complete(order, cb);
  if (result.ok) {
    // first confirmation only (markPaid is false on replays) → receipt + shop alert, without delaying the redirect
    if (markPaid(order.id, result.reference)) void sendPaidSms(order, abs(orderPath(order.id))).catch(() => {});
  }
  else markFailed(order.id, result.error);
  return to;
}

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) { return handle(req, ctx.params); }
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) { return handle(req, ctx.params); }
