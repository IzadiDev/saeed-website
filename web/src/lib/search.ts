/* Shop search — pure functions, used in the browser (instant results) and on
   the server (/search page). Handles the things Persian shoppers actually type:
   Arabic ي/ك, half-spaces, Persian/Arabic digits, English product words
   ("moringa", "vitamin c"), common synonyms and one-letter typos. */

const AR_FA: Record<string, string> = { "ي": "ی", "ى": "ی", "ئ": "ی", "ك": "ک", "ة": "ه", "أ": "ا", "إ": "ا", "آ": "ا", "ؤ": "و" };

export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[يىئكةأإآؤ]/g, (c) => AR_FA[c] ?? c)
    .replace(/[ً-ٰٟ]/g, "")            // harakat
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[‌‏‎\-_/()،,.«»"'+:؛!?؟]/g, " ") // half-space, punctuation
    .replace(/\s+/g, " ")
    .trim();
}

/** Words that mean the same thing for our catalog (all normalised). Each group expands to all members. */
const SYNONYMS: string[][] = [
  ["مورینگا", "moringa"], ["خاویار", "caviar"], ["کلاژن", "collagen", "کلاژنی"],
  ["ویتامین c", "ویتامین سی", "vitamin c", "vitc", "ویتامینc"],
  ["شامپو", "shampoo"], ["تونیک", "tonic", "محلول"], ["سرم", "serum"], ["کرم", "cream"], ["صابون", "soap"],
  ["ریزش", "ضدریزش", "ضد ریزش", "کم پشتی", "طاسی", "hair loss"],
  ["رویش", "پرپشتی", "تقویت مو"],
  ["جوش", "اکنه", "آکنه", "acne", "ضدجوش", "منافذ", "چربی اضافه", "جوشی"], ["لک", "ضدلک", "تیرگی", "روشن کننده", "روشن سازی", "کدری"],
  ["چروک", "چین", "ضدچروک", "ضد چروک", "پیری", "wrinkle"],
  ["پنکک", "کامپکت", "پودر صورت"], ["زغال", "ذغال", "کربن", "charcoal"],
  ["جوانه گندم", "wheat germ", "ویتامین e"], ["مکمل", "مواد غذایی", "سلامت"],
  ["پکیج", "پک", "ست", "بسته", "pack"],
];
/** Filler words ignored when the query has other words ("ضد ریزش" → "ریزش"). */
const STOP = new Set(["ضد", "برای", "و", "با", "از", "مخصوص", "the", "for"]);
const SYN = new Map<string, string[]>();
for (const g of SYNONYMS) { const n = g.map(norm); for (const w of n) SYN.set(w, n); }

/** One-edit distance check (insert / delete / replace), for typo tolerance. */
function within1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export interface Doc { kind: "product" | "pack" | "post" | "category"; id: string; title: string; text: string; href: string; img?: string; price?: number; sub?: string; unavailable?: boolean }

/** Score one document for a query; 0 = no match. Every query word must match somewhere. */
export function score(doc: Doc, query: string): number {
  const q = norm(query);
  if (!q) return 0;
  const title = norm(doc.title), body = norm(`${doc.title} ${doc.text}`);
  const words = body.split(" ");
  // try multi-word synonyms first ("vitamin c" → "ویتامین c")
  let rest = q;
  let s = 0;
  for (const [w, g] of SYN) if (w.includes(" ") && rest.includes(w)) {
    if (g.some((x) => body.includes(x))) { s += title.includes(w) || g.some((x) => title.includes(x)) ? 6 : 3; rest = rest.replace(w, " "); }
  }
  const tokens = rest.split(" ").filter(Boolean);
  const kept = tokens.filter((t) => !STOP.has(t));
  for (const t of kept.length ? kept : tokens) {
    const alts = SYN.get(t) ?? [t];
    let best = 0;
    for (const a of alts) {
      if (title.includes(a)) best = Math.max(best, title.startsWith(a) ? 6 : 5);
      else if (body.includes(a)) best = Math.max(best, 3);
      else if (a.length >= 2 && words.some((w) => w.startsWith(a))) best = Math.max(best, 2);   // typing in progress
      else if (a.length >= 4 && words.some((w) => w.length >= 4 && within1(w, a))) best = Math.max(best, 1); // typo
    }
    if (!best) return 0;
    s += best;
  }
  if (title === q) s += 10;
  if (doc.unavailable) s -= 0.5;
  return s;
}

export function search(docs: Doc[], query: string, limit = 20): Doc[] {
  return docs.map((d) => [d, score(d, query)] as const).filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1] || (a[0].kind === "product" ? -1 : 1)).slice(0, limit).map(([d]) => d);
}

export const POPULAR = ["شامپو ضد ریزش", "مورینگا", "ضد جوش", "کلاژن", "ویتامین C", "پنکک", "پکیج"];
