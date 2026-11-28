import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Liveness for an uptime monitor: the process is up and the database it serves
 * from can answer. Deliberately anonymous — a boolean and nothing else, no
 * counts, versions or paths — and 503 as soon as the database cannot be read,
 * which is the failure that actually takes the shop down.
 */
export async function GET() {
  try {
    db().prepare("SELECT count(*) AS n FROM sqlite_master").get();
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
  return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
