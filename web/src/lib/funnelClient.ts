"use client";

export type ClientStep = "product" | "cart" | "checkout";

/** Fire-and-forget: one POST, no await, never an error on the page. */
export function trackFunnel(step: ClientStep, subject?: string | number | null) {
  try {
    const body = JSON.stringify({ step, subject: subject == null ? null : String(subject) });
    void fetch("/api/funnel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* a blocked beacon must never break the page */
  }
}
