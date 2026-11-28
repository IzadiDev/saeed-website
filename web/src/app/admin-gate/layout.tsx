import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { viaGate } from "@/lib/admin/auth";
import "./admin.css";

export const metadata: Metadata = { title: "مدیریت", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* Defence in depth: proxy.ts already 404s direct hits to /admin-gate,
   and this re-checks the gate header on every render. */
export default async function AdminRoot({ children }: { children: React.ReactNode }) {
  if (!(await viaGate())) notFound();
  return <div className="adm">{children}</div>;
}
