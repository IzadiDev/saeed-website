import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { listCoupons } from "@/lib/coupons";
import { fa, toman } from "@/lib/format";
import { dueReminders, inSendingHours, recentAbandoned, recoveryReport, recoverySettings, resumePath } from "@/lib/recovery";
import { SITE_URL } from "@/lib/site";
import { smsProviderName, smsReady } from "@/lib/sms";
import { remindNowAction, saveRecoveryAction } from "../actions";
import { ActionForm, FieldError, Submit } from "../Forms";
import { Shell } from "../Shell";
import { CopyLink } from "./CopyLink";

const when = (iso: string) => new Date(iso).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" });

export default async function Recovery(props: { searchParams: Promise<{ sent?: string; err?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const sp = await props.searchParams;
  const s = recoverySettings();
  const report = recoveryReport(30);
  const due = new Set(dueReminders(s).map((o) => o.id));
  const list = recentAbandoned(7);
  const ready = smsReady("cart");
  const coupons = listCoupons().filter((c) => c.active);
  const rate = report.sent ? Math.round((report.recovered / report.sent) * 100) : 0;

  return (
    <Shell active="/recovery" title="سبدهای رهاشده">
      {sp.sent && <div className="adm-alert ok">پیامک یادآوری ارسال شد.</div>}
      {sp.err && <div className="adm-alert bad">{sp.err}</div>}
      <div className="adm-stats">
        <div className="adm-stat"><span>یادآوری ارسال‌شده</span><b>{fa(report.sent)}</b><small>۳۰ روز اخیر</small></div>
        <div className="adm-stat"><span>خرید پس از یادآوری</span><b>{fa(report.recovered)}</b><small>تا ۳ روز بعد از پیامک</small></div>
        <div className="adm-stat"><span>نرخ بازگشت</span><b>{fa(rate)}٪</b><small>{report.sent ? "از پیامک‌های ارسالی" : "هنوز پیامکی نرفته"}</small></div>
        <div className="adm-stat"><span>فروش بازگشته</span><b>{toman(report.revenue)}</b><small>۳۰ روز اخیر</small></div>
      </div>

      <div className="adm-cols">
        <section className="adm-card">
          <div className="adm-card-head"><h2>پرداخت‌های ناتمام ۷ روز اخیر</h2></div>
          {list.length === 0 ? <p className="adm-hint">موردی نیست. 🎉</p> : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>سفارش</th><th>مشتری</th><th>مبلغ</th><th>زمان</th><th>وضعیت یادآوری</th><th /></tr></thead>
                <tbody>
                  {list.map((o) => {
                    const won = report.wonBy.get(o.id);
                    return (
                      <tr key={o.id}>
                        <td><Link href={`${base}/orders/${o.id}`} dir="ltr">{o.id}</Link><small>{o.status === "failed" ? "پرداخت ناموفق" : "رها در درگاه"}</small></td>
                        <td>{o.customer.name}<small dir="ltr">{o.customer.phone}</small></td>
                        <td>{toman(o.total)}<small>{fa(o.items.reduce((n, l) => n + l.qty, 0))} کالا</small></td>
                        <td><small>{when(o.createdAt)}</small></td>
                        <td>
                          {won ? <><span className="adm-pill ok">✓ خرید کرد</span><small><Link href={`${base}/orders/${won}`} dir="ltr">{won}</Link></small></>
                            : o.remindedAt ? <><span className="adm-pill wait">پیامک رفت</span><small>{when(o.remindedAt)}</small></>
                            : due.has(o.id) ? <span className="adm-pill torob">در صف ارسال</span>
                            : <span className="adm-pill">ارسال نمی‌شود</span>}
                        </td>
                        <td className="rec-actions">
                          {!o.remindedAt && <form action={remindNowAction}><input type="hidden" name="id" value={o.id} /><button className="adm-btn" disabled={!ready}>ارسال پیامک</button></form>}
                          <CopyLink url={`${SITE_URL.replace(/\/$/, "")}${resumePath(o.id)}`} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="adm-hint" style={{ marginTop: 12 }}>«ارسال نمی‌شود» یعنی مشتری بعداً دوباره تلاش یا خرید کرده، در ۷ روز اخیر پیامک گرفته، یا بیش از ۲۴ ساعت گذشته است. با «کپی لینک» می‌توانید سبد را در واتساپ یا تلگرام هم بفرستید.</p>
        </section>

        <section className="adm-card">
          <h2>تنظیمات یادآوری خودکار</h2>
          <ul className="rec-status">
            <li className={ready ? "ok" : "bad"}>{ready ? "✓" : "✕"} پیامک «یادآوری سبد خرید» {ready ? `آماده است (${smsProviderName()})` : <>تنظیم نشده — <a href={`${base}/sms`} className="gold">تنظیمات پیامک</a></>}</li>
            <li className={inSendingHours() ? "ok" : "wait"}>{inSendingHours() ? "✓ اکنون ساعت مجاز ارسال است" : "☾ خارج از ساعت ارسال؛ صبح ارسال می‌شود"} (۹ تا ۲۱ به وقت تهران)</li>
          </ul>
          <ActionForm action={saveRecoveryAction} className="adm-form">
            <label className="adm-check"><input type="checkbox" name="enabled" defaultChecked={s.enabled} /> ارسال خودکار پیامک یادآوری</label>
            <label className="adm-field"><span>ارسال پس از (دقیقه)</span><input name="delayMin" inputMode="numeric" defaultValue={s.delayMin} /><FieldError name="delayMin" /></label>
            <label className="adm-field"><span>کد تخفیف همراه لینک (اختیاری)</span>
              <select name="coupon" defaultValue={s.coupon}>
                <option value="">بدون کد تخفیف</option>
                {coupons.map((c) => <option key={c.code} value={c.code}>{c.code}{c.note ? ` — ${c.note}` : ""}</option>)}
                {s.coupon && !coupons.some((c) => c.code === s.coupon) && <option value={s.coupon}>{s.coupon} (غیرفعال)</option>}
              </select>
              <FieldError name="coupon" />
              <small className="adm-hint">با باز کردن لینک، این کد خودکار روی سبد اعمال می‌شود. پیشنهاد: یک کد «یک‌بار برای هر مشتری» با سقف تخفیف بسازید.</small>
            </label>
            <Submit>ذخیره</Submit>
          </ActionForm>
          <h3>متن پیشنهادی قالب پیامک</h3>
          <p className="rec-sms">{"{name}"} عزیز، سبد خریدتان در سامر اسکین منتظر شماست 🛍️<br />ادامه خرید: {"{link}"}<br />لغو۱۱</p>
          <small className="adm-hint">لینک، سبد و اطلاعات ارسال مشتری را برمی‌گرداند و مستقیم به صفحه پرداخت می‌برد.</small>
        </section>
      </div>
    </Shell>
  );
}
