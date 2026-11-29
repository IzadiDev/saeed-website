/*
 * npm run verify — the whole pipeline, in one list, in the CI order: typecheck,
 * check:site-url, drill:backup, drill:payment, build, smoke:prod. CI runs this
 * same script, so the two cannot drift, and it stops at the first failure so a
 * pipeline problem shows up here rather than on the first push.
 *
 * Two things it does the way CI must: the build gets a public SITE_URL
 * (src/lib/site.ts refuses to bake a localhost canonical) and a throwaway
 * DATABASE_PATH, so a step whose only job is to prove the build works never
 * touches the shop in data/.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_URL = process.env.SITE_URL || "https://summerskin.example";
const steps = ["typecheck", "check:site-url", "drill:backup", "drill:payment", "build", "smoke:prod"];

const root = mkdtempSync(join(tmpdir(), "summerskin-verify-"));
const buildDb = join(root, "build.db");

const run = (name) =>
  new Promise((done) => {
    // one command string (not an args array) so shell: true finds npm.cmd on
    // Windows without Node's DEP0190 warning about unescaped arguments
    spawn(`npm run --silent "${name}"`, {
      cwd: APP,
      stdio: "inherit",
      shell: true,
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", SITE_URL, ...(name === "build" ? { DATABASE_PATH: buildDb } : {}) },
    }).on("exit", (code) => done(code ?? 1));
  });

let exitCode = 0;
try {
  for (const [i, name] of steps.entries()) {
    if (i) console.log("");
    console.log(`=== ${i + 1}/${steps.length} npm run ${name}`);
    exitCode = await run(name);
    if (exitCode) {
      console.error(`\nverify stopped at ${i + 1}/${steps.length} (npm run ${name}, exit ${exitCode})`);
      const rest = steps.slice(i + 1);
      if (rest.length) console.error(`not run: ${rest.map((n) => `npm run ${n}`).join(", ")}`);
      break;
    }
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}

if (exitCode) process.exit(exitCode);
console.log(`\nverify passed: all ${steps.length} steps ran in order`);
