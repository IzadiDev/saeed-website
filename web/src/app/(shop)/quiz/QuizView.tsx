"use client";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { CONCERNS } from "@/data/catalog";
import { useCatalog } from "@/components/Catalog";
import { ProductArt } from "@/components/ProductArt";
import { fa, toman } from "@/lib/format";
import { scoreQuiz, visibleQuestions, type Answers } from "@/lib/quiz";
import { productPath } from "@/lib/slug";
import { productLine, useStore } from "@/lib/store";

const SAVE = "summerskin-quiz-v1";

export function QuizView() {
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [restored, setRestored] = useState(false);
  const qs = visibleQuestions(answers);
  const q = qs[Math.min(step, qs.length - 1)];
  const top = useRef<HTMLDivElement>(null);

  // returning visitors see their last result
  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(SAVE) || "null"); if (s?.answers) { setAnswers(s.answers); setDone(true); setRestored(true); } } catch { /* ignore */ }
  }, []);

  const choose = (id: string) => {
    const next = { ...answers, [q.id]: id };
    // changing the first answer can hide/show later questions → drop answers that no longer apply
    const keep = new Set(visibleQuestions(next).map((x) => x.id));
    for (const k of Object.keys(next)) if (!keep.has(k)) delete next[k];
    setAnswers(next);
    const list = visibleQuestions(next);
    const i = list.findIndex((x) => x.id === q.id);
    if (i >= list.length - 1) {
      setDone(true); setRestored(false);
      try { localStorage.setItem(SAVE, JSON.stringify({ answers: next, at: Date.now() })); } catch { /* ignore */ }
      fetch("/api/quiz", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: next }) }).catch(() => {});
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else setTimeout(() => setStep(i + 1), 220);
  };
  const restart = () => { setAnswers({}); setStep(0); setDone(false); setRestored(false); try { localStorage.removeItem(SAVE); } catch { /* ignore */ } };

  return (
    <main className="page quiz-page" ref={top}>
      <header className="page-head">
        <p className="eyebrow center"><span className="dot" />آزمایشگاه راز</p>
        <h1>تست <em>پوست و مو</em></h1>
        <p className="muted">{done ? "روتین پیشنهادی بر اساس پاسخ‌های شما" : "کمتر از یک دقیقه — بدون نیاز به ثبت‌نام"}</p>
      </header>
      {done ? <Result answers={answers} restored={restored} onRestart={restart} /> : (
        <section className="quiz-card glass-card" aria-live="polite">
          <div className="quiz-progress" role="progressbar" aria-valuemin={1} aria-valuemax={qs.length} aria-valuenow={step + 1}>
            <span style={{ width: `${((step + 1) / qs.length) * 100}%` }} />
          </div>
          <div className="quiz-meta">
            <span>سوال {fa(step + 1)}{answers.focus ? ` از ${fa(qs.length)}` : ""}</span>
            {step > 0 && <button className="quiz-back" onClick={() => setStep(step - 1)}>→ قبلی</button>}
          </div>
          <div className="quiz-q" key={q.id}>
            <h2>{q.title}</h2>
            {q.sub && <p className="muted">{q.sub}</p>}
            <div className={`quiz-opts n${q.options.length}`}>
              {q.options.map((o, i) => (
                <button key={o.id} className={`quiz-opt ${answers[q.id] === o.id ? "on" : ""}`} style={{ animationDelay: `${i * 0.06}s` }} onClick={() => choose(o.id)}>
                  <i aria-hidden="true">{o.icon}</i><b>{o.label}</b>{o.hint && <small>{o.hint}</small>}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
      <p className="tiny quiz-note">این تست جایگزین معاینه‌ی پزشک نیست. اگر ریزش مو ناگهانی و شدید است یا پوستتان التهاب دارد، به متخصص پوست و مو مراجعه کنید.</p>
    </main>
  );
}

function Result({ answers, restored, onRestart }: { answers: Answers; restored: boolean; onRestart: () => void }) {
  const { byId, packs } = useCatalog();
  const { add } = useStore();
  const r = useMemo(() => scoreQuiz(answers), [answers]);
  const listRef = useRef<HTMLDivElement>(null);
  const routines = r.concerns.map((key) => {
    const c = CONCERNS.find((x) => x.key === key)!;
    let steps = c.steps.flatMap(([id, when, txt]) => { const p = byId(id); return p ? [{ p, when, txt }] : []; });
    if (r.lite) steps = steps.slice(0, 2);
    return { c, steps };
  });
  const all = routines.flatMap((x) => x.steps.map((s) => s.p)).filter((p, i, arr) => arr.findIndex((y) => y.id === p.id) === i);
  const buyable = all.filter((p) => !p.out && !p.soon);
  const total = buyable.reduce((s, p) => s + p.price, 0);
  // the pack covering most of the routine (only if it actually saves money)
  const ids = new Set(all.map((p) => p.id));
  const pack = packs.filter((k) => !k.hidden).map((k) => {
    const hit = k.ids.filter((id) => ids.has(id)).length;
    const sum = k.ids.reduce((s, id) => s + (byId(id)?.price ?? 0), 0);
    return { k, hit, save: sum - k.price, ok: k.ids.every((id) => { const p = byId(id); return p && !p.out && !p.soon; }) };
  }).filter((x) => x.hit >= 2 && x.save > 0 && x.ok).sort((a, b) => b.hit - a.hit || b.save - a.save)[0];

  const addAll = () => {
    const arts = listRef.current?.querySelectorAll(".qr-step .art");
    buyable.forEach((p, i) => setTimeout(() => add(productLine(p), arts?.[all.indexOf(p)] ?? null, i > 0), i * 150));
  };

  return (
    <section className="quiz-result">
      {restored && <p className="quiz-restored">نتیجه‌ی تست قبلی شما <button onClick={onRestart}>تست دوباره</button></p>}
      <div className="qr-badges">
        {routines.map(({ c }) => <span key={c.key} className="chip active"><span>{c.icon}</span>{c.label}</span>)}
        {r.lite && <span className="chip">برنامه‌ی اقتصادی</span>}
      </div>
      {r.doctor && <p className="quiz-doctor">ریزش زیاد می‌تواند علت هورمونی یا کمبود آهن و ویتامین داشته باشد. در کنار این روتین، یک آزمایش خون ساده و مشورت با پزشک را جدی بگیرید.</p>}
      <div ref={listRef}>
        {routines.map(({ c, steps }) => (
          <div key={c.key} className="qr-routine">
            <h2>روتین <em>{c.label}</em></h2>
            <div className="qr-steps">
              {steps.map(({ p, when, txt }, i) => (
                <Fragment key={p.id}>
                  <Link href={productPath(p)} className="qr-step glass-card" style={{ animationDelay: `${i * 0.12}s`, ["--glow" as string]: p.glow }}>
                    <span className="step-num">مرحله {fa(i + 1)}</span><span className="step-when">{when}</span>
                    <div className={`art ${p.img ? "photo" : ""}`}><ProductArt p={p} /></div>
                    <h3>{p.name}</h3><p>{txt}</p>
                    <b className="price">{p.soon ? "به‌زودی" : p.out ? "ناموجود" : toman(p.price)}</b>
                  </Link>
                </Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="qr-buy glass-card">
        <div><span className="muted">قیمت کل روتین</span><b>{toman(total)}</b>{buyable.length < all.length && <small className="muted">محصولات ناموجود حساب نشده‌اند</small>}</div>
        <button className="btn btn-gold" onClick={addAll} disabled={!buyable.length}>افزودن کل روتین به سبد</button>
      </div>
      {pack && (
        <Link href="/packs" className="qr-pack glass-card">
          <img src={pack.k.img} alt="" />
          <div><span className="eyebrow"><span className="dot" />به‌صرفه‌تر</span><b>{pack.k.name}</b><p className="muted">{fa(pack.hit)} محصول از روتین شما، {toman(pack.save)} ارزان‌تر به صورت پکیج</p></div>
          <span className="qr-pack-go">مشاهده پکیج ←</span>
        </Link>
      )}
      {r.tips.length > 0 && (
        <div className="qr-tips glass-card">
          <h3>نکته‌های مخصوص شما</h3>
          <ul>{r.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      )}
      {!restored && <p style={{ textAlign: "center" }}><button className="btn btn-ghost" onClick={onRestart}>تست دوباره</button></p>}
    </section>
  );
}
