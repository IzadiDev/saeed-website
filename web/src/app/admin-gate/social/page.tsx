import { requireAdmin } from "@/lib/admin/auth";
import { instaPosts, socialSettings } from "@/lib/social";
import { addInstaAction, instaPostAction, saveSocialAction, syncInstaAction } from "../actions";
import { ActionForm, ConfirmButton, FieldError, ImageInput, Submit } from "../Forms";
import { Shell } from "../Shell";

export default async function Social() {
  await requireAdmin();
  const s = socialSettings();
  const posts = instaPosts({ all: true });
  const token = !!process.env.INSTAGRAM_ACCESS_TOKEN;
  const f = (name: keyof typeof s, label: string, ph: string, ltr = true) => (
    <label className="adm-field"><span>{label}</span><input name={name} defaultValue={String(s[name])} placeholder={ph} dir={ltr ? "ltr" : undefined} /><FieldError name={name} /></label>
  );
  return (
    <Shell active="/social" title="شبکه‌های اجتماعی و پشتیبانی">
      <div className="adm-cols">
        <section className="adm-card">
          <h2>راه‌های تماس</h2>
          <p className="adm-hint" style={{ marginBottom: 12 }}>هر موردی که پر شود، در دکمه «مشاوره» گوشه سایت، پایین صفحه و صفحه محصول نمایش داده می‌شود.</p>
          <ActionForm action={saveSocialAction} className="adm-form">
            <div className="adm-grid2">
              {f("whatsapp", "واتساپ (شماره موبایل)", "09121234567")}
              {f("phone", "تلفن پشتیبانی", "02112345678")}
              {f("telegram", "تلگرام (نام کاربری)", "summerskin_support")}
              {f("instagram", "اینستاگرام (نام کاربری)", "summerskin.ir")}
              {f("eitaa", "ایتا (نام کاربری)", "summerskin")}
              {f("bale", "بله (نام کاربری)", "summerskin")}
            </div>
            {f("hours", "ساعات پاسخگویی", "شنبه تا پنجشنبه، ۹ تا ۱۸", false)}
            {f("greeting", "پیام آماده (شروع گفتگو)", "سلام، از سایت پیام می‌دهم.", false)}
            <label className="adm-check"><input type="checkbox" name="floating" defaultChecked={s.floating} /> نمایش دکمه شناور «مشاوره رایگان»</label>
            <Submit>ذخیره</Submit>
          </ActionForm>
        </section>
        <div className="adm-stack">
          <section className="adm-card">
            <h2>افزودن پست اینستاگرام</h2>
            <p className="adm-hint" style={{ marginBottom: 12 }}>اینستاگرام در ایران فیلتر است؛ برای اینکه گالری برای همه باز شود، تصویر پست روی سرور خود سایت ذخیره می‌شود و فقط لینک به اینستاگرام می‌رود.</p>
            <ActionForm action={addInstaAction} className="adm-form">
              <label className="adm-field"><span>لینک پست</span><input name="url" dir="ltr" placeholder="https://www.instagram.com/p/…" /><FieldError name="url" /></label>
              <label className="adm-field"><span>متن کوتاه (اختیاری)</span><input name="caption" /></label>
              <ImageInput name="image" label="تصویر پست" /><FieldError name="image" />
              <Submit>افزودن</Submit>
            </ActionForm>
          </section>
          <section className="adm-card">
            <h2>ورود خودکار از اینستاگرام</h2>
            {token ? (
              <ActionForm action={syncInstaAction}><p className="adm-hint" style={{ marginBottom: 10 }}>۱۲ پست آخر صفحه وارد و تصویرشان روی سرور ذخیره می‌شود.</p><Submit>همگام‌سازی اکنون</Submit></ActionForm>
            ) : <p className="adm-hint">برای ورود خودکار، <code>INSTAGRAM_ACCESS_TOKEN</code> را (از یک اپ Meta متصل به حساب حرفه‌ای اینستاگرام) در تنظیمات سرور قرار دهید. سرور باید به graph.instagram.com دسترسی داشته باشد.</p>}
          </section>
        </div>
      </div>
      <section className="adm-card">
        <h2>گالری اینستاگرام ({posts.length.toLocaleString("fa-IR")})</h2>
        {posts.length === 0 ? <p className="adm-hint">هنوز پستی نیست. تا وقتی گالری خالی است، بخش اینستاگرام در صفحه اصلی نمایش داده نمی‌شود.</p> : (
          <div className="adm-insta">
            {posts.map((p) => (
              <figure key={p.id} className={p.hidden ? "dim" : ""}>
                <a href={p.url} target="_blank" rel="noreferrer"><img src={p.image} alt="" /></a>
                <figcaption>{p.caption || <small>بدون متن</small>}{p.imported && <span className="adm-pill">خودکار</span>}</figcaption>
                <div className="adm-row">
                  <form action={instaPostAction}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value={p.hidden ? "show" : "hide"} /><button className="adm-btn">{p.hidden ? "نمایش" : "مخفی"}</button></form>
                  <form action={instaPostAction}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value="delete" /><ConfirmButton message="این پست از گالری حذف شود؟">حذف</ConfirmButton></form>
                </div>
              </figure>
            ))}
          </div>
        )}
      </section>
    </Shell>
  );
}
