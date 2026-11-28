import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { listCustomers } from "@/lib/customers";
import { balance } from "@/lib/loyalty";
import { fa, toman } from "@/lib/format";
import { Shell } from "../Shell";
import { dt } from "../orders/OrderRows";

const PER = 50;

export default async function Customers(props: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const sp = await props.searchParams;
  const q = (sp.q ?? "").slice(0, 40), page = Math.max(1, Number(sp.page) || 1);
  const { customers, total } = listCustomers(q, PER, (page - 1) * PER);
  const verified = customers.filter((c) => c.verified).length;
  return (
    <Shell active="/customers" title="مشتریان">
      <form className="adm-row" style={{ marginBottom: 14 }}>
        <input className="adm-search" name="q" defaultValue={q} placeholder="جستجوی نام یا موبایل…" />
        <button className="adm-btn">جستجو</button>
        <span className="adm-hint">{fa(total)} مشتری · {fa(verified)} تأییدشده در این صفحه</span>
      </form>
      <section className="adm-card">
        {customers.length === 0 ? <p className="adm-empty">مشتری‌ای یافت نشد.</p> : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>نام</th><th>موبایل</th><th>تأیید</th><th>سفارش موفق</th><th>مجموع خرید</th><th>امتیاز</th><th>عضویت</th><th>آخرین ورود</th></tr></thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td dir="ltr" style={{ textAlign: "right" }}>{c.phone}</td>
                    <td>{c.verified ? <span className="adm-pill ok">✓ تأیید شده</span> : <span className="adm-pill wait">تأیید نشده</span>}</td>
                    <td>{fa(c.orders)}</td>
                    <td>{toman(c.spent)}</td>
                    <td>{fa(balance(c.id, c.verified ? c.phone : null).available)}</td>
                    <td><small>{dt(c.createdAt)}</small></td>
                    <td><small>{c.lastLoginAt ? dt(c.lastLoginAt) : "—"}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > PER && (
          <div className="adm-pager">
            {page > 1 && <Link href={`${base}/customers?q=${encodeURIComponent(q)}&page=${page - 1}`}>→ قبلی</Link>}
            <span>صفحه {fa(page)}</span>
            {page * PER < total && <Link href={`${base}/customers?q=${encodeURIComponent(q)}&page=${page + 1}`}>بعدی ←</Link>}
          </div>
        )}
      </section>
    </Shell>
  );
}
