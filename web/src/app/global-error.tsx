"use client";

/**
 * Last resort: the root layout itself failed, so there is no shop CSS, no nav and
 * no font stack to lean on — every style here is inline and self-contained. Only
 * shown for errors above the segment boundaries in error.tsx.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  console.error("[global-error]", error.digest ?? "-", error.message);
  return (
    <html lang="fa" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          textAlign: "center",
          background: "#0f0a0e",
          color: "#f7efe6",
          fontFamily: "system-ui, Tahoma, sans-serif",
        }}
      >
        <main style={{ maxWidth: 460 }}>
          <p style={{ margin: 0, color: "#e2c08d", fontSize: 12, letterSpacing: ".25em" }}>خطای ۵۰۰</p>
          <h1 style={{ margin: "10px 0 12px", fontSize: 24, fontWeight: 700 }}>فروشگاه موقتاً در دسترس نیست</h1>
          <p style={{ margin: 0, color: "#b3a1a8", lineHeight: 1.9, fontSize: 15 }}>
            صفحه به‌درستی بارگذاری نشد. چند لحظه دیگر دوباره تلاش کنید؛ سفارش‌هایی که ثبت کرده‌اید در امان هستند.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 20,
              padding: "12px 22px",
              borderRadius: 999,
              border: "1px solid #e2c08d",
              background: "#e2c08d",
              color: "#0f0a0e",
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            تلاش دوباره
          </button>
          {error.digest && (
            <p style={{ margin: "16px 0 0", color: "#b3a1a8", fontSize: 12 }}>کد خطا: {error.digest}</p>
          )}
        </main>
      </body>
    </html>
  );
}
