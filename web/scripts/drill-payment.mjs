/*
 * npm run drill:payment — the money path, end to end, with no gateway account
 * and no network: a throwaway copy of the database, the real shop on a free
 * port, and a small fake ZarinPal that speaks the v4 JSON API on localhost.
 *
 * src/lib/payments/zarinpal.ts already reads ZARINPAL_BASE_URL "only for
 * automated tests against a local fake server", so only the gateway is
 * replaced. Everything the shop does around it is the shipping code: the cart
 * is re-priced server-side, a pending order is written, the authority is
 * stored, the callback is confirmed with a verify call, and markPaid moves
 * stock, points and the event timeline. CI runs this so the one path that takes
 * money cannot rot without anyone noticing.
 *
 * The fake is strict on purpose — it refuses a non-UUID merchant id, a
 * non-IRR currency, a non-integer amount and an amount that differs from the
 * one it authorised. That is what makes a Toman/Rial mix-up (the classic way an
 * Iranian shop charges 10× or 1/10 of the price) fail here instead of in
 * production.
 */
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Database } from "node:sqlite";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MERCHANT = "00000000-0000-0000-0000-000000000000"; // any UUID is valid in ZarinPal's sandbox
const BUYER = {
  name: "خریدار آزمایشی",
  phone: "09120000000",
  province: "تهران",
  city: "تهران",
  address: "خیابان آزمایشی، پلاک ۱، واحد ۲",
  postalCode: "1234567890",
};
const READY_MS = Number(process.env.DRILL_PAYMENT_TIMEOUT || 180_000);

let failures = 0;
const check = (passed, label, detail = "") => {
  console.log(`${passed ? "PASS" : "FAIL"} ${label}${passed || !detail ? "" : ` — ${String(detail).trim().slice(0, 400)}`}`);
  if (!passed) failures++;
};
const need = (ok, label, detail) => {
  check(ok, label, detail);
  if (!ok) throw new Error(label);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ fake gateway */

/** ZarinPal's v4 REST surface, as strict as the real one about the things that matter. */
async function startGateway() {
  const requests = new Map(); // authority -> the authorised request
  const verifies = [];
  let refs = 26393200;

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const send = (code, payload, type = "application/json; charset=utf-8") => {
      res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
      res.end(typeof payload === "string" ? payload : JSON.stringify(payload));
    };
    const raw = await new Promise((done) => {
      let text = "";
      req.on("data", (c) => (text += c));
      req.on("end", () => done(text));
    });

    if (req.method === "POST" && url.pathname === "/pg/v4/payment/request.json") {
      let b;
      try {
        b = JSON.parse(raw);
      } catch {
        return send(200, { data: [], errors: { code: -9, message: "invalid json" } });
      }
      const reject = (message) => send(200, { data: [], errors: { code: -9, message } });
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(b.merchant_id ?? "")))
        return reject(`merchant_id is not a UUID: ${b.merchant_id}`);
      if (b.currency !== "IRR") return reject(`currency must be IRR, got ${b.currency}`);
      if (!Number.isInteger(b.amount) || b.amount <= 0) return reject(`amount must be a whole number of Rial, got ${b.amount}`);
      if (!/^https?:\/\/[^\s]+$/.test(String(b.callback_url ?? ""))) return reject("callback_url must be absolute");
      const authority = `S${randomBytes(17).toString("hex")}`;
      requests.set(authority, { ...b, authority, verified: false, refId: null });
      return send(200, { data: { code: 100, message: "Success", authority, fee: 0, fee_type: "Merchant" }, errors: [] });
    }

    if (req.method === "GET" && url.pathname.startsWith("/pg/StartPay/")) {
      const r = requests.get(url.pathname.split("/").pop());
      if (!r) return send(404, "unknown authority", "text/plain; charset=utf-8");
      // the page a shopper sees: the amount is in Rial, never in Toman
      return send(
        200,
        `<!doctype html><meta charset="utf-8"><title>درگاه پرداخت آزمایشی</title>` +
          `<p id="amount">${r.amount}</p><p>ریال</p><p id="authority">${r.authority}</p>`,
        "text/html; charset=utf-8",
      );
    }

    if (req.method === "POST" && url.pathname === "/pg/v4/payment/verify.json") {
      let b;
      try {
        b = JSON.parse(raw);
      } catch {
        return send(200, { data: [], errors: { code: -9, message: "invalid json" } });
      }
      verifies.push(b);
      const r = requests.get(String(b.authority));
      const reject = (message) => send(200, { data: [], errors: { code: -50, message } });
      if (!r) return reject("Session is not valid");
      if (b.merchant_id !== r.merchant_id) return reject("merchant_id does not match the request");
      if (b.amount !== r.amount) return reject(`amount mismatch: authorised ${r.amount}, verified ${b.amount}`);
      if (r.verified) return send(200, { data: { code: 101, message: "Verified before", ref_id: r.refId, card_pan: "603799******1234" }, errors: [] });
      r.verified = true;
      r.refId = ++refs;
      return send(200, { data: { code: 100, message: "Verified", ref_id: r.refId, card_pan: "603799******1234" }, errors: [] });
    }

    send(404, { errors: { code: -9, message: `no route for ${req.method} ${url.pathname}` } });
  });

  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { server, port: server.address().port, requests, verifies };
}

