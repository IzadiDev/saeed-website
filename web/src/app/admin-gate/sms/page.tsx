import { requireAdmin } from "@/lib/admin/auth";
import { smsConfig, smsLog, smsReady } from "@/lib/sms";
import { SMS_PROVIDERS, SMS_TYPES } from "@/lib/sms/registry";
import { saveSmsAction, testSmsAction } from "../actions";
import { ActionForm, FieldError, Submit } from "../Forms";
import { Shell } from "../Shell";
import { SmsEditor } from "./SmsEditor";

const when = (iso: string) => new Date(iso).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "short", timeStyle: "short" });

export default async function SmsSettings() {
  await requireAdmin();
  const cfg = smsConfig(), log = smsLog(40);
  // never send stored keys to the browser — only whether one exists
  const creds = Object.fromEntries(SMS_PROVIDERS.map((x) => [x.id, { hasKey: !!cfg.creds[x.id]?.apiKey, sender: cfg.creds[x.id]?.sender ?? "" }]));
  const pname = (id: string) => SMS_PROVIDERS.find((x) => x.id === id)?.name ?? id;
  return (
    <Shell active="/sms" title="تنظیمات پیامک">
      <div className="sms-status">
        {SMS_TYPES.map((t) => { const r = smsReady(t.kind, cfg); return <span key={t.kind} className={`adm-pill ${r ? "ok" : cfg.messages[t.kind].enabled || t.required ? "bad" : ""}`}>{r ? "✓" : cfg.messages[t.kind].enabled || t.required ? "✕" : "○"} {t.label}</span>; })}
        <span className="adm-hint">پنل فعلی: <b>{pname(cfg.provider)}</b></span>
      </div>
      <div className="adm-cols wide-main">
        <ActionForm action={saveSmsAction} className="adm-form">
          <SmsEditor provider={cfg.provider} creds={creds} messages={cfg.messages} adminPhones={cfg.adminPhones} />
          <div className="adm-savebar"><Submit>ذخیره تنظیمات پیامک</Submit></div>
        </ActionForm>
        <div className="adm-stack">
          <section className="adm-card">
            <h2>ارسال آزمایشی</h2>
            <p className="adm-hint" style={{ marginBottom: 10 }}>ابتدا تنظیمات را ذخیره کنید؛ پیامک با مقادیر نمونه ارسال می‌شود.</p>
            <ActionForm action={testSmsAction} className="adm-form">
              <label className="adm-field"><span>نوع پیامک</span><select name="kind">{SMS_TYPES.map((t) => <option key={t.kind} value={t.kind}>{t.label}</option>)}</select></label>
              <label className="adm-field"><span>شماره موبایل</span><input name="phone" dir="ltr" placeholder="09121234567" /><FieldError name="phone" /></label>
              <Submit>ارسال آزمایشی</Submit>
            </ActionForm>
          </section>
          <section className="adm-card">
            <h2>گزارش ارسال</h2>
            {log.length === 0 ? <p className="adm-hint">هنوز پیامکی ارسال نشده است.</p> : (
              <ul className="sms-log">{log.map((l) => (
                <li key={l.id} className={l.ok ? "ok" : "bad"}>
                  <div><b>{SMS_TYPES.find((t) => t.kind === l.kind)?.label ?? l.kind}</b>{l.test && <span className="adm-pill">آزمایشی</span>}<span dir="ltr">{l.phone}</span></div>
                  <p>{l.text}</p>
                  <small>{l.ok ? "✓ ارسال شد" : `✕ ${l.error}`} · {pname(l.provider)} · {l.mode === "pattern" ? "قالب" : "متن"} · {when(l.createdAt)}</small>
                </li>
              ))}</ul>
            )}
          </section>
        </div>
      </div>
    </Shell>
  );
}
