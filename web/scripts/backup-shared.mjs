/*
 * Shared by scripts/backup-db.mjs and scripts/restore-db.mjs.
 *
 * Paths are machine configuration, not code: a real environment variable wins,
 * then web/.env.local (SHOP_BACKUP_DIR / SHOP_BACKUP_KEEP / DATABASE_PATH /
 * UPLOAD_DIR), then the development fallback next to the app — which sits on the
 * same disk as the database, so it only protects against mistakes.
 */
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, utimesSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const APP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** KEY=VALUE pairs from web/.env.local. Never overrides the real environment. */
function envLocal() {
  const out = {};
  const file = join(APP_DIR, ".env.local");
  if (!existsSync(file)) return out;
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (value.length > 1 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const file = envLocal();
export const setting = (name, fallback) => process.env[name] || file[name] || fallback;

export const DB_FILE = resolve(APP_DIR, setting("DATABASE_PATH", "./data/shop.db"));
export const UPLOAD_DIR = resolve(APP_DIR, setting("UPLOAD_DIR", "./data/uploads"));
export const BACKUP_DIR = resolve(APP_DIR, setting("SHOP_BACKUP_DIR", "../summerskin-db-backups"));
export const KEEP = Math.max(1, Math.floor(Number(setting("SHOP_BACKUP_KEEP", "14")) || 14));

/** shop-YYYYMMDD-HHMMSS.db — the only names retention ever prunes. */
export const SNAPSHOT_RE = /^shop-\d{8}-\d{6}\.db$/;

const pad = (n) => String(n).padStart(2, "0");
export const stamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
/** A Windows path as a SQLite string literal (VACUUM INTO takes one). */
export const sqlPath = (p) => `'${p.replace(/\\/g, "/").replace(/'/g, "''")}'`;
export const kib = (bytes) => `${Math.round(bytes / 1024)} KiB`;

/** One line per run in <backup dir>/backup.log; console output is the same line. */
export function log(line) {
  const at = new Date().toISOString();
  try {
    mkdirSync(BACKUP_DIR, { recursive: true });
    appendFileSync(join(BACKUP_DIR, "backup.log"), `${at} ${line}\n`);
  } catch {
    /* logging must never hide the real error */
  }
  console.log(`${at} ${line}`);
}

/** Existing snapshots, newest first. */
export function snapshots() {
  try {
    return readdirSync(BACKUP_DIR).filter((f) => SNAPSHOT_RE.test(f)).sort().reverse();
  } catch {
    return []; // no backups yet
  }
}

/** Reopen a file and prove it is a readable database. Returns "table=rows …". */
export function verify(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const check = db.prepare("PRAGMA integrity_check").get();
    if (!check || check.integrity_check !== "ok") throw new Error(`integrity_check: ${JSON.stringify(check)}`);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r) => r.name);
    if (!tables.length) throw new Error("no tables");
    return tables.map((t) => `${t}=${db.prepare(`SELECT count(*) AS n FROM "${t.replace(/"/g, '""')}"`).get().n}`).join(" ");
  } finally {
    db.close();
  }
}

/**
 * Which physical disk a path sits on. Volumes are not the answer: C: and F: here
 * are two partitions of one NVMe (disk 0), so a backup that only moved to the
 * other letter still dies with the drive. Returns null when it cannot tell.
 */
function diskOf(path) {
  if (process.platform === "win32") {
    const literal = path.replace(/'/g, "''");
    const script =
      "$ErrorActionPreference='Stop'; " +
      `$root=[System.IO.Path]::GetPathRoot([System.IO.Path]::GetFullPath('${literal}')); ` +
      "$letter=$root.Substring(0,1); " +
      "$d=(Get-Partition -DriveLetter $letter | Get-Disk); " +
      '"$($d.Number)|$($d.FriendlyName)"';
    const out = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
      encoding: "utf8",
      timeout: 15_000,
      windowsHide: true,
    }).trim();
    const [number, name] = out.split("|");
    return number ? { id: `disk ${number}`, name: name || "" } : null;
  }
  // everywhere else a device id from stat() is the closest cheap equivalent
  return { id: `device ${statSync(path).dev}`, name: "" };
}

/**
 * Warn — never fail — when the backup copy shares a physical disk with the data.
 * The warning goes through log(), so it lands in backup.log; any problem is
 * swallowed so a nightly backup is never lost to a diagnostic.
 */
export function warnSameDisk(dataPath, backupPath) {
  try {
    const data = diskOf(dataPath);
    const copy = diskOf(backupPath);
    if (!data || !copy || data.id !== copy.id) return;
    const where = data.name ? `${data.id} (${data.name})` : data.id;
    log(`WARN backup folder is on the same physical disk as the data — both on ${where}. A drive failure loses both; point SHOP_BACKUP_DIR at another disk, a NAS mount or a synced cloud folder.`);
  } catch {
    /* cannot tell: say nothing rather than guess */
  }
}

/**
 * Copy data/uploads the way the shop never notices: only new or changed files
 * (size, or a newer mtime) are copied and the source timestamps are kept, so the
 * next night knows what it already has. Nothing is ever deleted here — an image
 * that left the live folder is still there for a restore of an older database.
 * A missing source folder is not an error (nothing uploaded yet).
 */
export function mirrorUploads(from, to) {
  mkdirSync(to, { recursive: true });
  let names;
  try {
    names = readdirSync(from);
  } catch {
    return { missing: true, files: 0, bytes: 0, added: 0, updated: 0 };
  }
  let files = 0;
  let bytes = 0;
  let added = 0;
  let updated = 0;
  for (const name of names) {
    const src = join(from, name);
    let st;
    try {
      st = statSync(src);
    } catch {
      continue; // vanished mid-run
    }
    if (!st.isFile()) continue;
    files++;
    bytes += st.size;
    const dest = join(to, name);
    let copied = false;
    try {
      const dst = statSync(dest);
      copied = dst.size === st.size && dst.mtimeMs >= st.mtimeMs - 2000;
    } catch {
      copied = false; // not there yet
    }
    if (copied) continue;
    const existed = existsSync(dest);
    copyFileSync(src, dest);
    try {
      utimesSync(dest, st.atime, st.mtime);
    } catch {
      /* some filesystems refuse; the size check still catches changes */
    }
    if (existed) updated++;
    else added++;
  }
  return { missing: false, files, bytes, added, updated };
}
