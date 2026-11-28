"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Pack, Product } from "@/data/catalog";

interface Catalog { products: Product[]; packs: Pack[]; byId: (id: number) => Product | undefined }
const Ctx = createContext<Catalog>({ products: [], packs: [], byId: () => undefined });

/** Server pages load products/packs from the DB and hand them to client components through this. */
export function CatalogProvider({ products, packs, children }: { products: Product[]; packs: Pack[]; children: ReactNode }) {
  const value = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return { products, packs, byId: (id: number) => map.get(id) };
  }, [products, packs]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useCatalog = () => useContext(Ctx);
