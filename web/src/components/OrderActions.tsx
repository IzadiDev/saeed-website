"use client";
import { useState } from "react";
import { confirmReceiptAction, requestCancelAction, requestReturnAction } from "@/app/(shop)/account/actions";
import { AccForm, SubmitBtn } from "./AccountForms";
import { Icon } from "./Icons";

/** Customer actions on an order: cancel request, confirm receipt, return request. */
export function OrderActions({ id, canCancel, canConfirm, canReturn, returnDaysLeft }: { id: string; canCancel: boolean; canConfirm: boolean; canReturn: boolean; returnDaysLeft: number }) {
  const [open, setOpen] = useState<"cancel" | "return" | null>(null);
  if (!canCancel && !canConfirm && !canReturn) return null;
  return (
    <div className="ord-actions">
      {canConfirm && (
        <AccForm action={confirmReceiptAction} className="ord-confirm">
          <input type="hidden" name="id" value={id} />
          <div><b>بسته به دستتان رسید؟</b><small>با تأیید دریافت، وضعیت سفارش «تحویل داده شد» می‌شود.</small></div>
          <SubmitBtn className="btn btn-gold">{Icon.home} سفارش را دریافت کردم</SubmitBtn>
        </AccForm>
      )}
      <div className="ord-links">
        {canCancel && <button type="button" className={`ord-link ${open === "cancel" ? "on" : ""}`} onClick={() => setOpen(open === "cancel" ? null : "cancel")}>{Icon.x} درخواست لغو سفارش</button>}
        {canReturn && <button type="button" className={`ord-link ${open === "return" ? "on" : ""}`} onClick={() => setOpen(open === "return" ? null : "return")}>{Icon.undo} درخواست مرجوعی <small>({returnDaysLeft.toLocaleString("fa-IR")} روز مهلت)</small></button>}
      </div>
      {open && (
        <AccForm action={open === "cancel" ? requestCancelAction : requestReturnAction} className="ord-req">
          <input type="hidden" name="id" value={id} />
          <label className="field"><span>{open === "cancel" ? "دلیل لغو" : "دلیل مرجوعی (مثلاً آسیب‌دیدگی، مغایرت کالا)"}</span><textarea name="reason" rows={3} required /></label>
          <SubmitBtn className="btn btn-ghost block">ثبت درخواست</SubmitBtn>
        </AccForm>
      )}
    </div>
  );
}
