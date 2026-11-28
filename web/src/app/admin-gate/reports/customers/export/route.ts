import { requireAdmin } from "@/lib/admin/auth";
import { buyerOrders, groupBuyers } from "@/lib/buyers";
import { jalali, jalaliTime } from "@/lib/reports";
import { workbook } from "@/lib/xlsx";
import { parseBuyerQuery } from "../filter";

export const dynamic = "force-dynamic";
const STATE: Record<string, string> = { new: "جدید", confirmed: "تأیید شده", processing: "آماده‌سازی", shipped: "ارسال شده", delivered: "تحویل شده", returned: "مرجوعی" };
const GW: Record<string, string> = { zarinpal: "زرین‌پال", snapppay: "اسنپ‌پی", torobpay: "ترب‌پی", mock: "آزمایشی" };

/** Buyers in a date+time range → Excel (customers sheet + purchases sheet). */
export async function GET(req: Request) {
  await requireAdmin();
  const { f, from, to } = parseBuyerQuery(Object.fromEntries(new URL(req.url).searchParams));
  const orders = buyerOrders(f), buyers = groupBuyers(orders, f.fromIso);
  const buf = workbook([
    { name: "خریداران", widths: [22, 14, 14, 14, 44, 12, 16, 9, 9, 16, 60, 18, 18], rows: [
      ["نام", "موبایل", "استان", "شهر", "آدرس", "کد پستی", "عضویت", "سفارش", "کالا", "جمع خرید (تومان)", "اقلام", "اولین خرید", "آخرین خرید"],
      ...buyers.map((b) => [b.name, b.phone, b.province ?? "", b.city, b.address, b.postalCode ?? "", b.account ? (b.account.verified ? "عضو تأییدشده" : "عضو") : "مهمان",
        b.orders.length, b.units, b.total, b.items.map((i) => `${i.name} × ${i.qty}`).join("، "), `${jalali(b.first)} ${jalaliTime(b.first)}`, `${jalali(b.last)} ${jalaliTime(b.last)}`]),
    ] },
    { name: "خریدها", widths: [16, 12, 7, 22, 14, 14, 14, 44, 12, 60, 14, 12, 14], rows: [
      ["شماره سفارش", "تاریخ", "ساعت", "نام", "موبایل", "استان", "شهر", "آدرس", "کد پستی", "اقلام", "مبلغ (تومان)", "درگاه", "وضعیت"],
      ...orders.map((o) => [o.id, jalali(o.paidAt!), jalaliTime(o.paidAt!), o.customer.name, o.customer.phone, o.customer.province ?? "", o.customer.city, o.customer.address, o.customer.postalCode ?? "",
        o.items.map((l) => `${l.name} × ${l.qty}`).join("، "), o.total, GW[o.provider] ?? o.provider, o.status === "cancelled" ? "لغو" : STATE[o.fulfilment]]),
    ] },
  ]);
  return new Response(new Uint8Array(buf), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="summerskin-buyers-${from}_${to}.xlsx"`, "Cache-Control": "no-store",
  } });
}
