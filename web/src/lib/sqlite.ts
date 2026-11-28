import * as sqlite from "node:sqlite";

/*
 * `node:sqlite`'s database class under its current name: Node 26.11.0 renamed
 * `DatabaseSync` to `Database` and kept the old name as a deprecated alias
 * (DEP0210, "v26.11.0 — Documentation-only deprecation"), which is why the shop
 * no longer imports the alias and why `engines` requires 26.11.
 *
 * The published @types/node (26.6.11) still declares only `DatabaseSync`, so the
 * runtime name is reached through one cast here instead of in every caller. The
 * two are the same class object, so the alias's type describes it exactly.
 */
const current = (sqlite as unknown as { Database?: typeof sqlite.DatabaseSync }).Database;

if (!current) {
  throw new Error(
    `node:sqlite has no Database class on Node ${process.versions.node}: the shop needs Node >= 26.11 (see engines in web/package.json).`,
  );
}

export const Database = current;
export type Database = sqlite.DatabaseSync;
