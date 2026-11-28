"use client";
import { useState } from "react";
import { addReviewAction } from "@/app/(shop)/account/actions";
import { AccForm, SubmitBtn, useAccState } from "./AccountForms";
import { ProductArt } from "./ProductArt";
import type { ArtSpec } from "@/data/catalog";

const LABELS = ["", "ضعیف", "متوسط", "خوب", "خیلی خوب", "عالی"];

function Body({ productId, name, art }: { productId: number; name: string; art: ArtSpec & { img?: string; name?: string } }) {
  const st = useAccState();
  const [rating, setRating] = useState(0), [hover, setHover] = useState(0);
  if (st?.ok) return null; // AccForm already shows the thank-you banner
  const v = hover || rating;
  return (
    <>
      <div className="rv-form-head">
        <span className={`ord-thumb ${art.img ? "photo" : ""}`}><ProductArt p={art} /></span>
        <b>{name}</b>
      </div>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="rating" value={rating} />
      <div className="star-pick" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} className={n <= v ? "on" : ""} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} aria-label={`${n} ستاره`}>★</button>
        ))}
        <span>{LABELS[v]}</span>
      </div>
      <label className={`field ${st?.fields?.body ? "invalid" : ""}`}><textarea name="body" rows={3} placeholder="از این محصول چه تجربه‌ای داشتید؟" />{st?.fields?.body && <small>{st.fields.body}</small>}</label>
      <SubmitBtn className="btn btn-ghost">ثبت نظر</SubmitBtn>
    </>
  );
}

export function ReviewForm(props: { productId: number; name: string; art: ArtSpec & { img?: string; name?: string } }) {
  return <AccForm action={addReviewAction} className="rv-form"><Body {...props} /></AccForm>;
}
