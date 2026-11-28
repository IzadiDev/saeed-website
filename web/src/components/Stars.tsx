/** 5-star rating display (supports halves). */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars" style={{ ["--size" as string]: `${size}px` }} aria-label={`${value} از ۵`}>
      <span className="stars-bg">★★★★★</span>
      <span className="stars-fg" style={{ width: `${(value / 5) * 100}%` }}>★★★★★</span>
    </span>
  );
}
