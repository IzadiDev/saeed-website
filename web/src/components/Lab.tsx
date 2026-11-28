"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { CONCERNS, INGREDIENTS } from "@/data/catalog";
import { useCatalog } from "./Catalog";
import { fa, toman } from "@/lib/format";
import { prefersReducedMotion } from "@/lib/motion";
import { productLine, useStore } from "@/lib/store";
import { ProductArt } from "./ProductArt";
import { Reveal } from "./Reveal";

/* ---------- diagnosis lab ---------- */
export function Lab() {
  const [key, setKey] = useState(CONCERNS[0].key);
  const { add } = useStore();
  const { byId } = useCatalog();
  const stepsRef = useRef<HTMLDivElement>(null);
  const concern = CONCERNS.find((c) => c.key === key)!;
  // skip steps whose product was hidden/removed in the admin panel
  const steps = concern.steps.flatMap(([id, when, txt]) => { const p = byId(id); return p ? [{ p, when, txt }] : []; });
  const total = steps.reduce((s, { p }) => s + p.price, 0);

  const addAll = () => {
    const arts = stepsRef.current?.querySelectorAll(".step .art");
    steps.forEach(({ p }, i) => {
      if (!p.out && !p.soon) setTimeout(() => add(productLine(p), arts?.[i]), i * 150);
    });
  };

  return (
    <section className="section lab" id="lab">
      <Reveal className="section-head">
        <p className="eyebrow center"><span className="dot" />آزمایشگاه راز</p>
        <h2>مشکلت چیه؟ <em>راه حلش پیش ماست</em></h2>
        <p className="muted">یکی را انتخاب کن تا آیین مراقبتی مخصوص خودت را ببینی — یا <a className="gold" href="/quiz">تست یک‌دقیقه‌ای پوست و مو</a> را بزن.</p>
      </Reveal>
      <Reveal className="concerns" role="tablist">
        {CONCERNS.map((c) => (
          <button key={c.key} role="tab" aria-selected={c.key === key} className={`chip ${c.key === key ? "active" : ""}`} onClick={() => setKey(c.key)}>
            <span>{c.icon}</span>{c.label}
          </button>
        ))}
      </Reveal>
      {/* keyed by concern so the entrance animation replays */}
      <div className="ritual" aria-live="polite" key={key} ref={stepsRef}>
        <div className="ritual-steps">
          {steps.map(({ p, when, txt }, i) => {
            return (
              <Fragment key={p.id}>
                {i > 0 && <div className="connector" style={{ animationDelay: `${i * 0.18 - 0.06}s` }} />}
                <div className="step" style={{ animationDelay: `${i * 0.18}s` }}>
                  <div className="step-card">
                    <span className="step-num">مرحله {fa(i + 1)}</span><span className="step-when">{when}</span>
                    <div className="art"><ProductArt p={p} /></div>
                    <h4>{p.name}</h4><p>{txt}</p>
                    <div className="price">{toman(p.price)}</div>
                  </div>
                </div>
              </Fragment>
            );
          })}
        </div>
        <div className="ritual-foot">
          <span className="total">قیمت کل آیین: <b>{toman(total)}</b></span>
          <button className="btn btn-gold" onClick={addAll}>افزودن کل آیین به سبد</button>
        </div>
      </div>
    </section>
  );
}

/* ---------- ingredient orbit ---------- */
export function Orbit() {
  const [current, setCurrent] = useState(0);
  const [bar, setBar] = useState(0);
  const orbitRef = useRef<HTMLDivElement>(null);
  const nodes = useRef<(HTMLButtonElement | null)[]>([]);
  const paused = useRef(false);
  const currentRef = useRef(0);
  currentRef.current = current;

  // animate the "power" meter from 0 on every change
  useEffect(() => {
    setBar(0);
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setBar(INGREDIENTS[current].power)));
    return () => cancelAnimationFrame(r);
  }, [current]);

  useEffect(() => {
    const reduce = prefersReducedMotion();
    let angle = 0, tick = 0, raf = 0;
    const loop = () => {
      const o = orbitRef.current;
      if (o) {
        if (!paused.current && !reduce) angle += 0.0025;
        const size = o.clientWidth, r = size / 2;
        nodes.current.forEach((n, i) => {
          if (!n) return;
          const a = angle + (i / INGREDIENTS.length) * Math.PI * 2;
          const rad = (size < 440 ? (i % 2 ? 0.72 : 0.5) : (i % 2 ? 0.84 : 0.62)) * r;
          n.style.left = `${r + Math.cos(a) * rad}px`;
          n.style.top = `${r + Math.sin(a) * rad * 0.98}px`;
        });
        if (!paused.current && ++tick % 260 === 0) setCurrent((currentRef.current + 1) % INGREDIENTS.length);
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);

  const pick = (i: number) => { paused.current = true; setCurrent(i); };
  const ing = INGREDIENTS[current];

  return (
    <section className="section orbit-sec" id="ingredients">
      <Reveal className="orbit-copy">
        <p className="eyebrow"><span className="dot" />مواد مؤثره</p>
        <h2>قدرت طبیعت<br /><em className="green">در هر قطره</em></h2>
        <div className="ing-detail">
          <h3>{ing.name}</h3>
          <p>{ing.desc}</p>
          <div className="ing-meter"><span style={{ width: `${bar}%` }} /></div>
        </div>
      </Reveal>
      <Reveal className="orbit">
        <div ref={orbitRef} style={{ position: "absolute", inset: 0 }}>
          <div className="orbit-ring o1" />
          <div className="orbit-ring o2" />
          <div className="orbit-core"><span /></div>
          {INGREDIENTS.map((x, i) => (
            <button key={x.name} ref={(el) => { nodes.current[i] = el; }} className={`ing ${i === current ? "active" : ""}`}
              onMouseEnter={() => pick(i)} onFocus={() => pick(i)} onClick={() => pick(i)} onMouseLeave={() => (paused.current = false)}>
              <i style={{ width: 8, height: 8, borderRadius: "50%", background: x.color, boxShadow: `0 0 10px ${x.color}` }} />{x.name}
            </button>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
