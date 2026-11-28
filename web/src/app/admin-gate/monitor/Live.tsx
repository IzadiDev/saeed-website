"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { monitorSnapshot } from "./data";

type Snap = ReturnType<typeof monitorSnapshot>;
const GW: Record<string, string> = { mock: "آزمایشی", zarinpal: "زرین‌پال", torobpay: "ترب‌پی", snapppay: "اسنپ‌پی" };
const FUL: Record<string, string> = { new: "در انتظار تأیید", confirmed: "تأیید شد", processing: "در حال آماده‌سازی", shipped: "تحویل به پست", delivered: "تحویل شد", returned: "مرجوع شد" };
const OTHER: Record<string, string> = { reminder: "پیامک یادآوری سبد ارسال شد", tracking: "به‌روزرسانی مرسوله", cancel_request: "🔔 درخواست لغو از مشتری", return_request: "🔔 درخواست مرجوعی از مشتری",
  cancel_approved: "لغو تأیید شد", cancel_rejected: "درخواست لغو رد شد", return_approved: "مرجوعی تأیید شد", return_rejected: "درخواست مرجوعی رد شد" };
const fa = (n: number) => n.toLocaleString("fa-IR");
const label = (t: string, v: string | null) =>
  t === "created" ? "سفارش جدید — در انتظار پرداخت" : t === "paid" ? "پرداخت موفق" : t === "failed" ? "پرداخت ناموفق" : t === "cancelled" ? "لغو سفارش"
    : t === "fulfilment" ? `وضعیت: ${FUL[v ?? ""] ?? v}` : OTHER[t] ?? t;
const ago = (iso: string, now: number) => {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  return s < 60 ? `${fa(s)} ثانیه پیش` : s < 3600 ? `${fa(Math.floor(s / 60))} دقیقه پیش` : s < 86400 ? `${fa(Math.floor(s / 3600))} ساعت پیش` : new Date(iso).toLocaleDateString("fa-IR");
};

function chime() {
  try {
    const ac = new AudioContext();
    [880, 1320].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.2, ac.currentTime + i * 0.15 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.15 + 0.4);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * 0.15); o.stop(ac.currentTime + i * 0.15 + 0.45);
    });
  } catch { /* audio blocked */ }
}

export function Live({ base, initial }: { base: string; initial: Snap }) {
  const [snap, setSnap] = useState(initial);
  const [events, setEvents] = useState(initial.events);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [online, setOnline] = useState(true);
  const [sound, setSound] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const last = useRef(initial.lastId);

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`${base}/monitor/feed?after=${last.current}`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const j: Snap = await r.json();
      setOnline(true); setSnap(j); setNow(Date.now());
      if (j.events.length) {
        last.current = j.lastId;
        setEvents((cur) => [...j.events, ...cur].slice(0, 200));
        setFresh(new Set(j.events.map((e) => e.id)));
        const paid = j.events.filter((e) => e.type === "paid");
        if (paid.length) {
          if (sound) chime();
          if (typeof Notification !== "undefined" && Notification.permission === "granted")
            paid.forEach((e) => new Notification("سفارش جدید پرداخت شد", { body: `${e.order.name} — ${fa(e.order.total)} تومان (${GW[e.order.provider] ?? e.order.provider})`, tag: e.order.id }));
        }
      }
    } catch { setOnline(false); }
  }, [base, sound]);

  useEffect(() => { const t = setInterval(poll, 5000); return () => clearInterval(t); }, [poll]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);

  const enableAlerts = async () => {
    setSound(true); chime();
    if (typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission();
  };
  const s = snap.stats;
  return (
    <>
      <div className="mon-bar">
        <span className={`mon-live ${online ? "" : "off"}`}><i />{online ? "زنده — به‌روزرسانی هر ۵ ثانیه" : "قطع ارتباط؛ تلاش مجدد…"}</span>
        {!sound ? <button className="adm-btn" onClick={enableAlerts}>🔔 فعال‌سازی صدا و اعلان</button> : <span className="adm-pill ok">صدا و اعلان فعال است</span>}
      </div>
      <div className="adm-stats mon-pipeline">
        <Link href={`${base}/orders?status=pending`} className="adm-stat"><span>در حال پرداخت</span><b>{fa(s.inProgress)}</b><small>۱۵ دقیقه اخیر</small></Link>
        <Link href={`${base}/orders?status=paid`} className={`adm-stat ${s.awaiting ? "warn" : ""}`}><span>در انتظار بررسی</span><b>{fa(s.awaiting)}</b><small>پرداخت‌شده، اقدام نشده</small></Link>
        <div className="adm-stat"><span>در حال آماده‌سازی</span><b>{fa(s.processing)}</b><small>بسته‌بندی</small></div>
        <div className="adm-stat"><span>در راه</span><b>{fa(s.shipped)}</b><small>تحویل به پست</small></div>
        <Link href={`${base}/orders?status=requests`} className={`adm-stat ${s.requests ? "warn" : ""}`}><span>درخواست مشتری</span><b>{fa(s.requests)}</b><small>لغو / مرجوعی</small></Link>
      </div>
      <div className="adm-cols">
        <section className="adm-card">
          <div className="adm-card-head"><h2>رویدادها</h2><small className="adm-hint">جدیدترین بالا</small></div>
          {events.length === 0 ? <p className="adm-empty">هنوز رویدادی ثبت نشده است.</p> : (
            <ul className="mon-feed">
              {events.map((e) => (
                <li key={e.id} className={`mon-ev ev-${e.type} ${e.type.endsWith("_request") ? "ev-req" : ""} ${fresh.has(e.id) ? "fresh" : ""}`}>
                  <i />
                  <div>
                    <b>{label(e.type, e.value)}</b>
                    <span><Link href={`${base}/orders/${e.order.id}`} dir="ltr">{e.order.id}</Link> · {e.order.name} · {fa(e.order.total)} تومان · {GW[e.order.provider] ?? e.order.provider}
                      {e.order.torob && <span className="adm-pill torob">ترب</span>}{e.order.member && <span className="adm-pill">عضو</span>}</span>
                    {(e.type === "failed" || e.type.endsWith("_request")) && e.note && <small className="adm-err">{e.note}</small>}
                  </div>
                  <time>{ago(e.at, now)}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="adm-stack">
          <section className="adm-card">
            <h2>سلامت درگاه‌ها (۲۴ ساعت)</h2>
            {s.gateways.length === 0 ? <p className="adm-empty">—</p> : s.gateways.map((g) => {
              const total = g.ok + g.failed, rate = total ? Math.round((g.ok / total) * 100) : 0;
              return (
                <div className="adm-bar" key={g.provider}>
                  <div className="adm-bar-top"><span>{GW[g.provider] ?? g.provider}</span><span>{fa(rate)}٪ موفق ({fa(g.ok)}/{fa(total)})</span></div>
                  <div className={`adm-bar-track ${rate < 60 && total >= 3 ? "bad" : ""}`}><i style={{ width: `${rate}%` }} /></div>
                  {rate < 60 && total >= 3 && <small className="adm-err">نرخ موفقیت پایین — تنظیمات یا وضعیت درگاه را بررسی کنید</small>}
                </div>
              );
            })}
          </section>
          <section className="adm-card">
            <h2>پرداخت‌های رهاشده</h2>
            <p className="adm-hint">سفارش‌هایی که بیش از ۱۵ دقیقه در انتظار پرداخت مانده‌اند.</p>
            <b className="mon-big">{fa(s.stale)}</b>
          </section>
        </div>
      </div>
    </>
  );
}
