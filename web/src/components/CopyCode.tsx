"use client";
import { useState } from "react";
import { Icon } from "./Icons";

export function CopyCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={`copy-code ${done ? "done" : ""}`} onClick={async () => {
      try { await navigator.clipboard.writeText(code); } catch { /* old browsers */ }
      setDone(true); setTimeout(() => setDone(false), 1800);
    }}>
      <b dir="ltr">{code}</b>
      <span>{done ? "کپی شد ✓" : <>{Icon.copy} کپی</>}</span>
    </button>
  );
}
