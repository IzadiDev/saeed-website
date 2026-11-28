import Link from "next/link";
import { notFound } from "next/navigation";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { getPack } from "@/lib/packs";
import { getProducts } from "@/lib/products";
import { deletePackAction, savePackAction } from "../../actions";
import { ActionForm, FieldError, ConfirmButton, ImageInput, Submit } from "../../Forms";
import { Shell } from "../../Shell";
import { PackBuilder } from "../PackBuilder";

export default async function EditPack(props: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const { id } = await props.params;
  const isNew = id === "new";
  const k = isNew ? null : /^\d+$/.test(id) ? getPack(Number(id), { includeHidden: true }) : null;
  if (!isNew && !k) notFound();
  const products = getProducts({ includeHidden: true });
  return (
    <Shell active="/packs" title={isNew ? "پکیج جدید" : k!.name} actions={<Link className="adm-btn" href={`${base}/packs`}>بازگشت</Link>}>
      {(await props.searchParams).created && <div className="adm-alert ok">پکیج ساخته شد.</div>}
      <ActionForm action={savePackAction} className="adm-form">
                  <>
            <input type="hidden" name="id" value={isNew ? "new" : k!.id} />
            <input type="hidden" name="currentImg" value={k?.img ?? ""} />
            <div className="adm-cols">
              <section className="adm-card">
                <label className="adm-field"><span>نام پکیج</span><input name="name" defaultValue={k?.name} placeholder="مثلاً پک ضدریزش کامل" required /><FieldError name="name" /></label>
                <div className="adm-grid2">
                  <label className="adm-field"><span>برچسب (اختیاری)</span><input name="tag" defaultValue={k?.tag} placeholder="پرفروش‌ترین" /></label>
                  <label className="adm-field"><span>توضیح کوتاه</span><input name="desc" defaultValue={k?.desc} /></label>
                </div>
                <PackBuilder products={products} selected={k?.ids ?? []} price={k?.price} bg={k?.bg} err={<><FieldError name="ids" /><FieldError name="price" /></>} />
                <label className="adm-check"><input type="checkbox" name="hidden" defaultChecked={k?.hidden} /> مخفی (در سایت نمایش داده نشود)</label>
              </section>
              <section className="adm-card">
                <h2>تصویر پکیج</h2>
                <ImageInput name="image" current={k?.img} />
                <FieldError name="image" />
              </section>
            </div>
            <div className="adm-savebar"><Submit>ذخیره پکیج</Submit></div>
          </>
      </ActionForm>
      {k && (
        <form action={deletePackAction} className="adm-danger-zone">
          <input type="hidden" name="id" value={k.id} />
          <ConfirmButton message="این پکیج حذف شود؟">حذف پکیج</ConfirmButton>
        </form>
      )}
    </Shell>
  );
}
