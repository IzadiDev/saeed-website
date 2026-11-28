"use client";
import { useRef, useState } from "react";
import type { Product } from "@/data/catalog";
import { fa } from "@/lib/format";
import { productLine, useStore } from "@/lib/store";

export function ProductActions({ p }: { p: Product }) {
  const { add } = useStore();
  const [qty, setQty] = useState(1);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="qv-actions" ref={ref}>
      <div className="qty qv-qty">
        <button aria-label="بیشتر" onClick={() => setQty((q) => Math.min(p.stock != null ? Math.max(1, p.stock) : 20, 20, q + 1))}>+</button>
        <span>{fa(qty)}</span>
        <button aria-label="کمتر" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
      </div>
      <button className="btn btn-gold" disabled={p.out || p.soon} onClick={() => {
        const art = document.querySelector(".pd-art");
        for (let i = 0; i < qty; i++) add(productLine(p), i ? null : art, i > 0);
      }}>{p.soon ? "به‌زودی" : p.out ? "ناموجود" : "افزودن به سبد"}</button>
    </div>
  );
}
