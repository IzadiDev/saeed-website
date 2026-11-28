import type { Metadata } from "next";
import { NotFound } from "@/components/NotFound";

// Next already emits <meta name="robots" content="noindex"> for 404s; adding ours would duplicate the tag.
export const metadata: Metadata = { title: "صفحه پیدا نشد" };

/** Fallback for any URL that matched no route at all (no shop chrome available here). */
export default function RootNotFound() {
  return <NotFound bare />;
}
