"use client";

import { ErrorState } from "@/components/ErrorState";

/** A shop page threw: the segment's layout (nav, cart, footer) still rendered, so keep it. */
export default function ShopError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState error={error} reset={reset} />;
}
