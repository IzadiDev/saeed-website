import Link from "next/link";
import { Logo } from "@/components/Logo";
import { adminBase } from "@/lib/admin/auth";
import { logoutAction } from "./actions";
import { ActiveIntoView } from "./ActiveIntoView";

const NAV: [string, string, string][] = [
  ["", "داشبورد", "◈"], ["/monitor", "پایش زنده", "◉"], ["/orders", "سفارش‌ها", "▤"], ["/reports", "گزارش فروش", "▥"], ["/customers", "مشتریان", "☺"], ["/products", "محصولات", "◆"],
  ["/packs", "پکیج‌ها", "❖"], ["/coupons", "کد تخفیف", "%"], ["/recovery", "سبدهای رهاشده", "↺"], ["/loyalty", "باشگاه مشتریان", "✦"], ["/shipping", "ارسال", "⛟"], ["/social", "شبکه‌های اجتماعی", "◎"], ["/sms", "پیامک", "✉"], ["/trust", "نماد اعتماد", "✓"], ["/reviews", "نظرات", "★"], ["/blog", "مجله", "✎"], ["/seo", "سئو", "⌕"], ["/integrations", "اتصالات", "⇄"],
];

export function Shell({ active, title, actions, children }: { active: string; title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const base = adminBase();
  return (
    <div className="adm-shell">
      <aside className="adm-side">
        <div className="adm-brand"><Logo id="adm" tagline={false} /><small>پنل مدیریت</small></div>
        <nav>
          {NAV.map(([href, label, icon]) => (
            <Link key={href} href={`${base}${href}`} className={active === href ? "on" : ""}><i>{icon}</i>{label}</Link>
          ))}
        </nav>
        <ActiveIntoView />
        <div className="adm-side-foot">
          <a href="/" target="_blank" rel="noreferrer">مشاهده فروشگاه ↗</a>
          <form action={logoutAction}><button>خروج</button></form>
        </div>
      </aside>
      <main className="adm-main">
        <header className="adm-head"><h1>{title}</h1><div>{actions}</div></header>
        {children}
      </main>
    </div>
  );
}
