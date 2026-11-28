import "server-only";
import { getSetting, setSetting } from "../db";
import type { ProviderId } from "./types";

/*
 * Payment gateway credentials + which gateways are offered at checkout.
 * Both are editable in Admin → اتصالات (stored in the settings table) and win
 * over .env.local, which stays as the deploy-time default/fallback.
 * Secrets never reach the browser: the admin page only renders mask placeholders
 * and booleans computed here, and providers ask `gatewayReady()` for status.
 */

export interface ZarinpalCreds { merchantId: string; sandbox: boolean }
export interface BnplCreds { baseUrl: string; clientId: string; clientSecret: string; username: string; password: string }
export interface PaymentConfig { zarinpal: ZarinpalCreds; snapppay: BnplCreds; torobpay: BnplCreds; enabled: ProviderId[] | null }

/** Fixed display order of the gateways (also the order used for the saved list). */
export const GATEWAY_ORDER = ["zarinpal", "snapppay", "torobpay", "mock"] as const;
export type GatewayId = (typeof GATEWAY_ORDER)[number];

const t = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const rec = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/* The one place a gateway's default base URL lives, so "is it configured?"
   and "can we call it?" can never disagree. */
const DEFAULT_BASE_URL: Record<"snapppay" | "torobpay", string> = {
  snapppay: "https://api.snapppay.ir",
  torobpay: "", // differs between sources — must come from the panel or TOROBPAY_BASE_URL
};

const bnplFromEnv = (id: "snapppay" | "torobpay"): BnplCreds => {
  const e = (k: string) => t(process.env[`${id.toUpperCase()}_${k}`]);
  return {
    baseUrl: e("BASE_URL") || DEFAULT_BASE_URL[id],
    clientId: e("CLIENT_ID"),
    clientSecret: e("CLIENT_SECRET"),
    username: e("USERNAME"),
    password: e("PASSWORD"),
  };
};

const bnplMerge = (saved: unknown, env: BnplCreds): BnplCreds => {
  const s = rec(saved);
  return {
    baseUrl: t(s.baseUrl) || env.baseUrl,
    clientId: t(s.clientId) || env.clientId,
    clientSecret: t(s.clientSecret) || env.clientSecret,
    username: t(s.username) || env.username,
    password: t(s.password) || env.password,
  };
};

const envConfig = (): PaymentConfig => ({
  zarinpal: { merchantId: t(process.env.ZARINPAL_MERCHANT_ID), sandbox: process.env.ZARINPAL_SANDBOX === "true" },
  snapppay: bnplFromEnv("snapppay"),
  torobpay: bnplFromEnv("torobpay"),
  enabled: null, // null = use PAYMENT_PROVIDERS
});

/** Merged view: saved values first, .env.local as fallback. */
export function paymentConfig(): PaymentConfig {
  const env = envConfig();
  const saved = getSetting<Record<string, unknown> | null>("payments", null);
  if (!saved) return env;
  const z = rec(saved.zarinpal);
  const listed = Array.isArray(saved.enabled) ? (saved.enabled as unknown[]) : null;
  return {
    zarinpal: {
      merchantId: t(z.merchantId) || env.zarinpal.merchantId,
      sandbox: typeof z.sandbox === "boolean" ? z.sandbox : env.zarinpal.sandbox,
    },
    snapppay: bnplMerge(saved.snapppay, env.snapppay),
    torobpay: bnplMerge(saved.torobpay, env.torobpay),
    enabled: listed ? GATEWAY_ORDER.filter((id) => listed.includes(id)) : null,
  };
}

export const savePaymentConfig = (c: PaymentConfig) => setSetting("payments", c);

/** Gateways offered at checkout: the panel's list when saved, else PAYMENT_PROVIDERS. */
export function enabledGateways(): ProviderId[] {
  const saved = paymentConfig().enabled;
  if (saved) return saved;
  return (process.env.PAYMENT_PROVIDERS || "mock").split(",").map((x) => x.trim()).filter(Boolean) as ProviderId[];
}

/** True when every value the gateway needs is present (after merging panel + env). */
export function gatewayReady(id: Exclude<GatewayId, "mock">, c = paymentConfig()): boolean {
  if (id === "zarinpal") return /^[0-9a-f-]{36}$/i.test(c.zarinpal.merchantId);
  const b = c[id];
  return Boolean(b.baseUrl && b.clientId && b.clientSecret && b.username && b.password);
}
