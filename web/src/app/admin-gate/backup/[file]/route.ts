import { NextResponse } from "next/server";
import { isAuthed, viaGate } from "@/lib/admin/auth";
import { createSnapshot, readSnapshot, SNAPSHOT_RE } from "@/lib/backup";

export const dynamic = "force-dynamic";

/*
 * GET /<ADMIN_PATH>/backup/new          → take a snapshot, then download it
 * GET /<ADMIN_PATH>/backup/shop-….db    → download an existing snapshot
 *
 * The proxy 404s direct hits to /admin-gate/…, and the gate + session are
 * re-checked here because route handlers do not run the admin layout.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  if (!(await viaGate()) || !(await isAuthed())) return new NextResponse("Not Found", { status: 404 });

  const { file } = await params;

  /* Creating can fail for real reasons (disk full, permissions); say so instead
     of pretending the route does not exist. */
  let name = file;
  if (file === "new") {
    try {
      name = createSnapshot().name;
    } catch (e) {
      console.error("[backup] snapshot failed:", e);
      return new NextResponse("Snapshot failed", { status: 500 });
    }
  }

  try {
    if (!SNAPSHOT_RE.test(name)) return new NextResponse("Not Found", { status: 404 });
    const body = await readSnapshot(name);
    return new NextResponse(body, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
