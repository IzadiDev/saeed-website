import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND, CATS } from "@/data/catalog";
import { SITE_URL } from "@/lib/site";
import { SerpPreview } from "../../SerpPreview";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { applySale, getProduct } from "@/lib/products";
import { tehranParts } from "@/lib/jalali";
import { ShamsiDate } from "@/components/ShamsiDate";
import { notifiedCount, waitingFor } from "@/lib/restock";
import { stockMoves } from "@/lib/db";
import { productPath } from "@/lib/slug";
import { saveProductAction } from "../../actions";
import { ActionForm, FieldError, ImageInput, Submit } from "../../Forms";
import { Shell } from "../../Shell";

export default async function EditProduct(props: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const { id } = await props.params;
  const isNew = id === "new";
  const p = isNew ? null : /^\d+$/.test(id) ? getProduct(Number(id), { includeHidden: true, raw: true }) : null;
  if (!isNew && !p) notFound();
  const created = (await props.searchParams).created;
  return (
    <Shell active="/products" title={isNew ? "محصول جدید" : p!.name}
      actions={<>{p && <a className="adm-btn" href={productPath(p)} target="_blank" rel="noreferrer">مشاهده ↗</a>}<Link className="adm-btn" href={`${base}/products`}>بازگشت</Link></>}>
      {created && <div className="adm-alert ok">محصول ساخته شد.</div>}
      <ActionForm action={saveProductAction} className="adm-form">
                  <>
            <input type="hidden" name="id" value={isNew ? "new" : p!.id} />
            <div className="adm-cols">
              <section className="adm-card">
                <label className="adm-field"><span>نام محصول</span><input name="name" defaultValue={p?.name} required /><FieldError name="name" /></label>
                <div className="adm-grid2">
                  <label className="adm-field"><span>دسته‌بندی</span>
                    <select name="cat" defaultValue={p?.cat ?? "hair"}>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><FieldError name="cat" />
                  </label>
                  <div />
                  <label className="adm-field"><span>قیمت فروش (تومان)</span><input name="price" inputMode="numeric" dir="ltr" defaultValue={p?.price} required /><FieldError name="price" /></label>
                  <label className="adm-field"><span>قیمت قبل از تخفیف (اختیاری)</span><input name="old" inputMode="numeric" dir="ltr" defaultValue={p?.old} /><FieldError name="old" /></label>
                </div>
                <label className="adm-field"><span>بارکد محصول (GTIN / EAN-13)</span>
                  <input name="barcode" dir="ltr" inputMode="numeric" maxLength={20} defaultValue={p?.barcode} placeholder="مثلاً 6260101234567" />
                  <FieldError name="barcode" />
                  <small className="adm-hint">اختیاری. اسنپ‌مارکت محصولات را با بارکد می‌شناسد؛ اگر بارکد را ندارید خالی بگذارید تا ستون barcode در فایل CSV خالی بماند.</small>
                </label>
                <label className="adm-field"><span>توضیح کوتاه</span><textarea name="desc" rows={4} defaultValue={p?.desc} required /><FieldError name="desc" /></label>
                <div className="adm-grid2">
                  <label className="adm-field"><span>موجودی انبار (تعداد)</span>
                    <input name="stock" inputMode="numeric" dir="ltr" defaultValue={p?.stock ?? ""} placeholder="بدون شمارش" /><FieldError name="stock" />
                    <small className="adm-hint">{p?.autoOut ? "⚠ موجودی صفر است؛ محصول خودکار «ناموجود» نمایش داده می‌شود." : "خالی = شمارش نمی‌شود. با صفر شدن، محصول خودکار ناموجود می‌شود."}</small>
                  </label>
                  <label className="adm-field"><span>هشدار کم‌موجودی از</span><input name="lowStock" inputMode="numeric" dir="ltr" defaultValue={p?.lowStock ?? 3} /><FieldError name="lowStock" /></label>
                </div>
                <label className="adm-field"><span>دلیل تغییر موجودی (اختیاری)</span><input name="stockNote" placeholder="مثلاً ورود بار جدید، انبارگردانی، آسیب‌دیدگی" /></label>
                <div className="adm-field"><span>وضعیت فروش</span>
                  <div className="adm-status-pick">
                    {([["active", "فعال", "قابل خرید"], ["out", "ناموجود", "نمایش بدون امکان خرید"], ["soon", "به‌زودی", "نمایش با برچسب به‌زودی"], ["draft", "پیش‌نویس", "مخفی از سایت و ترب"]] as const).map(([v, l, d]) => (
                      <label key={v} className={`adm-status s-${v}`}><input type="radio" name="status" value={v} defaultChecked={(p?.hidden ? "draft" : p?.soon ? "soon" : p?.out && !p.autoOut ? "out" : "active") === v} /><b>{l}</b><small>{d}</small></label>
                    ))}
                  </div>
                  {p && waitingFor(p.id) > 0 && <p className="adm-alert ok" style={{ marginTop: 10 }}>🔔 {waitingFor(p.id).toLocaleString("fa-IR")} نفر منتظر موجود شدن این محصول هستند. با انتخاب «فعال» و ذخیره، برایشان پیامک ارسال می‌شود.</p>}
                  {p && notifiedCount(p.id) > 0 && <small className="adm-hint">تا کنون {notifiedCount(p.id).toLocaleString("fa-IR")} پیامک «موجود شد» ارسال شده است.</small>}
                </div>
              </section>
              {(() => {
                const sl = p?.sale;
                const live = p ? applySale({ ...p }) : null;
                const st = tehranParts(sl?.start ?? Date.now()), en = tehranParts(sl?.end ?? Date.now() + 86_400_000);
                const ended = sl && Date.parse(sl.end) <= Date.now();
                return (
                  <section className="adm-card">
                    <h2>فروش شگفت‌انگیز (زمان‌دار)</h2>
                    <label className="adm-check"><input type="checkbox" name="saleOn" defaultChecked={!!sl && !ended} /> فعال کردن تخفیف زمان‌دار با شمارش معکوس</label>
                    {live?.saleEnds && <p className="adm-alert ok">● در حال اجرا — {(p!.price - sl!.price).toLocaleString("fa-IR")} تومان تخفیف تا {new Date(sl!.end).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" })}</p>}
                    {live?.saleStarts && <p className="adm-alert">⏳ زمان‌بندی شده — شروع {new Date(sl!.start).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" })}</p>}
                    {ended && <p className="adm-hint">آخرین فروش شگفت‌انگیز {new Date(sl!.end).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" })} تمام شد. برای اجرای دوباره، تیک بزنید و زمان جدید بدهید.</p>}
                    <label className="adm-field"><span>قیمت شگفت‌انگیز (تومان)</span><input name="salePrice" inputMode="numeric" dir="ltr" defaultValue={sl?.price} /><FieldError name="salePrice" /></label>
                    <div>
                      <div className="adm-field"><ShamsiDate label="شروع" name="saleStart" timeName="saleStartTime" defaultValue={st.day} defaultTime={st.time} /><FieldError name="saleStart" /></div>
                      <div className="adm-field"><ShamsiDate label="پایان" name="saleEnd" timeName="saleEndTime" defaultValue={en.day} defaultTime={en.time} /><FieldError name="saleEnd" /></div>
                    </div>
                    <small className="adm-hint">در این بازه قیمت در سایت، سبد خرید، ترب و خروجی اسنپ خودکار عوض می‌شود و بعد از پایان به قیمت فروش برمی‌گردد. ساعت‌ها به وقت تهران است.</small>
                  </section>
                );
              })()}
              {p && p.stock != null && (() => {
                const moves = stockMoves(p.id, 12);
                const R: Record<string, string> = { sale: "فروش", restock: "برگشت به انبار", adjust: "اصلاح دستی" };
                return moves.length > 0 && (
                  <section className="adm-card">
                    <h2>گردش موجودی</h2>
                    <div className="adm-table-wrap"><table className="adm-table compact">
                      <thead><tr><th>زمان</th><th>نوع</th><th>تغییر</th><th>موجودی</th></tr></thead>
                      <tbody>{moves.map((m) => (
                        <tr key={m.id}>
                          <td><small>{new Date(m.createdAt).toLocaleString("fa-IR", { dateStyle: "short", timeStyle: "short" })}</small></td>
                          <td>{R[m.reason] ?? m.reason}{m.orderId ? <small><Link href={`${base}/orders/${m.orderId}`} dir="ltr">{m.orderId}</Link></small> : m.note && <small>{m.note}</small>}</td>
                          <td dir="ltr" className={m.delta > 0 ? "pos" : m.delta < 0 ? "neg" : ""}>{m.delta > 0 ? "+" : ""}{m.delta.toLocaleString("fa-IR")}</td>
                          <td>{m.after?.toLocaleString("fa-IR") ?? "—"}</td>
                        </tr>
                      ))}</tbody>
                    </table></div>
                  </section>
                );
              })()}
              <section className="adm-card">
                <h2>سئو</h2>
                <label className="adm-field"><span>نامک (آدرس صفحه)</span>
                  <div className="adm-slug" dir="ltr"><small>/product/</small><input name="slug" defaultValue={p?.slug} placeholder="خودکار از نام محصول" /></div>
                  <FieldError name="slug" /><small className="adm-hint">با تغییر نامک، آدرس قبلی به‌صورت خودکار به آدرس جدید ریدایرکت می‌شود.</small></label>
                <label className="adm-field"><span>عنوان سئو (اختیاری، حداکثر ۶۰ کاراکتر)</span><input name="metaTitle" maxLength={70} defaultValue={p?.metaTitle} placeholder={p?.name} /></label>
                <label className="adm-field"><span>توضیحات متا (۷۰ تا ۱۶۰ کاراکتر)</span><textarea name="metaDescription" rows={3} maxLength={170} defaultValue={p?.metaDescription} placeholder={p?.desc} /></label>
                <SerpPreview url={`${SITE_URL}/product/${p?.slug ?? "…"}`} fallbackTitle={p?.name ?? "نام محصول"} fallbackDesc={p?.desc ?? ""} suffix={BRAND} />
              </section>
              <section className="adm-card">
                <h2>تصویر</h2>
                <ImageInput name="image" current={p?.img} />
                <FieldError name="image" />
                {p?.img && <label className="adm-check"><input type="checkbox" name="removeImage" /> حذف عکس (نمایش تصویرسازی)</label>}
                {!p?.img && (
                  <label className="adm-field"><span>تصویرسازی جایگزین</span>
                    <select name="shape" defaultValue={p?.shape ?? "dropper"}>
                      {[["dropper", "قطره‌چکان"], ["pump", "پمپی"], ["tall", "شامپو"], ["jar", "کاسه‌ای"], ["tube", "تیوپ"], ["soap", "صابون"], ["compact", "پنکک"], ["box", "جعبه"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </label>
                )}
              </section>
            </div>
            <div className="adm-savebar"><Submit>ذخیره محصول</Submit><small className="adm-hint">پس از ذخیره، در صورت تنظیم توکن، به ترب اطلاع داده می‌شود.</small></div>
          </>
      </ActionForm>
    </Shell>
  );
}
