import type { Metadata } from "next";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "آفلاین", robots: { index: false } };
export const dynamic = "force-static";

/** Shown by the service worker when there is no internet connection. */
export default function Offline() {
  return (
    <main className="offline">
      <Logo id="off" />
      <h1>اتصال اینترنت برقرار نیست</h1>
      <p>به نظر می‌رسد آفلاین هستید. سبد خرید و علاقه‌مندی‌های شما روی همین دستگاه محفوظ است؛ به محض وصل شدن ادامه دهید.</p>
      <a className="btn btn-gold" href="/">تلاش دوباره</a>
    </main>
  );
}
