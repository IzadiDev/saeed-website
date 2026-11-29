/*
 * npm run smoke:prod — serves the production build the way a host will and asks it
 * a few real questions before anyone deploys it: /api/health answers, a product
 * page renders with its own content, and the checkout API refuses an empty cart
 * and an unknown gateway without leaving an order behind. A build that compiles
 * but cannot answer a request (or a half-written .next) fails here.
 *
 * The app runs on a free loopback port against a throwaway copy of the database,
 * so the live shop is never opened for writing, and it is stopped and the copy
 * removed whatever happens. SITE_URL falls back to a public origin because a
 * production build refuses to bake a localhost canonical.
 *
 *   SMOKE_SOURCE_DB   database to copy (default ./data/shop.db; a fresh checkout
 *                     and CI have none, which exercises the seeding path too)
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Database } from "node:sqlite";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_URL = process.env.SITE_URL || "https://summerskin.example";
const READY_MS = 60_000;

let failures = 0;
const check = (passed, label, detail = "") => {
  console.log(`${passed ? "PASS" : "FAIL"} ${label}${passed || !detail ? "" : ` — ${String(detail).trim().slice(0, 400)}`}`);
  if (!passed) failures++;
};
const need = (ok, label, detail) => {
  check(ok, label, detail);
  if (!ok) throw Object.assign(new Error(label), { reported: true }); // already printed above
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function freePort() {
  const probe = createServer();
  await new Promise((done) => probe.listen(0, "127.0.0.1", done));
  const { port } = probe.address();
  await new Promise((done) => probe.close(done));
  return port;
}

const bs = String.fromCharCode(92); // a Windows path as a SQLite literal
const root = mkdtempSync(join(tmpdir(), "summerskin-smoke-"));
const dbFile = join(root, "smoke.db");
let app = null;
let output = [];

const stop = () => {
  if (!app || app.exitCode !== null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(app.pid), "/T", "/F"], { stdio: "ignore" });
  else app.kill("SIGTERM");
  app = null;
};

/** One read from the throwaway copy. */
function get(sql, ...args) {
  const d = new Database(dbFile, { readOnly: true });
  try {
    return d.prepare(sql).get(...args);
  } finally {
    d.close();
  }
}

try {
  need(existsSync(join(APP, ".next", "BUILD_ID")), "the production build is there (npm run build first)", join(APP, ".next", "BUILD_ID"));

  // a copy, never the live file: the app writes to it while the checks run
  const live = resolve(process.env.SMOKE_SOURCE_DB || join(APP, "data", "shop.db"));
  if (existsSync(live)) {
    const source = new Database(live, { readOnly: true });
    try {
      source.exec(`VACUUM INTO '${dbFile.split(bs).join("/").replace(/'/g, "''")}'`);
    } finally {
      source.close();
    }
  }

  const port = await freePort();
  const site = `http://127.0.0.1:${port}`;
  app = spawn(process.execPath, [join(APP, "node_modules", "next", "dist", "bin", "next"), "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: APP,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
    env: {
      ...process.env,
      SITE_URL,
      DATABASE_PATH: dbFile,
      ORDER_SECRET: "smoke-only-order-secret",
      PAYMENT_PROVIDERS: "zarinpal",
      ZARINPAL_MERCHANT_ID: "", // no gateway account: a checkout must stop before any money could move
      ZARINPAL_BASE_URL: "http://127.0.0.1:9", // nothing here can reach a real gateway
      SMS_PROVIDER: "console",
      ALLOW_CONSOLE_SMS: "true",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  for (const stream of [app.stdout, app.stderr]) {
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) if (line.trim()) output.push(line);
      if (output.length > 400) output.splice(0, output.length - 400);
    });
  }

  const deadline = Date.now() + READY_MS;
  let ready = false;
  while (Date.now() < deadline && app.exitCode === null) {
    try {
      const r = await fetch(`${site}/api/health`, { signal: AbortSignal.timeout(3000) });
      if (r.status === 200 && (await r.json()).ok === true) {
        ready = true;
        break;
      }
    } catch {
      /* still booting */
    }
    await sleep(300);
  }
  need(ready, `/api/health answers on ${site}`); // the loop above already required ok:true

  // on a fresh database the first product page is what seeds the catalogue
  await fetch(`${site}/p/1`, { signal: AbortSignal.timeout(60_000) }).catch(() => {});
  const product = get(
    `SELECT id, json_extract(data_json,'$.name') AS name FROM products
      WHERE hidden = 0 AND json_extract(data_json,'$.price') > 0
        AND json_extract(data_json,'$.out') IS NULL AND json_extract(data_json,'$.soon') IS NULL
      ORDER BY id LIMIT 1`,
  );
  need(!!product, "the catalogue has a product to open", JSON.stringify(product));

  const page = await fetch(`${site}/p/${product.id}`);
  const html = await page.text();
  check(page.status === 200, "a product page renders", `status ${page.status}`);
  check((page.headers.get("content-type") ?? "").includes("text/html"), "…as HTML", page.headers.get("content-type"));
  check(html.includes(String(product.name)), "…carrying that product's own name", `name not found in ${html.length} bytes`);

  const ordersBefore = Number(get("SELECT count(*) AS n FROM orders").n);
  const empty = await fetch(`${site}/api/checkout`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  check(empty.status === 400 && /سبد خرید خالی/.test(String((await empty.json()).error ?? "")), "the checkout API refuses an empty cart", `status ${empty.status}`);

  const unknown = await fetch(`${site}/api/checkout`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      items: [{ id: String(product.id), qty: 1 }],
      provider: "no-such-gateway",
      shipping: "post",
      customer: { name: "خریدار آزمایشی", phone: "09120000000", province: "تهران", city: "تهران", address: "خیابان آزمایشی، پلاک ۱", postalCode: "1234567890" },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  check(unknown.status === 400 && /روش پرداخت/.test(String((await unknown.json()).error ?? "")), "a cart with no usable gateway is refused", `status ${unknown.status}`);
  check(Number(get("SELECT count(*) AS n FROM orders").n) === ordersBefore, "a refused checkout leaves no order behind", `${ordersBefore} before`);

  const crashes = output.filter((l) => /Error:|unhandled/i.test(l));
  check(crashes.length === 0, "the server logged no errors", crashes.slice(0, 5).join("\n"));
} catch (e) {
  // a failed check has already printed its own line; anything else still fails the run
  if (!e?.reported) check(false, "smoke run aborted", e?.message ?? String(e));
  if (output.length) console.error(`\n— server output (last 20 lines) —\n${output.slice(-20).join("\n")}`);
} finally {
  stop();
  rmSync(root, { recursive: true, force: true });
}

if (failures) {
  console.error(`\n${failures} production smoke check(s) failed`);
  process.exit(1);
}
console.log("\nproduction smoke passed: the built app answers, renders a product page and refuses bad checkouts");
