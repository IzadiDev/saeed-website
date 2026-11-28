"use client";
import { useEffect, useRef, useState } from "react";
import { MONTHS, WEEKDAYS, formatJalali, isoToJalali, jalaliToIso, monthLength, weekdaySat0 } from "@/lib/jalali";

const fa = (n: number) => n.toLocaleString("fa-IR", { useGrouping: false });
const fa2 = (n: number) => n.toLocaleString("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });
const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tehran" });

/**
 * Shamsi (Jalali) date picker. Shows a Persian calendar; submits the Gregorian
 * day "YYYY-MM-DD" in a hidden input `name` (and "HH:MM" in `timeName` if given),
 * so server code keeps working with ordinary dates.
 */
export function ShamsiDate({ name, defaultValue, timeName, defaultTime = "00:00", max, label, required, onChange }: {
  name: string; defaultValue?: string; timeName?: string; defaultTime?: string; max?: string; label?: string; required?: boolean;
  onChange?: (iso: string) => void;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [time, setTime] = useState(defaultTime);
  const start = isoToJalali(value || todayIso());
  const [view, setView] = useState({ jy: start.jy, jm: start.jm });
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const pick = (iso: string) => { setValue(iso); onChange?.(iso); setOpen(false); };
  const move = (d: number) => setView((v) => { let m = v.jm + d, y = v.jy; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } return { jy: y, jm: m }; });
  const lead = weekdaySat0(view.jy, view.jm, 1), len = monthLength(view.jy, view.jm), today = todayIso();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: len }, (_, i) => i + 1)];

  return (
    <div className="sd" ref={box}>
      {label && <span className="sd-label">{label}</span>}
      <div className="sd-row">
        <button type="button" className={`sd-btn ${value ? "" : "empty"}`} aria-haspopup="dialog" aria-expanded={open}
          onClick={() => { const j = isoToJalali(value || today); setView({ jy: j.jy, jm: j.jm }); setOpen((o) => !o); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          {value ? formatJalali(value) : "انتخاب تاریخ"}
        </button>
        {timeName && (
          <span className="sd-clock" dir="ltr" aria-label="ساعت">
            <select value={time.slice(0, 2)} onChange={(e) => setTime(`${e.target.value}:${time.slice(3, 5)}`)} aria-label="ساعت">
              {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0")).map((h) => <option key={h} value={h}>{fa2(Number(h))}</option>)}
            </select>
            <b>:</b>
            <select value={time.slice(3, 5)} onChange={(e) => setTime(`${time.slice(0, 2)}:${e.target.value}`)} aria-label="دقیقه">
              {Array.from({ length: 60 }, (_, m) => String(m).padStart(2, "0")).map((m) => <option key={m} value={m}>{fa2(Number(m))}</option>)}
            </select>
          </span>
        )}
      </div>
      <input type="hidden" name={name} value={value} required={required} />
      {timeName && <input type="hidden" name={timeName} value={time} />}
      {open && (
        <div className="sd-pop" role="dialog" aria-label="تقویم">
          <div className="sd-head">
            <button type="button" onClick={() => move(-1)} aria-label="ماه قبل">›</button>
            <b>{MONTHS[view.jm - 1]} {fa(view.jy)}</b>
            <button type="button" onClick={() => move(1)} aria-label="ماه بعد">‹</button>
          </div>
          <div className="sd-grid">
            {WEEKDAYS.map((w) => <span key={w} className="sd-wd">{w}</span>)}
            {cells.map((d, i) => {
              if (d == null) return <span key={`e${i}`} />;
              const iso = jalaliToIso(view.jy, view.jm, d), off = !!max && iso > max;
              return (
                <button type="button" key={iso} disabled={off} onClick={() => pick(iso)}
                  className={`sd-day ${iso === value ? "on" : ""} ${iso === today ? "today" : ""} ${i % 7 === 6 ? "fri" : ""}`}>{fa(d)}</button>
              );
            })}
          </div>
          <div className="sd-foot">
            <button type="button" onClick={() => pick(today)}>امروز</button>
            {!required && value && <button type="button" onClick={() => pick("")}>پاک کردن</button>}
          </div>
        </div>
      )}
    </div>
  );
}
