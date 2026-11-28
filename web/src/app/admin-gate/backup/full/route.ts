import { NextResponse } from "next/server";
import { isAuthed, viaGate } from "@/lib/admin/auth";
import { bundleStream, createBundle } from "@/lib/backup";

export const dynamic = "force-dynamic";

/*
 * GET /<ADMIN_PATH>/backup/full → one .tar.gz with a fresh database snapshot
 * plus data/uploads (admin-uploaded images, which the database only references
 * by URL). Built in the system temp folder and deleted as soon as the download
 * finishes, so nothing is retained on the server.
 *
 * Gate + session are re-checked here because route handlers do not run the
 * admin layout, and the proxy 404s direct hits to /admin-gate/….
 */
export async function GET() {
  if (!(await viaGate()) || !(await isAuthed())) return new NextResponse("Not Found", { status: 404 });

  let bundle;
  try {
    bundle = await createBundle();
  } catch (e) {
    console.error("[backup] bundle failed:", e);
    return new NextResponse("Backup failed", { status: 500 });
  }

  return new NextResponse(bundleStream(bundle), {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="${bundle.filename}"`,
      "Content-Length": String(bundle.size),
      "Cache-Control": "no-store",
    },
  });
}
