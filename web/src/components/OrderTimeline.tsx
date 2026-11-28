import type { Order, OrderEvent } from "@/lib/db";
import { Icon } from "./Icons";

/* Customer-facing order progress, like large Iranian stores. */
export const FULFIL_FA: Record<string, string> = {
  new: "در انتظار تأیید", confirmed: "تأیید شد", processing: "در حال آماده‌سازی", shipped: "تحویل به پست", delivered: "تحویل داده شد", returned: "مرجوع شد",
};
/** "تحویل به پست" / "تحویل به تیپاکس" … */
export const shippedLabel = (carrier: string | null) => (carrier && !carrier.startsWith("پست") ? `تحویل به ${carrier}` : "تحویل به پست");
export const statusLabel = (o: Pick<Order, "status" | "fulfilment" | "carrier">) =>
  o.status === "pending" ? "در انتظار پرداخت" : o.status === "failed" ? "پرداخت ناموفق" : o.status === "cancelled" ? "لغو شده"
    : o.fulfilment === "shipped" ? shippedLabel(o.carrier) : FULFIL_FA[o.fulfilment];
export const statusTone = (o: Pick<Order, "status" | "fulfilment">) =>
  o.status !== "paid" ? (o.status === "pending" ? "wait" : "bad") : o.fulfilment === "delivered" ? "ok" : o.fulfilment === "returned" ? "bad" : "go";

const STEPS = [
  { key: "paid", label: "ثبت سفارش", icon: Icon.receipt },
  { key: "confirmed", label: "تأیید", icon: Icon.check },
  { key: "processing", label: "آماده‌سازی", icon: Icon.box },
  { key: "shipped", label: "تحویل به پست", icon: Icon.truck },
  { key: "delivered", label: "تحویل به شما", icon: Icon.home },
] as const;
const RANK: Record<string, number> = { new: 0, confirmed: 1, processing: 2, shipped: 3, delivered: 4 };

export function OrderProgress({ order }: { order: Order }) {
  if (order.status !== "paid" || order.fulfilment === "returned") return null;
  const at = RANK[order.fulfilment] ?? 0;
  const pct = (at / (STEPS.length - 1)) * 100;
  return (
    <div className="journey" style={{ ["--pct" as string]: `${pct}%` }}>
      <div className="journey-line"><i /></div>
      <ol>
        {STEPS.map((s, i) => (
          <li key={s.key} className={i < at ? "done" : i === at ? (at === STEPS.length - 1 ? "done" : "now") : ""}>
            <span className="journey-dot">{s.icon}</span>
            <b>{s.key === "shipped" ? shippedLabel(order.carrier) : s.label}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}

const EV: Record<string, [string, keyof typeof Icon]> = {
  created: ["سفارش ایجاد شد", "bag"], paid: ["پرداخت با موفقیت انجام شد", "receipt"], failed: ["پرداخت ناموفق بود", "x"],
  cancelled: ["سفارش لغو شد", "x"], reminder: ["پیامک یادآوری سبد خرید ارسال شد", "spark"], tracking: ["به‌روزرسانی مرسوله", "pin"],
  cancel_request: ["درخواست لغو ثبت شد", "undo"], cancel_approved: ["درخواست لغو تأیید شد", "check"], cancel_rejected: ["درخواست لغو رد شد", "x"],
  return_request: ["درخواست مرجوعی ثبت شد", "undo"], return_approved: ["مرجوعی تأیید شد", "check"], return_rejected: ["درخواست مرجوعی رد شد", "x"],
};
const FUL_ICON: Record<string, keyof typeof Icon> = { new: "clock", confirmed: "check", processing: "box", shipped: "truck", delivered: "home", returned: "undo" };

export function eventLabel(e: OrderEvent, carrier: string | null): [string, keyof typeof Icon] {
  if (e.type === "fulfilment") return [e.value === "shipped" ? shippedLabel(carrier) : FULFIL_FA[e.value ?? ""] ?? String(e.value), FUL_ICON[e.value ?? ""] ?? "spark"];
  return EV[e.type] ?? [e.type, "spark"];
}

/** History list. `customer` hides internal admin notes (but keeps shipment updates and request reasons). */
export function OrderEvents({ events, carrier = null, customer = false }: { events: OrderEvent[]; carrier?: string | null; customer?: boolean }) {
  return (
    <ul className="events">
      {[...events].reverse().map((e) => {
        const [label, icon] = eventLabel(e, carrier);
        const showNote = e.note && e.type !== "paid" && (!customer || e.type === "tracking" || e.type.endsWith("_request") || e.type.endsWith("_rejected"));
        return (
          <li key={e.id} className={`ev-${e.type}`}>
            <span className="ev-ico">{Icon[icon]}</span>
            <div>
              <b>{e.type === "tracking" && e.note ? e.note : label}</b>
              <time>{new Date(e.createdAt).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" })}{e.actor === "customer" && !customer ? " · مشتری" : ""}</time>
              {showNote && e.type !== "tracking" && <p>{e.note}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
