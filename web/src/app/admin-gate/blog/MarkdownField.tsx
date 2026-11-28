"use client";
import { marked } from "marked";
import { useMemo, useRef, useState } from "react";
import { uploadContentImageAction } from "../actions";

const TOOLS: [string, string, string][] = [["B", "**", "**"], ["H2", "\n## ", ""], ["H3", "\n### ", ""], ["•", "\n- ", ""], ["1.", "\n1. ", ""], ["❝", "\n> ", ""], ["🔗", "[", "](https://)"]];

/** Markdown textarea with a small toolbar and live preview. */
export function MarkdownField({ name, initial }: { name: string; initial: string }) {
  const [md, setMd] = useState(initial);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const html = useMemo(() => (tab === "preview" ? (marked.parse(md, { async: false }) as string) : ""), [md, tab]);
  const wrap = (a: string, b: string) => {
    const t = ref.current; if (!t) return;
    const { selectionStart: s, selectionEnd: e } = t;
    const next = md.slice(0, s) + a + md.slice(s, e) + b + md.slice(e);
    setMd(next);
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(s + a.length, e + a.length); });
  };
  const upload = async (file?: File) => {
    if (!file) return;
    const t = ref.current;
    const start = t?.selectionStart ?? md.length, end = t?.selectionEnd ?? start;
    setUploading(true); setError("");
    try {
      const data = new FormData(); data.set("image", file);
      const result = await uploadContentImageAction(data);
      if (!result.url) { setError(result.error ?? "بارگذاری تصویر ناموفق بود"); return; }
      const alt = "توضیح تصویر";
      const image = `\n\n![${alt}](${result.url})\n\n`;
      setMd((text) => text.slice(0, start) + image + text.slice(end));
      setTab("write");
      requestAnimationFrame(() => {
        t?.focus();
        t?.setSelectionRange(start + image.indexOf(alt), start + image.indexOf(alt) + alt.length);
      });
    } catch { setError("بارگذاری تصویر ناموفق بود"); }
    finally { setUploading(false); }
  };
  return (
    <div className="adm-md">
      <div className="adm-md-bar">
        <button type="button" className={tab === "write" ? "on" : ""} onClick={() => setTab("write")}>نوشتن</button>
        <button type="button" className={tab === "preview" ? "on" : ""} onClick={() => setTab("preview")}>پیش‌نمایش</button>
        <span className="adm-md-tools">{tab === "write" && TOOLS.map(([l, a, b]) => <button type="button" key={l} onClick={() => wrap(a, b)}>{l}</button>)}</span>
        {tab === "write" && <label className="adm-btn">{uploading ? "در حال بارگذاری…" : "افزودن تصویر"}
          <input type="file" accept="image/webp,image/jpeg,image/png" disabled={uploading} hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>}
      </div>
      <textarea ref={ref} name={name} value={md} onChange={(e) => setMd(e.target.value)} rows={22} hidden={tab !== "write"} readOnly={uploading} />
      {tab === "preview" && <div className="prose adm-md-preview" dangerouslySetInnerHTML={{ __html: html }} />}
      {error && <small className="adm-err" role="alert">{error}</small>}
      <small className="adm-hint">تصویر در محل نشانگر متن قرار می‌گیرد. متن داخل [] را برای توضیح تصویر تغییر دهید. WebP / JPG / PNG، حداکثر ۵ مگابایت.</small>
    </div>
  );
}
