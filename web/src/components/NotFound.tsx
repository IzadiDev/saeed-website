import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BRAND, CATS, type Category } from "@/data/catalog";
import { NotFoundTitle } from "@/components/NotFoundTitle";
import { categoryPath } from "@/lib/seo";

/**
 * 404 for a broken link, a deleted product or an old URL nobody redirected.
 * `bare` is for the root not-found, which renders without the shop chrome
 * (nav, footer, cart) — that one centres itself like /offline.
 */
export function NotFound({ bare = false }: { bare?: boolean }) {
  const cats = (Object.keys(CATS) as Category[]).map((k) => ({ href: categoryPath(k), label: CATS[k] }));
  const body = (
    <>
      <NotFoundTitle text={`صفحه پیدا نشد | ${BRAND}`} />
      {bare && <Logo id="nf" />}
      <p className="eyebrow">خطای ۴۰۴</p>
      <h1>این صفحه پیدا نشد</h1>
      <p className="muted">
        ممکن است نشانی تغییر کرده باشد یا این محصول دیگر در فروشگاه نباشد.
        اگر از یک لینک قدیمی آمده‌اید، از دسته‌بندی‌ها مسیر را ادامه دهید.
      </p>
      <p className="muted">
        {cats.map((c, i) => (
          <span key={c.href}>
            {i > 0 && " · "}
            <Link href={c.href}>{c.label}</Link>
          </span>
        ))}
      </p>
      <Link href="/" className="btn btn-gold">بازگشت به فروشگاه</Link>
      <Link href="/search" className="btn btn-ghost">جستجوی محصول</Link>
    </>
  );
  return bare
    ? <main className="offline">{body}</main>
    : <main className="page"><div className="empty-state nf">{body}</div></main>;
}
