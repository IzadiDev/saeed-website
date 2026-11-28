import "server-only";
import { CATEGORY_SEO, type Category, type CategorySeo } from "@/data/catalog";
import { db, getSetting, setSetting } from "./db";

/* ---------------- category landing pages ---------------- */
export function categorySeo(): Record<Category, CategorySeo> {
  const saved = getSetting<Partial<Record<Category, Partial<CategorySeo>>>>("categories", {});
  const out = {} as Record<Category, CategorySeo>;
  for (const k of Object.keys(CATEGORY_SEO) as Category[]) out[k] = { ...CATEGORY_SEO[k], ...(saved[k] ?? {}) };
  return out;
}
export const saveCategorySeo = (k: Category, v: CategorySeo) => setSetting("categories", { ...getSetting("categories", {}), [k]: v });
export function categoryBySlug(slug: string): Category | null {
  const all = categorySeo();
  return (Object.keys(all) as Category[]).find((k) => all[k].slug === slug) ?? null;
}
export const categoryPath = (k: Category) => `/category/${categorySeo()[k].slug}`;

/* ---------------- 301 redirects (old raazemoo.ir URLs → new pages) ---------------- */
const P = (s: string) => `/product/${s}`, C = (s: string) => `/category/${s}`;
const HAIR = C("ریزش-مو"), SKIN = C("مراقبت-پوستی"), MAKEUP = C("آرایشی-بهداشتی"), HEALTH = C("مواد-غذایی");

/** Built from the live sitemap of raazemoo.ir (sitemap1.xml.gz). Products we carry keep the same URL, so they need no redirect. */
const SEED_REDIRECTS: [string, string][] = [
  // bundles → the packs page
  [P("پک-ضد-ریزش-و-رویش-مجدد-مو"), "/packs"], [P("پک-روتین-پوستی"), "/packs"], [P("پک-روشن-کننده-و-لایه-بردار"), "/packs"],
  // products not (yet) in the new catalog → closest product or category
  [P("سیر-سیاه-فرآوری-شده-طبیعی"), HEALTH], [P("سرم-مغذی-لاکچری-کویین-All-in-one"), SKIN], [P("محلول-تقویت-مژه-لاکچری-کویین"), MAKEUP],
  [P("کرم-ضد-آفتاب-spf50-بی-رنگ-حجم-40-میل-ویتابلا"), SKIN], [P("تونر-تخصصی-پوست-حاوی-ویتامینc-ویتابلا"), SKIN], [P("روغن-مورینگا-EXONIC"), HAIR],
  [P("صابون-ضد-لک-و-روشن-کننده-استین"), SKIN], [P("کرم-جوانه-گندم-60-میل-تیوپی-ویتابلا"), P("کرم-جوانه-گندم-180-میل-کاسه-ایی-ویتابلا")],
  [P("شامپو-تقویت-کننده-خاویار-اکسونیک"), HAIR], [P("ژل-آنتی-آکنه-ضد-جوش-گاتیو"), SKIN],
  // old sub-categories → product or main category
  [C("ژل-شستشویی-صورت-ویتابلا"), SKIN], [C("ضد-آفتاب-SPF-50-ویتابلا"), SKIN], [C("تونیک-اکسونیک-سلوشن"), P("محلول-تونیک-تقویت-و-رویش-مجدد-مو")],
  [C("سرم-دو-فاز-مورینگا"), HAIR], [C("روغن-مورینگا"), HAIR], [C("شامپو-مورینگا"), P("شامپو-موی-سر-حاوی-روغن-مورینگا")], [C("شامپو-خاویار"), HAIR],
  [C("پنکک-101"), P("پنکک-لاکچری-کویین-شماره-101")], [C("پنکک-لاکچری-کویین-شماره-102"), MAKEUP], [C("پنکک-لاکچری-کویین-شماره-103"), P("پنکک-لاکچری-کویین-شماره-103")],
  [C("پنکک-لاکچری-کویین-شماره-104"), MAKEUP], [C("پنکک-لاکچری-کویین-شماره-105"), P("پنکک-لاکچری-کویین-شماره-105")], [C("پنکک-لاکچری-کویین-شماره-106"), MAKEUP],
  [C("تونیک-هیرفرند"), P("تونیک-تقویت-کننده-مو-هیرفرند-300-میل")], [C("روتین-پوستی"), SKIN], [C("صابون-حاوی-لجن-دریایی"), SKIN],
  [C("صابون-ذغال-کربن-اکتیو"), P("صابون-دست-و-صورت-کربن-سیاه-کربن-اکتیو")], [C("کرم-ویتامینC-برند-گاتیو"), P("بیوممتیک-ویتامینc-گاتیو")],
  [C("کرم-ضد-چین-و-چروک-برند-گاتیو"), P("بیوممتیک-ضد-چین-و-چروک-گاتیو")], [C("کرم-کلاژن-برند-گاتیو"), P("کرم-کلاژن-گاتیو-40-میل")],
  [C("کرم-جوانه-گندم"), P("کرم-جوانه-گندم-180-میل-کاسه-ایی-ویتابلا")], [C("صابون-روشن-کننده-و-لایه-بردار"), SKIN],
  [C("کرم-ژل-آنتی-آکنه-ضدجوش-و-ضد-لک-گاتیو"), SKIN], [C("تونر-روشن-کننده"), P("تونر-روشن-کننده-ویتابلا-220-میلی")],
  // info pages
  ["/راز-مو", "/درباره-ما"],
];

