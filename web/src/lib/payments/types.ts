import type { Order } from "../db";

export type ProviderId = "mock" | "zarinpal" | "torobpay" | "snapppay";

export interface Eligibility { eligible: boolean; title?: string; description?: string }

export interface PaymentProvider {
  id: ProviderId;
  /** Persian label shown at checkout */
  label: string;
  /** Short line under the label */
  tagline: string;
  /** Torob order-tracking `psp` value */
  psp: string;
  /** True when credentials are configured */
  configured(): boolean;
  /** Optional pre-check (e.g. installment eligibility for an amount in Toman) */
  eligible?(amountToman: number): Promise<Eligibility>;
  /** Start a payment; returns the URL to send the shopper to */
  start(order: Order, callbackUrl: string): Promise<{ redirectUrl: string; token: string }>;
  /**
   * Called when the shopper returns. Must confirm with the gateway server-side —
   * never trust callback parameters alone. Settles the payment when applicable.
   */
  complete(order: Order, callback: Record<string, string>): Promise<{ ok: true; reference: string | null } | { ok: false; error: string }>;
}
