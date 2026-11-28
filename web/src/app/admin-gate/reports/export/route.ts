import { requireAdmin } from "@/lib/admin/auth";
import { breakdown, counted, daily, jalali, jalaliTime, kpis, ordersIn, topProducts } from "@/lib/reports";
import { shippingSettings } from "@/lib/shippingSettings";
import { workbook } from "@/lib/xlsx";
import { resolveRange } from "../range";

export const dynamic = "force-dynamic";

const GW: Record<string, string> = { zarinpal: "زرین‌پال", snapppay: "اسنپ‌پی", torobpay: "ترب‌پی", mock: "آزمایشی" };
const FUL: Record<string, string> = { new: "جدید", confirmed: "تأیید شده", processing: "در حال آماده‌سازی", shipped: "ارسال شده", delivered: "تحویل شده", returned: "مرجوعی" };

/** Excel workbook for the accountant: summary, orders, order lines, products, days. */
export async function GET(req: Request) {
  await requireAdmin();
  const u = new URL(req.url);
  const rg = resolveRange({ range: "custom", from: u.searchParams.get("from") ?? undefined, to: u.searchParams.get("to") ?? undefined });
  const list = ordersIn(rg.from, rg.to), k = kpis(list, rg.from);
  const ship = new Map(shippingSettings().methods.map((m) => [m.id, m.name]));
  const state = (o: (typeof list)[number]) => (o.status === "cancelled" ? "لغو شده" : FUL[o.fulfilment] ?? o.fulfilment);
  const buf = workbook([
    { name: "خلاصه", widths: [34, 22], rows: [
      ["شاخص", "مقدار"],
      ["از تاریخ", jalali(`${rg.from}T12:00:00+03:30`)], ["تا تاریخ", jalali(`${rg.to}T12:00:00+03:30`)],
      ["فروش خالص (تومان)", k.revenue], ["تعداد سفارش موفق", k.orders], ["میانگین هر سفارش (تومان)", k.aov], ["تعداد کالای فروخته‌شده", k.units],
      ["تخفیف و امتیاز (تومان)", k.discounts], ["هزینه ارسال دریافتی (تومان)", k.shipping], ["مبلغ مرجوعی (تومان)", k.returned], ["مبلغ لغو شده (تومان)", k.cancelled],
      ["مشتری جدید", k.newCustomers], ["مشتری قدیمی", k.returning],
      [], ["درگاه", "فروش (تومان)"], ...breakdown(list, (o) => GW[o.provider] ?? o.provider).map((r) => [r.label, r.revenue]),
    ] },
    { name: "سفارش‌ها", widths: [16, 12, 7, 20, 14, 14, 14, 9, 14, 12, 12, 12, 14, 12, 18, 16], rows: [
      ["شماره سفارش", "تاریخ", "ساعت", "مشتری", "موبایل", "استان", "شهر", "تعداد کالا", "جمع کالاها", "تخفیف", "امتیاز", "ارسال", "مبلغ کل", "درگاه", "کد پیگیری پرداخت", "وضعیت"],
      ...list.map((o) => [o.id, jalali(o.paidAt!), jalaliTime(o.paidAt!), o.customer.name, o.customer.phone, o.customer.province ?? "", o.customer.city, o.items.reduce((n, l) => n + l.qty, 0),
        o.subtotal, o.discount, o.pointsValue, o.shipping, o.total, GW[o.provider] ?? o.provider, o.paymentRef ?? "", state(o)]),
    ] },
    { name: "اقلام سفارش", widths: [16, 12, 40, 8, 14, 14, 14], rows: [
      ["شماره سفارش", "تاریخ", "کالا", "تعداد", "قیمت واحد", "جمع", "وضعیت"],
      ...list.flatMap((o) => o.items.map((l) => [o.id, jalali(o.paidAt!), l.name, l.qty, l.unitPrice, l.unitPrice * l.qty, state(o)])),
    ] },
    { name: "محصولات", widths: [40, 14, 10, 12, 16], rows: [
      ["محصول", "دسته", "تعداد", "سفارش", "فروش (تومان)"],
      ...topProducts(list, 1000).map((p) => [p.name, p.cat, p.units, p.orders, p.revenue]),
    ] },
    { name: "روزانه", widths: [14, 10, 16], rows: [
      ["تاریخ", "سفارش", "فروش (تومان)"],
      ...daily(list, rg.from, rg.to).map((d) => [jalali(`${d.day}T12:00:00+03:30`), d.orders, d.revenue]),
    ] },
    { name: "ارسال", widths: [24, 10, 16], rows: [
      ["روش ارسال", "سفارش", "هزینه ارسال (تومان)"],
      ...[...list.filter(counted).reduce((m, o) => { const n = o.shippingMethod ? ship.get(o.shippingMethod) ?? o.shippingMethod : "—"; const x = m.get(n) ?? [0, 0]; m.set(n, [x[0] + 1, x[1] + o.shipping]); return m; }, new Map<string, [number, number]>())].map(([n, [c, f]]) => [n, c, f]),
    ] },
  ]);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="summerskin-report-${rg.from}_${rg.to}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
