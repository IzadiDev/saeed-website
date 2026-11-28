import { enabledProviders } from "@/lib/payments";

/* Payment options for a given cart total (Toman). Installment gateways are
   asked whether the amount is eligible before we show them as selectable. */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const amount = Number(new URL(req.url).searchParams.get("amount"));
  if (!Number.isFinite(amount) || amount <= 0) return Response.json({ error: "amount required" }, { status: 400 });
  const methods = await Promise.all(enabledProviders().map(async (p) => {
    if (!p.eligible) return { id: p.id, label: p.label, tagline: p.tagline, available: true };
    try {
      const e = await p.eligible(amount);
      return { id: p.id, label: p.label, tagline: e.description || p.tagline, available: e.eligible, note: e.eligible ? e.title : e.title || "این مبلغ شامل خرید اقساطی نمی‌شود" };
    } catch {
      return { id: p.id, label: p.label, tagline: p.tagline, available: false, note: "در حال حاضر در دسترس نیست" };
    }
  }));
  return Response.json({ methods });
}
