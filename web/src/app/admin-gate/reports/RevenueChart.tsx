"use client";
import { useState } from "react";

const fa = (n: number) => n.toLocaleString("fa-IR");
const compact = (n: number) => (n >= 1e9 ? `${fa(Math.round(n / 1e8) / 10)} میلیارد` : n >= 1e6 ? `${fa(Math.round(n / 1e5) / 10)} م` : n >= 1e3 ? `${fa(Math.round(n / 1e3))} هزار` : fa(n));

/** Daily revenue bars (one series, so no legend) with a hover tooltip per day. */
export function RevenueChart({ data }: { data: { day: string; label: string; revenue: number; orders: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 900, H = 260, L = 64, R = 10, T = 14, B = 30;
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const step = Math.pow(10, Math.floor(Math.log10(max))), nice = Math.ceil(max / step) * step;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * nice);
  const bw = (W - L - R) / data.length, gap = Math.min(2, bw * 0.25);
  const y = (v: number) => T + (H - T - B) * (1 - v / nice);
  const every = Math.ceil(data.length / 10);
  const h = hover != null ? data[hover] : null;
  return (
    <div className="rev-chart" dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="نمودار فروش روزانه" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="rc-grid" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="rc-tick">{compact(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = L + i * bw + gap / 2, w = Math.max(1, bw - gap), top = y(d.revenue), hgt = Math.max(0, H - B - top);
          const r = Math.min(4, w / 2, hgt);
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)}>
              <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
              {hgt > 0 && <path className={`rc-bar ${hover === i ? "on" : ""}`} d={`M${x},${H - B} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${H - B} Z`} />}
              {i % every === 0 && <text x={x + w / 2} y={H - 10} textAnchor="middle" className="rc-tick">{d.label}</text>}
            </g>
          );
        })}
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="rc-axis" />
      </svg>
      {h && hover != null && (
        <div className="rc-tip" dir="rtl" style={{ left: `${((L + (hover + 0.5) * bw) / W) * 100}%` }}>
          <b>{h.label}</b><span>{fa(h.revenue)} تومان</span><small>{fa(h.orders)} سفارش</small>
        </div>
      )}
    </div>
  );
}
