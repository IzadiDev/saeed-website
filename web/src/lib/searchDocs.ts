import { CATEGORY_SEO, CATS, type Category, type Pack, type Product } from "@/data/catalog";
import type { Doc } from "./search";
import { productPath } from "./slug";

/** Turn the catalog into searchable documents (works in browser and server). */
export function catalogDocs(products: Product[], packs: Pack[]): Doc[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return [
    ...products.filter((p) => !p.hidden).map((p): Doc => ({
      kind: "product", id: `p${p.id}`, title: p.name, text: `${p.desc} ${CATS[p.cat]}`, href: productPath(p), img: p.img, price: p.price,
      sub: CATS[p.cat], unavailable: !!(p.out || p.soon),
    })),
    ...packs.filter((k) => !k.hidden).map((k): Doc => ({
      kind: "pack", id: `k${k.id}`, title: k.name, text: `پکیج ${k.desc} ${k.tag} ${k.ids.map((i) => byId.get(i)?.name ?? "").join(" ")}`,
      href: "/packs", img: k.img, price: k.price, sub: "پکیج",
    })),
    ...(Object.keys(CATS) as Category[]).map((c): Doc => ({ kind: "category", id: `c${c}`, title: CATS[c], text: CATEGORY_SEO[c].h1, href: `/category/${CATEGORY_SEO[c].slug}`, sub: "دسته‌بندی" })),
  ];
}
