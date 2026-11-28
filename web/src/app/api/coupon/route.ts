import { ipFrom } from "@/lib/ip";
import { applyCoupon, couponThrottled } from "@/lib/coupons";
import { currentCustomer } from "@/lib/customers";
import { priceLine } from "@/lib/pricing";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

/** Preview a discount code for the current cart (the checkout re-validates it). */
export async function POST(req: Request) {
  const h = await headers();
  const ip = ipFrom(h);
  if (couponThrottled(ip)) return Response.json({ error: "تلاش زیاد بود؛ چند دقیقه دیگر امتحان کنید" }, { status: 429 });
  let b: { code?: unknown; items?: { id?: unknown; qty?: unknown }[]; phone?: unknown };
  try { b = await req.json(); } catch { return Response.json({ error: "درخواست نامعتبر است" }, { status: 400 }); }
  if (!b || typeof b !== "object") return Response.json({ error: "درخواست نامعتبر است" }, { status: 400 });
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 50) return Response.json({ error: "سبد خرید خالی است" }, { status: 400 });
  let subtotal = 0;
  for (const it of b.items) {
    const r = priceLine(String(it.id), Number(it.qty));
    if ("error" in r) return Response.json({ error: r.error }, { status: 400 });
    subtotal += r.unitPrice * r.qty;
  }
  const account = await currentCustomer();
  const phone = typeof b.phone === "string" ? b.phone.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[\s-]/g, "") : undefined;
  const r = applyCoupon(String(b.code ?? ""), subtotal, { phone, customerId: account?.id ?? null });
  if ("error" in r) return Response.json(r, { status: 400 });
  return Response.json(r);
}
