"use client";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { CATS, type Product } from "@/data/catalog";
import { useCatalog } from "./Catalog";
import { productPath } from "@/lib/slug";
import { Stars } from "./Stars";
import { discount, fa, toman } from "@/lib/format";
import { canHover, prefersReducedMotion } from "@/lib/motion";
import { productLine, useStore, type Filter } from "@/lib/store";
import { ProductArt } from "./ProductArt";
import { Reveal } from "./Reveal";
import { NotifyMe, WishButton } from "./Wish";
import { Countdown } from "./Countdown";

const FILTERS: [Filter, string][] = [["all", "همه"], ["hair", "ریزش مو"], ["skin", "مراقبت پوستی"], ["makeup", "آرایشی"], ["health", "سلامت"]];

function ProductCard({ p, index, onQuickView }: { p: Product; index: number; onQuickView: (id: number) => void }) {
  const { add } = useStore();
  const artRef = useRef<HTMLDivElement>(null);
  const off = discount(p.price, p.old);
  const tilt = canHover() && !prefersReducedMotion();

  const onMove = (e: RPointerEvent<HTMLElement>) => {
    if (!tilt) return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--ry", `${(px - 0.5) * 14}deg`);
    el.style.setProperty("--rx", `${(0.5 - py) * 10}deg`);
    el.style.setProperty("--mx", `${px * 100}%`);
    el.style.setProperty("--my", `${py * 100}%`);
  };
  const onLeave = (e: RPointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  };

  return (
    <article className="p-card" data-id={p.id} style={{ ["--glow" as string]: p.glow, animationDelay: `${(index % 4) * 0.07}s` }} onPointerMove={onMove} onPointerLeave={onLeave}>
      {p.soon ? <span className="badge soon">به‌زودی</span> : p.out ? <span className="badge out">ناموجود</span> : off ? <span className={`badge ${p.saleEnds ? "deal" : ""}`}>{p.saleEnds ? "⚡ " : ""}{fa(off)}٪</span> : null}
      <WishButton id={p.id} name={p.name} />
      <div ref={artRef} className={`p-art ${p.img ? "photo" : ""}`} tabIndex={0} role="button" aria-label={`مشاهده سریع ${p.name}`}
        onClick={() => onQuickView(p.id)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onQuickView(p.id); } }}>
        <ProductArt p={p} />
        <span className="qv-hint">مشاهده سریع</span>
      </div>
      <div className="p-cat">{CATS[p.cat]}</div>
      <h3 className="p-name"><a href={productPath(p)} onClick={(e) => { e.preventDefault(); onQuickView(p.id); }}>{p.name}</a></h3>
      {p.saleEnds && !p.out && !p.soon && <Countdown ends={p.saleEnds} className="card-cd" />}
      {!p.out && !p.soon && p.stock != null && p.stock <= (p.lowStock ?? 3) && <span className="low-stock">فقط {fa(p.stock)} عدد باقی مانده</span>}
      {p.rating && <span className="card-rating"><Stars value={p.rating.avg} /> {fa(p.rating.count)}</span>}
      <div className="p-foot">
        <div className="p-price">{p.old && <s>{fa(p.old)}</s>}<b>{fa(p.price)}</b><small>تومان</small></div>
        <button className="add" disabled={p.out || p.soon} aria-label={`افزودن ${p.name} به سبد`} onClick={() => add(productLine(p), artRef.current)}>+</button>
      </div>
    </article>
  );
}

/** Home strip of live timed sales (Digikala-style "شگفت‌انگیز"), soonest-ending first. */
export function Deals({ onQuickView }: { onQuickView: (id: number) => void }) {
  const { products } = useCatalog();
  const deals = products.filter((p) => p.saleEnds && !p.out && !p.soon).sort((a, b) => a.saleEnds!.localeCompare(b.saleEnds!));
  if (!deals.length) return null;
  return (
    <section className="section deals" id="deals">
      <Reveal className="shop-head">
        <div>
          <p className="eyebrow"><span className="dot" />فقط برای مدت محدود</p>
          <h2>پیشنهاد <em>شگفت‌انگیز</em></h2>
        </div>
        <Countdown ends={deals[0].saleEnds!} label="نزدیک‌ترین پایان" className="deals-cd" />
      </Reveal>
      <div className="grid">
        {deals.map((p, i) => <ProductCard key={p.id} p={p} index={i} onQuickView={onQuickView} />)}
      </div>
    </section>
  );
}

