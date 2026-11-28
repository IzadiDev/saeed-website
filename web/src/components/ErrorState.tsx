"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BRAND } from "@/data/catalog";

/**
 * 500 for a page that threw while rendering, in the same voice as the 404.
 * It has to be a client component because Next's error boundary hands it
 * `reset`; `bare` centres it the way /offline does, for the boundaries that
 * render without the shop chrome (nav, cart, footer).
 *
 * No category links here on purpose: their slugs live in `@/lib/seo`, which
 * imports the database (`server-only`) and cannot be pulled into a client
 * boundary. Recovery paths that need no data are enough on an error page.
 */
export function ErrorState({ error, reset, bare = false }: { error: Error & { digest?: string }; reset: () => void; bare?: boolean }) {
  useEffect(() => {
    // Error boundaries replace the page tree, so the layout's title template and
    // metadata never run for them — set the tab title here, like the 404 does.
    document.title = `خطای سرور | ${BRAND}`;
    // The digest is what pairs this browser-side error with the server log line.
    console.error("[error-boundary]", error.digest ?? "-", error.message);
  }, [error]);

  const body = (
    <>
      <p className="eyebrow">خطای ۵۰۰</p>
      <h1>مشکلی پیش آمد</h1>
      <p className="muted">
        نمایش این صفحه با خطا روبه‌رو شد. سفارش‌ها و سبد خرید شما جای امنی هستند؛
        یک‌بار دیگر تلاش کنید یا به فروشگاه برگردید.
      </p>
      <button type="button" className="btn btn-gold" onClick={reset}>
        تلاش دوباره
      </button>
      <Link href="/" className="btn btn-ghost">
        بازگشت به فروشگاه
      </Link>
      <Link href="/search" className="btn btn-ghost">
        جستجوی محصول
      </Link>
      {error.digest && <p className="muted" style={{ fontSize: 12 }}>کد خطا: {error.digest}</p>}
    </>
  );

  return bare
    ? <main className="offline">{body}</main>
    : <main className="page"><div className="empty-state nf">{body}</div></main>;
}
