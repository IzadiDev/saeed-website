import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccForm, Field, SubmitBtn } from "@/components/AccountForms";
import { Icon } from "@/components/Icons";
import { statusLabel, statusTone } from "@/components/OrderTimeline";
import { ProductArt } from "@/components/ProductArt";
import { currentCustomer, maskPhone } from "@/lib/customers";
import { customerOrders } from "@/lib/db";
import { fa, toman } from "@/lib/format";
import { lineArt } from "@/lib/lineArt";
import { reviewableProducts } from "@/lib/reviews";
import { balance, loyaltySettings } from "@/lib/loyalty";
import { PROVINCES } from "@/lib/shippingMethods";
import { logoutAction, saveProfileAction } from "./actions";

export const metadata: Metadata = { title: "حساب کاربری", robots: { index: false } };

const RANK: Record<string, number> = { new: 0, confirmed: 1, processing: 2, shipped: 3, delivered: 4 };
const TONE_ICON: Record<string, keyof typeof Icon> = { ok: "home", go: "truck", wait: "clock", bad: "x" };

export default async function Account(props: { searchParams: Promise<{ verified?: string; reset?: string }> }) {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const sp = await props.searchParams;
  const orders = customerOrders(c.id, c.verified ? c.phone : null);
  const paid = orders.filter((o) => o.status === "paid");
  const active = paid.filter((o) => ["new", "confirmed", "processing", "shipped"].includes(o.fulfilment));
  const spent = paid.filter((o) => o.fulfilment !== "returned").reduce((s, o) => s + o.total, 0);
  const club = loyaltySettings();
  const pts = balance(c.id, c.verified ? c.phone : null);
  const since = new Date(c.createdAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long" });

  return (
    <main className="page acc">
      <header className="acc-hero">
        <div className="acc-avatar">{c.name.trim().charAt(0)}</div>
        <div className="acc-hello">
          <p className="eyebrow"><span className="dot" />حساب کاربری</p>
          <h1>سلام، <em>{c.name.split(" ")[0]}</em></h1>
          <p className="acc-meta"><span dir="ltr">{maskPhone(c.phone)}</span>
            {c.verified ? <span className="acc-badge ok">{Icon.check} تأیید شده</span> : <span className="acc-badge wait">تأیید نشده</span>}
            <span className="muted">عضو از {since}</span></p>
        </div>
        <form action={logoutAction}><button className="btn btn-ghost">خروج</button></form>
      </header>

      {sp.verified && <p className="acc-ok big">{Icon.check} شماره موبایل شما تأیید شد. سفارش‌های قبلی‌تان با این شماره هم اینجا نمایش داده می‌شوند.</p>}
      {sp.reset && <p className="acc-ok big">رمز عبور تغییر کرد.</p>}

      {!c.verified && (
        <div className="acc-verify-banner">
          <div className="acc-shield pulse">✆</div>
          <div><b>شماره موبایل خود را تأیید کنید</b><p>برای امنیت حساب و نمایش سفارش‌هایی که قبلاً با این شماره ثبت کرده‌اید، تأیید شماره لازم است. فقط یک کد ۶ رقمی!</p></div>
          <Link href="/account/verify" className="btn btn-gold">تأیید شماره</Link>
        </div>
      )}

      {(() => {
        const r = reviewableProducts(c.id, c.verified ? c.phone : null);
        return r.length > 0 && (
          <Link href={`/account/orders/${r[0].orderId}#reviews`} className="acc-review-nudge">★ <b>{fa(r.length)} محصول</b> منتظر نظر شماست — تجربه‌تان را با دیگران به اشتراک بگذارید ←</Link>
        );
      })()}
      <Link href="/wishlist" className="acc-review-nudge wish-nudge">♡ <b>علاقه‌مندی‌های من</b> — محصولاتی که پسندیده‌اید و یادآور موجود شدن ←</Link>
      {club.enabled && (
        <Link href="/account/club" className="club-card">
          <div className="club-glow" aria-hidden="true" />
          <span className="club-label">باشگاه مشتریان سامر اسکین</span>
          <div className="club-row">
            <div><b>{fa(pts.available)}</b><small>امتیاز قابل استفاده · {toman(pts.available * club.pointValue)}</small></div>
            {pts.pending > 0 && <div><b className="dim">{fa(pts.pending)}</b><small>در انتظار (تا پایان مهلت مرجوعی)</small></div>}
          </div>
          <span className="club-cta">دعوت از دوستان: هر دعوت {fa(club.referrerBonus)} امتیاز هدیه ←</span>
        </Link>
      )}
      <div className="acc-stats">
        <div className="acc-stat"><i>{Icon.truck}</i><b>{fa(active.length)}</b><span>سفارش در جریان</span></div>
        <div className="acc-stat"><i>{Icon.home}</i><b>{fa(paid.filter((o) => o.fulfilment === "delivered").length)}</b><span>تحویل‌شده</span></div>
        <div className="acc-stat"><i>{Icon.bag}</i><b>{fa(spent)}</b><span>مجموع خرید (تومان)</span></div>
      </div>

      <div className="acc-grid">
        <section className="glass-card">
          <div className="ord-card-head"><h2>{Icon.bag} سفارش‌های من</h2><span className="muted">{fa(orders.length)} سفارش</span></div>
          {orders.length === 0 ? (
            <div className="acc-empty">{Icon.bag}<p>هنوز سفارشی ندارید.</p><Link href="/#shop" className="btn btn-gold">شروع خرید</Link></div>
          ) : (
            <div className="acc-orders">
              {orders.map((o) => {
                const tone = statusTone(o);
                const pct = o.status === "paid" && o.fulfilment !== "returned" ? ((RANK[o.fulfilment] ?? 0) / 4) * 100 : 0;
                const arts = lineArt(o.items).slice(0, 3);
                return (
                  <Link key={o.id} href={`/account/orders/${o.id}`} className={`acc-order tone-${tone}`}>
                    <div className="acc-order-thumbs">
                      {arts.map(({ line, art }) => <span key={line.id} className={art.img ? "photo" : ""}><ProductArt p={art} /></span>)}
                    </div>
                    <div className="acc-order-info">
                      <div className="acc-order-top">
                        <span className={`acc-badge ${tone}`}>{Icon[TONE_ICON[tone]]} {statusLabel(o)}</span>
                        {o.request && <span className="acc-badge wait">درخواست {o.request === "cancel" ? "لغو" : "مرجوعی"}</span>}
                      </div>
                      <b dir="ltr">#{o.id}</b>
                      <small>{new Date(o.createdAt).toLocaleDateString("fa-IR", { day: "numeric", month: "long", year: "numeric" })} · {fa(o.items.reduce((s, l) => s + l.qty, 0))} کالا · {toman(o.total)}</small>
                      {o.status === "paid" && o.fulfilment !== "returned" && <div className="acc-mini-bar"><i style={{ width: `${Math.max(pct, 6)}%` }} /></div>}
                    </div>
                    <span className="acc-order-go">پیگیری ←</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="glass-card">
          <h2>{Icon.pin} اطلاعات و آدرس</h2>
          <p className="muted" style={{ fontSize: 13, margin: "-4px 0 12px" }}>این آدرس در صفحه پرداخت به‌صورت خودکار پر می‌شود.</p>
          <AccForm action={saveProfileAction}>
            <Field name="name" label="نام و نام خانوادگی" defaultValue={c.name} required />
            <label className="field"><span>استان</span><select name="province" defaultValue={c.address?.province ?? ""}><option value="">انتخاب کنید…</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></label>
            <Field name="city" label="شهر" defaultValue={c.address?.city} />
            <label className="field"><span>آدرس</span><textarea name="address" rows={3} defaultValue={c.address?.address} /></label>
            <Field name="postalCode" label="کد پستی" inputMode="numeric" dir="ltr" defaultValue={c.address?.postalCode} />
            <SubmitBtn className="btn btn-ghost block">ذخیره تغییرات</SubmitBtn>
          </AccForm>
        </section>
      </div>
    </main>
  );
}
