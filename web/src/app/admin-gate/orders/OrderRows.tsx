import Link from "next/link";
import type { Order } from "@/lib/db";
import { toman } from "@/lib/format";

export const STATUS: Record<Order["status"], [string, string]> = {
  paid: ["پرداخت‌شده", "ok"], pending: ["در انتظار پرداخت", "wait"], failed: ["ناموفق", "bad"], cancelled: ["لغو شده", "bad"],
};
export const FULFIL: Record<Order["fulfilment"], string> = { new: "در انتظار تأیید", confirmed: "تأیید شد", processing: "در حال آماده‌سازی", shipped: "تحویل به پست/پیک", delivered: "تحویل شد", returned: "مرجوع شد" };
export const GATEWAY: Record<string, string> = { mock: "آزمایشی", zarinpal: "زرین‌پال", torobpay: "ترب‌پی", snapppay: "اسنپ‌پی" };
export const dt = (iso: string) => new Date(iso).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });

export function OrderRows({ orders, base }: { orders: Order[]; base: string }) {
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead><tr><th>سفارش</th><th>مشتری</th><th>مبلغ</th><th>درگاه</th><th>وضعیت</th><th>زمان</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><Link href={`${base}/orders/${o.id}`} dir="ltr">{o.id}</Link>{o.torobClid && <span className="adm-pill torob" title="از طریق ترب">ترب</span>}{o.customerId && <span className="adm-pill" title="مشتری عضو">عضو</span>}</td>
              <td>{o.customer.name}<small dir="ltr">{o.customer.phone}</small></td>
              <td>{toman(o.total)}</td>
              <td>{GATEWAY[o.provider] ?? o.provider}</td>
              <td><span className={`adm-pill ${STATUS[o.status][1]}`}>{STATUS[o.status][0]}</span>{o.status === "paid" && <small>{FULFIL[o.fulfilment]}</small>}{o.request && <span className="adm-pill req">درخواست {o.request === "cancel" ? "لغو" : "مرجوعی"}</span>}</td>
              <td><small>{dt(o.createdAt)}</small></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
