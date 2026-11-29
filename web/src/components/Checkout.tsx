"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fa, toman } from "@/lib/format";
import { useStore } from "@/lib/store";
import { ProductArt } from "./ProductArt";
import { PROVINCES, etaLabel, quoteAll, type ShippingSettings } from "@/lib/shippingMethods";
import { trackFunnel } from "@/lib/funnelClient";

type Method = { id: string; label: string; tagline: string; available: boolean; note?: string };

type Applied = { code: string; discount: number; freeShipping: boolean; label: string };
export type ClubInfo = { loggedIn: boolean; verified: boolean; available: number; earnPer: number; pointValue: number; minRedeem: number; maxPercent: number };
type Prefill = { name: string; phone: string; province: string; city: string; address: string; postalCode: string };

export function Checkout({ customer, club = null, ship }: { customer: Prefill | null; club?: ClubInfo | null; ship: ShippingSettings }) {
  const { lines, total: subtotal, ready } = useStore();
  const [form, setForm] = useState<Prefill>(customer ?? { name: "", phone: "", province: "", city: "", address: "", postalCode: "" });
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<Applied | null>(null);
  const [couponErr, setCouponErr] = useState("");
  const [checking, setChecking] = useState(false);
  const discount = coupon?.discount ?? 0;
  const [usePoints, setUsePoints] = useState(false);
  // same rule as the server (src/lib/loyalty.ts → redeemable); the server recomputes it
  const canRedeem = !!club?.verified && club.available >= club.minRedeem;
  const redeemPts = canRedeem ? Math.min(club!.available, Math.floor(Math.floor(((subtotal - discount) * club!.maxPercent) / 100) / club!.pointValue)) : 0;
  const pointsValue = usePoints ? redeemPts * (club?.pointValue ?? 0) : 0;
  // shipping: same rules as the server (src/lib/shippingMethods.ts)
  const quotes = form.province ? quoteAll(ship, form, subtotal, !!coupon?.freeShipping) : [];
  const [shipId, setShipId] = useState("");
  const chosen = quotes.find((q) => q.id === shipId) ?? quotes[0];
  const shipping = chosen?.price ?? 0;
  const nextFree = quotes.filter((q) => !q.free && q.freeOver != null).map((q) => q.freeOver! - subtotal).filter((x) => x > 0).sort((a, b) => a - b)[0];
  const total = subtotal - discount - pointsValue + shipping;
  const willEarn = club ? Math.floor(Math.max(0, subtotal - discount - pointsValue) / club.earnPer) : 0;
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [method, setMethod] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!total) return;
    let live = true;
    fetch(`/api/payment/methods?amount=${total}`).then((r) => r.json()).then((j: { methods: Method[] }) => {
      if (!live) return;
      setMethods(j.methods);
      setMethod((m) => (j.methods.some((x) => x.id === m && x.available) ? m : j.methods.find((x) => x.available)?.id ?? ""));
    }).catch(() => live && setMethods([]));
    return () => { live = false; };
  }, [total]);

  // the cart changed → the discount must be re-checked
  const cartKey = lines.map((l) => `${l.id}x${l.qty}`).join(",");
  useEffect(() => { setCoupon(null); }, [cartKey]);

  // funnel: the shopper reached checkout with something in the cart
  const startedCheckout = ready && lines.length > 0;
  useEffect(() => { if (startedCheckout) trackFunnel("checkout"); }, [startedCheckout]);

  // arriving from a reminder link: fill in the saved details and the code
  const [autoCode, setAutoCode] = useState("");
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("summerskin-prefill");
      if (saved && !customer) { setForm((f) => ({ ...f, ...JSON.parse(saved) })); sessionStorage.removeItem("summerskin-prefill"); }
    } catch { /* ignore */ }
    const c = new URLSearchParams(window.location.search).get("coupon");
    if (c) { setCode(c); setAutoCode(c); }
  }, [customer]);

  // auto-apply once the cart has loaded (after the reset above)
  const applyRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!autoCode || !ready || !lines.length) return;
    setAutoCode("");
    applyRef.current();
  }, [autoCode, ready, lines.length]);

  if (!ready) return <main className="page"><p className="muted" style={{ textAlign: "center" }}>در حال بارگذاری…</p></main>;
  if (lines.length === 0) return (
    <main className="page"><div className="empty-state"><h1>سبد خرید شما خالی است</h1><Link className="btn btn-gold" href="/#shop">مشاهده محصولات</Link></div></main>
  );

  const applyCode = async () => {
    if (!code.trim()) return;
    setChecking(true); setCouponErr("");
    try {
      const res = await fetch("/api/coupon", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, phone: form.phone, items: lines.map((l) => ({ id: l.id, qty: l.qty })) }) });
      const j = await res.json();
      if (!res.ok) { setCoupon(null); setCouponErr(j.error || "کد معتبر نیست"); } else setCoupon(j);
    } catch { setCouponErr("ارتباط برقرار نشد"); }
    setChecking(false);
  };
  applyRef.current = applyCode;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(""); setFields({});
    try {
      const res = await fetch("/api/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lines.map((l) => ({ id: l.id, qty: l.qty })), customer: form, provider: method, coupon: coupon?.code ?? "", usePoints, shipping: chosen?.id ?? "" }),
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || "خطا در ثبت سفارش"); setFields(j.fields || {}); setBusy(false);
        if (j.fields?.coupon) { setCoupon(null); setCouponErr(j.fields.coupon); }
        return;
      }
      window.location.href = j.redirectUrl;
    } catch {
      setError("ارتباط برقرار نشد. دوباره تلاش کنید."); setBusy(false);
    }
  };
  const field = (k: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={`field ${fields[k] ? "invalid" : ""}`}>
      <span>{label}</span>
      <input value={form[k]} onChange={set(k)} {...props} />
      {fields[k] && <small>{fields[k]}</small>}
    </label>
  );

  return (
    <main className="page">
      <header className="page-head"><h1>تکمیل <em>خرید</em></h1>
        {customer ? <p className="muted">این سفارش در حساب کاربری شما ثبت و قابل پیگیری خواهد بود.</p>
          : <p className="muted">بدون نیاز به ثبت‌نام — یا <Link className="gold" href="/account/login?next=/checkout">وارد شوید</Link> تا سفارش‌هایتان را پیگیری کنید.</p>}
      </header>
      <form className="checkout" onSubmit={submit} noValidate>
        <div className="co-main">
          <section className="co-card">
            <h2>اطلاعات ارسال</h2>
            <div className="co-grid">
              {field("name", "نام و نام خانوادگی", { autoComplete: "name", required: true })}
              {field("phone", "شماره موبایل", { inputMode: "tel", autoComplete: "tel", placeholder: "۰۹۱۲۱۲۳۴۵۶۷", dir: "ltr", required: true })}
              <label className={`field ${fields.province ? "invalid" : ""}`}>
                <span>استان</span>
                <select value={form.province} onChange={set("province")} autoComplete="address-level1" required>
                  <option value="">انتخاب کنید…</option>
                  {PROVINCES.map((p) => <option key={p}>{p}</option>)}
                </select>
                {fields.province && <small>{fields.province}</small>}
              </label>
              {field("city", "شهر", { autoComplete: "address-level2", required: true })}
              {field("postalCode", "کد پستی (اختیاری)", { inputMode: "numeric", dir: "ltr" })}
            </div>
            <label className={`field ${fields.address ? "invalid" : ""}`}>
              <span>آدرس کامل</span>
              <textarea rows={3} value={form.address} onChange={set("address")} autoComplete="street-address" required />
              {fields.address && <small>{fields.address}</small>}
            </label>
          </section>
          <section className="co-card">
            <h2>روش ارسال</h2>
            {!form.province ? <p className="muted">ابتدا استان را انتخاب کنید تا روش‌ها و هزینه ارسال نمایش داده شود.</p> : quotes.length === 0 ? <p className="muted">برای این آدرس روش ارسالی فعال نیست.</p> : (
              <div className="ship-methods" role="radiogroup">
                {quotes.map((q) => (
                  <label key={q.id} className={`ship-method ${chosen?.id === q.id ? "on" : ""}`}>
                    <input type="radio" name="ship" value={q.id} checked={chosen?.id === q.id} onChange={() => setShipId(q.id)} />
                    <span className="ship-text"><b>{q.name}</b><small>{q.desc}</small><small className="ship-eta-l">⏱ زمان تحویل: {etaLabel(q.eta, q.prep)}</small></span>
                    <span className={`ship-price ${q.free ? "free" : ""}`}>{q.free ? "رایگان" : toman(q.price)}</span>
                  </label>
                ))}
              </div>
            )}
            {fields.shipping && <p className="co-error">{fields.shipping}</p>}
          </section>
          <section className="co-card">
            <h2>روش پرداخت</h2>
            {methods === null ? <p className="muted">در حال دریافت روش‌های پرداخت…</p> : methods.length === 0 ? <p className="muted">در حال حاضر درگاهی فعال نیست.</p> : (
              <div className="pay-methods" role="radiogroup">
                {methods.map((m) => (
                  <label key={m.id} className={`pay-method ${method === m.id ? "on" : ""} ${m.available ? "" : "off"}`}>
                    <input type="radio" name="method" value={m.id} checked={method === m.id} disabled={!m.available} onChange={() => setMethod(m.id)} />
                    <span className={`pay-logo pay-${m.id}`}>{({ torobpay: "ترب‌پی", snapppay: "اسنپ‌پی", zarinpal: "زرین‌پال" } as Record<string, string>)[m.id] ?? "شتاب"}</span>
                    <span className="pay-text"><b>{m.label}</b><small>{m.available ? m.tagline : m.note}</small>
                      {m.available && (m.id === "torobpay" || m.id === "snapppay") && <small className="pay-inst">هر قسط حدود {toman(Math.ceil(total / 4 / 1000) * 1000)}</small>}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>
        </div>
        <aside className="co-card co-summary">
          <h2>سفارش شما</h2>
          {lines.map((l) => (
            <div className="co-line" key={l.id}>
              <div className="thumb"><ProductArt p={l.art} /></div>
              <span>{l.name}<small> × {fa(l.qty)}</small></span>
              <b>{fa(l.price * l.qty)}</b>
            </div>
          ))}
          <div className="co-row"><span>جمع کالاها</span><span>{toman(subtotal)}</span></div>
          {coupon ? (
            <div className="co-coupon-on">
              <span><b dir="ltr">{coupon.code}</b> — {coupon.label}</span>
              <button type="button" onClick={() => { setCoupon(null); setCode(""); }} aria-label="حذف کد تخفیف">×</button>
            </div>
          ) : (
            <div className={`co-coupon ${couponErr ? "invalid" : ""}`}>
              <input value={code} onChange={(e) => { setCode(e.target.value); setCouponErr(""); }} placeholder="کد تخفیف" dir="ltr" aria-label="کد تخفیف"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode(); } }} />
              <button type="button" className="btn btn-ghost" onClick={applyCode} disabled={checking || !code.trim()}>{checking ? "…" : "اعمال"}</button>
              {couponErr && <small role="alert">{couponErr}</small>}
            </div>
          )}
          {discount > 0 && <div className="co-row discount"><span>تخفیف</span><span>{toman(discount)}</span></div>}
          {canRedeem && redeemPts > 0 && (
            <label className={`co-points ${usePoints ? "on" : ""}`}>
              <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} />
              <span><b>استفاده از {fa(redeemPts)} امتیاز</b><small>موجودی شما {fa(club!.available)} امتیاز</small></span>
              <em>{toman(redeemPts * club!.pointValue)}</em>
            </label>
          )}
          {pointsValue > 0 && <div className="co-row discount"><span>امتیاز باشگاه</span><span>{toman(pointsValue)}</span></div>}
          <div className="co-row"><span>هزینه ارسال{chosen ? ` (${chosen.name})` : ""}</span><span>{!chosen ? "—" : shipping ? toman(shipping) : "رایگان"}</span></div>
          {nextFree != null && shipping > 0 && <p className="tiny">با {toman(nextFree)} خرید بیشتر، ارسال پستی رایگان می‌شود</p>}
          <div className="co-row total"><span>مبلغ قابل پرداخت</span><b>{toman(total)}</b></div>
          {club && willEarn > 0 && (club.loggedIn
            ? <p className="co-earn">✦ با این خرید <b>{fa(willEarn)} امتیاز</b> می‌گیرید{!club.verified && <> — <Link href="/account/verify">شماره را تأیید کنید</Link> تا بتوانید خرجش کنید</>}</p>
            : <p className="co-earn">✦ با <Link href="/account/register?next=/checkout">ثبت‌نام</Link> از این خرید <b>{fa(willEarn)} امتیاز</b> بگیرید</p>)}
          {error && <p className="co-error" role="alert">{error}</p>}
          <button className="btn btn-gold block" disabled={busy || !method || !chosen}>{busy ? "در حال انتقال به درگاه…" : "پرداخت و ثبت سفارش"}</button>
          <p className="tiny">پیش از ثبت سفارش، <Link href="/قوانین-و-مقررات">قوانین و مقررات فروشگاه</Link> را بخوانید.</p>
        </aside>
      </form>
    </main>
  );
}

export function ClearCartOnPaid() {
  const { clear, ready } = useStore();
  useEffect(() => { if (ready) clear(); }, [ready, clear]);
  return null;
}
