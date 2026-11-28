/*
 * npm run drill:backup — runs backup-db.mjs and restore-db.mjs the way a bad
 * night would, on throwaway copies in the OS temp folder; it never opens the
 * live database. CI runs it on every push so the safety net cannot rot: the
 * checks below are the invariants the shop depends on (a verified snapshot, an
 * image mirror that outlives deletions, retention, an undoable restore, and the
 * refusals that keep a wrong restore from touching a working site).
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Database } from "node:sqlite";

const SCRIPTS = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), "summerskin-drill-"));
let failures = 0;

const check = (passed, label, detail = "") => {
  console.log(`${passed ? "PASS" : "FAIL"} ${label}${passed || !detail ? "" : ` — ${String(detail).trim()}`}`);
  if (!passed) failures++;
};
const run = (script, args, env) => {
  const r = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { env: { ...process.env, ...env }, encoding: "utf8" });
  return { status: r.status, text: `${r.stdout || ""}${r.stderr || ""}` };
};
const rows = (file, table) => {
  const db = new Database(file, { readOnly: true });
  try {
    return db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
  } finally {
    db.close();
  }
};
const list = (dir) => (existsSync(dir) ? readdirSync(dir).sort() : []);
const snapshots = (dir) => list(dir).filter((f) => /^shop-\d{8}-\d{6}\.db$/.test(f));
const aside = (dir) => list(dir).filter((f) => f.startsWith("uploads.before-restore-"));

try {
  /* a shop-shaped database and two "uploaded" images */
  const site = join(root, "site");
  mkdirSync(join(site, "data", "uploads"), { recursive: true });
  const liveDb = join(site, "data", "shop.db");
  {
    const db = new Database(liveDb);
    db.exec("CREATE TABLE orders (id TEXT PRIMARY KEY, total INTEGER); CREATE TABLE settings (k TEXT PRIMARY KEY, v TEXT);");
    db.exec("INSERT INTO orders VALUES ('A', 10), ('B', 20); INSERT INTO settings VALUES ('name', 'x');");
    db.close();
  }
  writeFileSync(join(site, "data", "uploads", "one.jpg"), "first image");
  writeFileSync(join(site, "data", "uploads", "two.jpg"), "second image");

  const backups = join(root, "backups");
  const env = {
    DATABASE_PATH: liveDb,
    UPLOAD_DIR: join(site, "data", "uploads"),
    SHOP_BACKUP_DIR: backups,
    SHOP_BACKUP_KEEP: "3",
  };

  /* 1. a verified snapshot plus a complete image mirror */
  let r = run("backup-db.mjs", [], env);
  check(r.status === 0, "backup exits 0", r.text);
  check(snapshots(backups).length === 1, "one snapshot written", list(backups));
  check(/OK shop-\d{8}-\d{6}\.db/.test(r.text) && /orders=2/.test(r.text), "log line carries the verification", r.text);
  check(list(join(backups, "uploads")).join(" ") === "one.jpg two.jpg", "images mirrored", list(join(backups, "uploads")));
  check(readFileSync(join(backups, "uploads", "one.jpg"), "utf8") === "first image", "mirrored image byte-identical");
  check(!list(backups).some((f) => f.endsWith(".part")), "no half-written snapshot left behind", list(backups));

  /* 2. a changed, a new and a deleted image */
  writeFileSync(join(site, "data", "uploads", "one.jpg"), "first image, edited");
  writeFileSync(join(site, "data", "uploads", "three.jpg"), "third image");
  rmSync(join(site, "data", "uploads", "two.jpg"));
  r = run("backup-db.mjs", [], env);
  check(r.status === 0, "second backup exits 0", r.text);
  check(readFileSync(join(backups, "uploads", "one.jpg"), "utf8") === "first image, edited", "changed image refreshed");
  check(list(join(backups, "uploads")).join(" ") === "one.jpg three.jpg two.jpg", "deleted image kept for older restores", list(join(backups, "uploads")));

  /* 3. retention */
  for (let i = 0; i < 3; i++) run("backup-db.mjs", [], env);
  check(snapshots(backups).length === 3, "retention keeps SHOP_BACKUP_KEEP", snapshots(backups));

  /* 4. restore into a site that lost its rows and its images */
  const site2 = join(root, "restored");
  mkdirSync(join(site2, "data", "uploads"), { recursive: true });
  const restoredDb = join(site2, "data", "shop.db");
  copyFileSync(liveDb, restoredDb);
  {
    const db = new Database(restoredDb);
    db.exec("DELETE FROM orders");
    db.close();
  }
  writeFileSync(join(site2, "data", "uploads", "stale.jpg"), "old photo");
  const env2 = { ...env, DATABASE_PATH: restoredDb, UPLOAD_DIR: join(site2, "data", "uploads") };

  r = run("restore-db.mjs", ["--latest", "--yes", "--uploads"], env2);
  check(r.status === 0, "restore exits 0", r.text);
  check(rows(restoredDb, "orders") === 2, "orders are back", rows(restoredDb, "orders"));
  check(rows(restoredDb, "settings") === 1, "other tables are back too", rows(restoredDb, "settings"));
  check(list(join(site2, "data", "uploads")).join(" ") === "one.jpg three.jpg two.jpg", "images are back", list(join(site2, "data", "uploads")));
  check(aside(join(site2, "data")).length === 1, "the old images folder was set aside", list(join(site2, "data")));

  /* 5. the refusals */
  r = run("restore-db.mjs", ["--latest"], env2);
  check(r.status === 2, "restore refuses without --yes", r.status);

  const corrupt = join(root, "corrupt.db");
  writeFileSync(corrupt, "definitely not a database");
  const before = rows(restoredDb, "orders");
  r = run("restore-db.mjs", [corrupt, "--yes"], env2);
  check(r.status === 1 && /not a usable database/.test(r.text), "restore refuses a corrupt snapshot", r.text);
  check(rows(restoredDb, "orders") === before, "a refused restore leaves the database alone", rows(restoredDb, "orders"));

  const emptyMirror = join(root, "no-images");
  r = run("backup-db.mjs", [], { ...env, SHOP_BACKUP_DIR: emptyMirror, UPLOAD_DIR: join(root, "never-used") });
  check(r.status === 0 && /uploads=none yet/.test(r.text), "a backup before any upload still succeeds", r.text);
  r = run("restore-db.mjs", ["--latest", "--yes", "--uploads"], { ...env2, SHOP_BACKUP_DIR: emptyMirror });
  check(r.status === 1 && /holds no images/.test(r.text), "restore refuses an empty image mirror", r.text);
  check(rows(restoredDb, "orders") === before, "that refusal changes nothing either", rows(restoredDb, "orders"));
} finally {
  rmSync(root, { recursive: true, force: true });
}

if (failures) {
  console.error(`\n${failures} backup/restore check(s) failed`);
  process.exit(1);
}
console.log("\nbackup/restore drill passed on temp copies");
