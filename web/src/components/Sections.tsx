"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND, CATEGORY_SEO, FAQ } from "@/data/catalog";
import { Logo } from "./Logo";
import { WishNavLink } from "./Wish";
import { SearchButton } from "./Search";
import { SocialRow, type PublicSocial } from "./Contact";

const cat = (k: keyof typeof CATEGORY_SEO) => `/category/${CATEGORY_SEO[k].slug}`;
import { useCatalog } from "./Catalog";
import { fa, toman } from "@/lib/format";
import { useStore, type Filter } from "@/lib/store";
import { ProductArt } from "./ProductArt";
import { Reveal } from "./Reveal";

/* ---------- nav ---------- */
export function Nav() {
  const { count, setOpen, cartBtnRef, setFilter } = useStore();
  const home = usePathname() === "/";
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(scrollY > 40);
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  useEffect(() => { document.body.classList.toggle("menu-open", menu); }, [menu]);

  const links: [string, string, Filter?][] = [
    ["/#lab", "آزمایشگاه راز"], [cat("hair"), "ریزش مو"], [cat("skin"), "مراقبت پوست"],
    ["/packs", "پکیج‌ها"], ["/blog", "مجله"], ["/#faq", "سوالات"],
  ];
  return (
    <header className={`nav ${scrolled ? "scrolled" : ""}`}>
      <Link href={home ? "#top" : "/"} className="logo" aria-label="صفحه اصلی">
        <Logo id="nav" />
      </Link>
      <nav className="links" aria-label="منوی اصلی">
        {links.map(([href, label, f]) => (
          <Link key={label} href={home && href.startsWith("/#") ? href.slice(1) : href} onClick={() => { if (f) setFilter(f); setMenu(false); }}>{label}</Link>
        ))}
      </nav>
      <SearchButton />
      <WishNavLink />
      <Link href="/account" className="acc-btn" aria-label="حساب کاربری">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      </Link>
      <button className="cart-btn" ref={cartBtnRef} aria-label="سبد خرید" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7z" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M9 7a3 3 0 0 1 6 0" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        <span className="cart-count">{fa(count)}</span>
      </button>
      <button className="menu-btn" aria-label="منو" aria-expanded={menu} onClick={() => setMenu((m) => !m)}><span /><span /></button>
    </header>
  );
}

/* ---------- marquee ---------- */
const MARQUEE = ["مورینگا", "خاویار", "کلاژن", "ویتامین C", "زغال فعال", "جوانه گندم", "گل رس دریایی"];
export function Marquee() {
  // rendered twice so the CSS loop is seamless
  const row = (copy: number) => MARQUEE.flatMap((w, i) => [<span key={`${copy}w${i}`}>{w}</span>, <i key={`${copy}i${i}`}>✦</i>]);
  return <div className="marquee" id="marquee" aria-hidden="true"><div className="track">{row(0)}{row(1)}</div></div>;
}

