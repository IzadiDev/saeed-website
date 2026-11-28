import "server-only";
import { getProducts } from "./products";
import { getPack } from "./packs";
import { productPath } from "./slug";

/* Shipping prices live in src/lib/shippingMethods.ts (editable in Admin → ارسال). */

export interface PricedLine { id: string; productId?: number; name: string; unitPrice: number; qty: number; url: string; category: string }

/**
 * Resolve a cart id ("12" for a product, "pack3" for a bundle) to its
 * authoritative server-side price. Never trust prices sent by the browser.
 */
export function priceLine(id: string, qty: number): PricedLine | { error: string } {
  if (!Number.isInteger(qty) || qty < 1 || qty > 20) return { error: `invalid quantity for ${id}` };
  const products = getProducts();
  const pack = /^pack(\d+)$/.exec(id);
  if (pack) {
    const k = getPack(Number(pack[1]));
    if (!k) return { error: "این پکیج دیگر موجود نیست" };
    const items = k.ids.map((pid) => products.find((p) => p.id === pid));
    if (items.some((p) => !p || p.out || p.soon)) return { error: `${k.name} ناموجود است` };
    return { id, name: k.name, unitPrice: k.price, qty, url: "/#packs", category: "pack" };
  }
  const p = products.find((x) => String(x.id) === id);
  if (!p) return { error: "این محصول دیگر موجود نیست" };
  if (p.out || p.soon) return { error: `${p.name} در حال حاضر قابل خرید نیست` };
  return { id, productId: p.id, name: p.name, unitPrice: p.price, qty, url: productPath(p), category: p.cat };
}
