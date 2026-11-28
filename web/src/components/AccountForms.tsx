"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import type { AccState } from "@/app/(shop)/account/actions";

const Ctx = createContext<AccState>(null);

export function AccForm({ action, children, className = "acc-form" }: { action: (s: AccState, fd: FormData) => Promise<AccState>; children: React.ReactNode; className?: string }) {
  const [state, run, pending] = useActionState(action, null);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.dataset.alt) return; // secondary buttons (e.g. resend code) handle themselves
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => run(fd));
  };
  return (
    <form onSubmit={onSubmit} className={className} noValidate>
      {state?.error && <p className="co-error" role="alert">{state.error}</p>}
      {state?.ok && <p className="acc-ok" role="status">{state.ok}</p>}
      <PendingCtx.Provider value={pending}><Ctx.Provider value={state}>{children}</Ctx.Provider></PendingCtx.Provider>
    </form>
  );
}
export const useAccState = () => useContext(Ctx);

export function Field({ name, label, ...props }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const err = useContext(Ctx)?.fields?.[name];
  return (
    <label className={`field ${err ? "invalid" : ""}`}>
      <span>{label}</span>
      <input name={name} {...props} />
      {err && <small>{err}</small>}
    </label>
  );
}

const PendingCtx = createContext(false);
export function SubmitBtn({ children, className = "btn btn-gold block" }: { children: React.ReactNode; className?: string }) {
  const ctxPending = useContext(PendingCtx), formPending = useFormStatus().pending;
  const pending = ctxPending || formPending;
  return <button className={className} disabled={pending}>{pending ? "لطفاً صبر کنید…" : children}</button>;
}

/** 6-digit code input + resend button with countdown. */
export function OtpBox({ resendAction, initialWait = 0 }: { resendAction: (s: AccState) => Promise<AccState>; initialWait?: number }) {
  const [rs, resend, pending] = useActionState(resendAction, null);
  const [left, setLeft] = useState(initialWait);
  useEffect(() => { if (rs?.wait) setLeft(rs.wait); }, [rs]);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft((x) => x - 1), 1000); return () => clearTimeout(t); }, [left]);
  return (
    <div className="otp-resend">
      {rs?.error && !rs.wait && <small className="co-error">{rs.error}</small>}
      {rs?.ok && <small className="acc-ok">{rs.ok}</small>}
      <button type="submit" data-alt="resend" className="link-btn" disabled={left > 0 || pending}
        onClick={(e) => { e.preventDefault(); startTransition(() => resend()); }}>
        {left > 0 ? `ارسال دوباره تا ${left.toLocaleString("fa-IR")} ثانیه` : "ارسال دوباره کد"}
      </button>
    </div>
  );
}
