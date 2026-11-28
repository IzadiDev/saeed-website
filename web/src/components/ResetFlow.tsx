"use client";
import { useActionState } from "react";
import { resetConfirmAction, resetRequestAction, type AccState } from "@/app/(shop)/account/actions";

/** Two steps: phone → (code + new password). */
export function ResetFlow() {
  const [req, sendReq, p1] = useActionState(resetRequestAction, null);
  const [conf, sendConf, p2] = useActionState(resetConfirmAction, null);
  const state: AccState = conf ?? req;
  const phone = conf?.phone ?? req?.phone;
  const onCode = state?.step === "code";
  const err = (k: string) => state?.fields?.[k] ? <small>{state.fields[k]}</small> : null;
  return (
    <div className="acc-form">
      {state?.error && <p className="co-error" role="alert">{state.error}</p>}
      {state?.ok && !conf && <p className="acc-ok">{state.ok}</p>}
      {!onCode ? (
        <form action={sendReq}>
          <label className={`field ${state?.fields?.phone ? "invalid" : ""}`}><span>شماره موبایل</span><input name="phone" inputMode="tel" dir="ltr" placeholder="09121234567" required />{err("phone")}</label>
          <button className="btn btn-gold block" disabled={p1}>{p1 ? "…" : "ارسال کد بازیابی"}</button>
        </form>
      ) : (
        <form action={sendConf}>
          <input type="hidden" name="phone" value={phone} />
          <label className={`field ${state?.fields?.code ? "invalid" : ""}`}><span>کد پیامک‌شده</span><input name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} className="otp-input" required autoFocus />{err("code")}</label>
          <label className={`field ${state?.fields?.password ? "invalid" : ""}`}><span>رمز عبور جدید</span><input name="password" type="password" autoComplete="new-password" minLength={8} required />{err("password")}</label>
          <button className="btn btn-gold block" disabled={p2}>{p2 ? "…" : "ذخیره رمز و ورود"}</button>
        </form>
      )}
    </div>
  );
}
