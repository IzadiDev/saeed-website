import "server-only";
import { SEED_PACKS, type Pack } from "@/data/catalog";
import { db } from "./db";

/* Bundles ("پکیج") — defined in the admin panel. Seeded from SEED_PACKS once. */

let seeded = false;
function ensureSeeded() {
  if (seeded) return;
  const d = db();
  if (Number((d.prepare("SELECT COUNT(*) AS n FROM packs").get() as { n: number }).n) === 0) {
    const ins = d.prepare("INSERT INTO packs (data_json, hidden, sort, updated) VALUES (?, 0, ?, ?)");
    SEED_PACKS.forEach((p, i) => ins.run(JSON.stringify(p), i, new Date().toISOString()));
  }
  seeded = true;
}

type Row = { id: number; data_json: string; hidden: number; sort: number };
const toPack = (r: Row): Pack => ({ ...JSON.parse(r.data_json), id: r.id, hidden: !!r.hidden });

export function getPacks(opts: { includeHidden?: boolean } = {}): Pack[] {
  ensureSeeded();
  return (db().prepare(`SELECT * FROM packs ${opts.includeHidden ? "" : "WHERE hidden = 0"} ORDER BY sort, id`).all() as Row[]).map(toPack);
}

export function getPack(id: number, opts: { includeHidden?: boolean } = {}): Pack | null {
  ensureSeeded();
  const r = db().prepare("SELECT * FROM packs WHERE id = ?").get(id) as Row | undefined;
  return r && (!r.hidden || opts.includeHidden) ? toPack(r) : null;
}

export type PackInput = Omit<Pack, "id">;

export function savePack(id: number | null, input: PackInput): Pack {
  ensureSeeded();
  const { hidden, ...data } = input;
  const t = new Date().toISOString();
  if (id == null) {
    const sort = Number((db().prepare("SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM packs").get() as { n: number }).n);
    const r = db().prepare("INSERT INTO packs (data_json, hidden, sort, updated) VALUES (?, ?, ?, ?)").run(JSON.stringify(data), hidden ? 1 : 0, sort, t);
    return getPack(Number(r.lastInsertRowid), { includeHidden: true })!;
  }
  db().prepare("UPDATE packs SET data_json = ?, hidden = ?, updated = ? WHERE id = ?").run(JSON.stringify(data), hidden ? 1 : 0, t, id);
  return getPack(id, { includeHidden: true })!;
}

export function deletePack(id: number) {
  db().prepare("DELETE FROM packs WHERE id = ?").run(id);
}

export function movePack(id: number, dir: -1 | 1) {
  const list = getPacks({ includeHidden: true });
  const i = list.findIndex((p) => p.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  const upd = db().prepare("UPDATE packs SET sort = ? WHERE id = ?");
  list.forEach((p, k) => upd.run(k, p.id));
}
