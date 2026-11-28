import Link from "next/link";
import { CATS } from "@/data/catalog";
import { ProductArt } from "@/components/ProductArt";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { fa } from "@/lib/format";
import { getProducts } from "@/lib/products";
import { waitingCounts } from "@/lib/restock";
import { Shell } from "../Shell";

export default async function Products() {
  await requireAdmin();
  const base = adminBase();
  const products = getProducts({ includeHidden: true });
  const waiting = waitingCounts();
  // drafts never reach the marketplace feed, so they are not "left to fill"
  const noBarcode = products.filter((p) => !p.hidden && !p.barcode).length;
  return (
    <Shell active="/products" title="محصولات" actions={<><Link className="adm-btn" href={`${base}/products/stock`}>انبارگردانی</Link> <Link className="adm-btn primary" href={`${base}/products/new`}>+ محصول جدید</Link></>}>
      <section className="adm-card">
        {noBarcode > 0 && <p className="adm-hint" style={{ marginBottom: 10 }}>{fa(noBarcode)} محصول بارکد GTIN ندارد؛ ستون barcode در فایل اسنپ‌مارکت برایشان خالی می‌ماند.</p>}
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th></th><th>نام</th><th>دسته</th><th>قیمت (تومان)</th><th>موجودی</th><th>وضعیت</th></tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className={p.hidden ? "dim" : ""}>
                  <td><div className="adm-thumb"><ProductArt p={p} /></div></td>
                  <td><Link href={`${base}/products/${p.id}`}>{p.name}</Link></td>
                  <td>{CATS[p.cat]}</td>
                  <td>{fa(p.price)}{p.old && <small><s>{fa(p.old)}</s></small>}</td>
                  <td>{p.stock == null ? <small>بدون شمارش</small> : <span className={`adm-pill ${p.stock <= 0 ? "bad" : p.stock <= (p.lowStock ?? 3) ? "wait" : "ok"}`}>{fa(p.stock)} عدد</span>}</td>
                  <td>
                    {p.hidden ? <span className="adm-pill">پیش‌نویس</span> : p.soon ? <span className="adm-pill wait">به‌زودی</span> : p.out ? <span className="adm-pill bad">{p.autoOut ? "تمام شد" : "ناموجود"}</span> : <span className="adm-pill ok">فعال</span>}
                    {p.saleEnds && <span className="adm-pill ok" title="فروش شگفت‌انگیز در حال اجرا">⚡ شگفت‌انگیز</span>}
                    {p.saleStarts && <span className="adm-pill wait" title="فروش شگفت‌انگیز زمان‌بندی شده">⏳ شگفت‌انگیز</span>}
                    {!p.img && <span className="adm-pill wait" title="ترب به عکس نیاز دارد">بدون عکس</span>}
                    {!p.hidden && !p.barcode && <span className="adm-pill wait" title="بارکد GTIN ندارد؛ برای اسنپ‌مارکت لازم است">بدون بارکد</span>}
                    {waiting.get(p.id) ? <span className="adm-pill torob" title="منتظر پیامک موجود شدن">🔔 {fa(waiting.get(p.id)!)} منتظر</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Shell>
  );
}
