/* ============================================================
   آیلار — interactive storefront
   Change BRAND to rename the whole site.
   ============================================================ */
const BRAND = "آیلار";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fa = (n) => Number(n).toLocaleString("fa-IR");
const toman = (n) => `${fa(n)} تومان`;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

document.querySelectorAll("[data-brand]").forEach((el) => (el.textContent = BRAND));

/* ------------------------------------------------------------
   PRODUCT ART — procedural SVG bottles (swap for real photos later)
   ------------------------------------------------------------ */
let gid = 0;
function bottleSVG(p, opts = {}) {
  const id = `g${gid++}`;
  const [dark, light] = p.color;
  const cap = p.cap || "#d9b479";
  const label = p.labelColor || "#f7efe6";
  const ink = p.labelInk || "#2a1424";
  const short = p.short || "";
  const defs = `
    <defs>
      <linearGradient id="${id}b" x1="0" x2="1">
        <stop offset="0" stop-color="${dark}"/><stop offset=".42" stop-color="${light}"/>
        <stop offset=".62" stop-color="${light}" stop-opacity=".92"/><stop offset="1" stop-color="${dark}"/>
      </linearGradient>
      <linearGradient id="${id}c" x1="0" x2="1">
        <stop offset="0" stop-color="#6b4a26"/><stop offset=".45" stop-color="${cap}"/>
        <stop offset=".55" stop-color="#fff3d6"/><stop offset="1" stop-color="#7a5530"/>
      </linearGradient>
      <linearGradient id="${id}s" x1="0" x2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="${id}l" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e9c98f"/><stop offset="1" stop-color="#b8894f"/>
      </linearGradient>
      <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#b9cf9f"/><stop offset="1" stop-color="#5d7a49"/>
      </linearGradient>
    </defs>`;
  const lbl = (x, y, w, h, small = false) => `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${label}" opacity=".95"/>
    <text x="${x + w / 2}" y="${y + h * 0.42}" text-anchor="middle" font-family="Vazirmatn" font-weight="900" font-size="${small ? 9 : 11}" fill="${ink}" letter-spacing="1.5">AYLAR</text>
    <line x1="${x + w * 0.3}" x2="${x + w * 0.7}" y1="${y + h * 0.55}" y2="${y + h * 0.55}" stroke="${ink}" stroke-width=".6" opacity=".5"/>
    <text x="${x + w / 2}" y="${y + h * 0.8}" text-anchor="middle" font-family="Vazirmatn" font-weight="500" font-size="${small ? 7 : 8.5}" fill="${ink}" opacity=".8">${short}</text>`;
  const shine = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="url(#${id}s)" opacity=".7"/>`;
  let body = "";
  switch (p.shape) {
    case "dropper": {
      const glass = p.twoPhase;
      body = `
        <ellipse cx="60" cy="44" rx="15" ry="26" fill="#2b1d22"/>
        <ellipse cx="55" cy="36" rx="4" ry="10" fill="#fff" opacity=".18"/>
        <rect x="40" y="66" width="40" height="30" rx="5" fill="url(#${id}c)"/>
        <rect x="47" y="94" width="26" height="16" fill="${glass ? "#ffffff30" : dark}"/>
        <rect x="26" y="106" width="68" height="128" rx="16" fill="${glass ? "#ffffff14" : `url(#${id}b)`}" stroke="${glass ? "#ffffff55" : "none"}"/>
        ${glass ? `<path d="M28 150 h64 v68 a14 14 0 0 1 -14 14 h-36 a14 14 0 0 1 -14 -14z" fill="url(#${id}m)" opacity=".9"/>
                   <path d="M28 120 h64 v30 h-64z" fill="url(#${id}l)" opacity=".85"/>
                   <rect x="58" y="96" width="4" height="120" fill="#ffffff55"/>` : ""}
        ${lbl(34, 158, 52, 46)}
        ${shine(32, 112, 9, 114)}`;
      break;
    }
    case "pump":
      body = `
        <rect x="40" y="26" width="42" height="14" rx="4" fill="url(#${id}c)"/>
        <rect x="80" y="30" width="24" height="6" rx="3" fill="url(#${id}c)"/>
        <rect x="56" y="40" width="10" height="24" fill="url(#${id}c)"/>
        <rect x="44" y="60" width="34" height="22" rx="5" fill="url(#${id}c)"/>
        <rect x="22" y="80" width="78" height="154" rx="20" fill="url(#${id}b)"/>
        ${lbl(32, 130, 58, 64)}
        ${shine(30, 88, 10, 138)}`;
      break;
    case "tall":
      body = `
        <rect x="36" y="26" width="50" height="40" rx="9" fill="url(#${id}c)"/>
        <rect x="36" y="44" width="50" height="3" fill="#0003"/>
        <path d="M30 64 h62 l6 24 v130 a16 16 0 0 1 -16 16 h-42 a16 16 0 0 1 -16 -16 v-130z" fill="url(#${id}b)"/>
        ${lbl(32, 126, 58, 66)}
        ${shine(30, 92, 10, 132)}`;
      break;
    case "jar":
      body = `
        <rect x="12" y="128" width="96" height="34" rx="10" fill="url(#${id}c)"/>
        <rect x="12" y="152" width="96" height="3" fill="#0003"/>
        <rect x="16" y="160" width="88" height="74" rx="16" fill="url(#${id}b)"/>
        ${lbl(28, 172, 64, 48)}
        ${shine(22, 166, 9, 60)}`;
      break;
    case "tube":
      body = `
        <rect x="26" y="20" width="70" height="14" rx="2" fill="${dark}"/>
        <g opacity=".25">${[30, 38, 46, 54, 62, 70, 78, 86].map((x) => `<line x1="${x}" x2="${x}" y1="22" y2="32" stroke="#000"/>`).join("")}</g>
        <path d="M26 34 h70 l-14 156 h-42z" fill="url(#${id}b)"/>
        <rect x="38" y="188" width="46" height="46" rx="8" fill="url(#${id}c)"/>
        ${lbl(38, 80, 46, 62, true)}
        ${shine(34, 40, 8, 140)}`;
      break;
    case "soap":
      body = `
        <rect x="6" y="166" width="108" height="68" rx="24" fill="url(#${id}b)"/>
        <rect x="14" y="170" width="92" height="10" rx="5" fill="#fff" opacity=".12"/>
        <text x="60" y="210" text-anchor="middle" font-family="Vazirmatn" font-weight="900" font-size="15" fill="#000" opacity=".35" letter-spacing="2">AYLAR</text>
        <text x="60" y="209" text-anchor="middle" font-family="Vazirmatn" font-weight="900" font-size="15" fill="#fff" opacity=".22" letter-spacing="2">AYLAR</text>
        <rect x="6" y="196" width="108" height="16" fill="${label}" opacity=".0"/>`;
      break;
    case "compact":
      body = `
        <ellipse cx="60" cy="112" rx="50" ry="62" fill="url(#${id}c)"/>
        <ellipse cx="60" cy="112" rx="44" ry="55" fill="#1d1519"/>
        <ellipse cx="60" cy="112" rx="40" ry="51" fill="url(#${id}s)" opacity=".35"/>
        <path d="M34 80 q14 -26 40 -30" stroke="#fff" stroke-width="3" fill="none" opacity=".25" stroke-linecap="round"/>
        <text x="60" y="116" text-anchor="middle" font-family="Vazirmatn" font-weight="900" font-size="10" fill="#e2c08d" letter-spacing="2.5">QUEEN</text>
        <rect x="52" y="168" width="16" height="14" rx="3" fill="url(#${id}c)"/>
        <ellipse cx="60" cy="214" rx="56" ry="18" fill="#4b3420"/>
        <rect x="4" y="194" width="112" height="20" fill="url(#${id}c)"/>
        <ellipse cx="60" cy="194" rx="56" ry="18" fill="url(#${id}c)"/>
        <ellipse cx="60" cy="194" rx="46" ry="13" fill="${p.shade}"/>
        <ellipse cx="60" cy="194" rx="46" ry="13" fill="none" stroke="#0002" stroke-width="2"/>
        <ellipse cx="46" cy="190" rx="16" ry="4" fill="#fff" opacity=".3"/>`;
      break;
    case "box":
      body = `
        <path d="M18 70 l16 -16 h68 v164 l-16 16z" fill="${dark}"/>
        <rect x="18" y="70" width="68" height="164" rx="3" fill="url(#${id}b)"/>
        ${lbl(24, 120, 56, 60, true)}`;
      break;
  }
  const floor = `<ellipse cx="60" cy="236" rx="46" ry="5" fill="#000" opacity=".45"/>`;
  return `<svg viewBox="0 0 120 240" class="${opts.cls || ""}" aria-hidden="true">${defs}${floor}${body}</svg>`;
}

/* ------------------------------------------------------------
   DATA (dummy — replace with real catalog)
   ------------------------------------------------------------ */
const CATS = { hair: "ریزش مو", skin: "مراقبت پوستی", makeup: "آرایشی", health: "سلامت" };
const IMG = (n) => `assets/products/${n}.webp`;
const P = [
  { id: 1, cat: "hair", desc: "شامپوی ملایم حاوی روغن مورینگا برای پاکسازی پوست سر، تقویت ساقه‌ی مو و کاهش شکنندگی. مناسب استفاده‌ی روزانه.", name: "شامپو موی سر حاوی روغن مورینگا", img: IMG("moringa-shampoo"), pos: "50% 100%", price: 760000, old: 950000, glow: "#e8e07a33" },
  { id: 2, cat: "hair", desc: "تونیک گیاهی تقویت‌کننده که با ماساژ روی پوست سر، به تغذیه‌ی فولیکول‌ها و کاهش ریزش کمک می‌کند.", name: "تونیک تقویت‌کننده مو (هیرفرند) ۳۰۰ میل", img: IMG("hairfrend-tonic"), price: 1180000, glow: "#9db58a44" },
  { id: 3, cat: "hair", desc: "محلول دو مرحله‌ای تقویت و رویش مجدد مو، حاوی فلاونوئیدها و امگا ۳ برای پوست سر.", name: "محلول تونیک تقویت و رویش مجدد مو ۱۰۰ میل", img: IMG("regrowth-tonic"), price: 1450000, out: true, glow: "#ffffff22" },
  { id: 4, cat: "skin", desc: "کرم کلاژن بیومیمتیک برای حفظ خاصیت ارتجاعی پوست، آبرسانی و درخشش طبیعی.", name: "کرم کلاژن بیومیمتیک ۴۰ میل", img: IMG("collagen"), price: 1150000, glow: "#f7d3e044" },
  { id: 5, cat: "skin", desc: "کرم ویتامین C برای روشن‌سازی، یکنواخت کردن رنگ پوست و انرژی‌بخشی به پوست خسته.", name: "کرم ویتامین C بیومیمتیک ۴۰ میل", img: IMG("vitamin-c"), price: 1090000, out: true, glow: "#ffc27a33" },
  { id: 6, cat: "skin", desc: "کرم ضد چین و چروک با پپتیدهای بیومیمتیک برای کاهش خطوط ریز و بهبود بافت پوست.", name: "کرم ضد چین و چروک بیومیمتیک ۴۰ میل", img: IMG("anti-wrinkle"), price: 1197000, old: 1600000, glow: "#d7b3f044" },
  { id: 7, cat: "skin", desc: "تونر روشن‌کننده حاوی AHA برای لایه‌برداری ملایم، شفافیت و آماده‌سازی پوست پس از شستشو.", name: "تونر روشن‌کننده ۲۲۰ میل", img: IMG("toner"), price: 510000, old: 790000, glow: "#f1cfc444" },
  { id: 8, cat: "skin", desc: "صابون کربن اکتیو برای جذب چربی اضافه و پاکسازی عمیق منافذ دست و صورت.", name: "صابون دست و صورت کربن اکتیو", img: IMG("charcoal-soap"), price: 999000, old: 1310000, glow: "#7aa0d833" },
  { id: 9, cat: "skin", desc: "کرم کاسه‌ای حاوی روغن جوانه گندم و موم زنبور برای تغذیه و نرمی پوست‌های خشک.", name: "کرم کاسه‌ای جوانه گندم ۱۸۰ میل", img: IMG("wheat-germ-cream"), price: 990000, glow: "#f3e07a33" },
  { id: 10, cat: "skin", desc: "کرم سفت‌کننده‌ی پوست با غلتک ماساژ برای حس لیفت، سفتی و طراوت پوست.", name: "کرم سفت‌کننده پوست غلتک‌دار ۱۲۰ میل", img: IMG("lifting-cream"), price: 4010000, old: 4900000, glow: "#e2c08d44" },
  { id: 11, cat: "health", desc: "پودر جوانه گندم سرشار از ویتامین E و پروتئین؛ مکملی طبیعی برای سلامت مو و پوست از درون.", name: "پودر جوانه گندم", img: IMG("wheat-germ-powder"), price: 407000, old: 697000, glow: "#f3d9a233" },
  { id: 12, cat: "health", desc: "قهوه‌ی فوری با عصاره قارچ گانودرما؛ ۲۰ ساشه‌ی آماده برای یک فنجان پرانرژی.", name: "کافه سوپریم با قارچ گانودرما — ۲۰ عدد", img: IMG("cafe-supreme"), price: 1980000, old: 2989000, glow: "#c9a46c33" },
  { id: 13, cat: "makeup", desc: "پنکک فشرده با پوشش یکدست و مات، شماره ۱۰۱ برای پوست‌های روشن.", name: "پنکک لاکچری کویین — ۱۰۱", shape: "compact", shade: "#f2d3bd", color: ["#000", "#000"], price: 720000, glow: "#f2d3bd33" },
  { id: 14, cat: "makeup", desc: "پنکک فشرده با پوشش یکدست و مات، شماره ۱۰۳ برای پوست‌های گندمی روشن.", name: "پنکک لاکچری کویین — ۱۰۳", shape: "compact", shade: "#e2b48f", color: ["#000", "#000"], price: 720000, old: 860000, glow: "#e2b48f33" },
  { id: 15, cat: "makeup", desc: "پنکک فشرده با پوشش یکدست و مات، شماره ۱۰۵ برای پوست‌های گندمی.", name: "پنکک لاکچری کویین — ۱۰۵", shape: "compact", shade: "#c78f66", color: ["#000", "#000"], price: 720000, glow: "#c78f6633" },
];
const byId = (id) => P.find((p) => p.id === id);
/* product visual: real photo when available, illustrated fallback otherwise */
const art = (p) => (p.img ? `<img src="${p.img}" alt="${p.name}" loading="lazy" decoding="async"${p.pos ? ` style="object-position:${p.pos}"` : ""}>` : bottleSVG(p));

const CONCERNS = [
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

const INGREDIENTS = [
  { name: "خاویار", power: 92, color: "#e2c08d", desc: "سرشار از پروتئین و امگا ۳؛ ساقه‌ی مو را بازسازی کرده و درخششی ابریشمی می‌بخشد." },
  { name: "مورینگا", power: 96, color: "#9db58a", desc: "درخت معجزه با بیش از ۹۰ ماده‌ی مغذی؛ ریزش را کاهش داده و رویش را تحریک می‌کند." },
  { name: "کلاژن", power: 84, color: "#f7d3e0", desc: "پروتئین جوانی پوست؛ خاصیت ارتجاعی را بازمی‌گرداند و خطوط ریز را پر می‌کند." },
  { name: "ویتامین C", power: 88, color: "#ffc27a", desc: "آنتی‌اکسیدان قدرتمند برای روشن کردن پوست و یکنواخت‌سازی رنگ آن." },
  { name: "زغال فعال", power: 79, color: "#9a9aa6", desc: "مانند آهن‌ربا آلودگی و چربی را از عمق منافذ بیرون می‌کشد." },
  { name: "جوانه گندم", power: 81, color: "#f3d9a2", desc: "منبع طبیعی ویتامین E؛ پوست خشک را عمیقاً تغذیه و نرم می‌کند." },
  { name: "گل دریایی", power: 74, color: "#93b6b2", desc: "سرشار از مواد معدنی دریا؛ لایه‌برداری ملایم و سم‌زدایی پوست." },
];

const PACKS = [
  { name: "پک ضد ریزش و رویش مجدد مو", tag: "پرفروش‌ترین", desc: "شامپو مورینگا، تونیک تقویت‌کننده و سرم دوفاز", img: IMG("pack-hair"), ids: [1, 2, 3], price: 3197000, bg: "linear-gradient(160deg,#3b4a2f,#1a2014 70%)" },
  { name: "پک روتین پوستی", tag: "شروع مراقبت", desc: "شوینده، تونر و ضدآفتاب برای یک روتین کامل روزانه", img: IMG("pack-skin"), ids: [7, 9, 4], price: 2336000, bg: "linear-gradient(160deg,#5a2f3a,#211017 70%)" },
  { name: "پک روشن‌کننده و لایه‌بردار", tag: "لوکس", desc: "تونر، صابون روشن‌کننده و ست مراقبتی لاکچری", img: IMG("pack-bright"), ids: [7, 8, 10], price: 7597000, bg: "linear-gradient(160deg,#6b5132,#22180f 70%)" },
];

const QUOTES = [
  ["بعد از دو ماه استفاده از سرم مورینگا، ریزش موهام به وضوح کم شد و موهام برق خاصی پیدا کرد.", "مریم — تهران"],
  ["تونر روشن‌کننده واقعاً رنگ پوستم رو یکدست کرد. بسته‌بندی هم فوق‌العاده شیک بود.", "سارا — شیراز"],
  ["پکیج ریزش مو رو برای همسرم گرفتم؛ بعد از شش هفته موهای جدید رو می‌شد دید!", "نگار — اصفهان"],
];

/* ------------------------------------------------------------
   HERO — silk hair canvas
   ------------------------------------------------------------ */
(function silk() {
  const c = $("#silk");
  const ctx = c.getContext("2d");
  let w, h, dpr, strands = [], dust = [];
  const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, power: 0 };
  let running = true, t = 0;

  function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = c.clientWidth; h = c.clientHeight;
    c.width = w * dpr; c.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = w < 600 ? 70 : w < 1100 ? 110 : 150;
    strands = Array.from({ length: n }, () => ({
      off: gauss() * 0.16,
      amp: 6 + Math.random() * 26,
      freq: 0.003 + Math.random() * 0.004,
      speed: 0.3 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      width: 0.35 + Math.random() * 1.1,
      alpha: 0.12 + Math.random() * 0.5,
      tint: Math.random(),
    }));
    dust = Array.from({ length: w < 600 ? 30 : 70 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + 0.3, s: Math.random() * 0.3 + 0.05, p: Math.random() * 6 }));
  }

  function frame() {
    if (!running) return;
    t += 0.016;
    mouse.x += (mouse.tx - mouse.x) * 0.08;
    mouse.y += (mouse.ty - mouse.y) * 0.08;
    mouse.power += ((mouse.tx > -999 ? 1 : 0) - mouse.power) * 0.05;
    ctx.clearRect(0, 0, w, h);

    // background bloom
    const bg = ctx.createRadialGradient(w * 0.3, h * 0.55, 0, w * 0.3, h * 0.55, Math.max(w, h) * 0.7);
    bg.addColorStop(0, "#2a142455"); bg.addColorStop(1, "#0f0a0e00");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // traveling shimmer
    const s = ((t * 0.07) % 1.6) - 0.3;
    const grad = ctx.createLinearGradient(w, 0, 0, 0); // RTL: shimmer travels right→left
    const stop = (o, col) => grad.addColorStop(Math.min(1, Math.max(0, o)), col);
    stop(0, "rgba(226,192,141,0.08)");
    stop(s - 0.2, "rgba(226,192,141,0.35)");
    stop(s, "rgba(255,244,220,1)");
    stop(s + 0.2, "rgba(241,207,196,0.4)");
    stop(1, "rgba(157,181,138,0.12)");

    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = grad;
    const step = w < 600 ? 28 : 22;
    const R = Math.min(w, h) * 0.22;
    const mobile = w < 1024;
    for (const st of strands) {
      ctx.beginPath();
      ctx.lineWidth = st.width;
      ctx.globalAlpha = st.alpha;
      let px, py;
      for (let x = -60; x <= w + 60; x += step) {
        const flow = Math.sin(x * 0.0016 + t * 0.35) * h * 0.13 + Math.sin(x * 0.004 - t * 0.5) * h * 0.03;
        const base = h * (mobile ? 0.62 : 0.52) + st.off * h + (x / w - 0.5) * h * -0.18;
        let y = base + flow + Math.sin(x * st.freq + t * st.speed + st.phase) * st.amp;
        const dx = x - mouse.x, dy = y - mouse.y;
        const f = Math.exp(-(dx * dx + dy * dy) / (R * R)) * mouse.power;
        y += (dy >= 0 ? 1 : -1) * f * R * 0.55;
        if (px === undefined) ctx.moveTo(x, y);
        else ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        px = x; py = y;
      }
      ctx.stroke();
    }
    // dust
    for (const d of dust) {
      d.y -= d.s; d.x += Math.sin(t + d.p) * 0.2;
      if (d.y < -5) { d.y = h + 5; d.x = Math.random() * w; }
      ctx.globalAlpha = 0.3 + Math.sin(t * 2 + d.p) * 0.3;
      ctx.fillStyle = "#f3dcb2";
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (!reduceMotion) requestAnimationFrame(frame);
  }

  resize();
  addEventListener("resize", resize);
  const hero = $(".hero");
  hero.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top; });
  hero.addEventListener("pointerleave", () => { mouse.tx = mouse.ty = -9999; });
  new IntersectionObserver(([en]) => { const was = running; running = en.isIntersecting; if (running && !was && !reduceMotion) frame(); }).observe(hero);
  frame();
})();

/* hero bottle + parallax */
$("#heroBottle").innerHTML = bottleSVG({ shape: "dropper", twoPhase: true, color: ["#c9a46c", "#f1dcb4"], short: "سرم مورینگا" });
if (!reduceMotion) {
  const hv = $("#heroVisual");
  addEventListener("pointermove", (e) => {
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    $("#heroBottle").style.transform = `translate(${x * -24}px, ${y * -18}px) rotate(${x * -6}deg)`;
    $$(".float-tag", hv).forEach((el, i) => (el.style.transform = `translate(${x * (14 + i * 10)}px, ${y * (10 + i * 8)}px)`));
  });
}

/* headline word reveal (word-level keeps Persian letters joined) */
(function () {
  const h1 = $(".reveal-words");
  let i = 0;
  const wrap = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(part);
          const s = document.createElement("span");
          s.className = "w"; s.textContent = part; s.style.animationDelay = `${0.25 + i++ * 0.14}s`;
          frag.append(s);
        });
        n.replaceWith(frag);
      } else wrap(n);
    });
  };
  wrap(h1);
  $$("em", h1).forEach((em) => em.before(document.createElement("br")));
})();

/* count-up */
function countUp(el) {
  const target = +el.dataset.count, suf = el.dataset.suffix || "+";
  const t0 = performance.now(), dur = 2000;
  const tick = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
    el.textContent = fa(Math.round(target * e)) + suf;
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
setTimeout(() => $$("[data-count]").forEach(countUp), 1500);

/* ------------------------------------------------------------
   DIAGNOSIS LAB
   ------------------------------------------------------------ */
const concernsEl = $("#concerns"), ritualEl = $("#ritual");
concernsEl.innerHTML = CONCERNS.map((c, i) => `<button class="chip ${i ? "" : "active"}" role="tab" data-c="${c.key}"><span>${c.icon}</span>${c.label}</button>`).join("");
function showRitual(key) {
  const c = CONCERNS.find((x) => x.key === key);
  const items = c.steps.map(([id]) => byId(id));
  const sum = items.reduce((a, p) => a + p.price, 0);
  ritualEl.innerHTML = `
    <div class="ritual-steps">
      ${c.steps.map(([id, when, txt], i) => {
        const p = byId(id);
        return `${i ? `<div class="connector" style="animation-delay:${i * 0.18 - 0.06}s"></div>` : ""}
        <div class="step" style="animation-delay:${i * 0.18}s">
          <div class="step-card">
            <span class="step-num">مرحله ${fa(i + 1)}</span><span class="step-when">${when}</span>
            <div class="art">${art(p)}</div>
            <h4>${p.name}</h4><p>${txt}</p>
            <div class="price">${toman(p.price)}</div>
          </div>
        </div>`;
      }).join("")}
    </div>
    <div class="ritual-foot">
      <span class="total">قیمت کل آیین: <b>${toman(sum)}</b></span>
      <button class="btn btn-gold" data-ritual="${key}">افزودن کل آیین به سبد</button>
    </div>`;
}
concernsEl.addEventListener("click", (e) => {
  const b = e.target.closest("[data-c]"); if (!b) return;
  $$(".chip", concernsEl).forEach((x) => x.classList.toggle("active", x === b));
  showRitual(b.dataset.c);
});
ritualEl.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ritual]"); if (!b) return;
  const c = CONCERNS.find((x) => x.key === b.dataset.ritual);
  c.steps.forEach(([id], i) => { const p = byId(id); if (!p.out) setTimeout(() => addToCart(id, $$(".step .art", ritualEl)[i]), i * 150); });
});
showRitual("hair");

/* ------------------------------------------------------------
   INGREDIENT ORBIT
   ------------------------------------------------------------ */
(function orbit() {
  const o = $("#orbit");
  const nodes = INGREDIENTS.map((ing, i) => {
    const b = document.createElement("button");
    b.className = "ing"; b.innerHTML = `<i style="width:8px;height:8px;border-radius:50%;background:${ing.color};box-shadow:0 0 10px ${ing.color}"></i>${ing.name}`;
    b.addEventListener("mouseenter", () => select(i, true));
    b.addEventListener("focus", () => select(i, true));
    b.addEventListener("click", () => select(i, true));
    b.addEventListener("mouseleave", () => (paused = false));
    o.append(b); return b;
  });
  let angle = 0, paused = false, current = -1, auto = 0;
  function select(i, user) {
    if (user) paused = true;
    if (i === current) return; current = i;
    nodes.forEach((n, k) => n.classList.toggle("active", k === i));
    const ing = INGREDIENTS[i];
    $("#ingName").textContent = ing.name; $("#ingDesc").textContent = ing.desc;
    $("#ingBar").style.width = "0";
    requestAnimationFrame(() => requestAnimationFrame(() => ($("#ingBar").style.width = ing.power + "%")));
  }
  function place() {
    const size = o.clientWidth, r = size / 2;
    nodes.forEach((n, i) => {
      const a = angle + (i / nodes.length) * Math.PI * 2;
      const rad = (size < 440 ? (i % 2 ? 0.72 : 0.5) : (i % 2 ? 0.84 : 0.62)) * r;
      n.style.left = r + Math.cos(a) * rad + "px";
      n.style.top = r + Math.sin(a) * rad * 0.98 + "px";
    });
  }
  function loop() {
    if (!paused && !reduceMotion) angle += 0.0025;
    place();
    if (!paused && ++auto % 260 === 0) select((current + 1) % nodes.length);
    requestAnimationFrame(loop);
  }
  select(0); loop();
})();

/* ------------------------------------------------------------
   SHOP GRID
   ------------------------------------------------------------ */
const grid = $("#grid");
grid.innerHTML = P.map((p, i) => {
  const off = p.old ? Math.round((1 - p.price / p.old) * 100) : 0;
  return `
  <article class="p-card" data-id="${p.id}" data-cat="${p.cat}" style="--glow:${p.glow};animation-delay:${(i % 4) * 0.07}s">
    ${p.out ? `<span class="badge out">ناموجود</span>` : off ? `<span class="badge">${fa(off)}٪</span>` : ""}
    <div class="p-art ${p.img ? "photo" : ""}" tabindex="0" role="button" aria-label="مشاهده سریع ${p.name}">${art(p)}<span class="qv-hint">مشاهده سریع</span></div>
    <div class="p-cat">${CATS[p.cat]}</div>
    <h3 class="p-name">${p.name}</h3>
    <div class="p-foot">
      <div class="p-price">${p.old ? `<s>${fa(p.old)}</s>` : ""}<b>${fa(p.price)}</b><small>تومان</small></div>
      <button class="add" data-add="${p.id}" ${p.out ? "disabled" : ""} aria-label="افزودن ${p.name} به سبد">+</button>
    </div>
  </article>`;
}).join("");

function applyFilter(f) {
  $$("#filters .chip").forEach((c) => c.classList.toggle("active", c.dataset.filter === f));
  $$(".p-card", grid).forEach((card, i) => {
    const show = f === "all" || card.dataset.cat === f;
    card.classList.toggle("hide", !show);
    if (show) { card.style.animation = "none"; card.offsetHeight; card.style.animation = ""; }
  });
}
$("#filters").addEventListener("click", (e) => { const b = e.target.closest("[data-filter]"); if (b) applyFilter(b.dataset.filter); });
$$("[data-filter-link]").forEach((a) => a.addEventListener("click", () => { applyFilter(a.dataset.filterLink); document.body.classList.remove("menu-open"); }));

grid.addEventListener("click", (e) => {
  const b = e.target.closest("[data-add]");
  if (b) return addToCart(+b.dataset.add, b.closest(".p-card").querySelector(".p-art"));
  const card = e.target.closest(".p-card");
  if (card && e.target.closest(".p-art, .p-name")) openQuickView(+card.dataset.id);
});
grid.addEventListener("keydown", (e) => {
  const card = e.target.closest(".p-art");
  if (card && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openQuickView(+card.closest(".p-card").dataset.id); }
});

/* ------------------------------------------------------------
   QUICK VIEW
   ------------------------------------------------------------ */
const qv = $("#quickView");
let qvQty = 1, qvId = null;
function openQuickView(id) {
  const p = byId(id); qvId = id; qvQty = 1;
  const off = p.old ? Math.round((1 - p.price / p.old) * 100) : 0;
  $("#qvBody").innerHTML = `
    <div class="qv-art ${p.img ? "photo" : ""}" style="--glow:${p.glow}">${art(p)}${off ? `<span class="badge">${fa(off)}٪</span>` : ""}</div>
    <div class="qv-info">
      <div class="p-cat">${CATS[p.cat]}</div>
      <h3 id="qvTitle">${p.name}</h3>
      <p class="qv-desc">${p.desc || ""}</p>
      <ul class="qv-perks"><li>✦ ضمانت اصالت کالا</li><li>✦ ارسال به سراسر ایران</li><li>✦ پرداخت امن شتاب</li></ul>
      <div class="qv-price">${p.old ? `<s>${toman(p.old)}</s>` : ""}<b>${toman(p.price)}</b></div>
      <div class="qv-actions">
        <div class="qty qv-qty"><button data-qv="1" aria-label="بیشتر">+</button><span id="qvQty">${fa(1)}</span><button data-qv="-1" aria-label="کمتر">−</button></div>
        <button class="btn btn-gold" id="qvAdd" ${p.out ? "disabled" : ""}>${p.out ? "ناموجود" : "افزودن به سبد"}</button>
      </div>
    </div>`;
  qv.showModal();
}
qv.addEventListener("click", (e) => {
  if (e.target === qv || e.target.closest(".qv-close")) return qv.close();
  const s = e.target.closest("[data-qv]");
  if (s) { qvQty = Math.max(1, Math.min(20, qvQty + +s.dataset.qv)); $("#qvQty").textContent = fa(qvQty); }
  if (e.target.closest("#qvAdd")) {
    const from = $(".qv-art", qv).getBoundingClientRect();
    qv.close();
    for (let i = 0; i < qvQty; i++) addToCart(qvId, i ? null : { getBoundingClientRect: () => from }, i > 0);
  }
});

if (matchMedia("(hover: hover)").matches && !reduceMotion) {
  grid.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".p-card"); if (!card) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    card.style.setProperty("--ry", `${(px - 0.5) * 14}deg`);
    card.style.setProperty("--rx", `${(0.5 - py) * 10}deg`);
    card.style.setProperty("--mx", `${px * 100}%`);
    card.style.setProperty("--my", `${py * 100}%`);
  });
  grid.addEventListener("pointerout", (e) => {
    const card = e.target.closest(".p-card");
    if (card && !card.contains(e.relatedTarget)) { card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); }
  });
}

/* ------------------------------------------------------------
   PACKS
   ------------------------------------------------------------ */
$("#packRow").innerHTML = PACKS.map((k, i) => {
  const sum = k.ids.reduce((a, id) => a + byId(id).price, 0);
  return `
  <article class="pack reveal" style="--bg:${k.bg};transition-delay:${i * 0.12}s">
    <span class="tag">${k.tag}</span>
    <h3>${k.name}</h3>
    <p>${k.desc}</p>
    <div class="art photo"><img src="${k.img}" alt="${k.name}" loading="lazy"></div>
    <div class="row">
      <div><s style="opacity:.55;font-size:13px">${fa(sum)}</s><br><b>${toman(k.price)}</b></div>
      <button class="btn btn-gold" data-pack="${i}">خرید پکیج</button>
    </div>
  </article>`;
}).join("");
$("#packRow").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pack]"); if (!b) return;
  const k = PACKS[+b.dataset.pack];
  addToCart({ id: `pack${b.dataset.pack}`, name: k.name, price: k.price, art: { name: k.name, img: k.img } }, b.closest(".pack").querySelector(".art"));
});

/* ------------------------------------------------------------
   QUOTES
   ------------------------------------------------------------ */
(function quotes() {
  let qi = 0;
  const dots = $("#quoteDots");
  dots.innerHTML = QUOTES.map((_, i) => `<button aria-label="نظر ${fa(i + 1)}" class="${i ? "" : "on"}"></button>`).join("");
  const go = (i) => {
    qi = i; const bq = $("#quoteText"); bq.classList.add("fade");
    setTimeout(() => { bq.textContent = QUOTES[i][0]; $("#quoteBy").textContent = QUOTES[i][1]; bq.classList.remove("fade"); }, 450);
    $$("button", dots).forEach((d, k) => d.classList.toggle("on", k === i));
  };
  dots.addEventListener("click", (e) => { const i = $$("button", dots).indexOf(e.target); if (i >= 0) go(i); });
  setInterval(() => go((qi + 1) % QUOTES.length), 6000);
})();

/* ------------------------------------------------------------
   CART
   ------------------------------------------------------------ */
let cart = JSON.parse(localStorage.getItem("aylar-cart-v2") || "[]");
const itemOf = (id) => (typeof id === "object" ? id : { id: byId(id).id, name: byId(id).name, price: byId(id).price, art: byId(id) });

function addToCart(idOrObj, fromEl, silent) {
  const it = itemOf(idOrObj);
  const line = cart.find((l) => l.id === it.id);
  if (line) line.qty++; else cart.push({ id: it.id, name: it.name, price: it.price, art: { name: it.art.name, img: it.art.img, pos: it.art.pos, shape: it.art.shape, shade: it.art.shade, color: it.art.color }, qty: 1 });
  save(); if (silent) return;
  flyTo(fromEl, it.art);
  toast(`«${it.name}» به سبد اضافه شد`);
}
function save() { localStorage.setItem("aylar-cart-v2", JSON.stringify(cart)); renderCart(); }
function renderCart() {
  const count = cart.reduce((a, l) => a + l.qty, 0);
  $("#cartCount").textContent = fa(count);
  $("#cartTotal").textContent = toman(cart.reduce((a, l) => a + l.qty * l.price, 0));
  $("#cartItems").innerHTML = cart.length ? cart.map((l) => `
    <div class="c-item">
      <div class="thumb">${l.art ? art(l.art) : ""}</div>
      <div><h5>${l.name}</h5><div class="pr">${toman(l.price)}</div></div>
      <div class="qty"><button data-q="${l.id}" data-d="1" aria-label="بیشتر">+</button><span>${fa(l.qty)}</span><button data-q="${l.id}" data-d="-1" aria-label="کمتر">−</button></div>
    </div>`).join("")
    : `<div class="empty"><svg viewBox="0 0 24 24"><path d="M6 7h12l-1 13H7L6 7z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M9 7a3 3 0 0 1 6 0" fill="none" stroke="currentColor" stroke-width="1.2"/></svg><p>سبد شما خالی است</p></div>`;
}
$("#cartItems").addEventListener("click", (e) => {
  const b = e.target.closest("[data-q]"); if (!b) return;
  const l = cart.find((x) => String(x.id) === b.dataset.q);
  l.qty += +b.dataset.d; if (l.qty <= 0) cart = cart.filter((x) => x !== l);
  save();
});
function flyTo(fromEl, item) {
  const btn = $("#cartBtn");
  const bump = () => { btn.classList.remove("bump"); btn.offsetWidth; btn.classList.add("bump"); };
  if (!fromEl || reduceMotion) return bump();
  const a = fromEl.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const f = document.createElement("div");
  f.className = "fly"; f.innerHTML = art(item);
  f.style.left = a.left + a.width / 2 - 45 + "px"; f.style.top = a.top + a.height / 2 - 45 + "px";
  document.body.append(f);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  f.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 120}px) scale(.8) rotate(-20deg)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.15) rotate(-40deg)`, opacity: 0.2 },
  ], { duration: 900, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = () => { f.remove(); bump(); };
}
const openCart = (v) => { document.body.classList.toggle("cart-open", v); $("#drawer").setAttribute("aria-hidden", !v); };
$("#cartBtn").addEventListener("click", () => openCart(true));
$("#closeCart").addEventListener("click", () => openCart(false));
$("#scrim").addEventListener("click", () => openCart(false));
addEventListener("keydown", (e) => e.key === "Escape" && openCart(false));
$("#checkout").addEventListener("click", () => toast(cart.length ? "انتقال به درگاه پرداخت (نسخه نمایشی)" : "سبد شما خالی است"));
renderCart();

let toastTimer;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

/* ------------------------------------------------------------
   CHROME: nav, menu, reveal, cursor glow
   ------------------------------------------------------------ */
addEventListener("scroll", () => $("#nav").classList.toggle("scrolled", scrollY > 40), { passive: true });
$("#menuBtn").addEventListener("click", () => document.body.classList.toggle("menu-open"));
$$(".links a").forEach((a) => a.addEventListener("click", () => document.body.classList.remove("menu-open")));

const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: 0.12 });
$$(".reveal").forEach((el) => io.observe(el));

const glow = $(".cursor-glow");
addEventListener("pointermove", (e) => { glow.style.left = e.clientX + "px"; glow.style.top = e.clientY + "px"; }, { passive: true });
