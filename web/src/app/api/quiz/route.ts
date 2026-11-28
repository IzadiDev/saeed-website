import { getSetting, setSetting } from "@/lib/db";
import { QUESTIONS, scoreQuiz, type Answers } from "@/lib/quiz";

export const dynamic = "force-dynamic";

export type QuizStats = { total: number; concerns: Record<string, number>; answers: Record<string, Record<string, number>> };

/** Anonymous tally of quiz results (what customers struggle with) for the admin dashboard. */
export async function POST(req: Request) {
  let b: { answers?: Answers };
  try { b = await req.json(); } catch { return new Response(null, { status: 400 }); }
  if (!b || typeof b !== "object") return new Response(null, { status: 400 });
  const a: Answers = {};
  for (const q of QUESTIONS) { const v = b.answers?.[q.id]; if (typeof v === "string" && q.options.some((o) => o.id === v)) a[q.id] = v; }
  if (!a.focus) return new Response(null, { status: 400 });
  const s = getSetting<QuizStats>("quiz_stats", { total: 0, concerns: {}, answers: {} });
  s.total++;
  for (const c of scoreQuiz(a).concerns) s.concerns[c] = (s.concerns[c] ?? 0) + 1;
  for (const [k, v] of Object.entries(a)) { s.answers[k] ??= {}; s.answers[k][v] = (s.answers[k][v] ?? 0) + 1; }
  setSetting("quiz_stats", s);
  return new Response(null, { status: 204 });
}
