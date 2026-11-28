import Link from "next/link";
import { ShamsiDate } from "@/components/ShamsiDate";
import { notFound } from "next/navigation";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { getPost } from "@/lib/blog";
import { getProducts } from "@/lib/products";
import { deletePostAction, savePostAction } from "../../actions";
import { ActionForm, ConfirmButton, FieldError, ImageInput, Submit } from "../../Forms";
import { Shell } from "../../Shell";
import { MarkdownField } from "../MarkdownField";

export default async function EditPost(props: { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const { slug } = await props.params;
  const isNew = slug === "new";
  const p = isNew ? null : getPost(slug, { includeDrafts: true });
  if (!isNew && !p) notFound();
  const products = getProducts({ includeHidden: true });
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Shell active="/blog" title={isNew ? "مقاله جدید" : p!.title}
      actions={<>{p?.published && <a className="adm-btn" href={`/blog/${p.slug}`} target="_blank" rel="noreferrer">مشاهده ↗</a>}<Link className="adm-btn" href={`${base}/blog`}>بازگشت</Link></>}>
      {(await props.searchParams).saved && <div className="adm-alert ok">مقاله ذخیره شد.</div>}
      <ActionForm action={savePostAction} className="adm-form">
        <input type="hidden" name="original" value={isNew ? "new" : p!.slug} />
        <input type="hidden" name="currentCover" value={p?.cover ?? ""} />
        <div className="adm-cols wide-main">
          <section className="adm-card">
            <label className="adm-field"><span>عنوان</span><input name="title" defaultValue={p?.title} required /><FieldError name="title" /></label>
            <label className="adm-field"><span>خلاصه (برای گوگل و کارت مقاله)</span><textarea name="description" rows={2} defaultValue={p?.description} maxLength={300} /></label>
            <div className="adm-field"><span>متن مقاله</span><MarkdownField name="body" initial={p?.body ?? "## تیتر اول\n\nمتن مقاله را اینجا بنویسید…"} /><FieldError name="body" /></div>
          </section>
          <div className="adm-stack">
            <section className="adm-card">
              <label className="adm-check"><input type="checkbox" name="published" defaultChecked={p ? p.published : true} /> منتشر شود</label>
              <label className="adm-field"><span>نشانی (slug انگلیسی)</span><input name="slug" dir="ltr" defaultValue={p?.slug} placeholder="hair-care-tips" required /><FieldError name="slug" /></label>
              <div className="adm-field"><span>تاریخ</span><ShamsiDate name="date" defaultValue={p?.date ?? today} required /><FieldError name="date" /></div>
              <label className="adm-field"><span>نویسنده</span><input name="author" defaultValue={p?.author ?? "تیم تحریریه سامر اسکین"} /></label>
              <label className="adm-field"><span>برچسب‌ها (با ، جدا کنید)</span><input name="tags" defaultValue={p?.tags.join("، ")} /></label>
            </section>
            <section className="adm-card">
              <h2>تصویر شاخص</h2>
              <ImageInput name="image" current={p?.cover} />
              <FieldError name="image" />
            </section>
            <section className="adm-card">
              <h2>محصولات پیشنهادی</h2>
              <div className="adm-picker small">
                {products.map((x) => (
                  <label key={x.id} className="adm-pick"><input type="checkbox" name="products" value={x.id} defaultChecked={p?.products.includes(x.id)} /><span>{x.name}</span></label>
                ))}
              </div>
            </section>
          </div>
        </div>
        <div className="adm-savebar"><Submit>ذخیره مقاله</Submit></div>
      </ActionForm>
      {p && (
        <form action={deletePostAction} className="adm-danger-zone">
          <input type="hidden" name="slug" value={p.slug} />
          <ConfirmButton message="این مقاله برای همیشه حذف شود؟">حذف مقاله</ConfirmButton>
        </form>
      )}
    </Shell>
  );
}
