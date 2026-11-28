import "server-only";
import { createWriteStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";

/*
 * Minimal ustar + gzip writer. Node has no archiver built in and this is the
 * whole of the format we need: regular files, short names, no symlinks.
 */

const BLOCK = 512;

const octal = (n: number, width: number) => `${n.toString(8).padStart(width - 1, "0")}\0`;

function header(name: string, size: number, mtime: Date): Buffer {
  // every entry is shop.db, README.txt or uploads/<name>, all far below 100 bytes
  if (Buffer.byteLength(name) > 100) throw new Error(`tar: name too long: ${name}`);
  const h = Buffer.alloc(BLOCK);
  h.write(name, 0, 100, "utf8");
  h.write(octal(0o644, 8), 100, 8, "ascii"); // mode
  h.write(octal(0, 8), 108, 8, "ascii"); // uid
  h.write(octal(0, 8), 116, 8, "ascii"); // gid
  h.write(octal(size, 12), 124, 12, "ascii");
  h.write(octal(Math.floor(mtime.getTime() / 1000), 12), 136, 12, "ascii");
  h.write("        ", 148, 8, "ascii"); // checksum: spaces while summing
  h.write("0", 156, 1, "ascii"); // regular file
  h.write("ustar\0", 257, 6, "ascii");
  h.write("00", 263, 2, "ascii"); // version
  let sum = 0;
  for (const b of h) sum += b;
  h.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, 8, "ascii");
  return h;
}

export interface TarEntry {
  /** Path inside the archive. */
  name: string;
  /** File to read, or literal bytes. */
  path?: string;
  data?: Buffer;
  mtime?: Date;
}

async function* blocks(entries: TarEntry[]): AsyncGenerator<Buffer> {
  for (const e of entries) {
    const data = e.data ?? (await readFile(e.path!));
    const mtime = e.mtime ?? new Date();
    yield header(e.name, data.length, mtime);
    if (data.length) yield data;
    const pad = (BLOCK - (data.length % BLOCK)) % BLOCK;
    if (pad) yield Buffer.alloc(pad);
  }
  yield Buffer.alloc(BLOCK * 2); // end of archive
}

/** Writes entries as one gzip-compressed tar file at `dest`. */
export async function writeTarGz(dest: string, entries: TarEntry[]): Promise<void> {
  await pipeline(Readable.from(blocks(entries)), createGzip({ level: 6 }), createWriteStream(dest));
}
