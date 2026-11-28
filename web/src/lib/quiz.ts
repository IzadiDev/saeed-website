/* Hair & skin quiz: a few questions → one or two routines from CONCERNS
   (the same routines as the «آزمایشگاه راز» section, so product choices stay
   editable in one place). Pure functions: used by the page and the API. */

export type Focus = "hair" | "skin" | "both";
export interface Option { id: string; label: string; hint?: string; icon: string }
export interface Question { id: string; title: string; sub?: string; options: Option[]; when?: (a: Answers) => boolean }
export type Answers = Record<string, string>;

const hairQ = (a: Answers) => a.focus !== "skin";
const skinQ = (a: Answers) => a.focus !== "hair";

export const QUESTIONS: Question[] = [
  { id: "focus", title: "امروز برای چه چیزی آمده‌اید؟", sub: "بر اساس انتخاب شما، سوال‌های بعدی تغییر می‌کند.", options: [
    { id: "hair", label: "پوست سر و مو", icon: "〰" },
    { id: "skin", label: "پوست صورت", icon: "◐" },
    { id: "both", label: "هر دو", icon: "✦" },
  ] },
  { id: "loss", title: "ریزش موی شما چقدر است؟", when: hairQ, options: [
    { id: "low", label: "کم", hint: "چند تار هنگام شانه کردن", icon: "·" },
    { id: "mid", label: "متوسط", hint: "روی بالش و کف حمام دیده می‌شود", icon: "∴" },
    { id: "high", label: "زیاد", hint: "کم‌پشتی محسوس شده است", icon: "⁂" },
  ] },
  { id: "scalp", title: "پوست سرتان معمولاً چطور است؟", when: hairQ, options: [
    { id: "oily", label: "چرب", hint: "یک روز بعد از شستشو چرب می‌شود", icon: "◍" },
    { id: "dry", label: "خشک", hint: "خارش یا پوسته‌پوسته شدن", icon: "◌" },
    { id: "normal", label: "معمولی", icon: "○" },
  ] },
  { id: "hairGoal", title: "مهم‌ترین هدف شما برای مو؟", when: hairQ, options: [
    { id: "stop", label: "کاهش ریزش", icon: "⬇" },
    { id: "regrow", label: "رویش مجدد و پرپشتی", icon: "⬆" },
    { id: "shine", label: "استحکام و درخشش", icon: "✧" },
  ] },
  { id: "skinType", title: "نوع پوست صورت شما؟", when: skinQ, options: [
    { id: "oily", label: "چرب", hint: "براق، منافذ باز", icon: "◍" },
    { id: "dry", label: "خشک", hint: "کشیده، گاهی پوسته‌پوسته", icon: "◌" },
    { id: "combo", label: "مختلط", hint: "پیشانی و بینی چرب، گونه‌ها خشک", icon: "◑" },
    { id: "normal", label: "معمولی", icon: "○" },
  ] },
  { id: "skinConcern", title: "بیشتر از چه چیزی ناراحتید؟", when: skinQ, options: [
    { id: "acne", label: "جوش و جای جوش", icon: "✧" },
    { id: "dull", label: "کدری و لک", icon: "◐" },
    { id: "wrinkle", label: "خطوط ریز و چین‌وچروک", icon: "≈" },
    { id: "dry", label: "خشکی و بی‌حالی", icon: "◇" },
  ] },
  { id: "age", title: "سن شما در کدام بازه است؟", options: [
    { id: "u25", label: "زیر ۲۵", icon: "①" },
    { id: "25-40", label: "۲۵ تا ۴۰", icon: "②" },
    { id: "40p", label: "بالای ۴۰", icon: "③" },
  ] },
  { id: "plan", title: "چه برنامه‌ای را ترجیح می‌دهید؟", options: [
    { id: "lite", label: "ساده و اقتصادی", hint: "۲ محصول اصلی", icon: "◇" },
    { id: "full", label: "کامل", hint: "همه‌ی مراحل برای بهترین نتیجه", icon: "◆" },
  ] },
];

export const visibleQuestions = (a: Answers) => QUESTIONS.filter((q) => !q.when || q.when(a));

export interface QuizResult {
  /** CONCERNS keys, most important first */
  concerns: string[];
  lite: boolean;
  tips: string[];
  /** strong hair loss → suggest seeing a doctor too */
  doctor: boolean;
}

/** Answers → which routines to show. */
export function scoreQuiz(a: Answers): QuizResult {
  const concerns: string[] = [];
  const tips: string[] = [];
  if (a.focus !== "skin") {
    concerns.push("hair");
    if (a.scalp === "oily") tips.push("پوست سر چرب: یک روز در میان با آب ولرم (نه داغ) بشویید و شامپو را فقط روی پوست سر ماساژ دهید.");
    if (a.scalp === "dry") tips.push("پوست سر خشک: دفعات شستشو را کم کنید و از سشوار داغ دوری کنید.");
    if (a.hairGoal === "regrow") tips.push("رویش مجدد زمان می‌برد؛ دست‌کم ۳ ماه مصرف منظم لازم است تا نتیجه دیده شود.");
    if (a.hairGoal === "shine") tips.push("برای درخشش، ماهی یک‌بار موخوره‌ها را کوتاه کنید و موی خیس را محکم حوله نکشید.");
  }
  if (a.focus !== "hair") {
    // the stated concern first; then what the skin type and age suggest
    const map: Record<string, string> = { acne: "acne", dull: "dull", wrinkle: "wrinkle", dry: "dry" };
    let skin = map[a.skinConcern] ?? "dull";
    if (!a.skinConcern) skin = a.skinType === "dry" ? "dry" : a.skinType === "oily" ? "acne" : a.age === "40p" ? "wrinkle" : "dull";
    concerns.push(skin);
    if (a.skinType === "oily" || a.skinType === "combo") tips.push("پوست چرب هم به آبرسان نیاز دارد؛ شستشوی بیش از حد چربی را بیشتر می‌کند.");
    if (a.skinType === "dry") tips.push("بعد از شستشو، تا پوست هنوز کمی مرطوب است کرم بزنید تا رطوبت حبس شود.");
    if (skin === "acne") tips.push("جوش‌ها را دستکاری نکنید؛ جای جوش بیشتر از خود جوش می‌ماند.");
    tips.push("ضدآفتاب هر روز صبح، حتی در خانه، مؤثرترین قدم ضدلک و ضدچروک است.");
    if (a.age === "40p" && skin !== "wrinkle") tips.push("بعد از ۴۰ سالگی، یک محصول ضدچروک شبانه را هم به روتین اضافه کنید.");
  }
  return { concerns, lite: a.plan === "lite", tips: tips.slice(0, 4), doctor: a.loss === "high" };
}