export function Shop({ onQuickView }: { onQuickView: (id: number) => void }) {
  const { filter, setFilter } = useStore();
  const { products } = useCatalog();
  const items = products.filter((p) => filter === "all" || p.cat === filter);
  return (
    <section className="section shop" id="shop">
      <Reveal className="shop-head">
        <div>
          <p className="eyebrow"><span className="dot" />قفسه سامر اسکین</p>
          <h2>جدیدترین <em>محصولات</em></h2>
        </div>
        <div className="filters" role="tablist">
          {FILTERS.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={filter === k} className={`chip ${filter === k ? "active" : ""}`} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
      </Reveal>
      <div className="grid">
        {/* key includes the filter so cards re-run their entrance animation */}
        {items.map((p, i) => <ProductCard key={`${filter}-${p.id}`} p={p} index={i} onQuickView={onQuickView} />)}
      </div>
    </section>
  );
}

/* ---------- quick view (native <dialog>) ---------- */
export function QuickView({ id, onClose }: { id: number | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const [qty, setQty] = useState(1);
  const { add } = useStore();
  const { byId } = useCatalog();
  const p = id != null ? byId(id) ?? null : null;

  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (p && !d.open) { setQty(1); d.showModal(); }
    if (!p && d.open) d.close();
  }, [p]);

  const addToCart = () => {
    if (!p) return;
    const rect = artRef.current!.getBoundingClientRect();
    onClose();
    for (let i = 0; i < qty; i++) add(productLine(p), i ? null : { getBoundingClientRect: () => rect }, i > 0);
  };

  const off = p ? discount(p.price, p.old) : 0;
  return (
    <dialog className="quick-view" ref={ref} aria-labelledby="qvTitle" onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button className="x qv-close" aria-label="بستن" onClick={onClose}>✕</button>
      {p && (
        <div className="qv-body">
          <div ref={artRef} className={`qv-art ${p.img ? "photo" : ""}`} style={{ ["--glow" as string]: p.glow }}>
            <ProductArt p={p} />
            {off > 0 && <span className="badge">{fa(off)}٪</span>}
          </div>
          <div className="qv-info">
            <div className="p-cat">{CATS[p.cat]}</div>
            <h3 id="qvTitle">{p.name}</h3>
            <p className="qv-desc">{p.desc}</p>
            <a className="qv-more" href={productPath(p)}>مشاهده صفحه کامل محصول ←</a>
            <ul className="qv-perks"><li>✦ ضمانت اصالت کالا</li><li>✦ ارسال به سراسر ایران</li><li>✦ پرداخت امن شتاب</li></ul>
            {p.saleEnds && !p.out && !p.soon && <div className="deal-bar"><span className="deal-tag">⚡ شگفت‌انگیز</span><Countdown ends={p.saleEnds} label="پایان تا" /></div>}
            <div className="qv-price">{p.old && <s>{toman(p.old)}</s>}<b>{toman(p.price)}</b></div>
            <div className="qv-actions">
              <div className="qty qv-qty">
                <button aria-label="بیشتر" onClick={() => setQty((q) => Math.min(p.stock != null ? Math.max(1, p.stock) : 20, 20, q + 1))}>+</button>
                <span>{fa(qty)}</span>
                <button aria-label="کمتر" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              </div>
              <button className="btn btn-gold" disabled={p.out || p.soon} onClick={addToCart}>{p.soon ? "به‌زودی" : p.out ? "ناموجود" : "افزودن به سبد"}</button>
              <WishButton id={p.id} name={p.name} className="wish-inline" />
            </div>
            {(p.out || p.soon) && <NotifyMe key={p.id} productId={p.id} soon={p.soon} />}
          </div>
        </div>
      )}
    </dialog>
  );
}
