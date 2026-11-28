"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CATS } from "@/data/catalog";
import { useCatalog } from "@/components/Catalog";
import { ProductArt } from "@/components/ProductArt";
import { NotifyMe } from "@/components/Wish";
import { fa, toman } from "@/lib/format";
import { productPath } from "@/lib/slug";
import { productLine, useStore } from "@/lib/store";
import { useWishlist } from "@/lib/wishlist";

export function WishlistView() {
  const { ids, remove } = useWishlist();
  const { byId } = useCatalog();
  const { add } = useStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const items = ids.map(byId).filter((p) => !!p);
  const buyable = items.filter((p) => !p.out && !p.soon);

  return (
    <main className="page">
      <header className="page-head">
        <h1>علاقه‌<em>مندی‌ها</em></h1>
        <p className="muted">محصولاتی که پسندیده‌اید، روی همین دستگاه ذخیره می‌شوند.</p>
      </header>
      {!mounted ? null : items.length === 0 ? (
        <div className="empty-state">
          <svg viewBox="0 0 24 24" className="wish-empty" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
          <h2>هنوز چیزی اضافه نکرده‌اید</h2>
          <p className="muted">روی ♡ کنار هر محصول بزنید تا اینجا بماند.</p>
          <Link className="btn btn-gold" href="/#shop">مشاهده محصولات</Link>
        </div>
      ) : (
        <>
          {buyable.length > 1 && (
            <div className="wish-bar">
              <span>{fa(buyable.length)} محصول موجود — جمعاً {toman(buyable.reduce((s, p) => s + p.price, 0))}</span>
              <button className="btn btn-gold" onClick={() => buyable.forEach((p, i) => add(productLine(p), null, i > 0))}>افزودن همه به سبد</button>
            </div>
          )}
          <ul className="wish-list">
            {items.map((p) => (
              <li key={p.id} className="wish-item glass-card" style={{ ["--glow" as string]: p.glow }}>
                <Link href={productPath(p)} className={`wish-art p-art ${p.img ? "photo" : ""}`}><ProductArt p={p} /></Link>
                <div className="wish-body">
                  <span className="p-cat">{CATS[p.cat]}</span>
                  <Link href={productPath(p)} className="wish-name">{p.name}</Link>
                  <div className="p-price">{p.old && <s>{fa(p.old)}</s>}<b>{fa(p.price)}</b><small>تومان</small></div>
                  {p.out || p.soon ? <NotifyMe productId={p.id} soon={p.soon} /> : (
                    <button className="btn btn-gold" onClick={(e) => add(productLine(p), e.currentTarget.closest("li")?.querySelector(".wish-art"))}>افزودن به سبد</button>
                  )}
                </div>
                <button className="wish-x" aria-label={`حذف ${p.name}`} onClick={() => remove(p.id)}>×</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
