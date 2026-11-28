import { abs } from "../site";
import { productPath } from "../slug";

/* Tell Torob a product changed so it re-fetches it via our Product API v3.
   Spec: https://github.com/torob/Torob-Sync/blob/main/product_webhook.md
   Limits: ≤100 items per call, ≤20 calls/minute, all URLs on the same host. */

const ENDPOINT = "https://api.torob.com/update/webhook/v1/";

export async function notifyTorob(products: { id: number; slug?: string }[], token = process.env.TOROB_WEBHOOK_TOKEN) {
  if (!token) throw new Error("TOROB_WEBHOOK_TOKEN is not set (get it from Torob support)");
  const results: { batch: number; status: number; body: string }[] = [];
  for (let i = 0; i < products.length; i += 100) {
    const items = products.slice(i, i + 100).map((p) => ({ page_url: abs(productPath(p)), page_unique: String(p.id) }));
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
      signal: AbortSignal.timeout(15_000),
    });
    results.push({ batch: i / 100, status: res.status, body: await res.text() });
    if (i + 100 < products.length) await new Promise((r) => setTimeout(r, 3_100)); // stay under 20/min
  }
  return results;
}
