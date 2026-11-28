/*
 * npm run backup:db — one consistent snapshot of the shop database plus every
 * admin-uploaded image, written to a second location with a fixed retention.
 *
 * The database is copied with `VACUUM INTO`, so the shop keeps serving while the
 * copy is made and the copy is never a half-written file; uploads are mirrored
 * file by file (new or changed only) because the database stores just their
 * /media/… references. Each snapshot is reopened and checked (integrity_check +
 * row count of every table) before it gets its final name, so a broken backup
 * never looks like a good one.
 *
 *   SHOP_BACKUP_DIR   where to write      (env or web/.env.local; default is the
 *                                         dev fallback ../summerskin-db-backups)
 *   SHOP_BACKUP_KEEP  snapshots to keep   (default 14)
 *   DATABASE_PATH     database to read    (default ./data/shop.db, same as the app)
 *   UPLOAD_DIR        images to mirror    (default ./data/uploads, same as the app)
 *
 * Exit code 0 means "a verified database snapshot and a complete image mirror
 * exist"; anything else is a failure, so Task Scheduler records the run as
 * failed. Every run appends one line to <backup dir>/backup.log, plus a WARN
 * line while the backup folder shares a physical disk with the database.
 */
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, renameSync, rmSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { BACKUP_DIR, DB_FILE, KEEP, UPLOAD_DIR, kib, log, mirrorUploads, snapshots, sqlPath, stamp, verify, warnSameDisk } from "./backup-shared.mjs";

/** Keep the newest KEEP. Best-effort: a file held by a scanner or download is
    retried next run instead of failing the backup that just succeeded. */
function prune() {
  for (const name of snapshots().slice(KEEP)) {
    try {
      unlinkSync(join(BACKUP_DIR, name));
    } catch (e) {
      log(`WARN could not prune ${name} (${e.code || e.message}); retried next run`);
    }
  }
}

try {
  if (!existsSync(DB_FILE)) throw new Error(`database not found: ${DB_FILE}`);
  mkdirSync(BACKUP_DIR, { recursive: true });

  // never overwrite an existing snapshot: step the timestamp forward until free
  const taken = new Set(snapshots());
  let at = new Date();
  while (taken.has(`shop-${stamp(at)}.db`)) at = new Date(at.getTime() + 1000);
  const name = `shop-${stamp(at)}.db`;
  const final = join(BACKUP_DIR, name);
  const part = `${final}.part`; // not matched by SNAPSHOT_RE, so a crash leaves no half snapshot behind

  const db = new DatabaseSync(DB_FILE, { readOnly: true });
  try {
    db.exec(`VACUUM INTO ${sqlPath(part)}`);
  } finally {
    db.close();
  }

  let detail;
  try {
    detail = verify(part);
  } catch (e) {
    rmSync(part, { force: true });
    throw new Error(`snapshot failed verification: ${e.message}`);
  }

  renameSync(part, final);
  const size = kib(statSync(final).size);

  const up = mirrorUploads(UPLOAD_DIR, join(BACKUP_DIR, "uploads"));
  const uploads = up.missing
    ? "uploads=none yet"
    : `uploads=${up.files}/${kib(up.bytes)} new=${up.added} updated=${up.updated}`;

  log(`OK ${name} ${size} ${detail} ${uploads} keep=${KEEP} dir=${BACKUP_DIR}`);
  warnSameDisk(DB_FILE, BACKUP_DIR);
  prune();
} catch (e) {
  log(`FAILED ${e.message}`);
  process.exitCode = 1;
}
