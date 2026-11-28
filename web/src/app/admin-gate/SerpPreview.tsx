"use client";
import { useEffect, useState } from "react";

/** Live Google result preview for title/description inputs (by name) in the same form. */
export function SerpPreview({ url, titleName = "metaTitle", descName = "metaDescription", fallbackTitle, fallbackDesc, suffix }: {
  url: string; titleName?: string; descName?: string; fallbackTitle: string; fallbackDesc: string; suffix: string;
}) {
  const [t, setT] = useState(""), [d, setD] = useState("");
  useEffect(() => {
    const ti = document.querySelector<HTMLInputElement>(`[name="${titleName}"]`), de = document.querySelector<HTMLTextAreaElement>(`[name="${descName}"]`);
    const sync = () => { setT(ti?.value ?? ""); setD(de?.value ?? ""); };
    sync(); ti?.addEventListener("input", sync); de?.addEventListener("input", sync);
    return () => { ti?.removeEventListener("input", sync); de?.removeEventListener("input", sync); };
  }, [titleName, descName]);
  const title = `${t || fallbackTitle} | ${suffix}`, desc = d || fallbackDesc;
  return (
    <div className="serp">
      <small className="serp-label">پیش‌نمایش در گوگل</small>
      <div className="serp-url" dir="ltr">{decodeURI(url)}</div>
      <div className="serp-title">{title.length > 62 ? title.slice(0, 60) + "…" : title}</div>
      <div className="serp-desc">{desc.length > 160 ? desc.slice(0, 158) + "…" : desc}</div>
      <div className="serp-meter">
        <span className={(t || fallbackTitle).length > 60 ? "bad" : "ok"}>عنوان: {(t || fallbackTitle).length.toLocaleString("fa-IR")}/۶۰</span>
        <span className={desc.length > 160 || desc.length < 70 ? "bad" : "ok"}>توضیح: {desc.length.toLocaleString("fa-IR")}/۱۶۰</span>
      </div>
    </div>
  );
}
