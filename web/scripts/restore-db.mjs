/*
 * npm run restore:db -- <snapshot.db | --latest> [--uploads] [--yes]
 *
 * Puts a verified snapshot back in place. The current files are renamed (not
 * deleted) to shop.before-restore-<stamp>.db (+ -wal/-shm), which is a complete
 * rollback copy, and if the restored copy fails verification they are moved back.
 * --uploads does the same for data/uploads: the live folder is renamed to
 * data/uploads.before-restore-<stamp>/ before the mirrored images are copied in,
 * and an empty mirror is refused before anything is touched.
 *
 * Run it with the app stopped: a running Node process holds the old file handle
 * and would keep writing to a database nobody reads any more.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { APP_DIR, BACKUP_DIR, UPLOAD_DIR, kib, mirrorUploads, setting, snapshots, stamp, verify } from "./backup-shared.mjs";

function usage() {
  console.log(`usage: node scripts/restore-db.mjs <snapshot.db | --latest> [--uploads] [--yes]

  <snapshot.db>  a snapshot path, or a bare file name looked up in
                 ${BACKUP_DIR}
  --latest       use the newest snapshot there
  --uploads      also put the mirrored images back into ${UPLOAD_DIR}
                 (the live folder is renamed, not deleted)
  --yes          required: stop the app first`);
}

function fail(message) {
  console.error(`restore aborted: ${message}`);
  process.exit(1);
}

/* ── arguments ─────────────────────────────────────────────────────────────── */

let source;
let latest = false;
let uploads = false;
let yes = false;
for (const arg of process.argv.slice(2)) {
  if (arg === "--yes") yes = true;
  else if (arg === "--uploads") uploads = true;
  else if (arg === "--latest") latest = true;
  else if (arg === "--help") {
    usage();
    process.exit(0);
  } else if (arg.startsWith("-")) fail(`unknown option ${arg}`);
  else if (source) fail("give exactly one snapshot");
  else source = arg;
}

if (!source && !latest) {
  usage();
  process.exit(2);
}
if (source && latest) fail("give a snapshot or --latest, not both");

if (!yes) {
  console.error("stop the app first (Ctrl+C, or stop the service), then rerun with --yes.");
  console.error("the current files will be kept as shop.before-restore-<stamp>.db (+ -wal/-shm) next to the database.");
  process.exit(2);
}

/* ── what to restore, and where ────────────────────────────────────────────── */

let snapshot;
if (latest) {
  const newest = snapshots()[0];
  if (!newest) fail(`no snapshots in ${BACKUP_DIR}`);
  snapshot = join(BACKUP_DIR, newest);
} else {
  snapshot = resolve(source);
  if (!existsSync(snapshot)) snapshot = join(BACKUP_DIR, basename(source));
  if (!existsSync(snapshot)) fail(`snapshot not found: ${source}`);
}

const target = resolve(APP_DIR, setting("DATABASE_PATH", "./data/shop.db"));
const images = join(BACKUP_DIR, "uploads");

// Refuse before changing anything: a backup taken before the shop had images has
// an empty mirror, and "restoring" it would replace a live media folder that the
// database still points at. Checked here so a refusal leaves no half-restored site.
if (uploads) {
  const count = existsSync(images) ? readdirSync(images, { withFileTypes: true }).filter((e) => e.isFile()).length : 0;
  if (!count) {
    fail(`refused: ${images} holds ${existsSync(images) ? "no images" : "no images folder"}, so restoring it would replace ${UPLOAD_DIR} with nothing.\n  nothing was changed; rerun without --uploads to restore the database only.`);
  }
}

/* ── restore ───────────────────────────────────────────────────────────────── */

let detail;
try {
  detail = verify(snapshot);
} catch (e) {
  fail(`${basename(snapshot)} is not a usable database (${e.message}) — nothing was changed`);
}

console.log(`snapshot  ${snapshot} (${kib(statSync(snapshot).size)}, ${detail})`);
console.log(`target    ${target}`);

mkdirSync(dirname(target), { recursive: true });

// move the live set aside first: instant, and it keeps the -wal data that a copy would split
const at = stamp(new Date());
const aside = join(dirname(target), `shop.before-restore-${at}.db`);
const moved = [];
try {
  for (const suffix of ["", "-wal", "-shm"]) {
    const from = `${target}${suffix}`;
    if (!existsSync(from)) continue;
    const to = `${aside}${suffix}`;
    renameSync(from, to);
    moved.push([from, to]);
  }
  if (!moved.length) console.log("no current database to set aside");
} catch (e) {
  for (const [from, to] of moved.reverse()) {
    try { renameSync(to, from); } catch { /* best effort */ }
  }
  fail(`could not move the current database aside (${e.message}) — is the app still running?`);
}

let restored;
try {
  copyFileSync(snapshot, target);
  restored = verify(target);
} catch (e) {
  rmSync(target, { force: true });
  for (const [from, to] of moved.reverse()) {
    try { renameSync(to, from); } catch { /* best effort */ }
  }
  fail(`restored copy failed verification (${e.message}); the previous database was put back`);
}

console.log(`restored  ${basename(snapshot)} → ${target}`);
console.log(`          ${restored}`);
if (moved.length) console.log(`previous  ${moved[0][1]}${moved.length > 1 ? " (+ -wal/-shm)" : ""} (rename back to undo)`);

if (uploads) {
  // same treatment as the database: nothing is overwritten in place, so the old
  // images stay whole until you are sure
  const asideDir = `${UPLOAD_DIR}.before-restore-${at}`;
  let setAside = false;
  try {
    mkdirSync(dirname(UPLOAD_DIR), { recursive: true });
    if (existsSync(UPLOAD_DIR)) {
      renameSync(UPLOAD_DIR, asideDir);
      setAside = true;
    }
    const r = mirrorUploads(images, UPLOAD_DIR);
    console.log(`images    ${r.files} files (${kib(r.bytes)}) → ${UPLOAD_DIR}`);
    if (setAside) console.log(`previous  ${asideDir} (rename back to undo)`);
  } catch (e) {
    try { rmSync(UPLOAD_DIR, { recursive: true, force: true }); } catch { /* best effort */ }
    if (setAside) {
      try { renameSync(asideDir, UPLOAD_DIR); } catch { /* best effort */ }
    }
    fail(`could not restore the images (${e.message}); the images folder was put back, the database is already restored`);
  }
}
