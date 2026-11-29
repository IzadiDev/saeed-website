/* Runs once when the server starts. Starts the background timer that sends
   abandoned-cart reminders and the timed-sale check (Node runtime only). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DISABLE_TIMERS === "true") return;
  const g = globalThis as unknown as { __recoveryTimer?: NodeJS.Timeout };
  if (g.__recoveryTimer) return;
  const { sweepAbandoned, sweepEndingSoon } = await import("./lib/recovery");
  const tick = () => sweepAbandoned().then((n) => { if (n) console.log(`[recovery] sent ${n} cart reminder(s)`); }).catch((e) => console.error("[recovery]", e));
  const every = Number(process.env.RECOVERY_INTERVAL_MS) || 5 * 60_000; // override only for tests
  g.__recoveryTimer = setInterval(tick, every);
  g.__recoveryTimer.unref?.();
  setTimeout(tick, Math.min(every, 30_000)).unref?.();

  // unpaid orders whose payment window closed: nothing can settle them any more, so
  // close them even when nobody checks out and nobody has the admin monitor open
  const { expirePendingPayments } = await import("./lib/db");
  const payTick = () => {
    try {
      const n = expirePendingPayments();
      if (n) console.log(`[payment] closed ${n} order(s) past their payment window`);
    } catch (e) {
      console.error("[payment]", e);
    }
    // a shopper still inside the window can still pay, so nudge them before it shuts
    sweepEndingSoon().then((n) => { if (n) console.log(`[payment] reminded ${n} shopper(s) before their window closed`); }).catch((e) => console.error("[payment]", e));
  };
  const payEvery = Number(process.env.PAYMENT_SWEEP_INTERVAL_MS) || 60_000; // override only for tests
  setInterval(payTick, payEvery).unref?.();
  setTimeout(payTick, Math.min(payEvery, 15_000)).unref?.();

  // timed sales: tell Torob when a sale starts/ends
  const { sweepSales } = await import("./lib/sales");
  const saleTick = () => sweepSales().then((n) => { if (n) console.log(`[sales] ${n} sale(s) started/ended`); }).catch((e) => console.error("[sales]", e));
  setInterval(saleTick, 60_000).unref?.();
}
