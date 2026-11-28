import Link from "next/link";
import { CATS } from "@/data/catalog";
import { ProductArt } from "@/components/ProductArt";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { heldUnits } from "@/lib/db";
import { fa } from "@/lib/format";
import { getProducts } from "@/lib/products";
import { saveStockAction } from "../../actions";
import { ActionForm, FieldError, Submit } from "../../Forms";
import { Shell } from "../../Shell";

/** Stocktake: type the counted numbers for every product and save once. */
export default async function Stocktake() {
  await requireAdmin();
  const base = adminBase();
  const products = getProducts({ includeHidden: true });
  const held = heldUnits();
  return (
    <Shell active="/products" title="انبارگردانی" actions={<Link className="adm-btn" href={`${base}/products`}>بازگشت</Link>}>
      <p className="adm-hint" style={{ marginBottom: 14 }}>تعداد موجود هر محصول را وارد کنید. خالی = بدون شمارش (همیشه قابل خرید، مگر دستی ناموجود شود). محصولی که از صفر بیشتر شود، برای منتظرانش پیامک «موجود شد» می‌رود.</p>
      <ActionForm action={saveStockAction} className="adm-form">
        <section className="adm-card">
          <div className="adm-table-wrap">
            <table className="adm-table stock-table">
              <thead><tr><th></th><th>محصول</th><th>در حال پرداخت</th><th>موجودی</th></tr></thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className={p.hidden ? "dim" : ""}>
                    <td><div className="adm-thumb"><ProductArt p={p} /></div></td>
                    <td><Link href={`${base}/products/${p.id}`}>{p.name}</Link><small>{CATS[p.cat]}{p.stock != null && p.stock <= (p.lowStock ?? 3) ? (p.stock <= 0 ? " · تمام شده" : " · کم‌موجودی") : ""}</small></td>
                    <td>{held.get(p.id) ? fa(held.get(p.id)!) : "—"}</td>
                    <td><input name={`s${p.id}`} inputMode="numeric" dir="ltr" defaultValue={p.stock ?? ""} placeholder="—" className={p.stock != null && p.stock <= 0 ? "zero" : ""} /><FieldError name={`s${p.id}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className="adm-field" style={{ marginTop: 14 }}><span>توضیح (در گردش موجودی ثبت می‌شود)</span><input name="note" placeholder="انبارگردانی آذر" /></label>
        </section>
        <div className="adm-savebar"><Submit>ذخیره همه</Submit></div>
      </ActionForm>
    </Shell>
  );
}
