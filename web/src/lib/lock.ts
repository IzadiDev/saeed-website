import "server-only";

/* One-at-a-time section for checkout. Stock, limited coupons and points are
   checked and then reserved by creating the order; running those steps for two
   requests at once could let both pass the same check. (Single Node process —
   if you ever run several, move this to a DB transaction.) */
const g = globalThis as unknown as { __lockTail?: Promise<unknown> };
export function withCheckoutLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = (g.__lockTail ?? Promise.resolve()).then(fn, fn);
  g.__lockTail = run.catch(() => undefined);
  return run;
}