/* ------------------------------------------------------------------ app helpers */

async function freePort() {
  const probe = createServer();
  await new Promise((done) => probe.listen(0, "127.0.0.1", done));
  const { port } = probe.address();
  await new Promise((done) => probe.close(done));
  return port;
}

function get(file, sql, ...args) {
  const db = new Database(file, { readOnly: true });
  try {
    return db.prepare(sql).get(...args);
  } finally {
    db.close();
  }
}
function all(file, sql, ...args) {
  const db = new Database(file, { readOnly: true });
  try {
    return db.prepare(sql).all(...args);
  } finally {
    db.close();
  }
}
function exec(file, sql) {
  const db = new Database(file);
  try {
    db.exec(sql);
  } finally {
    db.close();
  }
}

/* ------------------------------------------------------------------ the drill */

const root = mkdtempSync(join(tmpdir(), "summerskin-pay-"));
const dbFile = join(root, "drill.db");
// taken as a consistent snapshot when it exists; a fresh clone and CI have none,
// which is the other path this drill has to work on (the app seeds the catalog).
const liveDb = resolve(process.env.DRILL_PAYMENT_SOURCE_DB || join(APP, "data", "shop.db"));
const distDir = `.next-drill-${process.pid}`;
const output = [];
let app = null;
let gateway = null;
let site = "";

const stopApp = () => {
  if (!app || app.exitCode !== null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(app.pid), "/T", "/F"], { stdio: "ignore" });
  else app.kill("SIGTERM");
  app = null;
};

