/* Dummy brand + real catalog (from raazemoo.ir). Edit here to change content site-wide. */
/** Persian name (titles, SEO, invoices) and the Latin wordmark used in the logo. */
export const BRAND = "سامر اسکین";
export const BRAND_EN = "summerskin";

export type Category = "hair" | "skin" | "makeup" | "health";
export type Shape = "dropper" | "pump" | "tall" | "jar" | "tube" | "soap" | "compact" | "box";

/** Inputs for the procedural SVG illustration (used when there is no photo). */
export interface ArtSpec {
  shape?: Shape;
  color?: [string, string];
  cap?: string;
  labelColor?: string;
  labelInk?: string;
  short?: string;
  twoPhase?: boolean;
  shade?: string;
}

export interface SaleWindow { price: number; start: string; end: string }

export interface Product extends ArtSpec {
  id: number;
  cat: Category;
  name: string;
  desc: string;
  img?: string;
  /** Real pixel size of `img`, read from the file on load (never stored). Lets the
   *  card reserve the photo's box before it arrives, so nothing jumps. */
  imgW?: number;
  imgH?: number;
  price: number;
  old?: number;
  out?: boolean;
  glow: string;
  /** ISO-8601 date the product was listed (Torob feed requires it) */
  added: string;
  /** ISO-8601 last edit (set by the admin panel) */
  updated?: string;
  /** Hidden products are not shown, sold, or sent to Torob */
  hidden?: boolean;
  /** "Coming soon": visible but not purchasable */
  soon?: boolean;
  /** URL slug (Persian allowed): /product/{slug} */
  slug?: string;
  /** SEO overrides (fall back to name/desc) */
  metaTitle?: string;
  metaDescription?: string;
  /** GTIN / EAN-13 barcode for marketplace feeds (Snapp Market matches items
   *  by barcode). Absent/empty = unknown. */
  barcode?: string;
  /** Units in stock; undefined/null = not counted (always available unless marked out) */
  stock?: number | null;
  /** Warn below this many units (default 3) */
  lowStock?: number;
  /** true when `out` comes from stock reaching 0 (computed, not stored) */
  autoOut?: boolean;
  /** Timed sale ("شگفت‌انگیز"): between start and end (ISO with offset) the
   *  product sells at sale.price everywhere (site, cart, Torob). Stored. */
  sale?: SaleWindow;
  /** Set (computed) while the sale is live: ISO end time, for the countdown */
  saleEnds?: string;
  /** Set (computed) while a sale is scheduled but not started yet */
  saleStarts?: string;
  /** Approved-review summary (computed, not stored) */
  rating?: { avg: number; count: number };
}

export const CATS: Record<Category, string> = {
  hair: "ریزش مو",
  skin: "مراقبت پوستی",
  makeup: "آرایشی",
  health: "سلامت",
};

const IMG = (n: string) => `/products/${n}.webp`;