let seededR = false;
function seedRedirects() {
  if (seededR) return;
  if (!getSetting("redirects_seeded", false)) {
    const ins = db().prepare("INSERT OR IGNORE INTO redirects (from_path, to_path, created_at) VALUES (?, ?, ?)");
    for (const [f, t] of SEED_REDIRECTS) ins.run(f, t, new Date().toISOString());
    setSetting("redirects_seeded", true);
  }
  seededR = true;
}

export const normPath = (p: string) => {
  let x = p; try { x = decodeURIComponent(p); } catch { /* keep */ }
  x = x.split("?")[0].replace(/\/+$/, "");
  return x.startsWith("/") ? x : `/${x}`;
};

/** Target for an old path (exact match, then case-insensitive), counting hits. */
export function findRedirect(path: string): string | null {
  seedRedirects();
  const p = normPath(path);
  const r = (db().prepare("SELECT from_path, to_path FROM redirects WHERE from_path = ?").get(p)
    ?? db().prepare("SELECT from_path, to_path FROM redirects WHERE lower(from_path) = lower(?)").get(p)) as { from_path: string; to_path: string } | undefined;
  if (!r) return null;
  db().prepare("UPDATE redirects SET hits = hits + 1 WHERE from_path = ?").run(r.from_path);
  return r.to_path;
}

export function listRedirects() {
  seedRedirects();
  return db().prepare("SELECT from_path AS fromPath, to_path AS toPath, hits FROM redirects ORDER BY created_at DESC, from_path").all() as { fromPath: string; toPath: string; hits: number }[];
}
export function addRedirect(from: string, to: string): string | null {
  const f = normPath(from), t = to.trim();
  if (f === "/" || f.length < 2) return "مسیر قدیمی نامعتبر است";
  if (!/^(\/|https?:\/\/)/.test(t)) return "مقصد باید با / یا https:// شروع شود";
  if (normPath(t) === f) return "مبدأ و مقصد یکسان است";
  db().prepare("INSERT INTO redirects (from_path, to_path, created_at) VALUES (?, ?, ?) ON CONFLICT(from_path) DO UPDATE SET to_path = excluded.to_path").run(f, t, new Date().toISOString());
  return null;
}
export const deleteRedirect = (from: string) => db().prepare("DELETE FROM redirects WHERE from_path = ?").run(from);

