"use client";

import { ErrorState } from "@/components/ErrorState";

/**
 * Anything outside the shop segment that threw (admin panel, a page that raised
 * before its layout rendered). There is no nav/footer here, so it centres itself
 * like the root 404 rather than pretending to sit inside the shop.
 */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState error={error} reset={reset} bare />;
}
