import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { listCoupons } from "@/lib/coupons";
import { couponText, faDate } from "./format";
import { fa, toman } from "@/lib/format";
import { toggleCouponAction } from "../actions";
import { Shell } from "../Shell";


export default async function Coupons() {
  await requireAdmin();
  const base = adminBase();
  const list = listCoupons();
  const now = new Date().toISOString();
  return (
    <Shell active="/coupons" title="کدهای تخفیف" actions={<Link className="adm-btn primary" href={`${base}/coupons/new`}>+ کد جدید</Link>}>
      <p className="adm-hint" style={{ marginBottom: 16 }}>مشتری کد را در صفحه پرداخت وارد می‌کند. تخفیف روی جمع کالاها اعمال می‌شود و هزینه ارسال را شامل نمی‌شود.</p>
      <section className="adm-card">
        {list.length === 0 ? <p className="adm-hint">هنوز کدی نساخته‌اید. مثلاً <b dir="ltr">WELCOME10</b>: ۱۰٪ برای اولین خرید.</p> : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>کد</th><th>تخفیف</th><th>شرایط</th><th>استفاده</th><th>فروش با این کد</th><th>وضعیت</th><th /></tr></thead>
              <tbody>
                {list.map((c) => {
                  const expired = !!c.endsAt && c.endsAt < now, full = c.usageLimit != null && c.used >= c.usageLimit;
                  const state = !c.active ? ["غیرفعال", ""] : expired ? ["منقضی", "bad"] : full ? ["تکمیل ظرفیت", "bad"] : ["فعال", "ok"];
                  return (
                    <tr key={c.code} className={c.active && !expired && !full ? "" : "dim"}>
                      <td><Link href={`${base}/coupons/${c.code}`} dir="ltr"><b>{c.code}</b></Link>{c.note && <small>{c.note}</small>}</td>
                      <td>{couponText(c)}</td>
                      <td><small>
                        {c.minTotal > 0 && <>حداقل خرید {toman(c.minTotal)}<br /></>}
                        {c.firstOrderOnly && <>فقط خرید اول<br /></>}
                        {c.oncePerCustomer && <>یک‌بار برای هر مشتری<br /></>}
                        {c.endsAt && <>تا {faDate(c.endsAt)}</>}
                      </small></td>
                      <td>{fa(c.used)}{c.usageLimit != null && <small>از {fa(c.usageLimit)}</small>}</td>
                      <td>{toman(c.revenue)}{c.discountGiven > 0 && <small>تخفیف داده‌شده {toman(c.discountGiven)}</small>}</td>
                      <td><span className={`adm-pill ${state[1]}`}>{state[0]}</span></td>
                      <td><form action={toggleCouponAction}><input type="hidden" name="code" value={c.code} /><button className="adm-btn">{c.active ? "توقف" : "فعال‌سازی"}</button></form></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Shell>
  );
}