try {
  /* 1. a throwaway database: a consistent snapshot of the live one when there is
        one, an empty file on a fresh checkout (the app seeds the catalog). */
  if (existsSync(liveDb)) {
    const live = new Database(liveDb, { readOnly: true });
    try {
      live.exec(`VACUUM INTO '${dbFile.replace(/\\/g, "/").replace(/'/g, "''")}'`);
    } finally {
      live.close();
    }
  }
  const liveOrdersBefore = existsSync(liveDb) ? Number(get(liveDb, "SELECT count(*) AS n FROM orders").n) : null;

  /* 2. the fake gateway, then the real shop pointed at it */
  gateway = await startGateway();
  const port = await freePort();
  site = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    DATABASE_PATH: dbFile,
    SITE_URL: site,
    ORDER_SECRET: "drill-only-order-secret",
    PAYMENT_PROVIDERS: "zarinpal",
    ZARINPAL_SANDBOX: "true",
    ZARINPAL_MERCHANT_ID: MERCHANT,
    ZARINPAL_BASE_URL: `http://127.0.0.1:${gateway.port}`,
    SMS_PROVIDER: "console",
    ALLOW_CONSOLE_SMS: "true",
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_DIST_DIR: distDir,
  };

  app = spawn(process.execPath, [join(APP, "node_modules", "next", "dist", "bin", "next"), "dev", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: APP,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  for (const stream of [app.stdout, app.stderr]) {
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) if (line.trim()) output.push(line);
      if (output.length > 600) output.splice(0, output.length - 600);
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
      /* still compiling */
    }
    await sleep(500);
  }
  need(ready, `the shop answers /api/health on ${site}`, output.slice(-20).join("\n"));

  /* 3. the temp copy decides its own gateways and SMS: never the live panel's
        real merchant id, real gateway keys or real SMS credits. */
  exec(
    dbFile,
    "DELETE FROM settings WHERE key IN ('payments','sms','shipping');", // env/defaults win from here
  );
  await fetch(`${site}/`, { signal: AbortSignal.timeout(30_000) }).catch(() => {}); // first page seeds the catalog

  const sellable = () =>
    all(
      dbFile,
      `SELECT id, json_extract(data_json,'$.price') AS price, json_extract(data_json,'$.name') AS name
         FROM products
        WHERE hidden = 0
          AND json_extract(data_json,'$.out') IS NULL
          AND json_extract(data_json,'$.soon') IS NULL
          AND json_extract(data_json,'$.price') > 0
        ORDER BY id`,
    );
  let products = sellable();
  if (!products.length) {
    await fetch(`${site}/p/1`, { signal: AbortSignal.timeout(30_000) }).catch(() => {});
    products = sellable();
  }
  need(products.length > 0, "the catalogue has something sellable to buy", JSON.stringify(products));
  const product = products[0];

  const { DEFAULT_SHIPPING, quoteAll } = await import("../src/lib/shippingMethods.ts");
  const destination = { province: BUYER.province, city: BUYER.city };

  const checkout = async (body = {}) => {
    const res = await fetch(`${site}/api/checkout`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: [{ id: String(product.id), qty: 1 }],
        customer: BUYER,
        shipping: "post",
        provider: "zarinpal",
        ...body,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const callback = async (params) => {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${site}/api/payment/zarinpal/callback?${qs}`, {
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
    return { status: res.status, location: res.headers.get("location") ?? "" };
  };
  const order = (id) => get(dbFile, "SELECT * FROM orders WHERE id = ?", id);

  /* ---- a shopper pays ---- */
  const first = await checkout();
  need(first.status === 200 && first.body.orderId && first.body.redirectUrl, "checkout creates an order and a StartPay URL", JSON.stringify(first));

  const o1 = order(first.body.orderId);
  need(!!o1, "the pending order is in the database", first.body.orderId);
  check(o1.status === "pending", "the order is pending payment", o1.status);
  check(o1.provider === "zarinpal", "the order remembers its gateway", o1.provider);

  const authority = first.body.redirectUrl.split("/pg/StartPay/")[1] ?? "";
  check(first.body.redirectUrl.startsWith(`http://127.0.0.1:${gateway.port}/pg/StartPay/`), "the shopper is sent to the gateway", first.body.redirectUrl);
  check(authority.length > 20, "the StartPay URL carries an authority", authority);
  check(o1.payment_token === authority, "the authority is stored on the order", o1.payment_token);

  const authorised = gateway.requests.get(authority);
  need(!!authorised, "the gateway received the payment request", [...gateway.requests.keys()].join(","));
  check(authorised.amount === Number(o1.total) * 10, "the gateway is asked for Rial = Toman × 10", `${authorised.amount} Rial for ${o1.total} Toman`);
  check(authorised.currency === "IRR", "the amount is sent in IRR", authorised.currency);
  check(authorised.merchant_id === MERCHANT, "the request carries the configured merchant id", authorised.merchant_id);
  check(authorised.metadata?.order_id === o1.id, "the gateway call belongs to this order", JSON.stringify(authorised.metadata));
  check(authorised.callback_url === `${site}/api/payment/zarinpal/callback?order=${o1.id}`, "the callback comes back to this order", authorised.callback_url);

  const shipPrice = quoteAll(DEFAULT_SHIPPING, destination, Number(o1.subtotal)).find((q) => q.id === o1.shipping_method)?.price;
  check(Number(o1.total) === Number(o1.subtotal) + Number(o1.shipping), "total = items + shipping", `${o1.subtotal} + ${o1.shipping} ≠ ${o1.total}`);
  check(shipPrice === Number(o1.shipping), "shipping was priced by the shop's own rules", `${o1.shipping} vs ${shipPrice}`);
  /* the shopper's StartPay page shows the Rial amount */
  const payPage = await (await fetch(first.body.redirectUrl, { signal: AbortSignal.timeout(15_000) })).text();
  check(payPage.includes(String(authorised.amount)), "the StartPay page shows the Rial amount", payPage.slice(0, 200));

  /* ---- the gateway sends them back, and we verify before believing it ---- */
  const back = await callback({ Authority: authority, Status: "OK", order: o1.id });
  check(back.status === 303, "the callback redirects (303), it does not paint a page", String(back.status));
  check(new RegExp(`^${site}/order/${o1.id}\\?k=[A-Za-z0-9_-]{16}$`).test(back.location), "…to the signed order page", back.location);

  const paid = order(o1.id);
  check(paid.status === "paid", "the order is paid", `${paid.status} ${paid.error ?? ""}`);
  check(!!paid.paid_at, "paid_at is stamped", paid.paid_at);
  check(String(paid.payment_ref) === String(authorised.refId), "the gateway reference is stored", `${paid.payment_ref} vs ${authorised.refId}`);
  check(paid.error === null, "a paid order carries no error", paid.error);
  check(Number(paid.points_earned) > 0, "club points were awarded", paid.points_earned);
  const events = all(dbFile, "SELECT type FROM order_events WHERE order_id = ? ORDER BY id", o1.id).map((e) => e.type);
  check(events.join(" ") === "created paid", "the timeline reads created → paid", events.join(" "));

  /* the customer's receipt */
  const receipt = await fetch(back.location, { signal: AbortSignal.timeout(60_000) });
  const receiptHtml = await receipt.text();
  check(receipt.status === 200 && /پرداخت/.test(receiptHtml), "the order page renders for the buyer", String(receipt.status));

  /* ---- a refreshed or replayed callback changes nothing ---- */
  const verifiesBeforeReplay = gateway.verifies.length;
  const again = await callback({ Authority: authority, Status: "OK", order: o1.id });
  check(again.status === 303 && again.location === back.location, "a replayed callback redirects the same way", again.location);
  // the order is no longer pending, so the replay is answered from the database
  check(gateway.verifies.length === verifiesBeforeReplay, "a replay is not re-verified (the order is settled)", `${gateway.verifies.length - verifiesBeforeReplay} verify call(s)`);
  check(String(order(o1.id).payment_ref) === String(authorised.refId), "the reference did not change", order(o1.id).payment_ref);
  check(all(dbFile, "SELECT type FROM order_events WHERE order_id = ? AND type = 'paid'", o1.id).length === 1, "points/stock were not awarded twice");

  /* ---- a cancelled payment: no verify, no money ---- */
  const verifiesBeforeCancel = gateway.verifies.length;
  const second = await checkout();
  need(second.status === 200, "a second checkout starts", JSON.stringify(second));
  const cancelling = gateway.requests.size;
  const cancelledAuthority = second.body.redirectUrl.split("/pg/StartPay/")[1];
  const cancelledBack = await callback({ Authority: cancelledAuthority, Status: "NOK", order: second.body.orderId });
  check(cancelledBack.status === 303, "a cancelled payment still returns the buyer to their order", String(cancelledBack.status));
  const o2 = order(second.body.orderId);
  check(o2.status === "failed", "the order is marked failed", o2.status);
  check(/لغو|ناموفق/.test(o2.error ?? ""), "the reason reaches the order", o2.error);
  check(gateway.verifies.length === verifiesBeforeCancel, "a cancelled payment is never verified", `${gateway.verifies.length - verifiesBeforeCancel} verify call(s)`);
  check(gateway.requests.size === cancelling, "…and no new authorisation was created", String(gateway.requests.size));

  /* ---- someone else's authority is refused, and nothing is verified ---- */
  const textsBefore = gateway.verifies.length;
  const third = await checkout();
  need(third.status === 200, "a third checkout starts", JSON.stringify(third));
  const tampered = await callback({ Authority: `S${"0".repeat(34)}`, Status: "OK", order: third.body.orderId });
  check(tampered.status === 303, "a tampered authority is not a crash", String(tampered.status));
  const o3 = order(third.body.orderId);
  check(o3.status === "failed", "a tampered callback cannot pay an order", o3.status);
  check(/مطابقت ندارد/.test(o3.error ?? ""), "the mismatch is recorded on the order", o3.error);
  check(gateway.verifies.length === textsBefore, "the gateway was not asked to verify a stranger's authority", `${gateway.verifies.length - textsBefore} verify call(s)`);

  /* ---- an unknown order id goes back to checkout, not into an order ---- */
  const stray = await callback({ Authority: `S${"1".repeat(34)}`, Status: "OK", order: "SSNOSUCHORDER" });
  check(stray.status === 303 && stray.location === `${site}/checkout?error=order`, "an unknown order falls back to checkout", stray.location);

  /* ---- the live database was never touched ---- */
  if (liveOrdersBefore !== null) {
    check(Number(get(liveDb, "SELECT count(*) AS n FROM orders").n) === liveOrdersBefore, "the live database still has the same orders", `${liveOrdersBefore} before`);
  }
  check(dbFile !== liveDb && existsSync(dbFile), "everything happened in the throwaway database", dbFile);
} catch (e) {
  check(false, "drill aborted", e?.message ?? String(e));
  if (output.length) console.error(`\n— app output (last 30 lines) —\n${output.slice(-30).join("\n")}`);
} finally {
  stopApp();
  if (gateway) await new Promise((done) => gateway.server.close(done)).catch(() => {});
  rmSync(root, { recursive: true, force: true });
  // the drill's private build cache (see NEXT_DIST_DIR in next.config.ts)
  rmSync(join(APP, distDir), { recursive: true, force: true });
}

if (failures) {
  console.error(`\n${failures} payment check(s) failed`);
  process.exit(1);
}
console.log("\npayment drill passed: checkout → gateway → verify → paid, on a throwaway database");
