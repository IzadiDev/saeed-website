import "server-only";
import { closeSync, openSync, readSync } from "node:fs";
import { join, resolve } from "node:path";

/* Product photos are stored without their pixel size, so an <img> gets no
   width/height and the browser has to wait for the bytes before it knows how
   tall the photo is — the card, the cart row and the product page all jump when
   it lands. The files are on this machine, so read the first header bytes once,
   parse the real size, and remember it. Unrecognised files return null and the
   <img> simply behaves as it did before. */

const UPLOAD_DIR = resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./data/uploads");
const PUBLIC_DIR = resolve(/*turbopackIgnore: true*/ "public");

export type ImageSize = { w: number; h: number };

const cache = new Map<string, ImageSize | null>();

export function imageSize(url: string | null | undefined): ImageSize | null {
  if (!url || !url.startsWith("/") || url.includes("..")) return null;
  const hit = cache.get(url);
  if (hit !== undefined) return hit;
  const size = read(url);
  cache.set(url, size);
  return size;
}

function read(url: string): ImageSize | null {
  const path = url.startsWith("/media/")
    ? join(UPLOAD_DIR, url.slice("/media/".length))
    : join(PUBLIC_DIR, url.replace(/^\/+/, ""));
  try {
    const fd = openSync(path, "r");
    try {
      const head = Buffer.alloc(512);
      const n = readSync(fd, head, 0, head.length, 0);
      return parse(head.subarray(0, n));
    } finally {
      closeSync(fd);
    }
  } catch {
    return null;
  }
}

/** Width and height straight out of a WebP, PNG or JPEG header. */
export function parse(head: Buffer): ImageSize | null {
  // WebP: RIFF container whose first chunk is VP8X (extended), VP8L (lossless) or VP8 (lossy)
  if (head.length >= 30 && head.subarray(0, 4).toString("latin1") === "RIFF" && head.subarray(8, 12).toString("latin1") === "WEBP") {
    const kind = head.subarray(12, 16).toString("latin1");
    if (kind === "VP8X") return { w: 1 + head.readUIntLE(24, 3), h: 1 + head.readUIntLE(27, 3) };
    if (kind === "VP8L") {
      const bits = head.readUInt32LE(21);
      return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >>> 14) & 0x3fff) };
    }
    if (kind === "VP8 ") {
      const w = head.readUInt16LE(26) & 0x3fff, h = head.readUInt16LE(28) & 0x3fff;
      return w && h ? { w, h } : null;
    }
  }
  // PNG: the IHDR chunk always comes first
  if (head.length >= 24 && head.readUInt32BE(0) === 0x89504e47) return { w: head.readUInt32BE(16), h: head.readUInt32BE(20) };
  // JPEG: walk the markers to the first start-of-frame, which holds the size
  if (head.length > 4 && head[0] === 0xff && head[1] === 0xd8) {
    let i = 2;
    while (i + 9 < head.length) {
      if (head[i] !== 0xff) { i++; continue; }
      const marker = head[i + 1];
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { i += 2; continue; }
      const len = head.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)
        return { w: head.readUInt16BE(i + 7), h: head.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}
