import type { Coupon } from "@/lib/coupons"; // type-only: safe in shared code
import { fa, toman } from "@/lib/format";

export const faDate = (iso: string) => new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
export const couponText = (c: Pick<Coupon, "kind" | "value" | "maxDiscount">) =>
  c.kind === "shipping" ? "ارسال رایگان" : c.kind === "percent" ? `${fa(c.value)}٪${c.maxDiscount ? ` (تا ${toman(c.maxDiscount)})` : ""}` : toman(c.value);
