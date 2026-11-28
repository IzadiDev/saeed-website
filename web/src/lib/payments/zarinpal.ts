import "server-only";
import { gatewayReady, paymentConfig } from "./config";
import type { PaymentProvider } from "./types";

/* ZarinPal card gateway (Shetab cards) — REST API v4.
   Docs: https://www.zarinpal.com/docs/paymentGateway/
   request → redirect to StartPay/{authority} → callback ?Authority=&Status=OK|NOK → verify.
   Sandbox: Admin → اتصالات checkbox (or ZARINPAL_SANDBOX=true); any UUID works there.
   Credentials come from Admin → اتصالات, falling back to .env.local. */

// ZARINPAL_BASE_URL is only for automated tests against a local fake server.
const host = () => process.env.ZARINPAL_BASE_URL || (paymentConfig().zarinpal.sandbox ? "https://sandbox.zarinpal.com" : "https://payment.zarinpal.com");
const merchant = () => paymentConfig().zarinpal.merchantId;
const rial = (toman: number) => Math.round(toman * 10);

type ZpResp = { data?: { code?: number; message?: string; authority?: string; ref_id?: number; card_pan?: string } | []; errors?: { code?: number; message?: string } | [] };

async function post(path: string, body: unknown): Promise<ZpResp> {
  const res = await fetch(`${host()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  return (await res.json().catch(() => ({}))) as ZpResp;
}
const data = (r: ZpResp) => (Array.isArray(r.data) ? undefined : r.data);
const errMsg = (r: ZpResp) => (Array.isArray(r.errors) ? undefined : r.errors) ?? undefined;

export const zarinpal: PaymentProvider = {
  id: "zarinpal",
  label: "زرین‌پال",
  tagline: "پرداخت با تمام کارت‌های بانکی عضو شتاب",
  psp: "zarinpal",
  /* Same rule the admin panel shows, so the two can never disagree. */
  configured: () => gatewayReady("zarinpal"),

  async start(order, callbackUrl) {
    const r = await post("/pg/v4/payment/request.json", {
      merchant_id: merchant(),
      amount: rial(order.total),
      currency: "IRR", // explicit: the default unit is not documented for /request
      callback_url: callbackUrl,
      description: `سفارش ${order.id}`,
      metadata: { mobile: order.customer.phone, order_id: order.id },
    });
    const d = data(r);
    if (d?.code !== 100 || !d.authority) {
      const e = errMsg(r);
      throw new Error(`ZarinPal request failed: ${e?.code ?? d?.code ?? "?"} ${e?.message ?? d?.message ?? ""}`.trim());
    }
    return { redirectUrl: `${host()}/pg/StartPay/${d.authority}`, token: d.authority };
  },

  async complete(order, cb) {
    if (cb.Status !== "OK") return { ok: false, error: "پرداخت توسط کاربر لغو شد یا ناموفق بود" };
    if (!order.paymentToken || cb.Authority !== order.paymentToken) return { ok: false, error: "شناسه تراکنش مطابقت ندارد" };
    const r = await post("/pg/v4/payment/verify.json", { merchant_id: merchant(), amount: rial(order.total), authority: order.paymentToken });
    const d = data(r);
    if (d?.code === 100 || d?.code === 101) return { ok: true, reference: d.ref_id != null ? String(d.ref_id) : order.paymentToken };
    const e = errMsg(r);
    return { ok: false, error: `تأیید زرین‌پال ناموفق: ${e?.code ?? d?.code ?? "?"} ${e?.message ?? ""}`.trim() };
  },
};
