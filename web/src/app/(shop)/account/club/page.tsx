import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CopyCode } from "@/components/CopyCode";
import { currentCustomer } from "@/lib/customers";
import { fa, toman } from "@/lib/format";
import { balance, history, loyaltySettings, referralCode, referralStats } from "@/lib/loyalty";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "باشگاه مشتریان", robots: { index: false } };

export default async function Club() {
  const c = await currentCustomer();
  if (!c) redirect("/account/login?next=/account/club");
  const s = loyaltySettings();
  const b = balance(c.id, c.verified ? c.phone : null);
  const h = history(c.id, c.verified ? c.phone : null);
  const code = referralCode(c.id);
  const link = `${SITE_URL.replace(/\/$/, "")}/?ref=${code}`;
  const st = referralStats(c.id);
  const msg = `سلام! من از سامر اسکین خرید می‌کنم، محصولاتش برای پوست و مو عالیه. با این لینک ثبت‌نام کن، بعد از اولین خریدت ${fa(s.refereeBonus)} امتیاز هدیه می‌گیری: ${link}`;

  return (
    <main className="page acc-page">
      <nav className="crumbs"><Link href="/account">حساب کاربری</Link> / <span>باشگاه مشتریان</span></nav>
      <header className="acc-head"><div><h1>باشگاه <em>مشتریان</em></h1><p className="muted">با هر خرید امتیاز بگیرید و در خریدهای بعدی خرج کنید.</p></div></header>

      <section className="club-card big">
        <div className="club-glow" aria-hidden="true" />
        <span className="club-label">موجودی شما</span>
        <div className="club-row">
          <div><b>{fa(b.available)}</b><small>امتیاز · ارزش {toman(b.available * s.pointValue)}</small></div>
          {b.pending > 0 && <div><b className="dim">{fa(b.pending)}</b><small>در انتظار (تا پایان مهلت مرجوعی)</small></div>}
        </div>
        {!c.verified && <p className="club-warn">برای استفاده از امتیاز، <Link href="/account/verify">شماره موبایل خود را تأیید کنید</Link>.</p>}
        {c.verified && b.available < s.minRedeem && <p className="club-note">از {fa(s.minRedeem)} امتیاز به بالا می‌توانید در صفحه پرداخت از امتیازتان استفاده کنید.</p>}
      </section>

      <div className="club-rules">
        <div className="glass-card"><b>۱</b><h3>خرید کنید</h3><p>هر {toman(s.earnPer)} خرید = ۱ امتیاز. امتیاز {fa(s.holdDays)} روز پس از تحویل سفارش (پایان مهلت مرجوعی) قابل استفاده می‌شود.</p></div>
        <div className="glass-card"><b>۲</b><h3>خرج کنید</h3><p>هر امتیاز {toman(s.pointValue)}؛ تا {fa(s.maxPercent)}٪ مبلغ کالاها را با امتیاز بپردازید.</p></div>
        <div className="glass-card"><b>۳</b><h3>دعوت کنید</h3><p>وقتی اولین خرید دوستتان تحویل شد، شما {fa(s.referrerBonus)} و او {fa(s.refereeBonus)} امتیاز هدیه می‌گیرید ({fa(s.holdDays)} روز بعد قابل استفاده).</p></div>
      </div>

      <section className="glass-card club-invite">
        <h2>دعوت از <em>دوستان</em></h2>
        <p className="muted">این لینک را برای دوستانتان بفرستید. {st.joined > 0 ? <>تا حالا <b>{fa(st.joined)}</b> نفر با دعوت شما عضو شده‌اند{st.rewarded > 0 && <> و <b>{fa(st.rewarded)}</b> هدیه گرفته‌اید</>}.</> : "هنوز کسی با دعوت شما عضو نشده است."}</p>
        <CopyCode code={link} />
        <div className="club-share">
          <a className="btn btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">ارسال در واتساپ</a>
          <a className="btn btn-ghost" href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msg.replace(`: ${link}`, ""))}`} target="_blank" rel="noreferrer">ارسال در تلگرام</a>
          <a className="btn btn-ghost" href={`sms:?&body=${encodeURIComponent(msg)}`}>پیامک</a>
        </div>
        <small className="muted">کد دعوت شما: <b dir="ltr">{code}</b></small>
      </section>

      <section className="glass-card">
        <h2 style={{ fontSize: 20, marginBottom: 12 }}>تاریخچه امتیاز</h2>
        {h.length === 0 ? <p className="muted">هنوز امتیازی ثبت نشده است. <Link className="gold" href="/#shop">اولین خرید ←</Link></p> : (
          <ul className="club-history">
            {h.map((x, i) => (
              <li key={i} className={x.pending ? "pending" : ""}>
                <span>{x.label}<small>{new Date(x.at).toLocaleDateString("fa-IR")}{x.until && <> · قابل استفاده از {new Date(x.until).toLocaleDateString("fa-IR", { day: "numeric", month: "long" })}</>}{x.orderId && <> · سفارش <Link href={`/account/orders/${x.orderId}`} dir="ltr">{x.orderId}</Link></>}</small></span>
                <b dir="ltr" className={x.delta > 0 ? "plus" : "minus"}>{x.delta > 0 ? "+" : "−"}{fa(Math.abs(x.delta))}</b>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
