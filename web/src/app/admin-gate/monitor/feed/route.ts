import { isAuthed } from "@/lib/admin/auth";
import { monitorSnapshot } from "../data";

export const dynamic = "force-dynamic";

/* Polled by the live monitor. Same gate + session checks as admin pages. */
export async function GET(req: Request) {
  if (!(await isAuthed())) return new Response("Not Found", { status: 404 });
  const after = Math.max(0, Number(new URL(req.url).searchParams.get("after")) || 0);
  return Response.json(monitorSnapshot(after), { headers: { "Cache-Control": "no-store" } });
}