/** Initial catalog — copied into the database on first run, then managed in the admin panel. */
export const SEED_PRODUCTS: Product[] = [
  { id: 1, cat: "hair", added: "2026-10-01T10:00:00+03:30", name: "شامپو موی سر حاوی روغن مورینگا", desc: "شامپوی ملایم حاوی روغن مورینگا برای پاکسازی پوست سر، تقویت ساقه‌ی مو و کاهش شکنندگی. مناسب استفاده‌ی روزانه.", img: IMG("moringa-shampoo"), price: 760000, old: 950000, glow: "#e8e07a33" },
  { id: 2, cat: "hair", added: "2026-10-02T10:00:00+03:30", name: "تونیک تقویت‌کننده مو (هیرفرند) ۳۰۰ میل", desc: "تونیک گیاهی تقویت‌کننده که با ماساژ روی پوست سر، به تغذیه‌ی فولیکول‌ها و کاهش ریزش کمک می‌کند.", img: IMG("hairfrend-tonic"), price: 1180000, glow: "#9db58a44" },
  { id: 3, cat: "hair", added: "2026-10-03T10:00:00+03:30", name: "محلول تونیک تقویت و رویش مجدد مو ۱۰۰ میل", desc: "محلول دو مرحله‌ای تقویت و رویش مجدد مو، حاوی فلاونوئیدها و امگا ۳ برای پوست سر.", img: IMG("regrowth-tonic"), price: 1450000, out: true, glow: "#ffffff22" },
  { id: 4, cat: "skin", added: "2026-10-04T10:00:00+03:30", name: "کرم کلاژن بیومیمتیک ۴۰ میل", desc: "کرم کلاژن بیومیمتیک برای حفظ خاصیت ارتجاعی پوست، آبرسانی و درخشش طبیعی.", img: IMG("collagen"), price: 1150000, glow: "#f7d3e044" },
  { id: 5, cat: "skin", added: "2026-10-05T10:00:00+03:30", name: "کرم ویتامین C بیومیمتیک ۴۰ میل", desc: "کرم ویتامین C برای روشن‌سازی، یکنواخت کردن رنگ پوست و انرژی‌بخشی به پوست خسته.", img: IMG("vitamin-c"), price: 1090000, out: true, glow: "#ffc27a33" },
  { id: 6, cat: "skin", added: "2026-10-06T10:00:00+03:30", name: "کرم ضد چین و چروک بیومیمتیک ۴۰ میل", desc: "کرم ضد چین و چروک با پپتیدهای بیومیمتیک برای کاهش خطوط ریز و بهبود بافت پوست.", img: IMG("anti-wrinkle"), price: 1197000, old: 1600000, glow: "#d7b3f044" },
  { id: 7, cat: "skin", added: "2026-10-07T10:00:00+03:30", name: "تونر روشن‌کننده ۲۲۰ میل", desc: "تونر روشن‌کننده حاوی AHA برای لایه‌برداری ملایم، شفافیت و آماده‌سازی پوست پس از شستشو.", img: IMG("toner"), price: 510000, old: 790000, glow: "#f1cfc444" },
  { id: 8, cat: "skin", added: "2026-10-08T10:00:00+03:30", name: "صابون دست و صورت کربن اکتیو", desc: "صابون کربن اکتیو برای جذب چربی اضافه و پاکسازی عمیق منافذ دست و صورت.", img: IMG("charcoal-soap"), price: 999000, old: 1310000, glow: "#7aa0d833" },
  { id: 9, cat: "skin", added: "2026-10-09T10:00:00+03:30", name: "کرم کاسه‌ای جوانه گندم ۱۸۰ میل", desc: "کرم کاسه‌ای حاوی روغن جوانه گندم و موم زنبور برای تغذیه و نرمی پوست‌های خشک.", img: IMG("wheat-germ-cream"), price: 990000, glow: "#f3e07a33" },
  { id: 10, cat: "skin", added: "2026-10-10T10:00:00+03:30", name: "کرم سفت‌کننده پوست غلتک‌دار ۱۲۰ میل", desc: "کرم سفت‌کننده‌ی پوست با غلتک ماساژ برای حس لیفت، سفتی و طراوت پوست.", img: IMG("lifting-cream"), price: 4010000, old: 4900000, glow: "#e2c08d44" },
  { id: 11, cat: "health", added: "2026-10-11T10:00:00+03:30", name: "پودر جوانه گندم", desc: "پودر جوانه گندم سرشار از ویتامین E و پروتئین؛ مکملی طبیعی برای سلامت پوست و مو از درون.", img: IMG("wheat-germ-powder"), price: 407000, old: 697000, glow: "#f3d9a233" },
  { id: 12, cat: "health", added: "2026-10-12T10:00:00+03:30", name: "کافه سوپریم با قارچ گانودرما — ۲۰ عدد", desc: "قهوه‌ی فوری با عصاره قارچ گانودرما؛ ۲۰ ساشه‌ی آماده برای یک فنجان پرانرژی.", img: IMG("cafe-supreme"), price: 1980000, old: 2989000, glow: "#c9a46c33" },
  { id: 13, cat: "makeup", added: "2026-10-13T10:00:00+03:30", name: "پنکک لاکچری کویین — ۱۰۱", desc: "پنکک فشرده با پوشش یکدست و مات، شماره ۱۰۱ برای پوست‌های روشن.", shape: "compact", shade: "#f2d3bd", price: 720000, glow: "#f2d3bd33" },
  { id: 14, cat: "makeup", added: "2026-10-14T10:00:00+03:30", name: "پنکک لاکچری کویین — ۱۰۳", desc: "پنکک فشرده با پوشش یکدست و مات، شماره ۱۰۳ برای پوست‌های گندمی روشن.", shape: "compact", shade: "#e2b48f", price: 720000, old: 860000, glow: "#e2b48f33" },
  { id: 15, cat: "makeup", added: "2026-10-15T10:00:00+03:30", name: "پنکک لاکچری کویین — ۱۰۵", desc: "پنکک فشرده با پوشش یکدست و مات، شماره ۱۰۵ برای پوست‌های گندمی.", shape: "compact", shade: "#c78f66", price: 720000, glow: "#c78f6633" },
];

export interface Concern {
  key: string;
  label: string;
  icon: string;
  /** [productId, when, what it does] */
  steps: [number, string, string][];
}

