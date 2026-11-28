import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { getPage } from "@/lib/seo";
import { decodeParam } from "@/lib/slug";
import { savePageAction } from "../../../actions";
import { ActionForm, Submit } from "../../../Forms";
import { MarkdownField } from "../../../blog/MarkdownField";
import { Shell } from "../../../Shell";

export default async function EditPage(props: { params: Promise<{ slug: string }> }) {
  await requireAdmin();
  const slug = decodeParam((await props.params).slug);
  const p = slug === "new" ? null : getPage(slug);
  return (
    <Shell active="/seo" title={p ? p.title : "صفحه جدید"} actions={<Link className="adm-btn" href={`${adminBase()}/seo?tab=pages`}>بازگشت</Link>}>
      <ActionForm action={savePageAction} className="adm-form">
        <section className="adm-card">
          <div className="adm-grid2">
            <label className="adm-field"><span>عنوان</span><input name="title" defaultValue={p?.title} required /></label>
            <label className="adm-field"><span>نامک (آدرس)</span><input name="slug" defaultValue={p?.slug} readOnly={!!p} placeholder="مثلاً سوالات-ارسال" /></label>
          </div>
          <label className="adm-field"><span>توضیحات متا</span><textarea name="metaDescription" rows={2} maxLength={170} defaultValue={p?.metaDescription} /></label>
          <div className="adm-field"><span>متن صفحه</span><MarkdownField name="body" initial={p?.body ?? "## تیتر\n\nمتن…"} /></div>
        </section>
        <div className="adm-savebar"><Submit>ذخیره صفحه</Submit></div>
      </ActionForm>
    </Shell>
  );
}
