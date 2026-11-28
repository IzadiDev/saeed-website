import type { Metadata } from "next";
import { NotFound } from "@/components/NotFound";

// The root layout's title template appends the brand; Next adds the noindex robots tag itself.
export const metadata: Metadata = { title: "صفحه پیدا نشد" };

/** Fallback for any URL that matched no route at all (no shop chrome available here). */
export default function RootNotFound() {
  return <NotFound bare />;
}
