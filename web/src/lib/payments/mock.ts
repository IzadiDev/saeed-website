import { createHmac } from "node:crypto";
import type { PaymentProvider } from "./types";

/* A fake gateway for local testing. It renders /pay/mock where you can approve
   or cancel. Approvals are HMAC-signed so the callback can't be forged. */

const secret = () => process.env.MOCK_PAY_SECRET || "dev-only-mock-secret";
export const mockSign = (orderId: string, token: string) => createHmac("sha256", secret()).update(`${orderId}.${token}`).digest("hex").slice(0, 32);

export const mockProvider: PaymentProvider = {
  id: "mock",
  label: "درگاه بانکی (آزمایشی)",
  tagline: "پرداخت با تمام کارت‌های شتاب — نسخه تست",
  psp: "mock",
  configured: () => process.env.NODE_ENV !== "production" || process.env.ALLOW_MOCK_PAYMENTS === "true",
  async start(order, callbackUrl) {
    const token = `mock_${order.id}_${Date.now().toString(36)}`;
    const q = new URLSearchParams({ order: order.id, token, amount: String(order.total), callback: callbackUrl });
    return { redirectUrl: `/pay/mock?${q}`, token };
  },
  async complete(order, cb) {
    if (cb.state !== "OK") return { ok: false, error: "پرداخت توسط کاربر لغو شد" };
    if (!order.paymentToken || cb.sig !== mockSign(order.id, order.paymentToken)) return { ok: false, error: "امضای تراکنش نامعتبر است" };
    return { ok: true, reference: `MOCK-${order.id}` };
  },
};
