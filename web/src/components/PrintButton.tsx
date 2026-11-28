"use client";
export function PrintButton({ label = "چاپ" }: { label?: string }) {
  return <button type="button" className="print-btn no-print" onClick={() => window.print()}>🖨 {label}</button>;
}
