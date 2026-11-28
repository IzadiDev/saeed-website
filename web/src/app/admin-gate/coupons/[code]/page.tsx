import Link from "next/link";
import { notFound } from "next/navigation";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { getCoupon } from "@/lib/coupons";
import { deleteCouponAction, saveCouponAction } from "../../actions";
import { ActionForm, ConfirmButton, FieldError, Submit } from "../../Forms";
import { Shell } from "../../Shell";
import { faDate } from "../format";
import { KindPicker } from "./KindPicker";

export default async function EditCoupon(props: { params: Promise<{ code: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const raw = decodeURIComponent((await props.params).code);
  const isNew = raw === "new";
  const c = isNew ? null : getCoupon(raw);
  if (!isNew && !c) notFound();
  return (
    <Shell active="/coupons" title={isNew ? "کد تخفیف جدید" : c!.code} actions={<Link className="adm-btn" href={`${base}/coupons`}>بازگشت</Link>}>
      {(await props.searchParams).saved && <div className="adm-alert ok">کد تخفیف ذخیره شد.</div>}
      <ActionForm action={saveCouponAction} className="adm-form">
        <input type="hidden" name="original" value={c?.code ?? ""} />
        <div className="adm-cols">
          <section className="adm-card">
            <label className="adm-field"><span>کد (حروف انگلیسی و عدد)</span>
              <input name="code" defaultValue={c?.code} placeholder="WELCOME10" dir="ltr" style={{ textTransform: "uppercase" }} required /><FieldError name="code" /></label>
            <KindPicker kind={c?.kind ?? "percent"} value={c?.value} maxDiscount={c?.maxDiscount ?? null} />
            <label className="adm-field"><span>یادداشت داخلی (اختیاری)</span><input name="note" defaultValue={c?.note} placeholder="کمپین اینستاگرام آذر" /></label>
          </section>
          <section className="adm-card">
            <h2>شرایط استفاده</h2>
            <div className="adm-grid2">
              <label className="adm-field"><span>حداقل مبلغ خرید (تومان)</span><input name="minTotal" inputMode="numeric" defaultValue={c?.minTotal || ""} placeholder="بدون حداقل" /><FieldError name="minTotal" /></label>
              <label className="adm-field"><span>سقف تعداد استفاده</span><input name="usageLimit" inputMode="numeric" defaultValue={c?.usageLimit ?? ""} placeholder="نامحدود" /><FieldError name="usageLimit" /></label>
            </div>
            <label className="adm-field"><span>اعتبار از امروز (روز)</span>
              <input name="days" inputMode="numeric" placeholder={c?.endsAt ? "بدون تغییر" : "بدون تاریخ انقضا"} /><FieldError name="days" />
              {c?.endsAt && <small className="adm-hint">انقضای فعلی: {faDate(c.endsAt)}</small>}
            </label>
            {c?.endsAt && <label className="adm-check"><input type="checkbox" name="noExpiry" /> حذف تاریخ انقضا</label>}
            <label className="adm-check"><input type="checkbox" name="oncePerCustomer" defaultChecked={c?.oncePerCustomer ?? true} /> هر مشتری فقط یک‌بار (بر اساس شماره موبایل)</label>
            <label className="adm-check"><input type="checkbox" name="firstOrderOnly" defaultChecked={c?.firstOrderOnly} /> فقط برای اولین خرید</label>
            <label className="adm-check"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} /> فعال</label>
          </section>
        </div>
        <div className="adm-savebar"><Submit>ذخیره کد تخفیف</Submit></div>
      </ActionForm>
      {c && (
        <form action={deleteCouponAction} className="adm-danger-zone">
          <input type="hidden" name="code" value={c.code} />
          <ConfirmButton message="این کد تخفیف حذف شود؟ سفارش‌های قبلی تغییری نمی‌کنند.">حذف کد</ConfirmButton>
        </form>
      )}
    </Shell>
  );
}
