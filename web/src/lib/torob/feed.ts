import "server-only";
import { CATS, type Product } from "@/data/catalog";
import { getProducts } from "../products";
import { abs } from "../site";
import { productPath } from "../slug";

/* Builds Torob Product API v3 records.
   Spec: https://github.com/torob/Torob-Sync/blob/main/product_api_v3.md */

export const PAGE_SIZE = 100;

export interface TorobProduct {
  page_unique: string;
  page_url: string;
  title: string;
  current_price: number;
  old_price?: number;
  availability: boolean;
  category_name: string;
  image_links: string[];
  short_desc: string;
  spec: Record<string, string>;
  guarantee: string;
  date_added: string;
  date_updated?: string;
}

export const productUrl = (p: Product) => abs(productPath(p));

export function toTorob(p: Product): TorobProduct {
  const available = !p.out && !p.soon;
  return {
    page_unique: String(p.id),                 // stable forever
    page_url: productUrl(p),
    title: p.name.slice(0, 500),
    current_price: available ? p.price : 0,    // Toman; 0 when unavailable
    ...(available && p.old ? { old_price: p.old } : {}),
    availability: available,
    category_name: CATS[p.cat],
    // Torob wants ≥900×900 (≥600×600 is displayed). Illustrated products have no photo → hero image fallback.
    image_links: [abs(p.img ?? "/products/pack-hair.webp")],
    short_desc: p.desc.slice(0, 500),
    spec: {},
    guarantee: "ضمانت اصالت کالا",
    date_added: p.added,
    ...(p.updated ? { date_updated: p.updated } : {}),
  };
}

/** Products Torob may list — hidden ones are excluded. */
export const listed = () => getProducts();
