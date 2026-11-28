"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "./Logo";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const KEY = "summerskin-install-dismissed";
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Registers the service worker and offers "install the app" (Android prompt / iPhone instructions). */
export function Pwa() {
  const path = usePathname();
  const [evt, setEvt] = useState<BIP | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (standalone()) return;
    const dismissed = Number(localStorage.getItem(KEY) || 0);
    if (Date.now() - dismissed < 14 * 864e5) return;
    // second page view (or 25 s) — never on the first screen of a visit
    const views = Number(sessionStorage.getItem("ss-views") || 0) + 1;
    sessionStorage.setItem("ss-views", String(views));
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIP); };
    window.addEventListener("beforeinstallprompt", onBip);
    const ua = navigator.userAgent;
    const iPhone = /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    setIos(iPhone);
    const t = setTimeout(() => setShow(true), views >= 2 ? 1500 : 25_000);
    return () => { window.removeEventListener("beforeinstallprompt", onBip); clearTimeout(t); };
  }, []);

  const busy = path.startsWith("/checkout") || path.startsWith("/pay");
  if (!show || busy || (!evt && !ios)) return null;
  const close = () => { localStorage.setItem(KEY, String(Date.now())); setShow(false); };
  return (
    <div className="install" role="dialog" aria-label="نصب اپلیکیشن">
      <LogoMark id="inst" className="install-icon" />
      <div className="install-text">
        <b>اپ سامر اسکین را نصب کنید</b>
        {evt ? <small>دسترسی سریع از صفحه اصلی گوشی، بدون نیاز به مارکت</small>
          : <small>در سافاری دکمه‌ی اشتراک‌گذاری <span className="ios-share" aria-hidden="true">⎋</span> را بزنید و گزینه‌ی <bdi dir="ltr" className="ios-add">Add to Home Screen</bdi> را انتخاب کنید.</small>}
      </div>
      {evt && <button className="btn btn-gold" onClick={async () => { await evt.prompt(); const r = await evt.userChoice; if (r.outcome === "accepted") setShow(false); else close(); setEvt(null); }}>نصب</button>}
      <button className="install-x" onClick={close} aria-label="بستن">✕</button>
    </div>
  );
}