/* ---------- packs ---------- */
export function Packs({ asPage = false }: { asPage?: boolean }) {
  const H = asPage ? "h1" : "h2";
  const { add } = useStore();
  const { packs, byId } = useCatalog();
  if (packs.length === 0) return null;
  const artRefs = useRef<(HTMLDivElement | null)[]>([]);
  return (
    <section className="section packs" id="packs">
      <Reveal className="section-head">
        <p className="eyebrow center"><span className="dot" />پکیج‌های ویژه</p>
        <H>آیین کامل، <em>با قیمت کمتر</em></H>
      </Reveal>
      <div className="pack-row">
        {packs.map((k, i) => {
          const sum = k.ids.reduce((s, id) => s + (byId(id)?.price ?? 0), 0);
          return (
            <Reveal as="article" key={k.id} className="pack" style={{ ["--bg" as string]: k.bg, transitionDelay: `${i * 0.12}s` }}>
              <span className="tag">{k.tag}</span>
              <h3>{k.name}</h3>
              <p>{k.desc}</p>
              <div className="art photo" ref={(el: HTMLDivElement | null) => { artRefs.current[i] = el; }}><img src={k.img} alt={k.name} loading="lazy" /></div>
              <div className="row">
                <div>{sum > k.price && <><s style={{ opacity: 0.55, fontSize: 13 }}>{fa(sum)}</s><br /></>}<b>{toman(k.price)}</b></div>
                <button className="btn btn-gold" disabled={k.ids.some((id) => !byId(id) || byId(id)!.out || byId(id)!.soon)} onClick={() => add({ id: `pack${k.id}`, name: k.name, price: k.price, art: { name: k.name, img: k.img } }, artRefs.current[i])}>خرید پکیج</button>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- FAQ ---------- */
export function Faq() {
  return (
    <section className="section faq" id="faq">
      <Reveal className="section-head">
        <p className="eyebrow center"><span className="dot" />سوالات پرتکرار</p>
        <h2>هر چیزی که <em>باید بدانی</em></h2>
      </Reveal>
      <Reveal className="faq-list">
        {FAQ.map(([q, a], i) => (
          <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </Reveal>
    </section>
  );
}

/* ---------- footer ---------- */
export type FooterTrust = { enamad: { href: string; img: string } | null; samandehi: { verify: string; logo: string } | null };
export function Footer({ social, trust }: { social?: PublicSocial; trust?: FooterTrust }) {
  return (
    <footer className="footer">
      <div className="footer-top">
        <div className="footer-brand">
          <Link href="/" className="logo" aria-label="صفحه اصلی"><Logo id="foot" /></Link>
          <p>فروشگاه آنلاین محصولات مراقبت پوست، مو، آرایشی و سلامت.</p>
          {social && <SocialRow s={social} />}
          {social?.hours && <p className="footer-hours">پاسخگویی: {social.hours}{social.phone && <> · <a href={`tel:${social.phone.replace(/[^\d+]/g, "")}`} dir="ltr">{social.phone}</a></>}</p>}
        </div>
        <div>
          <h4>محصولات</h4>
          <Link href={cat("hair")}>ریزش مو</Link><Link href={cat("skin")}>مراقبت پوستی</Link><Link href={cat("makeup")}>آرایشی بهداشتی</Link><Link href={cat("health")}>مکمل و سلامت</Link><Link href="/packs">پکیج‌ها</Link><Link href="/quiz">تست پوست و مو</Link><Link href="/blog">مجله سامر اسکین</Link>
        </div>
        <div>
          <h4>همراه ما باشید</h4>
          <Link href="/درباره-ما">درباره ما</Link><Link href="/تماس-با-ما">تماس با ما</Link><Link href="/قوانین-و-مقررات">قوانین و مقررات</Link><Link href="/account">حساب کاربری</Link><Link href="/wishlist">علاقه‌مندی‌ها</Link>
        </div>
      </div>
      {(trust?.enamad || trust?.samandehi) && (
        <div className="trust-row">
          {trust.enamad && (
            <a href={trust.enamad.href} target="_blank" rel="noopener" referrerPolicy="origin" className="trust-badge" aria-label="نماد اعتماد الکترونیکی">
              <img src={trust.enamad.img} alt="نماد اعتماد الکترونیکی" referrerPolicy="origin" width={90} height={90} loading="lazy" style={{ cursor: "pointer" }} />
            </a>
          )}
          {trust.samandehi && (
            <a href={trust.samandehi.verify} target="_blank" rel="noopener" className="trust-badge" aria-label="نشان ساماندهی">
              <img src={trust.samandehi.logo} alt="نشان ساماندهی" width={90} height={90} loading="lazy" />
            </a>
          )}
        </div>
      )}
      <p className="copy">© ۱۴۰۵ {BRAND} — تمامی حقوق محفوظ است.</p>
    </footer>
  );
}

/* ---------- cart drawer + toast ---------- */
export function CartDrawer() {
  const { lines, total, open, setOpen, changeQty } = useStore();
  return (
    <>
      <div className="scrim" onClick={() => setOpen(false)} />
      <aside className="drawer" aria-label="سبد خرید" aria-hidden={!open} inert={!open}>
        <div className="drawer-head">
          <h3>سبد آیین شما</h3>
          <button className="x" aria-label="بستن" onClick={() => setOpen(false)}>✕</button>
        </div>
        <div className="drawer-items">
          {lines.length === 0 ? (
            <div className="empty">
              <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 13H7L6 7z" fill="none" stroke="currentColor" strokeWidth="1.2" /><path d="M9 7a3 3 0 0 1 6 0" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
              <p>سبد شما خالی است</p>
            </div>
          ) : lines.map((l) => (
            <div className="c-item" key={l.id}>
              <div className="thumb"><ProductArt p={l.art} /></div>
              <div><h5>{l.name}</h5><div className="pr">{toman(l.price)}</div></div>
              <div className="qty">
                <button aria-label="بیشتر" onClick={() => changeQty(l.id, 1)}>+</button>
                <span>{fa(l.qty)}</span>
                <button aria-label="کمتر" onClick={() => changeQty(l.id, -1)}>−</button>
              </div>
            </div>
          ))}
        </div>
        <div className="drawer-foot">
          <div className="sum"><span>جمع کل</span><b>{toman(total)}</b></div>
          {lines.length > 0
            ? <Link className="btn btn-gold block" href="/checkout" onClick={() => setOpen(false)}>ادامه و پرداخت</Link>
            : <button className="btn btn-gold block" disabled>سبد خالی است</button>}
          <p className="tiny">پرداخت شتاب · اقساطی با ترب‌پی و اسنپ‌پی · بدون ثبت‌نام</p>
        </div>
      </aside>
    </>
  );
}

export function Toast() {
  const { toastMsg, toastShown } = useStore();
  return <div className={`toast ${toastShown ? "show" : ""}`} role="status">{toastMsg}</div>;
}

export function CursorGlow() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = (e: PointerEvent) => { if (ref.current) { ref.current.style.left = `${e.clientX}px`; ref.current.style.top = `${e.clientY}px`; } };
    addEventListener("pointermove", on, { passive: true });
    return () => removeEventListener("pointermove", on);
  }, []);
  return <div className="cursor-glow" ref={ref} aria-hidden="true" />;
}
