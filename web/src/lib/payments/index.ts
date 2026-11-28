import "server-only";
import { createBnplProvider } from "./bnpl";
import { enabledGateways } from "./config";
import { mockProvider } from "./mock";
import { zarinpal } from "./zarinpal";
import type { PaymentProvider, ProviderId } from "./types";

/* Snapp Pay — defaults from public secondary sources (VERIFY against the
   official doc in portal.snapppay.ir → توسعه فنی → مستندات). */
export const snappPay = createBnplProvider({
  id: "snapppay",
  label: "اسنپ‌پی",
  tagline: "خرید اقساطی؛ ۴ قسط بدون ضامن",
  psp: "snapppay",
  paths: {
    oauth: "/api/online/v1/oauth/token",
    eligible: "/api/online/offer/v1/eligible",
    token: "/api/online/payment/v1/token",
    verify: "/api/online/payment/v1/verify",
    settle: "/api/online/payment/v1/settle",
    revert: "/api/online/payment/v1/revert",
  },
  oauthBody: "form-password-grant",
  oauthScope: "online-merchant",
  paymentMethodType: "INSTALLMENT",
  mobileFormat: "intl",
  requireStateOk: true,
});

/* Torob Pay — same API family. Base URL differs between sources
   (cpg.torobpay.com / api.torobpay.com), so it comes from the admin panel or TOROBPAY_BASE_URL. */
export const torobPay = createBnplProvider({
  id: "torobpay",
  label: "ترب‌پی",
  tagline: "۴ قسط بدون ضامن و چک — ۲۵٪ اکنون",
  psp: "torobpay", // Torob order tracking requires exactly "torobpay"
  paths: {
    oauth: "/api/online/v1/oauth/token",
    token: "/api/online/payment/v1/token",
    verify: "/api/online/payment/v1/verify",
    settle: "/api/online/payment/v1/settle",
    revert: "/api/online/payment/v1/revert", // VERIFY: no public source shows this path for Torob Pay
  },
  oauthBody: "json",
  paymentMethodType: "ONLINE_CREDIT",
  mobileFormat: "local",
  requireStateOk: false, // some sources say Torob Pay's callback carries no state param
});

const ALL: Record<ProviderId, PaymentProvider> = { zarinpal, torobpay: torobPay, snapppay: snappPay, mock: mockProvider };

/** Providers switched on in Admin → اتصالات (else PAYMENT_PROVIDERS) that are also configured. */
export function enabledProviders(): PaymentProvider[] {
  return enabledGateways().map((id) => ALL[id]).filter((p): p is PaymentProvider => Boolean(p) && p.configured());
}

export function getProvider(id: string): PaymentProvider | null {
  return enabledProviders().find((p) => p.id === id) ?? null;
}

/** Every known provider, configured or not (for the setup checklist). */
export const allProviders = () => Object.values(ALL);
