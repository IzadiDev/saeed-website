import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

/* Serves images uploaded from the admin panel (stored in data/uploads, since
   files added to /public after build are not served by `next start`). */
const DIR = resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./data/uploads");
const TYPES: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", avif: "image/avif" };

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const m = /^[a-z0-9-]+\.(webp|jpe?g|png|avif)$/.exec(file);
  if (!m) return new Response("not found", { status: 404 });
  try {
    const buf = await readFile(join(/*turbopackIgnore: true*/ DIR, file));
    return new Response(buf, { headers: { "Content-Type": TYPES[m[1]], "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("not found", { status: 404 });
  }
}
