import { requireAdmin } from "@/lib/admin/auth";
import { fa, toman } from "@/lib/format";
import { loyaltyOverview, loyaltySettings } from "@/lib/loyalty";
import { adjustPointsAction, saveLoyaltyAction } from "../actions";
import { ActionForm, FieldError, Submit } from "../Forms";
import { Shell } from "../Shell";

export default async function Loyalty() {
  await requireAdmin();
  const s = loyaltySettings();
  const o = loyaltyOverview();
  const cashback = (s.pointValue / s.earnPer) * 100;
  const num = (name: keyof typeof s, label: string, hint?: string) => (
    <label className="adm-field"><span>{label}</span><input name={name} inputMode="numeric" defaultValue={String(s[name])} /><FieldError name={name} />{hint && <small className="adm-hint">{hint}</small>}</label>
  );
  return (
    <Shell active="/loyalty" title="باشگاه مشتریان">
      <div className="adm-stats">
        <div className="adm-stat"><span>امتیاز داده‌شده</span><b>{fa(o.earned + o.bonus)}</b><small>خرید {fa(o.earned)} + هدیه {fa(o.bonus)}</small></div>
        <div className="adm-stat"><span>امتیاز خرج‌شده</span><b>{fa(o.spent)}</b><small>{toman(o.spentToman)} تخفیف</small></div>
        <div className="adm-stat"><span>عضو با دعوت</span><b>{fa(o.referred)}</b><small>{fa(o.referralsRewarded)} نفر خرید کرده‌اند</small></div>
        <div className="adm-stat"><span>بازگشت نقدی مؤثر</span><b>{fa(Math.round(cashback * 10) / 10)}٪</b><small>از هر خرید</small></div>
      </div>
      <div className="adm-cols">
        <section className="adm-card">
          <h2>قوانین باشگاه</h2>
          <ActionForm action={saveLoyaltyAction} className="adm-form">
            <label className="adm-check"><input type="checkbox" name="enabled" defaultChecked={s.enabled} /> باشگاه فعال باشد</label>
            <div className="adm-grid2">
              {num("earnPer", "هر چند تومان خرید = ۱ امتیاز")}
              {num("pointValue", "ارزش هر امتیاز (تومان)")}
              {num("minRedeem", "حداقل امتیاز برای استفاده")}
              {num("maxPercent", "حداکثر ٪ مبلغ کالاها با امتیاز")}
              {num("referrerBonus", "هدیه دعوت‌کننده (امتیاز)")}
              {num("refereeBonus", "هدیه دوست دعوت‌شده (امتیاز)")}
              {num("holdDays", "روزهای انتظار پس از تحویل", "هم‌اندازه مهلت مرجوعی؛ تا آن موقع امتیاز «در انتظار» است")}
            </div>
            <p className="adm-hint">امتیاز هر سفارش هنگام ثبت محاسبه و {fa(s.holdDays)} روز پس از «تحویل شد» (بعد از پایان مهلت مرجوعی) قابل استفاده می‌شود؛ سفارش مرجوعی امتیاز نمی‌دهد. هدیه دعوت هم بعد از تحویل اولین سفارش دوست و همین مدت انتظار فعال می‌شود و اگر آن سفارش مرجوع شود، لغو می‌شود. نرخ امتیاز هر سفارش هنگام ثبت ثابت می‌شود.</p>
            <Submit>ذخیره</Submit>
          </ActionForm>
        </section>
        <div className="adm-stack">
          <section className="adm-card">
            <h2>افزودن / کسر امتیاز</h2>
            <ActionForm action={adjustPointsAction} className="adm-form">
              <label className="adm-field"><span>موبایل مشتری</span><input name="phone" dir="ltr" placeholder="09121234567" /><FieldError name="phone" /></label>
              <div className="adm-grid2">
                <label className="adm-field"><span>امتیاز (منفی برای کسر)</span><input name="delta" dir="ltr" placeholder="200" /><FieldError name="delta" /></label>
                <label className="adm-field"><span>دلیل (به مشتری نمایش داده می‌شود)</span><input name="note" placeholder="جبران تأخیر ارسال" /><FieldError name="note" /></label>
              </div>
              <Submit>ثبت</Submit>
            </ActionForm>
          </section>
          <section className="adm-card">
            <h2>بیشترین دعوت موفق</h2>
            {o.topReferrers.length === 0 ? <p className="adm-hint">هنوز دعوت موفقی نبوده است.</p> : (
              <ul className="adm-checks">{o.topReferrers.map((r) => <li key={r.phone} className="ok">{r.name} <small dir="ltr">{r.phone}</small> — {fa(r.n)} دعوت</li>)}</ul>
            )}
          </section>
        </div>
      </div>
    </Shell>
  );
}
