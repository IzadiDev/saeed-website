"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { fa } from "@/lib/format";
import { POPULAR, search, type Doc } from "@/lib/search";
import { catalogDocs } from "@/lib/searchDocs";
import { useCatalog } from "./Catalog";

const KIND_FA: Record<Doc["kind"], string> = { product: "محصول", pack: "پکیج", post: "مقاله", category: "دسته" };

/** Header button + full-screen instant search (Ctrl+K or "/" to open). */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? "");
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setOpen(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button type="button" className="acc-btn search-btn" aria-label="جستجو" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      {open && <SearchPanel onClose={() => setOpen(false)} />}
    </>
  );
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const { products, packs } = useCatalog();
  const docs = useMemo(() => catalogDocs(products, packs), [products, packs]);
  const [q, setQ] = useState("");
  const [posts, setPosts] = useState<Doc[]>([]);
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const results = useMemo(() => (q.trim() ? search(docs, q, 8) : []), [docs, q]);
  const all = [...results, ...posts];

  useEffect(() => {
    input.current?.focus();
    document.body.classList.add("search-open");
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.classList.remove("search-open"); window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  // articles from the server (debounced); a pause in typing also records the search
  useEffect(() => {
    setSel(0);
    if (q.trim().length < 2) { setPosts([]); return; }
    const ctl = new AbortController();
    const t1 = setTimeout(() => fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal }).then((r) => r.json()).then((j) => setPosts(j.posts)).catch(() => {}), 180);
    const t2 = setTimeout(() => fetch(`/api/search?log=1&q=${encodeURIComponent(q)}`).catch(() => {}), 1500);
    return () => { ctl.abort(); clearTimeout(t1); clearTimeout(t2); };
  }, [q]);

  const go = (href: string) => { onClose(); router.push(href); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, all.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (all[sel] && q.trim()) go(all[sel].href); else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`); }
  };

  return (
    <div className="search-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="search-panel" role="dialog" aria-modal="true" aria-label="جستجو">
        <div className="search-input">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown} placeholder="جستجوی محصول، برند یا مشکل… (مثلاً شامپو ضد ریزش)"
            role="combobox" aria-expanded={all.length > 0} aria-controls="search-list" aria-activedescendant={all[sel] ? `sr-${all[sel].id}` : undefined} enterKeyHint="search" />
          <button type="button" onClick={onClose} aria-label="بستن">✕</button>
        </div>
        {!q.trim() ? (
          <div className="search-empty">
            <b>جستجوهای پرطرفدار</b>
            <div className="search-chips">{POPULAR.map((p) => <button key={p} className="chip" onClick={() => setQ(p)}>{p}</button>)}</div>
            <Link href="/quiz" className="search-quiz" onClick={onClose}>نمی‌دانید چه بخرید؟ <b>تست یک‌دقیقه‌ای پوست و مو ←</b></Link>
          </div>
        ) : all.length === 0 ? (
          <div className="search-empty">
            <b>نتیجه‌ای برای «{q}» پیدا نشد</b>
            <p className="muted">املای دیگری امتحان کنید یا از دسته‌بندی‌ها دیدن کنید.</p>
            <div className="search-chips">{POPULAR.slice(0, 4).map((p) => <button key={p} className="chip" onClick={() => setQ(p)}>{p}</button>)}</div>
          </div>
        ) : (
          <ul className="search-list" id="search-list" role="listbox">
            {all.map((d, i) => (
              <li key={d.id} id={`sr-${d.id}`} role="option" aria-selected={i === sel}>
                <Link href={d.href} className={`search-item ${i === sel ? "on" : ""}`} onMouseEnter={() => setSel(i)} onClick={(e) => { e.preventDefault(); go(d.href); }}>
                  <span className="search-thumb">{d.img ? <img src={d.img} alt="" loading="lazy" /> : <i>{d.kind === "category" ? "▦" : "✦"}</i>}</span>
                  <span className="search-text"><b>{d.title}</b><small>{KIND_FA[d.kind]}{d.sub && d.sub !== "پکیج" && d.kind !== "category" && d.kind !== "post" ? ` · ${d.sub}` : ""}{d.unavailable ? " · ناموجود" : ""}</small></span>
                  {d.price != null && <span className="search-price">{fa(d.price)}<small> تومان</small></span>}
                </Link>
              </li>
            ))}
            <li><Link href={`/search?q=${encodeURIComponent(q.trim())}`} className="search-all" onClick={(e) => { e.preventDefault(); go(`/search?q=${encodeURIComponent(q.trim())}`); }}>مشاهده همه‌ی نتایج «{q}» ←</Link></li>
          </ul>
        )}
        <p className="search-hint">↑ ↓ برای انتخاب · Enter برای باز کردن · Esc برای بستن</p>
      </div>
    </div>
  );
}
