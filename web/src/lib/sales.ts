import "server-only";
import { getSetting, setSetting } from "./db";
import { saleTransitions } from "./products";
import { notifyTorob } from "./torob/webhook";

/* Pages are rendered per request, so a timed sale switches prices on the site
   by itself. Torob only re-crawls when told, so once a minute we look for sales
   that started or ended since the last check and ping Torob for those products. */

export async function sweepSales(now = Date.now()): Promise<number> {
  const last = getSetting<number>("sale_tick", now - 60_000);
  setSetting("sale_tick", now);
  const changed = saleTransitions(last, now);
  if (!changed.length || !process.env.TOROB_WEBHOOK_TOKEN) return changed.length;
  try { await notifyTorob(changed); } catch (e) { console.error("[sales] torob notify failed", (e as Error).message); }
  return changed.length;
}
