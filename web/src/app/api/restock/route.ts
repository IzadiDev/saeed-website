import { ipFrom } from "@/lib/ip";
import { headers } from "next/headers";
import { normalizePhone, validPhone } from "@/lib/customers";
import { getProduct } from "@/lib/products";
import { addStockAlert, restockThrottled } from "@/lib/restock";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const h = await headers();
  const ip = ipFrom(h);
  if (restockThrottled(ip)) return Response.json({ error: "درخواست زیاد بود؛ بعداً امتحان کنید" }, { status: 429 });
  let b: { productId?: unknown; phone?: unknown };
  try { b = await req.json(); } catch { return Response.json({ error: "درخواست نامعتبر است" }, { status: 400 }); }
  if (!b || typeof b !== "object") return Response.json({ error: "درخواست نامعتبر است" }, { status: 400 });
  const phone = normalizePhone(String(b.phone ?? ""));
  if (!validPhone(phone)) return Response.json({ error: "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود" }, { status: 400 });
  const p = getProduct(Number(b.productId));
  if (!p) return Response.json({ error: "محصول پیدا نشد" }, { status: 404 });
  if (!p.out && !p.soon) return Response.json({ error: "این محصول همین حالا موجود است" }, { status: 400 });
  addStockAlert(p.id, phone);
  return Response.json({ ok: true });
}