export const CONCERNS: Concern[] = [
  { key: "hair", label: "ریزش مو", icon: "〰", steps: [
    [1, "هر بار شستشو", "پاکسازی ملایم پوست سر و تقویت ساقه‌ی مو با روغن مورینگا."],
    [2, "بعد از حمام", "روی پوست سر بزن و ماساژ بده تا جریان خون فولیکول‌ها بیشتر شود."],
    [11, "روزانه", "تغذیه‌ی مو از درون با ویتامین E و پروتئین جوانه گندم."] ] },
  { key: "dull", label: "پوست کدر", icon: "◐", steps: [
    [8, "صبح و شب", "پاکسازی عمیق منافذ و برداشتن لایه‌ی کدر با کربن اکتیو."],
    [7, "بعد از شستشو", "یکنواخت‌سازی رنگ پوست و افزایش شفافیت."],
    [4, "شب", "بازسازی و درخشش با کلاژن بیومیمتیک."] ] },
  { key: "wrinkle", label: "چین و چروک", icon: "≈", steps: [
    [7, "صبح و شب", "آماده‌سازی پوست برای جذب بهتر مواد مؤثره."],
    [6, "شب", "پر کردن خطوط ریز با پپتیدهای بیومیمتیک."],
    [10, "هر شب", "ماساژ با غلتک برای سفتی و لیفت پوست."] ] },
  { key: "acne", label: "جوش و لک", icon: "✧", steps: [
    [8, "صبح و شب", "جذب چربی اضافه و پاکسازی منافذ با زغال فعال."],
    [7, "بعد از شستشو", "کاهش لک و متعادل کردن pH پوست."],
    [4, "شب", "ترمیم بافت پوست و کمرنگ شدن جای جوش."] ] },
  { key: "dry", label: "پوست خشک", icon: "◇", steps: [
    [7, "صبح", "آبرسانی اولیه و نرم کردن پوست."],
    [9, "صبح و شب", "تغذیه‌ی عمیق با روغن جوانه گندم و موم زنبور."],
    [4, "شب", "حفظ رطوبت و خاصیت ارتجاعی پوست."] ] },
];

export interface Ingredient { name: string; power: number; color: string; desc: string }
export const INGREDIENTS: Ingredient[] = [
  { name: "خاویار", power: 92, color: "#e2c08d", desc: "سرشار از پروتئین و امگا ۳؛ ساقه‌ی مو را بازسازی کرده و درخششی ابریشمی می‌بخشد." },
  { name: "مورینگا", power: 96, color: "#9db58a", desc: "درخت معجزه با بیش از ۹۰ ماده‌ی مغذی؛ ریزش را کاهش داده و رویش را تحریک می‌کند." },
  { name: "کلاژن", power: 84, color: "#f7d3e0", desc: "پروتئین جوانی پوست؛ خاصیت ارتجاعی را بازمی‌گرداند و خطوط ریز را پر می‌کند." },
  { name: "ویتامین C", power: 88, color: "#ffc27a", desc: "آنتی‌اکسیدان قدرتمند برای روشن کردن پوست و یکنواخت‌سازی رنگ آن." },
  { name: "زغال فعال", power: 79, color: "#9a9aa6", desc: "مانند آهن‌ربا آلودگی و چربی را از عمق منافذ بیرون می‌کشد." },
  { name: "جوانه گندم", power: 81, color: "#f3d9a2", desc: "منبع طبیعی ویتامین E؛ پوست خشک را عمیقاً تغذیه و نرم می‌کند." },
  { name: "گل دریایی", power: 74, color: "#93b6b2", desc: "سرشار از مواد معدنی دریا؛ لایه‌برداری ملایم و سم‌زدایی پوست." },
];

export interface Pack {
  id: number;
  name: string;
  tag: string;
  desc: string;
  img: string;
  /** product ids included in the bundle */
  ids: number[];
  /** bundle price (Toman) */
  price: number;
  /** card background (CSS gradient) */
  bg: string;
  hidden?: boolean;
}
/** Initial bundles — copied into the database on first run, then managed in the admin panel. */
export const SEED_PACKS: Omit<Pack, "id">[] = [
  { name: "پک ضد ریزش و رویش مجدد مو", tag: "پرفروش‌ترین", desc: "شامپو مورینگا، تونیک هیرفرند و محلول تونیک تقویت و رویش مجدد", img: IMG("pack-hair"), ids: [1, 2, 3], price: 3197000, bg: "linear-gradient(160deg,#3b4a2f,#1a2014 70%)" },
  { name: "پک روتین پوستی", tag: "شروع مراقبت", desc: "تونر روشن‌کننده، کرم جوانه گندم و کرم کلاژن", img: IMG("pack-skin"), ids: [7, 9, 4], price: 2336000, bg: "linear-gradient(160deg,#5a2f3a,#211017 70%)" },
  { name: "پک روشن‌کننده و لایه‌بردار", tag: "لوکس", desc: "تونر روشن‌کننده، صابون کربن اکتیو و کرم سفت‌کننده غلتک‌دار", img: IMG("pack-bright"), ids: [7, 8, 10], price: 7597000, bg: "linear-gradient(160deg,#6b5132,#22180f 70%)" },
];

