"use client";
import { useState } from "react";
import { FieldError } from "../../Forms";

/** Discount type + the fields that only make sense for that type. */
export function KindPicker({ kind, value, maxDiscount }: { kind: "percent" | "fixed" | "shipping"; value?: number; maxDiscount: number | null }) {
  const [k, setK] = useState(kind);
  return (
    <>
      <div className="adm-field"><span>نوع تخفیف</span>
        <div className="adm-seg" role="radiogroup">
          {([["percent", "درصدی"], ["fixed", "مبلغ ثابت"], ["shipping", "ارسال رایگان"]] as const).map(([id, label]) => (
            <label key={id} className={k === id ? "on" : ""}><input type="radio" name="kind" value={id} checked={k === id} onChange={() => setK(id)} />{label}</label>
          ))}
        </div>
        <FieldError name="kind" />
      </div>
      {k !== "shipping" && (
        <div className="adm-grid2">
          <label className="adm-field"><span>{k === "percent" ? "درصد تخفیف" : "مبلغ تخفیف (تومان)"}</span>
            <input name="value" inputMode="numeric" defaultValue={value || ""} placeholder={k === "percent" ? "10" : "100000"} required /><FieldError name="value" /></label>
          {k === "percent" && <label className="adm-field"><span>سقف تخفیف (تومان، اختیاری)</span>
            <input name="maxDiscount" inputMode="numeric" defaultValue={maxDiscount ?? ""} placeholder="بدون سقف" /><FieldError name="maxDiscount" /></label>}
        </div>
      )}
    </>
  );
}
