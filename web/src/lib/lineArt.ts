import "server-only";
import type { ArtSpec } from "@/data/catalog";
import type { PricedLine } from "./pricing";
import { getProducts } from "./products";
import { getPacks } from "./packs";

/** Photo for an order line (product or pack), for order/invoice pages. */
export function lineArt(lines: PricedLine[]) {
  const products = getProducts({ includeHidden: true }), packs = getPacks({ includeHidden: true });
  type Art = ArtSpec & { img?: string; name: string };
  return lines.map((l) => {
    const pack = /^pack(\d+)$/.exec(l.id);
    const p = products.find((x) => x.id === l.productId);
    const art: Art = pack ? { img: packs.find((k) => k.id === Number(pack[1]))?.img, name: l.name } : p ? { ...p } : { name: l.name };
    return { line: l, art };
  });
}
