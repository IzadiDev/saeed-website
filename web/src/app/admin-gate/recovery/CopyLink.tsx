"use client";
import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="adm-btn" title={url} onClick={async () => {
      try { await navigator.clipboard.writeText(url); } catch { window.prompt("لینک را کپی کنید:", url); return; }
      setDone(true); setTimeout(() => setDone(false), 1800);
    }}>{done ? "کپی شد ✓" : "کپی لینک"}</button>
  );
}
