import Link from "next/link";
import { BRAND, CATS, type Category } from "@/data/catalog";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { allPosts } from "@/lib/blog";
import { fa } from "@/lib/format";
import { getProducts } from "@/lib/products";
import { pendingReviewCount } from "@/lib/reviews";
import { categorySeo, listPages, listRedirects } from "@/lib/seo";
import { SITE_URL, abs } from "@/lib/site";
import { addRedirectAction, deleteRedirectAction, importRedirectsAction, saveCategorySeoAction } from "../actions";
import { ActionForm, ConfirmButton, Submit } from "../Forms";
import { SerpPreview } from "../SerpPreview";
import { Shell } from "../Shell";

const TABS: [string, string][] = [["", "بررسی سئو"], ["categories", "دسته‌بندی‌ها"], ["redirects", "ریدایرکت‌ها"], ["pages", "صفحات"]];

export default async function Seo(props: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const base = adminBase();
  const tab = (await props.searchParams).tab ?? "";
  return (
    <Shell active="/seo" title="سئو">
      <div className="adm-tabs">{TABS.map(([k, l]) => <Link key={k} href={`${base}/seo${k ? `?tab=${k}` : ""}`} className={tab === k ? "on" : ""}>{l}</Link>)}</div>
      {tab === "" && <Audit base={base} />}
      {tab === "categories" && <Categories />}
      {tab === "redirects" && <Redirects />}
      {tab === "pages" && <Pages base={base} />}
    </Shell>
  );
}

function Audit({ base }: { base: string }) {
  const products = getProducts({ includeHidden: false });
  const issues = products.map((p) => ({
    p, list: [
      !p.img && "بدون عکس",
      (p.desc?.length ?? 0) < 80 && "توضیح کوتاه‌تر از ۸۰ کاراکتر",
      !p.metaDescription && "توضیحات متا ندارد (از توضیح کوتاه استفاده می‌شود)",
      (p.metaTitle || p.name).length > 60 && "عنوان بلندتر از ۶۰ کاراکتر",
      !p.rating && "هنوز نظر خریدار ندارد (ستاره در گوگل نمایش داده نمی‌شود)",
    ].filter(Boolean) as string[],
  })).filter((x) => x.list.length);
  const checks: [boolean, React.ReactNode][] = [
    [SITE_URL.startsWith("https://"), <>نشانی سایت روی https: <code className="adm-code" dir="ltr">{SITE_URL}</code></>],
    [Boolean(process.env.GOOGLE_SITE_VERIFICATION), <>تأیید مالکیت گوگل سرچ کنسول (<code className="adm-code">GOOGLE_SITE_VERIFICATION</code>)</>],
    [true, <>نقشه سایت: <a className="adm-code" href="/sitemap.xml" target="_blank" dir="ltr">{abs("/sitemap.xml")}</a> — در سرچ کنسول ثبت کنید</>],
    [true, "داده‌های ساختاریافته: فروشگاه، محصول (قیمت/موجودی/امتیاز)، بردکرامب، مقاله، سؤالات متداول، فهرست دسته"],
    [true, `${fa(listRedirects().length)} ریدایرکت از آدرس‌های سایت قدیمی فعال است`],
    [allPosts().length >= 6, `${fa(allPosts().length)} مقاله منتشر شده (هدف: حداقل ۲ مقاله در ماه)`],
    [pendingReviewCount() === 0, `${fa(pendingReviewCount())} نظر در انتظار تأیید`],
  ];
  return (
    <>
      <section className="adm-card">
        <h2>وضعیت کلی</h2>
        <ul className="adm-checks">{checks.map(([ok, t], i) => <li key={i} className={ok ? "ok" : "no"}>{ok ? "✓" : "○"} {t}</li>)}</ul>
      </section>
      <section className="adm-card">
        <div className="adm-card-head"><h2>محصولات نیازمند بهبود</h2><span className="adm-hint">{fa(issues.length)} از {fa(products.length)}</span></div>
        {issues.length === 0 ? <p className="adm-empty">همه محصولات کامل هستند 👌</p> : (
          <div className="adm-table-wrap"><table className="adm-table"><tbody>
            {issues.map(({ p, list }) => (
              <tr key={p.id}><td><Link href={`${base}/products/${p.id}`}>{p.name}</Link></td><td>{list.map((x) => <span key={x} className="adm-pill wait">{x}</span>)}</td></tr>
            ))}
          </tbody></table></div>
        )}
      </section>
    </>
  );
}

