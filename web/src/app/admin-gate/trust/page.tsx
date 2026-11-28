import { requireAdmin } from "@/lib/admin/auth";
import { SITE_URL } from "@/lib/site";
import { enamadLink, enamadLogo, trustBadges } from "@/lib/trust";
import { saveTrustAction } from "../actions";
import { ActionForm, FieldError, Submit } from "../Forms";
import { Shell } from "../Shell";

export default async function Trust() {
  await requireAdmin();
  const t = trustBadges();
  return (
    <Shell active="/trust" title="نماد اعتماد (اینماد و ساماندهی)">
      <div className="adm-cols">
        <section className="adm-card">
          <ActionForm action={saveTrustAction} className="adm-form">
            <h2>کد احراز مالکیت اینماد</h2>
            <label className="adm-field"><span>کد meta (هنگام ثبت دامنه در اینماد داده می‌شود)</span>
              <input name="enamadMeta" dir="ltr" defaultValue={t.enamadMeta} placeholder='<meta name="enamad" content="123456"/> یا فقط 123456' /><FieldError name="enamadMeta" />
              <small className="adm-hint">پس از ذخیره، در صفحه اصلی سایت قرار می‌گیرد تا اینماد مالکیت دامنه را تأیید کند.</small></label>
            <h2 style={{ marginTop: 18 }}>نماد اینماد</h2>
            <label className="adm-field"><span>کد نماد (همان کد HTML که اینماد پس از صدور می‌دهد)</span>
              <textarea name="enamad" dir="ltr" rows={4} defaultValue={t.enamad ? `<a referrerpolicy='origin' target='_blank' href='${enamadLink(t.enamad)}'><img referrerpolicy='origin' src='${enamadLogo(t.enamad)}' alt='' style='cursor:pointer' code='${t.enamad.code}'></a>` : ""} placeholder="<a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=…&Code=…'>…</a>" /><FieldError name="enamad" /></label>
            <h2 style={{ marginTop: 18 }}>نشان ساماندهی</h2>
            <label className="adm-field"><span>کد نشان (کد img که سایت ساماندهی می‌دهد)</span>
              <textarea name="samandehi" dir="ltr" rows={4} defaultValue={t.samandehi ? `<img onclick='window.open("${t.samandehi.verify}")' src='${t.samandehi.logo}' alt='logo-samandehi' />` : ""} placeholder="<img id='…' onclick='window.open(&quot;https://logo.samandehi.ir/Verify.aspx?id=…&amp;p=…&quot;…)' src='https://logo.samandehi.ir/logo.aspx?id=…&amp;p=…' />" /><FieldError name="samandehi" /></label>
            <p className="adm-hint">برای حذف یک نماد، کادرش را خالی کنید و ذخیره کنید. از کد چسبانده‌شده فقط شناسه‌ها برداشته می‌شود و سایت خودش نماد را با لینک رسمی همان سرویس نمایش می‌دهد.</p>
            <Submit>ذخیره</Submit>
          </ActionForm>
        </section>
        <div className="adm-stack">
          <section className="adm-card">
            <h2>پیش‌نمایش پایین سایت</h2>
            {!t.enamad && !t.samandehi ? <p className="adm-hint">هنوز نمادی ثبت نشده است.</p> : (
              <div className="trust-preview">
                {t.enamad && <a href={enamadLink(t.enamad)} target="_blank" rel="noopener" referrerPolicy="origin"><img src={enamadLogo(t.enamad)} alt="اینماد" referrerPolicy="origin" loading="lazy" /></a>}
                {t.samandehi && <a href={t.samandehi.verify} target="_blank" rel="noopener"><img src={t.samandehi.logo} alt="ساماندهی" loading="lazy" /></a>}
              </div>
            )}
            <p className="adm-hint" style={{ marginTop: 10 }}>تصویر نماد را خود اینماد/ساماندهی فقط برای دامنه ثبت‌شده نمایش می‌دهد؛ روی localhost ممکن است خالی دیده شود.</p>
          </section>
          <section className="adm-card">
            <h2>مراحل دریافت</h2>
            <ol className="trust-steps">
              <li>دامنه به نام شما باشد و سایت روی <b dir="ltr">{SITE_URL.replace(/^https?:\/\//, "")}</b> با https بالا باشد.</li>
              <li>صفحه‌های «درباره ما»، «تماس با ما» (تلفن، آدرس، ایمیل واقعی) و «قوانین» تکمیل شوند.</li>
              <li>در enamad.ir ثبت‌نام کنید و کد meta را در کادر اول بچسبانید.</li>
              <li>پس از تأیید، کد نماد را در کادر دوم بچسبانید.</li>
              <li>در samandehi.ir ثبت کنید و کد نشان را در کادر سوم بچسبانید.</li>
            </ol>
          </section>
        </div>
      </div>
    </Shell>
  );
}
