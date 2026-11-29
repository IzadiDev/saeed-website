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
import { createHmac, randomBytes, scryptSync } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Database } from "node:sqlite";
import sharp from "sharp";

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

/* Admin access for the report check: a throwaway path, secret and password hash.
   The session cookie is what the real login would issue (HMAC over exp + hash). */
const ADMIN_PATH = `smokeadmin${randomBytes(6).toString("hex")}`;
const ADMIN_SECRET = randomBytes(32).toString("hex");
const SALT = randomBytes(16);
const ADMIN_HASH = `scrypt:${SALT.toString("base64")}:${scryptSync("smoke-admin-password", SALT, 64).toString("base64")}`;
const adminCookie = () => {
  const exp = Date.now() + 60 * 60_000;
  const sig = createHmac("sha256", ADMIN_SECRET).update(`${exp}|${ADMIN_HASH}`).digest("base64url");
  return `ss_adm=${exp}.${sig}`;
};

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
      ADMIN_PATH,
      ADMIN_SESSION_SECRET: ADMIN_SECRET,
      ADMIN_PASSWORD_HASH: ADMIN_HASH,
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
  // one with a photo, because the photo markup is part of what this checks
  const product = get(
    `SELECT id, json_extract(data_json,'$.name') AS name, json_extract(data_json,'$.img') AS img FROM products
      WHERE hidden = 0 AND json_extract(data_json,'$.price') > 0
        AND json_extract(data_json,'$.out') IS NULL AND json_extract(data_json,'$.soon') IS NULL
        AND json_extract(data_json,'$.img') IS NOT NULL
      ORDER BY id LIMIT 1`,
  );
  need(!!product, "the catalogue has a product to open", JSON.stringify(product));

  const page = await fetch(`${site}/p/${product.id}`);
  const html = await page.text();
  check(page.status === 200, "a product page renders", `status ${page.status}`);
  check((page.headers.get("content-type") ?? "").includes("text/html"), "…as HTML", page.headers.get("content-type"));
  check(html.includes(String(product.name)), "…carrying that product's own name", `name not found in ${html.length} bytes`);

  // The photo has to say how big it is and offer sized copies: without the size the
  // box stays empty until the bytes land (everything below it jumps as each photo
  // arrives), and without the srcset a phone downloads the desktop file.
  const photo = /<img\b[^>]*\bsrcset="([^"]+)"[^>]*>/i.exec(html)?.[0] ?? "";
  const dims = /width="(\d+)" height="(\d+)"/i.exec(photo);
  const file = join(APP, "public", String(product.img).replace(/^\/+/, ""));
  const real = existsSync(file) ? await sharp(file).metadata() : null;
  check(!!photo && !!dims && !!real && Number(dims[1]) === real.width && Number(dims[2]) === real.height,
    "the product photo carries the file's own pixel size", photo || "no <img srcset> on the page");

  const candidate = /(\/_next\/image\?[^"\s,]+) (\d+)w/i.exec(photo);
  check(!!candidate, "…and lists optimized copies at fixed widths", photo);
  if (candidate) {
    const copy = await fetch(site + candidate[1].replace(/&amp;/g, "&"));
    check(copy.status === 200 && (copy.headers.get("content-type") ?? "").startsWith("image/"),
      "…that the image optimizer actually serves", `${candidate[2]}w → ${copy.status} ${copy.headers.get("content-type")}`);
    await copy.arrayBuffer();
  }

  /* ---- purchase funnel: the shop records the three browser steps itself and
     reads the last two from the orders table ---- */
  const step = (name, subject, visitor) => fetch(`${site}/api/funnel`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(visitor ? { cookie: `ss_v=${visitor}` } : {}) },
    body: JSON.stringify({ step: name, subject }),
    signal: AbortSignal.timeout(15_000),
  });
  const alice = "smokevisitoralice11", bob = "smokevisitorbob22";
  check((await step("product", String(product.id), alice)).status === 204, "the funnel endpoint accepts a product view");
  check((await step("product", String(product.id), alice)).status === 204, "…the same visitor looking twice writes a second row");
  check((await step("product", String(product.id), bob)).status === 204, "…and a second visitor writes their own");
  check((await step("cart", String(product.id), alice)).status === 204, "…an add to the cart");
  check((await step("checkout", null, bob)).status === 204, "…and a checkout start");
  check((await step("bogus", null, alice)).status === 400, "a step the shop does not have is refused");
  check((await step("product", String(product.id), null)).status === 204, "a call without the visitor cookie is ignored");
  const rows = Number(get("SELECT count(*) AS n FROM funnel_events").n);
  check(rows === 5, "exactly the five real steps were stored (the junk and the cookie-less one were not)", `${rows} rows`);

  const report = await fetch(`${site}/${ADMIN_PATH}/reports?range=7`, { headers: { cookie: adminCookie() }, signal: AbortSignal.timeout(30_000) });
  const reportHtml = await report.text();
  check(report.status === 200, "the sales report opens with an admin session", `status ${report.status}`);
  const count = (name) => new RegExp(`data-step="${name}"[^>]*data-count="(\\d+)"`).exec(reportHtml)?.[1];
  check(count("product") === "2" && count("cart") === "1" && count("checkout") === "1",
    "…whose funnel counts each visitor once", `product=${count("product")} cart=${count("cart")} checkout=${count("checkout")}`);
  // the copy may already hold orders, so compare with the same window read straight
  // from the orders table (range=7 → the last six whole Tehran days plus today)
  const tehran = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Tehran" });
  const startOf = (day) => new Date(`${day}T00:00:00+03:30`).toISOString();
  const addDays = (day, n) => tehran(new Date(Date.parse(startOf(day)) + n * 864e5 + 12 * 36e5));
  const today = tehran(new Date());
  const winFrom = startOf(addDays(today, -6)), winTo = startOf(addDays(today, 1));
  const expected = get(
    `SELECT (SELECT COUNT(*) FROM orders WHERE created_at >= ? AND created_at < ?) AS o,
            (SELECT COUNT(*) FROM orders WHERE paid_at IS NOT NULL AND paid_at >= ? AND paid_at < ?) AS p`,
    winFrom, winTo, winFrom, winTo,
  );
  check(count("order") === String(expected.o) && count("paid") === String(expected.p),
    "…with the last two steps taken from the orders table",
    `order=${count("order")} (table ${expected.o}) paid=${count("paid")} (table ${expected.p})`);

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