/* ---------------- simple CMS pages (/درباره-ما, /تماس-با-ما, /قوانین-و-مقررات) ---------------- */
const SEED_PAGES: [string, string, string][] = [
  ["درباره-ما", "درباره ما", "سامر اسکین فروشگاه آنلاین محصولات مراقبت پوست، مو، آرایشی و سلامت است.\n\nدر فروشگاه می‌توانید محصولات و پکیج‌ها را بررسی کنید و سفارش دهید. برای آشنایی بیشتر با مراقبت پوست و مو، [مجله سامر اسکین](/blog) را ببینید. وضعیت سفارش نیز از [حساب کاربری](/account) قابل پیگیری است."],
  ["تماس-با-ما", "تماس با ما", "## پیگیری سفارش\n\nوضعیت سفارش‌ها و درخواست‌های لغو یا مرجوعی را از [حساب کاربری](/account) پیگیری کنید.\n\nشماره تماس، ایمیل و نشانی فروشگاه هنوز ثبت نشده است."],
  ["قوانین-و-مقررات", "قوانین و مقررات", "## خرید و پرداخت\n\nبرای ثبت سفارش نیازی به ساخت حساب کاربری نیست. قیمت کالاها، هزینه ارسال و مبلغ نهایی پیش از پرداخت در صفحه تکمیل خرید نمایش داده می‌شود. روش‌های پرداخت فعال نیز در همان صفحه نشان داده می‌شوند.\n\n## ارسال\n\nهزینه ارسال برای سفارش‌های کمتر از ۲٬۰۰۰٬۰۰۰ تومان، ۹۰٬۰۰۰ تومان است و برای سفارش‌های ۲٬۰۰۰٬۰۰۰ تومان یا بیشتر رایگان است. وضعیت سفارش و کد رهگیری ثبت‌شده را می‌توانید در [حساب کاربری](/account) ببینید.\n\n## لغو و مرجوعی\n\nتا پیش از ارسال سفارش، می‌توانید از بخش سفارش‌ها در حساب کاربری درخواست لغو ثبت کنید. درخواست پس از بررسی فروشگاه تعیین تکلیف می‌شود.\n\nتا ۷ روز پس از ثبت تحویل سفارش، می‌توانید از همان بخش درخواست مرجوعی و دلیل آن را ثبت کنید. فروشگاه درخواست را بررسی می‌کند و برای هماهنگی مراحل بعدی با شما تماس می‌گیرد."],
];
let seededP = false;
function seedPages() {
  if (seededP) return;
  if (!getSetting("pages_seeded", false)) {
    const ins = db().prepare("INSERT OR IGNORE INTO pages (slug, title, body_md, meta_description, updated_at) VALUES (?, ?, ?, '', ?)");
    for (const [s, t, b] of SEED_PAGES) ins.run(s, t, b, new Date().toISOString());
    setSetting("pages_seeded", true);
  }
  seededP = true;
}
export interface CmsPage { slug: string; title: string; body: string; metaDescription: string; updatedAt: string }
type PRow = { slug: string; title: string; body_md: string; meta_description: string; updated_at: string };
const toPage = (r: PRow): CmsPage => ({ slug: r.slug, title: r.title, body: r.body_md, metaDescription: r.meta_description, updatedAt: r.updated_at });
export function getPage(slug: string): CmsPage | null {
  seedPages();
  const r = db().prepare("SELECT * FROM pages WHERE slug = ?").get(slug) as PRow | undefined;
  return r ? toPage(r) : null;
}
export function listPages(): CmsPage[] { seedPages(); return (db().prepare("SELECT * FROM pages ORDER BY slug").all() as PRow[]).map(toPage); }
export function savePage(p: { slug: string; title: string; body: string; metaDescription: string }) {
  db().prepare("INSERT INTO pages (slug, title, body_md, meta_description, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, body_md = excluded.body_md, meta_description = excluded.meta_description, updated_at = excluded.updated_at")
    .run(p.slug, p.title, p.body, p.metaDescription, new Date().toISOString());
}
