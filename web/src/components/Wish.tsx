"use client";
import Link from "next/link";
import { useState } from "react";
import { fa } from "@/lib/format";
import { useWishlist } from "@/lib/wishlist";

const Heart = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

/** Heart toggle for cards, the quick view and the product page. */
export function WishButton({ id, name, className = "" }: { id: number; name: string; className?: string }) {
  const { has, toggle } = useWishlist();
  const on = has(id);
  const [pop, setPop] = useState(false);
  return (
    <button type="button" className={`wish ${on ? "on" : ""} ${pop ? "pop" : ""} ${className}`} aria-pressed={on}
      aria-label={on ? `حذف ${name} از علاقه‌مندی‌ها` : `افزودن ${name} به علاقه‌مندی‌ها`} title={on ? "در علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
      onClick={(e) => { e.stopPropagation(); toggle(id); setPop(true); setTimeout(() => setPop(false), 500); }}>
      <Heart on={on} />
    </button>
  );
}

/** Header link with a live count. */
export function WishNavLink() {
  const { ids } = useWishlist();
  return (
    <Link href="/wishlist" className="acc-btn wish-nav" aria-label={`علاقه‌مندی‌ها (${fa(ids.length)})`}>
      <Heart on={ids.length > 0} />
      {ids.length > 0 && <span className="cart-count">{fa(ids.length)}</span>}
    </Link>
  );
}

/** "Tell me when it's back" — SMS sign-up for out-of-stock / coming-soon products. */
export function NotifyMe({ productId, soon, phone: initial = "" }: { productId: number; soon?: boolean; phone?: string }) {
  const [phone, setPhone] = useState(initial);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy"); setErr("");
    try {
      const r = await fetch("/api/restock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, phone }) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error || "ثبت نشد"); setState("idle"); return; }
      setState("done");
    } catch { setErr("ارتباط برقرار نشد"); setState("idle"); }
  };
  if (state === "done") return <p className="notify done" role="status">✓ ثبت شد. به محض {soon ? "عرضه" : "موجود شدن"}، با پیامک خبرتان می‌کنیم.</p>;
  return (
    <form className="notify" onSubmit={submit}>
      <b>{soon ? "اولین نفری باشید که باخبر می‌شود" : "موجود شد، خبرم کن"}</b>
      <div className="notify-row">
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="۰۹۱۲۱۲۳۴۵۶۷" inputMode="tel" dir="ltr" aria-label="شماره موبایل" required />
        <button className="btn btn-gold" disabled={state === "busy"}>{state === "busy" ? "…" : "خبرم کن"}</button>
      </div>
      {err && <small role="alert">{err}</small>}
    </form>
  );
}
