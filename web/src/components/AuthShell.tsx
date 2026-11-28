import { BRAND } from "@/data/catalog";
import { Logo } from "./Logo";
import { Icon } from "./Icons";

/** Split auth layout: animated brand panel + form card. */
export function AuthShell({ title, accent, lead, children }: { title: string; accent: string; lead?: string; children: React.ReactNode }) {
  return (
    <main className="page auth">
      <div className="auth-wrap">
        <aside className="auth-art" aria-hidden="true">
          <svg className="auth-silk" viewBox="0 0 400 600" preserveAspectRatio="none">
            <defs><linearGradient id="authg" x1="0" x2="1"><stop offset="0" stopColor="#e2c08d" stopOpacity="0" /><stop offset=".5" stopColor="#f3dcb2" /><stop offset="1" stopColor="#f1cfc4" stopOpacity="0" /></linearGradient></defs>
            {Array.from({ length: 18 }, (_, i) => (
              <path key={i} d={`M-20 ${120 + i * 22} C 120 ${40 + i * 20}, 260 ${260 + i * 16}, 420 ${150 + i * 21}`} stroke="url(#authg)" strokeWidth={0.6 + (i % 4) * 0.3} fill="none" opacity={0.25 + (i % 5) * 0.1} style={{ animationDelay: `${-i * 0.6}s` }} />
            ))}
          </svg>
          <div className="auth-orb" />
          <div className="auth-brand">
            <Logo id="auth" tagline={false} className="ss-logo-lg" />
            <b>{BRAND}</b>
            <span>رازِ درخشش پوست و مو</span>
          </div>
          <ul className="auth-perks">
            <li>{Icon.truck}<span>پیگیری لحظه‌ای سفارش تا درِ خانه</span></li>
            <li>{Icon.pin}<span>ذخیره آدرس و خرید سریع‌تر</span></li>
            <li>{Icon.check}<span>حساب امن با تأیید شماره موبایل</span></li>
          </ul>
        </aside>
        <div className="auth-card">
          <h1>{title} <em>{accent}</em></h1>
          {lead && <p className="muted">{lead}</p>}
          {children}
        </div>
      </div>
    </main>
  );
}
