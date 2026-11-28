"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const fa2 = (n: number) => n.toLocaleString("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });

/** Live "time left" for a timed sale. Refreshes the page when it ends so prices go back. */
export function Countdown({ ends, className = "", label }: { ends: string; className?: string; label?: string }) {
  const router = useRouter();
  const end = Date.parse(ends);
  // first render uses the current time on both server and client (the seconds may
  // differ by a tick → suppressHydrationWarning on the digits), so there is no "--" flash
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, end - now);
  useEffect(() => {
    if (left === 0) { const t = setTimeout(() => router.refresh(), 1500); return () => clearTimeout(t); }
  }, [left, router]);

  if (left === 0) return <span className={`cd ended ${className}`}>پایان یافت</span>;
  const s = Math.floor(left / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (
    <span suppressHydrationWarning className={`cd ${className}`} role="timer" aria-label={`${d ? `${d} روز و ` : ""}${h} ساعت و ${m} دقیقه باقی‌مانده`}>
      {label && <em>{label}</em>}
      {d > 0 && <><b suppressHydrationWarning>{d.toLocaleString("fa-IR")}</b><small>روز</small></>}
      <span className="cd-clock" dir="ltr">
        <b suppressHydrationWarning>{fa2(h)}</b>:<b suppressHydrationWarning>{fa2(m)}</b>:<b suppressHydrationWarning>{fa2(sec)}</b>
      </span>
    </span>
  );
}
