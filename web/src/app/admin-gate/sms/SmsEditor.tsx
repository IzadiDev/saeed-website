"use client";
import { useRef, useState } from "react";
import { SMS_PROVIDERS, SMS_TYPES, renderSms, smsParts, type ProviderId, type SmsKind } from "@/lib/sms/registry";
import { FieldError } from "../Forms";

type Msg = { enabled: boolean; mode: "pattern" | "text"; template: string; text: string };
export type EditorProps = { provider: ProviderId; creds: Record<string, { hasKey: boolean; sender: string }>; messages: Record<SmsKind, Msg>; adminPhones: string };

export function SmsEditor({ provider: p0, creds, messages, adminPhones }: EditorProps) {
  const [provider, setProvider] = useState<ProviderId>(p0);
  const info = SMS_PROVIDERS.find((x) => x.id === provider)!;
  return (
    <>
      <section className="adm-card">
        <h2>پنل پیامک</h2>
        <div className="sms-providers" role="radiogroup">
          {SMS_PROVIDERS.map((x) => (
            <label key={x.id} className={`sms-prov ${provider === x.id ? "on" : ""}`}>
              <input type="radio" name="provider" value={x.id} checked={provider === x.id} onChange={() => setProvider(x.id)} />
              <b>{x.name}</b>{x.site && <small dir="ltr">{x.site.replace("https://", "")}</small>}
            </label>
          ))}
        </div>
        {provider === "console" && <p className="adm-hint">برای وارد کردن کلید API و شماره خط، یکی از پنل‌های بالا را انتخاب کنید؛ فیلدهای همان پنل زیر ظاهر می‌شود.</p>}
        {SMS_PROVIDERS.filter((x) => x.id !== "console").map((x) => (
          <div key={x.id} className="adm-grid2" hidden={provider !== x.id}>
            <label className="adm-field"><span>{x.keyLabel}</span>
              <input name={`apiKey_${x.id}`} type="password" autoComplete="off" dir="ltr" placeholder={creds[x.id]?.hasKey ? "•••••• ذخیره شده — برای تغییر، کلید جدید را وارد کنید" : "کلید را از پنل کپی کنید"} />
              <FieldError name={`apiKey_${x.id}`} />
              {creds[x.id]?.hasKey && <label className="adm-check sms-clear"><input type="checkbox" name={`clearKey_${x.id}`} /> حذف کلید ذخیره‌شده</label>}
            </label>
            <label className="adm-field"><span>{x.senderLabel}</span><input name={`sender_${x.id}`} dir="ltr" defaultValue={creds[x.id]?.sender ?? ""} placeholder="3000xxxx" /><FieldError name={`sender_${x.id}`} /></label>
          </div>
        ))}
        <p className="adm-hint">{info.patternHelp}{info.site && <> — <a href={info.site} target="_blank" rel="noreferrer" className="gold">ورود به پنل</a></>}</p>
        <label className="adm-field" style={{ marginTop: 10 }}><span>شماره(های) مدیر برای اعلان سفارش جدید</span>
          <input name="adminPhones" dir="ltr" defaultValue={adminPhones} placeholder="09121234567, 09351234567" /><FieldError name="adminPhones" /></label>
      </section>
      {SMS_TYPES.map((t) => <MessageCard key={t.kind} kind={t.kind} msg={messages[t.kind]} provider={provider} />)}
    </>
  );
}

