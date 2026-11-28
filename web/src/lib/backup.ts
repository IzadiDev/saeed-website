import "server-only";
import { DatabaseSync } from "node:sqlite";
import { createReadStream, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, unlinkSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { writeTarGz } from "./tar";

/*
 * Database snapshots, created from Admin → داشبورد.
 *
 * `VACUUM INTO` writes a consistent copy while the shop keeps serving (it reads
 * through WAL, so no downtime and no half-written file). Snapshots live next to
 * the database in ./backups and only the newest KEEP are kept.
 */

const DB_FILE = resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH || "./data/shop.db");
const DIR = join(dirname(DB_FILE), "backups");
const UPLOAD_DIR = resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./data/uploads");
export const KEEP = 7;

/** shop-YYYYMMDD-HHMMSS.db — the only names we will ever read back. */
export const SNAPSHOT_RE = /^shop-\d{8}-\d{6}\.db$/;

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

/** A path as a SQLite string literal (VACUUM INTO takes one). */
const sqlPath = (p: string) => `'${p.replace(/\\/g, "/").replace(/'/g, "''")}'`;

export interface Snapshot { name: string; size: number; createdAt: string }

function safeNames(): string[] {
  try {
    return readdirSync(DIR).filter((f) => SNAPSHOT_RE.test(f)).sort().reverse(); // newest first
  } catch {
    return []; // no backups yet
  }
}

/** Newest first; a file pruned by a concurrent request is simply skipped. */
export function listSnapshots(): Snapshot[] {
  const out: Snapshot[] = [];
  for (const name of safeNames()) {
    try {
      const st = statSync(join(DIR, name));
      out.push({ name, size: st.size, createdAt: st.mtime.toISOString() });
    } catch { /* vanished between readdir and stat */ }
  }
  return out;
}

/** Retention is best-effort: a snapshot that is being downloaded (or held by an
    antivirus scanner on Windows) may not be unlinkable right now, and that must
    never fail the new backup. It is retried on the next snapshot. */
function prune(): void {
  for (const old of safeNames().slice(KEEP)) {
    try { unlinkSync(join(DIR, old)); } catch { /* locked or already gone */ }
  }
}

/** Take a snapshot now, then delete everything beyond the newest KEEP. Returns the new file. */
export function createSnapshot(): Snapshot {
  mkdirSync(DIR, { recursive: true });
  // two clicks within the same second must not overwrite each other, and every
  // name has to keep matching SNAPSHOT_RE, so step the timestamp forward instead
  const taken = new Set(safeNames());
  let at = new Date();
  while (taken.has(`shop-${stamp(at)}.db`)) at = new Date(at.getTime() + 1000);
  const name = `shop-${stamp(at)}.db`;
  const target = join(DIR, name);
  const db = new DatabaseSync(DB_FILE, { readOnly: true });
  try {
    db.exec(`VACUUM INTO ${sqlPath(target)}`);
  } finally {
    db.close();
  }
  prune();
  const st = statSync(target);
  return { name, size: st.size, createdAt: st.mtime.toISOString() };
}

/* ── full bundle: fresh snapshot + uploaded images, streamed from temp ─────── */

export interface UploadFile { name: string; size: number; mtime: Date }

/** Images uploaded from the admin panel. The database stores only their /media/… URLs. */
export function listUploads(): UploadFile[] {
  const out: UploadFile[] = [];
  let names: string[];
  try {
    names = readdirSync(UPLOAD_DIR);
  } catch {
    return out; // nothing uploaded yet
  }
  for (const name of names) {
    try {
      const st = statSync(join(UPLOAD_DIR, name));
      if (st.isFile()) out.push({ name, size: st.size, mtime: st.mtime });
    } catch { /* vanished */ }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export interface Bundle { path: string; filename: string; size: number }

const RESTORE_NOTE = `پشتیبان کامل سامر اسکین

محتوای این فایل:
  shop.db    دیتابیس (سفارش‌ها، محصولات، مشتریان، تخفیف‌ها، تنظیمات)
  uploads/   تصاویری که از پنل مدیریت آپلود شده‌اند

بازگردانی:
  1) سرویس را متوقف کنید.
  2) shop.db را روی data/shop.db کپی کنید و shop.db-wal و shop.db-shm را پاک کنید.
  3) محتوای uploads/ را در data/uploads قرار دهید.
  4) سرویس را دوباره اجرا کنید.

این فایل روی سرور نگه داشته نمی‌شود؛ نسخه‌ای از آن را جای امنی نگه دارید.
`;

/**
 * One .tar.gz holding a fresh snapshot plus data/uploads, built in the system
 * temp folder so nothing extra is retained next to the database.
 */
export async function createBundle(): Promise<Bundle> {
  const dir = mkdtempSync(join(tmpdir(), "summerskin-backup-"));
  const target = join(dir, "bundle.tar.gz");
  try {
    const dbCopy = join(dir, "shop.db");
    const db = new DatabaseSync(DB_FILE, { readOnly: true });
    try {
      db.exec(`VACUUM INTO ${sqlPath(dbCopy)}`);
    } finally {
      db.close();
    }
    const uploads = listUploads();
    await writeTarGz(target, [
      { name: "README.txt", data: Buffer.from(RESTORE_NOTE, "utf8") },
      { name: "shop.db", path: dbCopy },
      ...uploads.map((u) => ({ name: `uploads/${u.name}`, path: join(UPLOAD_DIR, u.name), mtime: u.mtime })),
    ]);
    return { path: target, filename: `summerskin-backup-${stamp(new Date())}.tar.gz`, size: statSync(target).size };
  } catch (e) {
    rmSync(dir, { recursive: true, force: true });
    throw e;
  }
}

/** Streams a bundle and removes its temp folder the moment the download ends or is cancelled. */
export function bundleStream(bundle: Bundle): ReadableStream<Uint8Array> {
  const dir = dirname(bundle.path);
  async function* chunks(): AsyncGenerator<Buffer> {
    try {
      for await (const chunk of createReadStream(bundle.path)) yield chunk as Buffer;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return Readable.toWeb(Readable.from(chunks())) as ReadableStream<Uint8Array>;
}

/** File contents for download; rejects anything that is not one of our snapshot names. */
export async function readSnapshot(name: string): Promise<ArrayBuffer> {
  if (!SNAPSHOT_RE.test(name)) throw new Error("invalid snapshot name");
  const target = join(DIR, name);
  if (dirname(target) !== DIR) throw new Error("invalid snapshot path");
  const buf = await readFile(target);
  // a plain ArrayBuffer (not a pooled Buffer view) so it can be used as a response body
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}