export const FAQ: [string, string][] = [
  ["برای خرید باید ثبت‌نام کنم؟", "خیر. کافی است محصولات را به سبد اضافه کنید و در مرحله‌ی تکمیل خرید، مشخصات خود را وارد کنید."],
  ["پرداخت چگونه انجام می‌شود؟", "پرداخت به‌صورت آنلاین و از طریق درگاه امن بانکی با تمام کارت‌های عضو شبکه شتاب انجام می‌شود."],
];

/* Slugs kept IDENTICAL to the old raazemoo.ir product URLs so Google rankings carry over. */
export const SEED_SLUGS: Record<number, string> = {
  1: "شامپو-موی-سر-حاوی-روغن-مورینگا",
  2: "تونیک-تقویت-کننده-مو-هیرفرند-300-میل",
  3: "محلول-تونیک-تقویت-و-رویش-مجدد-مو",
  4: "کرم-کلاژن-گاتیو-40-میل",
  5: "بیوممتیک-ویتامینc-گاتیو",
  6: "بیوممتیک-ضد-چین-و-چروک-گاتیو",
  7: "تونر-روشن-کننده-ویتابلا-220-میلی",
  8: "صابون-دست-و-صورت-کربن-سیاه-کربن-اکتیو",
  9: "کرم-جوانه-گندم-180-میل-کاسه-ایی-ویتابلا",
  10: "کرم-سفت-کننده-پوست-پاور-لیفتینگ-به-همراه-ماساژور-لاکچری-کویین",
  11: "پودر-جوانه-گندم",
  12: "کافه-سوپریم-با-قارچ-گانودرما-20-عدد",
  13: "پنکک-لاکچری-کویین-شماره-101",
  14: "پنکک-لاکچری-کویین-شماره-103",
  15: "پنکک-لاکچری-کویین-شماره-105",
};

/* Category landing pages — slugs match the old site's /category/… URLs. Editable in admin → سئو. */
export interface CategorySeo { slug: string; h1: string; intro: string; metaTitle: string; metaDescription: string }
export const CATEGORY_SEO: Record<Category, CategorySeo> = {
  hair: { slug: "ریزش-مو", h1: "محصولات ضد ریزش و تقویت مو",
    intro: "شامپو، تونیک و سرم‌های گیاهی برای کاهش ریزش، تقویت ریشه و رویش دوباره‌ی مو. فرمول‌های مورینگا و خاویار، مناسب استفاده‌ی روزانه.",
    metaTitle: "خرید شامپو و تونیک ضد ریزش مو | قیمت و مشخصات", metaDescription: "خرید آنلاین شامپو ضد ریزش، تونیک تقویت و رویش مجدد مو و روغن مورینگا اصل با ضمانت اصالت، ارسال سریع و امکان خرید اقساطی." },
  skin: { slug: "مراقبت-پوستی", h1: "محصولات مراقبت از پوست",
    intro: "کرم‌های کلاژن، ضد چروک و ویتامین C بیومیمتیک، تونر روشن‌کننده و صابون‌های تخصصی برای یک روتین پوستی ساده و مؤثر.",
    metaTitle: "خرید کرم و محصولات مراقبت پوست | ضد چروک، کلاژن، تونر", metaDescription: "خرید کرم کلاژن، ضد چین و چروک، ویتامین C، تونر روشن‌کننده و صابون زغال فعال اصل با بهترین قیمت و ارسال به سراسر ایران." },
  makeup: { slug: "آرایشی-بهداشتی", h1: "محصولات آرایشی و بهداشتی",
    intro: "پنکک‌های لاکچری کویین با پوشش یکدست و مات در شماره‌رنگ‌های مختلف.",
    metaTitle: "خرید پنکک و لوازم آرایشی اصل", metaDescription: "خرید پنکک لاکچری کویین در شماره‌رنگ‌های مختلف با ضمانت اصالت و ارسال سریع." },
  health: { slug: "مواد-غذایی", h1: "مکمل‌ها و محصولات سلامت",
    intro: "پودر جوانه گندم و قهوه‌ی گانودرما؛ مکمل‌های طبیعی برای سلامت پوست و مو از درون.",
    metaTitle: "خرید پودر جوانه گندم و کافه گانودرما", metaDescription: "خرید پودر جوانه گندم و قهوه فوری با قارچ گانودرما، مکمل طبیعی برای سلامت پوست و مو." },
};
