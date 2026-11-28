import "server-only";
import type { Order } from "../db";
import { gatewayReady, paymentConfig } from "./config";
import type { Eligibility, PaymentProvider, ProviderId } from "./types";

/*
 * Shared client for the "Snapp Pay–style" BNPL (installment) API, which both
 * Snapp Pay and Torob Pay expose:
 *
 *   OAuth (password grant) → POST token {amount, cartList, returnURL, transactionId}
 *   → redirect shopper to paymentPageUrl → shopper returns to returnURL
 *   → POST verify {paymentToken} → POST settle {paymentToken}   (revert on failure)
 *
 * ⚠ The official specs are only available inside each merchant portal. The
 * defaults in the profiles below come from public secondary sources and
 * differ between them; every point marked VERIFY must be checked against
 * the official document before going live. Everything is configurable here.
 */

export interface BnplProfile {
  id: Extract<ProviderId, "snapppay" | "torobpay">;
  label: string;
  tagline: string;
  psp: string;
  paths: { oauth: string; eligible?: string; token: string; verify: string; settle: string; revert: string };
  /** VERIFY: Snapp Pay uses a form body with grant_type/scope; Torob Pay sources show JSON {username,password} */
  oauthBody: "form-password-grant" | "json";
  oauthScope?: string;
  /** VERIFY: "INSTALLMENT" (Snapp Pay) / "ONLINE_CREDIT" (Torob Pay) */
  paymentMethodType: string;
  /** VERIFY: "+98…" vs "09…" */
  mobileFormat: "intl" | "local";
  /** If true, a callback without state=OK is treated as cancelled before calling verify. */
  requireStateOk: boolean;
}

const rial = (toman: number) => Math.round(toman * 10); // both gateways take Rial (VERIFY)

export class BnplError extends Error {}

export function createBnplProvider(profile: BnplProfile): PaymentProvider {
  /* Admin → اتصالات first, then the *_* env vars as fallback (see ./config). */
  const cfg = () => {
    const c = paymentConfig()[profile.id];
    return {
      baseUrl: c.baseUrl.replace(/\/+$/, ""),
      clientId: c.clientId, clientSecret: c.clientSecret, username: c.username, password: c.password,
    };
  };
  let cached: { token: string; exp: number } | null = null;

  async function accessToken(force = false): Promise<string> {
    if (!force && cached && cached.exp > Date.now() + 30_000) return cached.token;
    const c = cfg();
    const basic = Buffer.from(`${c.clientId}:${c.clientSecret}`).toString("base64");
    const isForm = profile.oauthBody === "form-password-grant";
    const body = isForm
      ? new URLSearchParams({ grant_type: "password", ...(profile.oauthScope ? { scope: profile.oauthScope } : {}), username: c.username, password: c.password })
      : JSON.stringify({ username: c.username, password: c.password });
    const res = await fetch(`${c.baseUrl}${profile.paths.oauth}`, {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, Accept: "application/json", "Content-Type": isForm ? "application/x-www-form-urlencoded" : "application/json" },
      body,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!res.ok) throw new BnplError(`${profile.id} oauth failed: HTTP ${res.status}`);
    const j = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!j.access_token) throw new BnplError(`${profile.id} oauth: no access_token`);
    cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3500) * 1000 };
    return j.access_token;
  }

  type Envelope = { successful?: boolean; response?: Record<string, unknown>; errorData?: { errorCode?: unknown; message?: string } };

  async function call(method: "GET" | "POST", path: string, body?: unknown, retried = false): Promise<Record<string, unknown>> {
    const c = cfg();
    const res = await fetch(`${c.baseUrl}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await accessToken(retried)}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (res.status === 401 && !retried) return call(method, path, body, true); // token expired → re-auth once
    let j: Envelope = {};
    try { j = (await res.json()) as Envelope; } catch { /* non-JSON error body */ }
    if (!res.ok || j.successful === false) {
      throw new BnplError(j.errorData?.message || `${profile.id} ${path} failed: HTTP ${res.status}`);
    }
    return j.response ?? (j as Record<string, unknown>);
  }

  const mobile = (phone: string) => {
    const local = phone.replace(/^\+98/, "0").replace(/^0098/, "0");
    return profile.mobileFormat === "intl" ? local.replace(/^0/, "+98") : local;
  };

  return {
    id: profile.id,
    label: profile.label,
    tagline: profile.tagline,
    psp: profile.psp,

    /* Same rule the admin panel shows, so the two can never disagree. */
    configured: () => gatewayReady(profile.id),

    eligible: profile.paths.eligible
      ? async (amountToman: number): Promise<Eligibility> => {
          const r = await call("GET", `${profile.paths.eligible}?amount=${rial(amountToman)}`);
          return { eligible: Boolean(r.eligible), title: r.title_message as string | undefined, description: r.description as string | undefined };
        }
      : undefined,

    async start(order: Order, callbackUrl: string) {
      const items = order.items.map((l) => ({
        id: l.id, name: l.name.slice(0, 100), count: l.qty, amount: rial(l.unitPrice), // VERIFY: unit price
        category: l.category,
      }));
      const r = await call("POST", profile.paths.token, {
        amount: rial(order.total),
        paymentMethodTypeDto: profile.paymentMethodType,
        returnURL: callbackUrl,
        transactionId: order.id,
        mobile: mobile(order.customer.phone),
        discountAmount: rial(order.discount + order.pointsValue), // VERIFY: whether totalAmount below should be before or after the discount
        cartList: [{
          cartId: order.seq,
          totalAmount: rial(order.total),
          shippingAmount: rial(order.shipping),
          isShipmentIncluded: true,
          taxAmount: 0,
          isTaxIncluded: true,
          cartItems: items,
        }],
      });
      const redirectUrl = r.paymentPageUrl as string | undefined, token = r.paymentToken as string | undefined;
      if (!redirectUrl || !token) throw new BnplError(`${profile.id}: token response missing paymentPageUrl/paymentToken`);
      return { redirectUrl, token };
    },

    async complete(order: Order, cb: Record<string, string>) {
      if (!order.paymentToken) return { ok: false, error: "توکن پرداخت یافت نشد" };
      if (cb.state && cb.state !== "OK") return { ok: false, error: "پرداخت توسط کاربر لغو شد" };
      if (profile.requireStateOk && cb.state !== "OK") return { ok: false, error: "پرداخت تکمیل نشد" };
      const paymentToken = order.paymentToken;
      try {
        const v = await call("POST", profile.paths.verify, { paymentToken });
        if (v.transactionId && String(v.transactionId) !== order.id) throw new BnplError("transactionId mismatch");
      } catch (e) {
        return { ok: false, error: `تأیید پرداخت ناموفق بود: ${(e as Error).message}` };
      }
      try {
        await call("POST", profile.paths.settle, { paymentToken });
      } catch (e) {
        // Verified but not settled → release the shopper's credit
        await call("POST", profile.paths.revert, { paymentToken }).catch(() => undefined);
        return { ok: false, error: `تسویه پرداخت ناموفق بود: ${(e as Error).message}` };
      }
      return { ok: true, reference: paymentToken };
    },
  };
}
