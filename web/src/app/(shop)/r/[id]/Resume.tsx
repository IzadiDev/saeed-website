"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useCatalog } from "@/components/Catalog";
import { productLine, useStore } from "@/lib/store";

export const PREFILL_KEY = "summerskin-prefill";

export function Resume({ items, prefill, coupon }: { items: { id: string; qty: number }[]; prefill: Record<string, string>; coupon: string }) {
  const { ready, clear, add } = useStore();
  const { byId, packs } = useCatalog();
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    clear();
    for (const it of items) {
      const pack = /^pack(\d+)$/.exec(it.id);
      const k = pack ? packs.find((x) => x.id === Number(pack[1])) : null;
      const p = pack ? null : byId(Number(it.id));
      const line = k && !k.hidden ? { id: it.id, name: k.name, price: k.price, art: { name: k.name, img: k.img } } : p && !p.out && !p.soon ? productLine(p) : null;
      if (line) for (let i = 0; i < it.qty; i++) add(line, null, true);
    }
    try { sessionStorage.setItem(PREFILL_KEY, JSON.stringify(prefill)); } catch { /* private mode */ }
    router.replace(`/checkout${coupon ? `?coupon=${encodeURIComponent(coupon)}` : ""}`);
  }, [ready, items, prefill, coupon, byId, packs, clear, add, router]);
  return <main className="page"><p className="muted" style={{ textAlign: "center", padding: "80px 0" }}>در حال بازگرداندن سبد خرید شما…</p></main>;
}
