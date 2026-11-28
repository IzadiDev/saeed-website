import { BRAND_EN } from "@/data/catalog";

/* summerskin logo: a rising sun (gold → rose) with a droplet inside it
   (hair and skin care) and a slowly rotating ray ring, next to a two-tone
   Persian "سامر|اسکین" wordmark with the Latin name underneath.
   Server-safe (no hooks), so it works in client and server components. */

export function LogoMark({ id = "lg", className = "logo-mark" }: { id?: string; className?: string }) {
  const rays = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sun`} gradientUnits="userSpaceOnUse" x1="6" y1="6" x2="42" y2="42">
          <stop offset="0" stopColor="#f6dfae" />
          <stop offset=".55" stopColor="#e2c08d" />
          <stop offset="1" stopColor="#f1a98f" />
        </linearGradient>
      </defs>
      <g className="logo-rays" stroke={`url(#${id}-sun)`} strokeWidth="2.2" strokeLinecap="round">
        {rays.map((a) => (
          <line key={a} x1="24" y1="3.5" x2="24" y2={a % 60 === 0 ? 8.5 : 7} transform={`rotate(${a} 24 24)`} />
        ))}
      </g>
      <circle cx="24" cy="24" r="12.5" fill={`url(#${id}-sun)`} />
      <path d="M24 15.5c-3.2 4.3-5.2 7.3-5.2 9.9a5.2 5.2 0 0 0 10.4 0c0-2.6-2-5.6-5.2-9.9z" fill="#0f0a0e" opacity=".88" />
      <path d="M21.6 26.2c.5 1.4 1.7 2.2 3.1 2.2" fill="none" stroke="#f6dfae" strokeWidth="1.1" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}

export function Logo({ id = "lg", tagline = true, className = "" }: { id?: string; tagline?: boolean; className?: string }) {
  return (
    <span className={`ss-logo ${className}`}>
      <LogoMark id={id} />
      <span className="ss-word" dir="rtl">
        <span className="ss-name"><b>سامر</b> <i>اسکین</i></span>
        {tagline && <small dir="ltr">{BRAND_EN}</small>}
      </span>
    </span>
  );
}
