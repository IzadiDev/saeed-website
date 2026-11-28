"use client";
import { createContext, startTransition, useActionState, useContext, useState } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "./actions";

const FormCtx = createContext<FormState>(null);

/** Form wrapper around a server action with an inline status banner. */
export function ActionForm({ action, children, className }: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  // Submitting through onSubmit (not the `action` prop) keeps what the user typed:
  // React 19 resets uncontrolled forms after `action` submissions, even on validation errors.
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => run(fd));
  };
  return (
    <form onSubmit={onSubmit} className={className}>
      {state?.error && <div className="adm-alert bad" role="alert">{state.error}</div>}
      {state?.ok && <div className="adm-alert ok" role="status">{state.ok}</div>}
      <PendingCtx.Provider value={pending}><FormCtx.Provider value={state}>{children}</FormCtx.Provider></PendingCtx.Provider>
    </form>
  );
}

/** Shows the server-side validation error for one field. */
export function FieldError({ name }: { name: string }) {
  const msg = useContext(FormCtx)?.fields?.[name];
  return msg ? <small className="adm-err">{msg}</small> : null;
}

const PendingCtx = createContext(false);
export function Submit({ children, className = "adm-btn primary" }: { children: React.ReactNode; className?: string }) {
  const ctxPending = useContext(PendingCtx), formPending = useFormStatus().pending;
  const pending = ctxPending || formPending;
  return <button className={className} disabled={pending}>{pending ? "در حال ذخیره…" : children}</button>;
}

/** Image picker with instant local preview. */
export function ImageInput({ name, current, label = "تصویر" }: { name: string; current?: string; label?: string }) {
  const [preview, setPreview] = useState(current);
  return (
    <div className="adm-img">
      <div className="adm-img-box">{preview ? <img src={preview} alt="" /> : <span>بدون تصویر</span>}</div>
      <label className="adm-btn">
        {label}
        <input type="file" name={name} accept="image/webp,image/jpeg,image/png" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) setPreview(URL.createObjectURL(f)); }} />
      </label>
      <small className="adm-hint">WebP / JPG / PNG — مربعی، حداقل ۹۰۰×۹۰۰ برای ترب</small>
    </div>
  );
}

export function ConfirmButton({ children, message, className = "adm-btn danger" }: { children: React.ReactNode; message: string; className?: string }) {
  return <button className={className} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>{children}</button>;
}
