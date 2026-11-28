"use client";
import { useState } from "react";
import { Deals, QuickView, Shop } from "./Shop";

/** Product grid + its quick-view dialog (shared state). */
export function HomeShop() {
  const [id, setId] = useState<number | null>(null);
  return (
    <>
      <Deals onQuickView={setId} />
      <Shop onQuickView={setId} />
      <QuickView id={id} onClose={() => setId(null)} />
    </>
  );
}
