/*
 * npm run verify — the CI sequence, in order, on this machine: typecheck,
 * check:site-url, drill:backup, drill:payment, build, smoke:prod. It stops at the
 * first failure, so a pipeline problem shows up now rather than on a push.
 *
 * Two things it does like CI, which a bare "run each npm script" would miss: the
 * build gets a public SITE_URL (src/lib/site.ts refuses to bake a localhost
 * canonical) and a throwaway DATABASE_PATH, so the shop in data/ is not touched by
 * a step whose only job is to prove the build works.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_URL = process.env.SITE_URL || "https://summerskin.example";
// one command string (not an args array) so shell: true finds npm.cmd on Windows
// without Node's DEP0190 warning about unescaped arguments; the names are fixed
const command = (name) => `npm run --silent "${name}"`;

const root = mkdtempSync(join(tmpdir(), "summerskin-verify-"));
const steps = [
  ["typecheck", {}],
  ["check:site-url", {}],
  ["drill:backup", {}],
  ["drill:payment", {}],
  ["build", { DATABASE_PATH: join(root, "build.db") }],
  ["smoke:prod", {}], // serves the .next the step above just wrote
];

const run = (name, extra) =>
  new Promise((done) => {
    const child = spawn(command(name), {
      cwd: APP,
      stdio: "inherit",
      shell: true,
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", SITE_URL, ...extra },
    });
    child.on("error", (e) => {
      console.error(`could not start npm run ${name}: ${e.message}`);
      done(1);
    });
    child.on("exit", (code, signal) => done(code ?? (signal ? 1 : 0)));
  });

let failed = null;
try {
  for (const [i, [name, extra]] of steps.entries()) {
    if (i) console.log("");
    console.log(`=== ${i + 1}/${steps.length} npm run ${name}`);
    const code = await run(name, extra);
    if (code !== 0) {
      failed = { name, code, position: i + 1, skipped: steps.slice(i + 1).map(([n]) => n) };
      break;
    }
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}

if (failed) {
  console.error(`\nverify stopped at ${failed.position}/${steps.length} (npm run ${failed.name}, exit ${failed.code})`);
  if (failed.skipped.length) console.error(`not run: ${failed.skipped.map((n) => `npm run ${n}`).join(", ")}`);
  process.exit(failed.code || 1);
}
console.log(`\nverify passed: all ${steps.length} CI steps ran in order`);