function MessageCard({ kind, msg, provider }: { kind: SmsKind; msg: Msg; provider: ProviderId }) {
  const t = SMS_TYPES.find((x) => x.kind === kind)!;
  const info = SMS_PROVIDERS.find((x) => x.id === provider)!;
  const [mode, setMode] = useState(msg.mode);
  const [text, setText] = useState(msg.text);
  const [on, setOn] = useState(msg.enabled || !!t.required);
  const box = useRef<HTMLTextAreaElement>(null);
  const sample = Object.fromEntries(t.vars.map((v) => [v.key, v.sample]));
  const preview = renderSms(text, sample), parts = smsParts(preview);
  const insert = (k: string) => {
    const el = box.current; if (!el) return;
    const a = el.selectionStart ?? text.length, b = el.selectionEnd ?? text.length, next = `${text.slice(0, a)}{${k}}${text.slice(b)}`;
    setText(next); requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + k.length + 2; });
  };
  const unknown = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !t.vars.some((v) => v.key === k));
  // what to name the variables inside the provider's own panel
  const names = t.vars.map((v, i) => provider === "kavenegar" ? `%${["token", "token2", "token3", "token10", "token20"][i]}%` : provider === "smsir" ? `#${v.key.toUpperCase()}#`
    : provider === "melipayamak" ? `{${i}}` : provider === "ippanel" ? `%${v.key}%` : provider === "ghasedak" ? `%param${i + 1}%` : `{${v.key}}`);
  return (
    <section className={`adm-card sms-msg ${on ? "" : "off"}`}>
      <div className="adm-card-head">
        <label className="adm-check"><input type="checkbox" name={`enabled_${kind}`} checked={on} disabled={t.required} onChange={(e) => setOn(e.target.checked)} /> <b>{t.label}</b>{t.required && <small className="adm-hint"> (همیشه فعال)</small>}</label>
        {provider !== "console" && (
          <div className="adm-seg">
            <label className={mode === "pattern" ? "on" : ""}><input type="radio" name={`mode_${kind}`} value="pattern" checked={mode === "pattern"} onChange={() => setMode("pattern")} />قالب / پترن</label>
            <label className={mode === "text" ? "on" : ""}><input type="radio" name={`mode_${kind}`} value="text" checked={mode === "text"} onChange={() => setMode("text")} />متن آزاد</label>
          </div>
        )}
        {provider === "console" && <input type="hidden" name={`mode_${kind}`} value={mode} />}
      </div>
      <p className="adm-hint">{t.hint}</p>
      {provider !== "console" && mode === "pattern" && (
        <div className="sms-pattern">
          <label className="adm-field"><span>{info.templateLabel}</span><input name={`template_${kind}`} dir="ltr" defaultValue={msg.template} placeholder={provider === "kavenegar" || provider === "ghasedak" ? "verify" : "123456"} /><FieldError name={`template_${kind}`} /></label>
          <div className="sms-map"><span>متغیرهای قالب در پنل {info.name}:</span>
            {t.vars.map((v, i) => <code key={v.key} title={v.label}>{names[i]} = {v.label}</code>)}
          </div>
        </div>
      )}
      {(provider === "console" || mode === "pattern") && <input type="hidden" name={`template_${kind}`} value={provider === "console" ? msg.template : undefined} disabled={provider !== "console"} />}
      <div className="sms-text">
        <label className="adm-field"><span>{mode === "pattern" && provider !== "console" ? "متن پیشنهادی برای ساخت قالب در پنل (و پیش‌نمایش)" : "متن پیامک"}</span>
          <textarea ref={box} name={`text_${kind}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} /><FieldError name={`text_${kind}`} />
        </label>
        <div className="sms-chips">{t.vars.map((v) => <button type="button" key={v.key} onClick={() => insert(v.key)}>+ {v.label} <code>{`{${v.key}}`}</code></button>)}
          <button type="button" className="sms-reset" onClick={() => setText(t.defaultText)}>متن پیش‌فرض</button></div>
        {unknown.length > 0 && <small className="adm-err">متغیر ناشناخته: {unknown.map((u) => `{${u}}`).join("، ")}</small>}
        {t.marketing && mode === "text" && !/لغو\s*(11|۱۱)/.test(text) && <small className="adm-err">پیامک تبلیغاتی بدون «لغو۱۱» ممکن است توسط اپراتور مسدود شود.</small>}
        <div className="sms-preview"><span>پیش‌نمایش</span><p>{preview}</p><small>{parts.chars.toLocaleString("fa-IR")} نویسه · {parts.parts.toLocaleString("fa-IR")} پیامک ({parts.perPart.toLocaleString("fa-IR")} نویسه در هر بخش)</small></div>
      </div>
    </section>
  );
}