function Categories() {
  const seo = categorySeo();
  return (
    <div className="adm-cat-grid">
      {(Object.keys(seo) as Category[]).map((k) => (
        <section className="adm-card" key={k}>
          <div className="adm-card-head"><h2>{CATS[k]}</h2><a href={`/category/${seo[k].slug}`} target="_blank" rel="noreferrer" className="adm-code" dir="ltr">/category/{seo[k].slug} ↗</a></div>
          <ActionForm action={saveCategorySeoAction}>
            <input type="hidden" name="cat" value={k} />
            <label className="adm-field"><span>تیتر صفحه (H1)</span><input name="h1" defaultValue={seo[k].h1} /></label>
            <label className="adm-field"><span>متن معرفی (Markdown) — متن یکتا و مفید به رتبه کمک می‌کند</span><textarea name="intro" rows={5} defaultValue={seo[k].intro} /></label>
            <label className="adm-field"><span>عنوان سئو</span><input name="metaTitle" maxLength={70} defaultValue={seo[k].metaTitle} /></label>
            <label className="adm-field"><span>توضیحات متا</span><textarea name="metaDescription" rows={2} maxLength={170} defaultValue={seo[k].metaDescription} /></label>
            <SerpPreview url={`${SITE_URL}/category/${seo[k].slug}`} fallbackTitle={seo[k].metaTitle} fallbackDesc={seo[k].metaDescription} suffix={BRAND} />
            <Submit>ذخیره</Submit>
          </ActionForm>
        </section>
      ))}
    </div>
  );
}

function Redirects() {
  const list = listRedirects();
  return (
    <>
      <section className="adm-card">
        <h2>افزودن ریدایرکت</h2>
        <p className="adm-hint">آدرس‌های قدیمی (مثلاً از سایت قبلی) را به صفحه جدید منتقل کنید تا رتبه گوگل و لینک‌ها از دست نرود. آدرس کامل یا فقط مسیر قابل قبول است.</p>
        <ActionForm action={addRedirectAction} className="adm-row">
          <input name="from" className="adm-search" placeholder="/product/آدرس-قدیمی" style={{ flex: 1 }} />
          <span>←</span>
          <input name="to" className="adm-search" placeholder="/category/ریزش-مو" style={{ flex: 1 }} />
          <Submit className="adm-btn primary">افزودن</Submit>
        </ActionForm>
        <details style={{ marginTop: 14, border: 0, background: "none" }}>
          <summary style={{ padding: "6px 0" }}>ورود گروهی</summary>
          <ActionForm action={importRedirectsAction}>
            <label className="adm-field"><span>هر خط: «آدرس-قدیمی آدرس-جدید»</span><textarea name="bulk" rows={6} dir="ltr" placeholder={"/old-page /new-page\n/category/x /category/ریزش-مو"} /></label>
            <Submit className="adm-btn">ورود</Submit>
          </ActionForm>
        </details>
      </section>
      <section className="adm-card">
        <div className="adm-card-head"><h2>ریدایرکت‌های فعال</h2><span className="adm-hint">{fa(list.length)} مورد · ۳۰۸ (دائمی)</span></div>
        <div className="adm-table-wrap"><table className="adm-table">
          <thead><tr><th>آدرس قدیمی</th><th>مقصد</th><th>بازدید</th><th></th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.fromPath}>
                <td><a href={r.fromPath} target="_blank" rel="noreferrer" className="mono">{r.fromPath}</a></td>
                <td className="mono">{r.toPath}</td>
                <td>{fa(r.hits)}</td>
                <td><form action={deleteRedirectAction}><input type="hidden" name="from" value={r.fromPath} /><ConfirmButton message="این ریدایرکت حذف شود؟" className="adm-btn danger">حذف</ConfirmButton></form></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
    </>
  );
}

function Pages({ base }: { base: string }) {
  const pages = listPages();
  return (
    <section className="adm-card">
      <div className="adm-card-head"><h2>صفحات اطلاعاتی</h2><Link className="adm-btn primary" href={`${base}/seo/pages/new`}>+ صفحه جدید</Link></div>
      <div className="adm-table-wrap"><table className="adm-table"><tbody>
        {pages.map((p) => (
          <tr key={p.slug}><td><Link href={`${base}/seo/pages/${encodeURIComponent(p.slug)}`}>{p.title}</Link></td><td className="mono">/{p.slug}</td><td><a href={`/${p.slug}`} target="_blank" rel="noreferrer">مشاهده ↗</a></td></tr>
        ))}
      </tbody></table></div>
    </section>
  );
}
