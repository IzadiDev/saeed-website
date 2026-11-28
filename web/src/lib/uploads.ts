import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";

const UPLOAD_DIR = resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./data/uploads");
const MAGIC: ((b: Buffer) => boolean)[] = [
  (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
  (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
];

/** Checks the real file signature, re-encodes to WebP (max 1200px) and stores it. Returns "/media/…" or an error. */
export async function saveImageBuffer(buf: Buffer, prefix: string, size = 1200): Promise<{ url?: string; error?: string }> {
  if (buf.length > 8 * 1024 * 1024) return { error: "حجم تصویر حداکثر ۸ مگابایت" };
  if (!MAGIC.some((ok) => ok(buf))) return { error: "فرمت تصویر باید WebP، JPG یا PNG باشد" };
  let image: Buffer;
  try {
    image = await sharp(buf, { limitInputPixels: 25_000_000 }).rotate()
      .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 75, effort: 4 }).toBuffer();
  } catch {
    return { error: "تصویر قابل پردازش نیست" };
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${prefix}-${randomBytes(6).toString("hex")}.webp`;
  await writeFile(join(/*turbopackIgnore: true*/ UPLOAD_DIR, name), image);
  return { url: `/media/${name}` };
}

export async function saveUploadFile(file: FormDataEntryValue | null, prefix: string): Promise<{ url?: string; error?: string }> {
  if (!(file instanceof File) || file.size === 0) return {};
  if (file.size > 5 * 1024 * 1024) return { error: "حجم تصویر حداکثر ۵ مگابایت" };
  return saveImageBuffer(Buffer.from(await file.arrayBuffer()), prefix);
}
