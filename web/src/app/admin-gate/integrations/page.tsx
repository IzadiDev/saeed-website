import { requireAdmin } from "@/lib/admin/auth";
import { allProviders, enabledProviders } from "@/lib/payments";
import { enabledGateways, gatewayReady, paymentConfig, type BnplCreds, type GatewayId } from "@/lib/payments/config";
import { getProducts } from "@/lib/products";
import { abs, SITE_URL } from "@/lib/site";
import { smsProviderName } from "@/lib/sms";
import { savePaymentsAction, torobNotifyAllAction } from "../actions";
import { ActionForm, FieldError, Submit } from "../Forms";
import { Shell } from "../Shell";

const Status = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => <li className={ok ? "ok" : "no"}>{ok ? "✓" : "○"} {children}</li>;
const Url = ({ v }: { v: string }) => <code className="adm-code" dir="ltr">{v}</code>;

const GATEWAY_LABEL: Record<GatewayId, string> = { zarinpal: "زرین‌پال", snapppay: "اسنپ‌پی", torobpay: "ترب‌پی", mock: "درگاه آزمایشی" };

/** Masked credential input: the stored value is never sent to the browser. */
function Secret({ name, label, stored, placeholder }: { name: string; label: string; stored: boolean; placeholder: string }) {
  return (
    <div className="adm-field">
      <span>{label}</span>
      <input name={name} type="password" autoComplete="off" dir="ltr" placeholder={stored ? "•••••• ذخیره شده — برای تغییر مقدار جدید را وارد کنید" : placeholder} />
      <FieldError name={name} />
      {stored && (
        <label className="adm-check sms-clear"><input type="checkbox" name={`clear_${name}`} /> حذف مقدار ذخیره‌شده</label>
      )}
    </div>
  );
}

function BnplKeys({ prefix, title, creds, ready, basePlaceholder }: {
  prefix: "snapppay" | "torobpay"; title: string; creds: BnplCreds; ready: boolean; basePlaceholder: string;
}) {
  return (
    <div className={`adm-gw ${ready ? "on" : ""}`}>
      <div className="adm-card-head">
        <b>{title}</b>
        <span className={`adm-pill ${ready ? "ok" : ""}`}>{ready ? "تنظیم شده" : "تنظیم نشده"}</span>
      </div>
      <div className="adm-grid2">
        <label className="adm-field"><span>نشانی پایه (Base URL)</span>
          <input name={`${prefix}_baseUrl`} dir="ltr" defaultValue={creds.baseUrl} placeholder={basePlaceholder} />
          <FieldError name={`${prefix}_baseUrl`} />
        </label>
        <label className="adm-field"><span>Client ID</span>
          <input name={`${prefix}_clientId`} dir="ltr" defaultValue={creds.clientId} placeholder="client-id" />
          <FieldError name={`${prefix}_clientId`} />
        </label>
        <Secret name={`${prefix}_clientSecret`} label="Client Secret" stored={!!creds.clientSecret} placeholder="client-secret" />
        <label className="adm-field"><span>نام کاربری</span>
          <input name={`${prefix}_username`} dir="ltr" defaultValue={creds.username} placeholder="username" />
          <FieldError name={`${prefix}_username`} />
        </label>
        <Secret name={`${prefix}_password`} label="رمز عبور" stored={!!creds.password} placeholder="password" />
      </div>
    </div>
  );
}

