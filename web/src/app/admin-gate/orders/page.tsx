import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { listOrders, type OrderStatus } from "@/lib/db";
import { fa } from "@/lib/format";
import { Shell } from "../Shell";
import { OrderRows } from "./OrderRows";

const TABS: [string, string][] = [["", "همه"], ["requests", "درخواست‌ها"], ["paid", "پرداخت‌شده"], ["pending", "در انتظار"], ["failed", "ناموفق"], ["cancelled", "لغو شده"]];
const PER = 30;

export default async function Orders(props: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const sp = await props.searchParams;
  const requests = sp.status === "requests";
  const status = !requests && TABS.some(([k]) => k === sp.status) && sp.status ? (sp.status as OrderStatus) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const { orders, total } = listOrders({ status, requests, limit: PER, offset: (page - 1) * PER });
  const pages = Math.max(1, Math.ceil(total / PER));
  const q = (p: number) => `${base}/orders?${new URLSearchParams({ ...(requests ? { status: "requests" } : status ? { status } : {}), page: String(p) })}`;
  return (
    <Shell active="/orders" title="سفارش‌ها">
      <div className="adm-tabs">{TABS.map(([k, l]) => <Link key={k} href={`${base}/orders${k ? `?status=${k}` : ""}`} className={(requests ? "requests" : status ?? "") === k ? "on" : ""}>{l}</Link>)}</div>
      <section className="adm-card">
        {orders.length ? <OrderRows orders={orders} base={base} /> : <p className="adm-empty">سفارشی یافت نشد.</p>}
        {pages > 1 && (
          <div className="adm-pager">
            {page > 1 && <Link href={q(page - 1)}>→ قبلی</Link>}
            <span>صفحه {fa(page)} از {fa(pages)}</span>
            {page < pages && <Link href={q(page + 1)}>بعدی ←</Link>}
          </div>
        )}
      </section>
    </Shell>
  );
}
