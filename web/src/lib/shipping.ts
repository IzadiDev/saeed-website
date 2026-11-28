/* Carriers, tracking links and delivery estimates (shared by server + client). */

export const CARRIERS = ["پست پیشتاز", "پست سفارشی", "تیپاکس", "چاپار", "پیک شهری", "اسنپ‌باکس", "تحویل حضوری"] as const;

/**
 * Public tracking pages. Iran Post has no public tracking API — customers
 * paste the 24-digit code on tracking.post.ir. A contracted aggregator
 * (e.g. Tapin) can be plugged into `fetchCarrierStatus` later.
 */
export function trackingUrl(carrier: string | null): string | null {
  if (!carrier || carrier.startsWith("پست")) return "https://tracking.post.ir/";
  if (carrier === "تیپاکس") return "https://tipaxco.com/";
  if (carrier === "چاپار") return "https://chaparnet.com/";
  return null;
}

/** Business-day delivery estimate, by carrier and destination city. */
export function deliveryEstimate(fromIso: string, carrier: string | null, city: string): { from: Date; to: Date } {
  const tehran = /تهران/.test(city);
  const [min, max] =
    carrier === "پیک شهری" || carrier === "اسنپ‌باکس" ? [0, 1]
      : carrier === "تیپاکس" || carrier === "چاپار" ? (tehran ? [1, 2] : [2, 3])
        : carrier === "پست سفارشی" ? (tehran ? [3, 5] : [5, 8])
          : tehran ? [1, 2] : [2, 4]; // پست پیشتاز (default)
  const add = (d: Date, n: number) => {
    const x = new Date(d);
    while (n > 0) { x.setDate(x.getDate() + 1); if (x.getDay() !== 5) n--; } // skip Fridays
    return x;
  };
  const base = new Date(fromIso);
  return { from: add(base, min + 1), to: add(base, max + 1) }; // +1 day for preparation
}

export const faDay = (d: Date) => d.toLocaleDateString("fa-IR", { weekday: "long", day: "numeric", month: "long" });
