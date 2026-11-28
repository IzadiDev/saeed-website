import "server-only";
import { statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { CATS } from "@/data/catalog";
import { getProducts } from "./products";
import { abs } from "./site";
import { productPath } from "./slug";
import { skuFor } from "./sku";

/* Product export for marketplaces without a public API (Snapp Shop seller
   panel, Snapp Market / Express). Upload via each panel's bulk-import, or
   hand to their onboarding team. Barcode/GTIN must be filled per product —
   Snapp Market lists items by barcode. */

const COLUMNS = ["sku", "barcode", "title", "category", "brand", "price_toman", "price_rial", "old_price_toman", "in_stock", "image_url", "product_url", "description"] as const;

const esc = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function marketplaceRows() {
  return getProducts().map((p) => ({
    sku: skuFor(p.id),
    barcode: p.barcode ?? "", // empty until the real GTIN is entered on the product page
    title: p.name,
    category: CATS[p.cat],
    brand: "",
    price_toman: p.price,
    price_rial: p.price * 10,
    old_price_toman: p.old ?? "",
    in_stock: p.out || p.soon ? "no" : "yes",
    image_url: p.img ? abs(p.img) : "",
    product_url: abs(productPath(p)),
    description: p.desc,
  }));
}

/** UTF-8 CSV with BOM so Excel shows Persian correctly. */
export function marketplaceCsv() {
  const rows = marketplaceRows();
  return "﻿" + [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => esc(r[c])).join(","))].join("\r\n") + "\r\n";
}

/* The file the seller panels are uploaded from lives next to the database. The
   feed writes it on every request, so the copy on disk can never drift from
   what /feeds/marketplace.csv serves. */

export function mirrorFile(): string {
  return join(dirname(resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH || "./data/shop.db")), "marketplace-products.csv");
}

/** Writes the CSV to disk; returns the path. */
export function saveMarketplaceCsv(csv: string): string {
  const file = mirrorFile();
  writeFileSync(file, csv);
  return file;
}

/** Size/mtime of the copy on disk, or null when it has never been written. */
export function mirrorInfo(): { size: number; mtime: Date } | null {
  try {
    const st = statSync(mirrorFile());
    return { size: st.size, mtime: st.mtime };
  } catch {
    return null;
  }
}
