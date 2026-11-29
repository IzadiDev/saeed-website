import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Liveness for an uptime monitor: the process is up and the database it serves
 * from can answer. Deliberately anonymous — a boolean and nothing else, no
 * counts, versions or paths — and 503 as soon as the database cannot be read,
 * which is the failure that actually takes the shop down.
 */
export async function GET() {
  let ok = true;
  try {
    // Counts the schema pages, so a truncated file fails here as well as a locked one.
    db().prepare("SELECT count(*) AS n FROM sqlite_master").get();
  } catch {
    ok = false;
  }
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
