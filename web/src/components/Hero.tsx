"use client";
import { useEffect, useRef } from "react";
import { Bottle } from "./ProductArt";
import { prefersReducedMotion } from "@/lib/motion";

/* ---------- silk hair strands (canvas) ---------- */
function SilkCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    const hero = c.parentElement!;
    const reduce = prefersReducedMotion();
    let w = 0, h = 0, raf = 0, t = 0, running = true;
    type Strand = { off: number; amp: number; freq: number; speed: number; phase: number; width: number; alpha: number };
    type Dust = { x: number; y: number; r: number; s: number; p: number };
    let strands: Strand[] = [], dust: Dust[] = [];
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, power: 0 };

    const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = w < 600 ? 70 : w < 1100 ? 110 : 150;
      strands = Array.from({ length: n }, () => ({
        off: gauss() * 0.16, amp: 6 + Math.random() * 26, freq: 0.003 + Math.random() * 0.004,
        speed: 0.3 + Math.random() * 0.5, phase: Math.random() * Math.PI * 2,
        width: 0.35 + Math.random() * 1.1, alpha: 0.12 + Math.random() * 0.5,
      }));
      dust = Array.from({ length: w < 600 ? 30 : 70 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + 0.3, s: Math.random() * 0.3 + 0.05, p: Math.random() * 6 }));
    }

    function frame() {
      if (!running) return;
      t += 0.016;
      mouse.x += (mouse.tx - mouse.x) * 0.08;
      mouse.y += (mouse.ty - mouse.y) * 0.08;
      mouse.power += ((mouse.tx > -999 ? 1 : 0) - mouse.power) * 0.05;
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createRadialGradient(w * 0.3, h * 0.55, 0, w * 0.3, h * 0.55, Math.max(w, h) * 0.7);
      bg.addColorStop(0, "#2a142455"); bg.addColorStop(1, "#0f0a0e00");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

      // shimmer travelling right → left (RTL reading direction)
      const s = ((t * 0.07) % 1.6) - 0.3;
      const grad = ctx.createLinearGradient(w, 0, 0, 0);
      const stop = (o: number, col: string) => grad.addColorStop(Math.min(1, Math.max(0, o)), col);
      stop(0, "rgba(226,192,141,0.08)");
      stop(s - 0.2, "rgba(226,192,141,0.35)");
      stop(s, "rgba(255,244,220,1)");
      stop(s + 0.2, "rgba(241,207,196,0.4)");
      stop(1, "rgba(157,181,138,0.12)");

      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = grad;
      const step = w < 600 ? 28 : 22;
      const R = Math.min(w, h) * 0.22;
      const mobile = w < 1024;
      for (const st of strands) {
        ctx.beginPath();
        ctx.lineWidth = st.width;
        ctx.globalAlpha = st.alpha;
        let px: number | undefined, py = 0;
        for (let x = -60; x <= w + 60; x += step) {
          const flow = Math.sin(x * 0.0016 + t * 0.35) * h * 0.13 + Math.sin(x * 0.004 - t * 0.5) * h * 0.03;
          const base = h * (mobile ? 0.62 : 0.52) + st.off * h + (x / w - 0.5) * h * -0.18;
          let y = base + flow + Math.sin(x * st.freq + t * st.speed + st.phase) * st.amp;
          const dx = x - mouse.x, dy = y - mouse.y;
          const f = Math.exp(-(dx * dx + dy * dy) / (R * R)) * mouse.power;
          y += (dy >= 0 ? 1 : -1) * f * R * 0.55;
          if (px === undefined) ctx.moveTo(x, y);
          else ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
          px = x; py = y;
        }
        ctx.stroke();
      }
      for (const d of dust) {
        d.y -= d.s; d.x += Math.sin(t + d.p) * 0.2;
        if (d.y < -5) { d.y = h + 5; d.x = Math.random() * w; }
        ctx.globalAlpha = 0.3 + Math.sin(t * 2 + d.p) * 0.3;
        ctx.fillStyle = "#f3dcb2";
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      if (!reduce) raf = requestAnimationFrame(frame);
    }

    const onMove = (e: PointerEvent) => { const r = c.getBoundingClientRect(); mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top; };
    const onLeave = () => { mouse.tx = mouse.ty = -9999; };
    resize();
    addEventListener("resize", resize);
    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerleave", onLeave);
    const io = new IntersectionObserver(([en]) => {
      const was = running; running = en.isIntersecting;
      if (running && !was && !reduce) frame();
    });
    io.observe(hero);
    frame();
    return () => {
      running = false; cancelAnimationFrame(raf); io.disconnect();
      removeEventListener("resize", resize);
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas id="silk" ref={ref} aria-hidden="true" />;
}

/* ---------- word-by-word headline (keeps Persian letters joined) ---------- */
function Words({ text, start }: { text: string; start: number }) {
  return <>{text.split(" ").map((word, i) => (
    <span key={i}><span className="w" style={{ animationDelay: `${0.25 + (start + i) * 0.14}s` }}>{word}</span>{" "}</span>
  ))}</>;
}

export function Hero() {
  const bottleRef = useRef<HTMLDivElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const onMove = (e: PointerEvent) => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      if (bottleRef.current) bottleRef.current.style.transform = `translate(${x * -24}px, ${y * -18}px) rotate(${x * -6}deg)`;
      visualRef.current?.querySelectorAll<HTMLElement>(".float-tag").forEach((el, i) => {
        el.style.transform = `translate(${x * (14 + i * 10)}px, ${y * (10 + i * 8)}px)`;
      });
    };
    addEventListener("pointermove", onMove);
    return () => removeEventListener("pointermove", onMove);
  }, []);

  return (
    <section className="hero">
      <SilkCanvas />
      <div className="hero-inner">
        <div className="hero-copy">
          <p className="eyebrow"><span className="dot" />فرمول گیاهی مورینگا و خاویار</p>
          <h1 className="reveal-words">
            <Words text="رازِ موهایی" start={0} />
            <br />
            <em><Words text="که می‌درخشند" start={2} /></em>
          </h1>
          <p className="hero-sub">هر تار مو داستانی دارد. ما رازِ قوی‌تر شدن، درخشیدن و دوباره روییدنش را در قطره‌هایی از طبیعت پیدا کرده‌ایم.</p>
          <div className="hero-cta">
            <a href="/quiz" className="btn btn-gold">کشف آیین من</a>
            <a href="#shop" className="btn btn-ghost">مشاهده محصولات</a>
          </div>
        </div>
        <div className="hero-visual" ref={visualRef}>
          <div className="halo" />
          <div className="ring r1" /><div className="ring r2" />
          <div className="hero-bottle" ref={bottleRef}>
            <Bottle spec={{ shape: "dropper", twoPhase: true, color: ["#c9a46c", "#f1dcb4"], short: "سرم مورینگا" }} />
          </div>
          <div className="float-tag t1">🌿 مورینگا ارگانیک</div>
          <div className="float-tag t2">✦ عصاره خاویار</div>
          <div className="float-tag t3">💧 سرم دوفاز</div>
        </div>
      </div>
      <a href="#marquee" className="scroll-hint" aria-label="پایین"><span /></a>
    </section>
  );
}
