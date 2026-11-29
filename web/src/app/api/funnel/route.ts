import { cookies, headers } from "next/headers";
import { isRecordedStep, isVisitorId, recordFunnel, VISITOR_COOKIE } from "@/lib/funnel";
import { ipFrom } from "@/lib/ip";

/* The browser tells us it opened a page or added something to the cart.
   Fire-and-forget: every answer is tiny, and nothing here may break a page. */

export const dynamic = "force-dynamic";

const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview|archiver|curl|wget|python-requests/i;

const hits = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now(), list = (hits.get(ip) ?? []).filter((t) => t > now - 60_000);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) for (const k of hits.keys()) { hits.delete(k); if (hits.size < 4000) break; }
  return list.length > 120;
}

const empty = (status = 204) => new Response(null, { status });

export async function POST(req: Request) {
  const h = await headers();
  if (BOTS.test(h.get("user-agent") ?? "")) return empty(); // a crawler is not a shopper
  if (tooMany(ipFrom(h))) return empty(429);

  let body: { step?: unknown; subject?: unknown };
  try { body = await req.json(); } catch { body = {}; }
  if (!isRecordedStep(body?.step)) return Response.json({ error: "مرحله نامعتبر است" }, { status: 400 });

  // no cookie (scripts blocked, or a page opened outside the shop): nothing to attribute it to
  const visitor = (await cookies()).get(VISITOR_COOKIE)?.value;
  if (!isVisitorId(visitor)) return empty();

  const subject = typeof body.subject === "string" && /^[A-Za-z0-9_-]{1,24}$/.test(body.subject) ? body.subject : null;
  try {
    recordFunnel(body.step, visitor, subject);
  } catch {
    /* analytics must never surface as a broken shop */
  }
  return empty();
}