export default async function Integrations() {
  await requireAdmin();
  const cfg = paymentConfig();
  const active = enabledGateways();
  const enabled = enabledProviders().map((p) => p.id);
  const products = getProducts();
  const torobToken = Boolean(process.env.TOROB_WEBHOOK_TOKEN);
  const tracking = process.env.TOROB_ORDER_TRACKING_ENABLED === "true";
  const ENV: Record<string, string> = { snapppay: "SNAPPPAY", torobpay: "TOROBPAY" };
  const sms = smsProviderName();
  const ready = { zarinpal: gatewayReady("zarinpal", cfg), snapppay: gatewayReady("snapppay", cfg), torobpay: gatewayReady("torobpay", cfg) };

  return (
    <Shell active="/integrations" title="اتصالات">
      <section className="adm-card">
        <div className="adm-card-head"><h2>ترب — مقایسه قیمت</h2><span className="adm-pill ok">مستندات رسمی</span></div>
        <ul className="adm-checks">
          <Status ok={SITE_URL.startsWith("https://")}>نشانی سایت: <Url v={SITE_URL} /></Status>
          <Status ok>API محصولات (نسخه ۳) — {products.length} محصول قابل نمایش</Status>
          <Status ok={torobToken}>توکن وب‌هوک (TOROB_WEBHOOK_TOKEN) {torobToken ? "تنظیم شده" : "— از پشتیبانی ترب دریافت کنید"}</Status>
          <Status ok={tracking}>رهگیری سفارش (TOROB_ORDER_TRACKING_ENABLED) {tracking ? "فعال" : "غیرفعال"}</Status>
          <Status ok={products.every((p) => p.img)}>همه محصولات عکس دارند (ترب حداقل ۶۰۰×۶۰۰، ترجیحاً ۹۰۰×۹۰۰)</Status>
        </ul>
        <h3>این نشانی‌ها را به پشتیبانی ترب بدهید</h3>
        <dl className="adm-dl">
          <div className="wide"><dt>API محصولات</dt><dd><Url v={abs("/torob_api/v3/products")} /></dd></div>
          <div className="wide"><dt>API رهگیری سفارش</dt><dd><Url v={abs("/api/torob/v1/orders")} /></dd></div>
        </dl>
        <p className="adm-hint">درخواست‌های ترب با امضای Ed25519 بررسی می‌شوند. کلیک‌های ترب (torob_clid) به مدت ۷ روز ذخیره و همراه سفارش ثبت می‌شوند.</p>
        <ActionForm action={torobNotifyAllAction} className="adm-row">
          <Submit className="adm-btn">ارسال همه محصولات به ترب (وب‌هوک)</Submit>
        </ActionForm>
      </section>

      <section className="adm-card">
        <h2>درگاه‌های پرداخت</h2>
        <p className="adm-hint" style={{ marginBottom: 12 }}>وضعیت هر درگاه بر اساس کلیدهای ذخیره‌شده در پنل (پایین همین صفحه) و در نبود آن‌ها، فایل <code className="adm-code" dir="ltr">.env.local</code> است.</p>
        <div className="adm-gws">
          {allProviders().map((p) => {
            const on = enabled.includes(p.id), inList = active.includes(p.id), conf = p.configured();
            return (
              <div key={p.id} className={`adm-gw ${on ? "on" : ""}`}>
                <div className="adm-card-head"><b>{p.label}</b><span className={`adm-pill ${on ? "ok" : ""}`}>{on ? "فعال" : "غیرفعال"}</span></div>
                <ul className="adm-checks">
                  <Status ok={inList}>در فهرست درگاه‌های فعال</Status>
                  <Status ok={conf}>{p.id === "mock" ? "فقط در محیط توسعه" : "اطلاعات اتصال وارد شده"}</Status>
                </ul>
                {ENV[p.id] && <p className="adm-hint">متغیرهای جایگزین: <Url v={`${ENV[p.id]}_BASE_URL, _CLIENT_ID, _CLIENT_SECRET, _USERNAME, _PASSWORD`} /></p>}
                {p.id === "zarinpal" && <p className="adm-hint">مرچنت‌کد ۳۶ کاراکتری از پنل زرین‌پال. دامنه سایت باید با دامنه ثبت‌شده در درگاه یکی باشد.</p>}
                {p.id === "snapppay" && <p className="adm-hint">مستندات رسمی و کلیدها: portal.snapppay.ir ← توسعه فنی ← دسترسی‌های فنی. IP سرور را در همان‌جا ثبت کنید (حداکثر ۳ IP).</p>}
                {p.id === "torobpay" && <p className="adm-hint">نشانی پایه و کلیدها را از پشتیبانی ترب‌پی بگیرید و جزئیات API را با مستند رسمی آن‌ها تطبیق دهید.</p>}
                {p.id !== "mock" && <p className="adm-hint">بازگشت از درگاه: <Url v={abs(`/api/payment/${p.id}/callback`)} /></p>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="adm-card">
        <h2>کلیدهای درگاه‌ها</h2>
        <p className="adm-hint" style={{ marginBottom: 12 }}>
          کلیدها همین‌جا وارد و در دیتابیس ذخیره می‌شوند (مخفی نمایش داده می‌شوند). فیلد خالی یعنی «بدون تغییر»؛ مقدار ذخیره‌شده در پنل بر <code className="adm-code" dir="ltr">.env.local</code> اولویت دارد.
        </p>
        <ActionForm action={savePaymentsAction} className="adm-form">
          <div className="adm-gws">
            <div className={`adm-gw ${ready.zarinpal ? "on" : ""}`}>
              <div className="adm-card-head">
                <b>زرین‌پال</b>
                <span className={`adm-pill ${ready.zarinpal ? "ok" : ""}`}>{ready.zarinpal ? "تنظیم شده" : "تنظیم نشده"}</span>
              </div>
              <div className="adm-grid2">
                <Secret name="zarinpal_merchantId" label="مرچنت‌کد (۳۶ کاراکتر)" stored={!!cfg.zarinpal.merchantId} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
                <label className="adm-check" style={{ alignSelf: "end", marginBottom: 18 }}>
                  <input type="checkbox" name="zarinpal_sandbox" defaultChecked={cfg.zarinpal.sandbox} /> حالت تست (sandbox.zarinpal.com)
                </label>
              </div>
            </div>

            <BnplKeys prefix="snapppay" title="اسنپ‌پی" creds={cfg.snapppay} ready={ready.snapppay} basePlaceholder="https://api.snapppay.ir" />
            <BnplKeys prefix="torobpay" title="ترب‌پی" creds={cfg.torobpay} ready={ready.torobpay} basePlaceholder="https://…" />

            <div className="adm-gw">
              <div className="adm-card-head"><b>درگاه‌های فعال در صفحه پرداخت</b><span className="adm-pill">{active.length} فعال</span></div>
              <div className="adm-grid2">
                {(["zarinpal", "snapppay", "torobpay", "mock"] as const).map((g) => (
                  <label key={g} className="adm-check">
                    <input type="checkbox" name={`enabled_${g}`} defaultChecked={active.includes(g)} /> {GATEWAY_LABEL[g]}
                    {g === "mock" && <small className="adm-hint"> — فقط برای تست، در سایت اصلی خاموش کنید</small>}
                  </label>
                ))}
              </div>
              <p className="adm-hint">فقط درگاه‌هایی که هم تیک دارند و هم کلیدشان کامل است در صفحه پرداخت نمایش داده می‌شوند.</p>
            </div>
          </div>
          <div className="adm-savebar"><Submit>ذخیره کلیدهای درگاه</Submit></div>
        </ActionForm>
      </section>

      <section className="adm-card">
        <h2>پیامک (کد تأیید و اطلاع‌رسانی سفارش)</h2>
        <ul className="adm-checks">
          <Status ok={sms !== "console"}>سرویس فعلی: <b>{sms === "console" ? "حالت توسعه (کدها در لاگ سرور)" : sms === "kavenegar" ? "کاوه‌نگار" : sms === "smsir" ? "SMS.ir" : sms}</b></Status>
        </ul>
        <p className="adm-hint">پنل پیامک، کلید API، شماره خط و متن هر پیام از <b>پیامک</b> در منو تنظیم می‌شوند. متغیرهای جایگزین: <Url v="SMS_PROVIDER, KAVENEGAR_*, SMSIR_*" /> — قالب‌ها باید در پنل سرویس پیامک تأیید شده باشند.</p>
      </section>

      <section className="adm-card">
        <h2>اسنپ‌شاپ و اسنپ‌مارکت</h2>
        <p>این دو بازار API عمومی برای فروشگاه‌های اختصاصی ندارند؛ محصولات از طریق پنل فروشندگان و بارگذاری گروهی ثبت می‌شوند. فایل زیر همه محصولات را با قیمت (تومان و ریال)، موجودی، عکس و توضیح خروجی می‌دهد.</p>
        <div className="adm-row">
          <a className="adm-btn primary" href="/feeds/marketplace.csv" download>دانلود فایل محصولات (CSV)</a>
        </div>
        <ul className="adm-steps">
          <li><b>اسنپ‌شاپ:</b> ثبت‌نام در پنل فروشندگان، قرارداد، سپس بارگذاری محصولات. برای همگام‌سازی خودکار قیمت/موجودی، کلید API را از مدیر حساب درخواست کنید.</li>
          <li><b>اسنپ‌مارکت (اکسپرس):</b> ثبت در پنل تأمین‌کنندگان؛ محصولات با <b>بارکد</b> شناسایی می‌شوند — بارکد GTIN هر محصول را در صفحه ویرایش محصول وارد کنید تا ستون barcode فایل پر شود.</li>
        </ul>
      </section>
    </Shell>
  );
}
