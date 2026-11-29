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
import { existsSync, mkdtempSync, rmSync } from "node:fs";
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
const READY_MS = 180_000; // a cold `next dev` on a slow machine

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
    const send = (code, payload) => {
      res.writeHead(code, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(JSON.stringify(payload));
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
function run(file, sql, ...args) {
  const db = new Database(file);
  try {
    return db.prepare(sql).run(...args);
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
// a fixed private build cache, so the drill never fights a running dev server
// for .next (next.config.ts reads it back), and tsconfig already lists its types
const DIST = ".next-drill";
// the app's payment sweep tick (PAYMENT_SWEEP_INTERVAL_MS): short enough to wait on
const SWEEP_MS = 15_000;
const output = [];
let app = null;
let gateway = null;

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
  const site = `http://127.0.0.1:${port}`;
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
    NEXT_DIST_DIR: DIST,
    PAYMENT_SWEEP_INTERVAL_MS: String(SWEEP_MS),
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
  run(dbFile, "DELETE FROM settings WHERE key IN ('payments','sms','shipping')"); // env/defaults win from here
  // a product page prices a product, which is what seeds a fresh database
  await fetch(`${site}/p/1`, { signal: AbortSignal.timeout(60_000) }).catch(() => {});
  const product = get(
    dbFile,
    `SELECT id, json_extract(data_json,'$.price') AS price FROM products
      WHERE hidden = 0
        AND json_extract(data_json,'$.out') IS NULL
        AND json_extract(data_json,'$.soon') IS NULL
        AND json_extract(data_json,'$.price') > 0
      ORDER BY id LIMIT 1`,
  );
  need(!!product, "the catalogue has something sellable to buy", JSON.stringify(product));
  const PRICE = Number(product.price);

  /* counted stock, so "paid takes the units ordered" is measured instead of
     assumed, and there is a shelf to empty: two units bought leaves one, and
     selling that one has to make the next checkout fail. */
  const STOCK = 3;
  const QTY = 2;
  run(dbFile, "UPDATE products SET data_json = json_set(data_json, '$.stock', ?) WHERE id = ?", STOCK, product.id);
  const stock = () => Number(get(dbFile, "SELECT json_extract(data_json,'$.stock') AS n FROM products WHERE id = ?", product.id).n);
  const sales = (id) => all(dbFile, "SELECT delta, after, reason FROM stock_moves WHERE order_id = ?", id);

  const { DEFAULT_SHIPPING, quoteAll } = await import("../src/lib/shippingMethods.ts");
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
  const first = await checkout({ items: [{ id: String(product.id), qty: QTY }] });
  need(first.status === 200 && first.body.orderId && first.body.redirectUrl, "checkout creates an order and a StartPay URL", JSON.stringify(first));

  const o1 = order(first.body.orderId);
  need(!!o1, "the pending order is in the database", first.body.orderId);
  check(o1.status === "pending", "the order is pending payment", o1.status);
  check(o1.provider === "zarinpal", "the order remembers its gateway", o1.provider);

  const authority = first.body.redirectUrl.split("/pg/StartPay/")[1] ?? "";
  check(first.body.redirectUrl.startsWith(`http://127.0.0.1:${gateway.port}/pg/StartPay/`), "the shopper is sent to the gateway", first.body.redirectUrl);
  check(o1.payment_token === authority, "the authority in the URL is stored on the order", o1.payment_token);

  const authorised = gateway.requests.get(authority);
  need(!!authorised, "the gateway received the payment request", [...gateway.requests.keys()].join(","));
  check(authorised.amount === Number(o1.total) * 10, "the gateway is asked for Rial = Toman × 10", `${authorised.amount} Rial for ${o1.total} Toman`);
  check(authorised.merchant_id === MERCHANT, "the request carries the configured merchant id", authorised.merchant_id);
  check(authorised.metadata?.order_id === o1.id, "the gateway call belongs to this order", JSON.stringify(authorised.metadata));
  check(authorised.callback_url === `${site}/api/payment/zarinpal/callback?order=${o1.id}`, "the callback comes back to this order", authorised.callback_url);

  const shipPrice = quoteAll(DEFAULT_SHIPPING, { province: BUYER.province, city: BUYER.city }, Number(o1.subtotal)).find((q) => q.id === o1.shipping_method)?.price;
  check(Number(o1.subtotal) === PRICE * QTY, `${QTY} units are priced per unit, not once`, `${o1.subtotal} vs ${PRICE} × ${QTY}`);
  check(Number(o1.total) === Number(o1.subtotal) + Number(o1.shipping), "total = items + shipping", `${o1.subtotal} + ${o1.shipping} ≠ ${o1.total}`);
  check(shipPrice === Number(o1.shipping), "shipping was priced by the shop's own rules", `${o1.shipping} vs ${shipPrice}`);

  check(stock() === STOCK, "an unpaid order holds no stock", `${stock()} of ${STOCK}`);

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
  check(stock() === STOCK - QTY, `paying for ${QTY} takes exactly ${QTY}`, `${stock()} of ${STOCK}`);
  const sale = sales(o1.id);
  check(sale.length === 1 && sale[0].delta === -QTY && sale[0].reason === "sale" && sale[0].after === STOCK - QTY, `one sale movement for ${QTY} units, logged once`, JSON.stringify(sale));

  /* the customer's receipt */
  const receipt = await fetch(back.location, { signal: AbortSignal.timeout(60_000) });
  const receiptHtml = await receipt.text();
  check(receipt.status === 200 && /پرداخت/.test(receiptHtml), "the order page renders for the buyer", String(receipt.status));

  /* the receipt goes out through the SMS layer (console provider here), not just onto a page */
  const receiptSms = await (async () => {
    for (let i = 0; i < 24; i++) {
      const rows = all(dbFile, "SELECT kind, phone, ok, text FROM sms_log WHERE kind = 'order_paid'");
      if (rows.length) return rows;
      await sleep(250);
    }
    return [];
  })();
  check(receiptSms.length === 1 && Number(receiptSms[0].ok) === 1 && receiptSms[0].phone === paid.phone,
    "paying texts the buyer exactly one receipt", JSON.stringify(receiptSms[0] ?? "no order_paid row"));

  /* ---- a refreshed or replayed callback changes nothing ---- */
  const verifiesBeforeReplay = gateway.verifies.length;
  const again = await callback({ Authority: authority, Status: "OK", order: o1.id });
  check(again.status === 303 && again.location === back.location, "a replayed callback redirects the same way", again.location);
  // the order is no longer pending, so the replay is answered from the database
  check(gateway.verifies.length === verifiesBeforeReplay, "a replay is not re-verified (the order is settled)", `${gateway.verifies.length - verifiesBeforeReplay} verify call(s)`);
  check(String(order(o1.id).payment_ref) === String(authorised.refId), "the reference did not change", order(o1.id).payment_ref);
  check(all(dbFile, "SELECT type FROM order_events WHERE order_id = ? AND type = 'paid'", o1.id).length === 1, "points were not awarded twice");
  check(stock() === STOCK - QTY && sales(o1.id).length === 1, "a replayed callback takes no stock", `${stock()} of ${STOCK}, ${sales(o1.id).length} movement(s)`);

  /* ---- a cancelled payment: no verify, no money ---- */
  const verifiesBeforeCancel = gateway.verifies.length;
  const second = await checkout();
  need(second.status === 200, "a second checkout starts", JSON.stringify(second));
  const cancelledAuthority = second.body.redirectUrl.split("/pg/StartPay/")[1];
  const cancelledBack = await callback({ Authority: cancelledAuthority, Status: "NOK", order: second.body.orderId });
  check(cancelledBack.status === 303, "a cancelled payment still returns the buyer to their order", String(cancelledBack.status));
  const o2 = order(second.body.orderId);
  check(o2.status === "failed", "the order is marked failed", o2.status);
  check(/لغو|ناموفق/.test(o2.error ?? ""), "the reason reaches the order", o2.error);
  check(gateway.verifies.length === verifiesBeforeCancel, "a cancelled payment is never verified", `${gateway.verifies.length - verifiesBeforeCancel} verify call(s)`);

  /* ---- someone else's authority is refused, and nothing is verified ---- */
  const verifiesBeforeTamper = gateway.verifies.length;
  const third = await checkout();
  need(third.status === 200, "a third checkout starts", JSON.stringify(third));
  const tampered = await callback({ Authority: `S${"0".repeat(34)}`, Status: "OK", order: third.body.orderId });
  check(tampered.status === 303, "a tampered authority is not a crash", String(tampered.status));
  const o3 = order(third.body.orderId);
  check(o3.status === "failed", "a tampered callback cannot pay an order", o3.status);
  check(/مطابقت ندارد/.test(o3.error ?? ""), "the mismatch is recorded on the order", o3.error);
  check(gateway.verifies.length === verifiesBeforeTamper, "the gateway was not asked to verify a stranger's authority", `${gateway.verifies.length - verifiesBeforeTamper} verify call(s)`);

  /* ---- a callback that arrives after the stock hold has lapsed must not settle ---- */
  const late = await checkout();
  need(late.status === 200, "a checkout starts that will be paid late", JSON.stringify(late));
  // the shopper sat on the bank page: by now the order is past its 30-minute hold
  run(dbFile, "UPDATE orders SET created_at = ? WHERE id = ?", new Date(Date.now() - 31 * 60_000).toISOString(), late.body.orderId);
  const stockBeforeLate = stock();
  const verifiesBeforeLate = gateway.verifies.length;
  const lateBack = await callback({ Authority: late.body.redirectUrl.split("/pg/StartPay/")[1] ?? "", Status: "OK", order: late.body.orderId });
  check(lateBack.status === 303, "a late callback still returns the buyer to their order", String(lateBack.status));
  const o4 = order(late.body.orderId);
  check(o4.status === "failed", "a callback after the hold lapsed does not pay", o4.status);
  check(/مهلت/.test(o4.error ?? ""), "…it says the payment window closed", o4.error);
  check(gateway.verifies.length === verifiesBeforeLate, "an expired order is never verified", `${gateway.verifies.length - verifiesBeforeLate} verify call(s)`);
  check(stock() === stockBeforeLate, "an expired order takes no stock", `${stock()} of ${STOCK}`);

  /* ---- an unknown order id goes back to checkout, not into an order ---- */

  const stray = await callback({ Authority: `S${"1".repeat(34)}`, Status: "OK", order: "SSNOSUCHORDER" });
  check(stray.status === 303 && stray.location === `${site}/checkout?error=order`, "an unknown order falls back to checkout", stray.location);

  /* ---- a lapsed order is closed by the next checkout, not left sitting as stale ----
     the admin monitor counts "stale" as status = 'pending' AND older than 15 minutes,
     so an order past its 30-minute window inflates that number until someone closes it. */
  // pending rows older than N minutes: 15 is the monitor's "stale" cutoff, 31 is just past the window
  const pendingOlderThan = (min) => Number(get(dbFile, "SELECT count(*) AS n FROM orders WHERE status = 'pending' AND created_at <= ?", new Date(Date.now() - min * 60_000).toISOString()).n);
  // a snapshot of the live database can already hold old pending rows; measure the change, not the total
  const expiredBaseline = pendingOlderThan(31), staleBaseline = pendingOlderThan(15);

  const abandoned = await checkout();
  need(abandoned.status === 200, "a shopper starts a checkout and never pays", JSON.stringify(abandoned));
  // they left at the bank page: the window closed long ago and the row is still pending
  run(dbFile, "UPDATE orders SET created_at = ? WHERE id = ?", new Date(Date.now() - 31 * 60_000).toISOString(), abandoned.body.orderId);
  const stockBeforeSweep = stock();
  const verifiesBeforeSweep = gateway.verifies.length;
  check(pendingOlderThan(31) === expiredBaseline + 1, "an abandoned order sits as pending past its window", `${pendingOlderThan(31)} of ${expiredBaseline + 1}`);
  check(pendingOlderThan(15) === staleBaseline + 1, "…and the monitor counts it as stale", `${pendingOlderThan(15)} of ${staleBaseline + 1}`);

  /* ---- asking for more than the shelf has is refused before anyone pays ---- */
  const tooMany = await checkout({ items: [{ id: String(product.id), qty: STOCK }] });
  check(tooMany.status === 409, "a cart larger than the stock is refused with 409", String(tooMany.status));
  check(/فقط ۱ عدد موجود است/.test(tooMany.body.error ?? ""), "…saying exactly how many are left", tooMany.body.error);

  /* that checkout had to sweep first, so the abandoned order is closed and no longer stale */
  const swept = order(abandoned.body.orderId);
  const sweptEvent = all(dbFile, "SELECT actor, note FROM order_events WHERE order_id = ? AND type = 'failed'", abandoned.body.orderId)[0];
  check(swept.status === "failed", "the next checkout sweeps the lapsed order to failed", swept.status);
  check(/مهلت/.test(swept.error ?? ""), "…with the same reason the callback path records", swept.error);
  check(sweptEvent?.actor === "system", "…recorded as closed by the system, not by a gateway reply", JSON.stringify(sweptEvent));
  check(pendingOlderThan(31) === 0, "nothing past its window is left pending", String(pendingOlderThan(31)));
  check(pendingOlderThan(15) === staleBaseline - expiredBaseline, "…so the stale count is only the orders still inside their window", `${pendingOlderThan(15)} of ${staleBaseline - expiredBaseline}`);
  check(gateway.verifies.length === verifiesBeforeSweep, "a swept order is never verified", `${gateway.verifies.length - verifiesBeforeSweep} verify call(s)`);
  check(stock() === stockBeforeSweep, "a swept order takes no stock", `${stock()} of ${stockBeforeSweep}`);

  /* ---- the last unit is held by someone paying, so it is sold out for everyone else ---- */
  const holdLast = await checkout();
  need(holdLast.status === 200, "the last counted unit can still be put in a cart", JSON.stringify(holdLast));
  const heldOut = await checkout();
  check(heldOut.status === 409 && /همین الان تمام شد/.test(heldOut.body.error ?? ""), "a unit held by a pending payment is sold out to the next buyer", `${heldOut.status} ${heldOut.body.error ?? ""}`);

  /* ---- that payment goes through, and the shelf is empty ---- */
  const lastBack = await callback({ Authority: holdLast.body.redirectUrl.split("/pg/StartPay/")[1] ?? "", Status: "OK", order: holdLast.body.orderId });
  check(lastBack.status === 303 && order(holdLast.body.orderId)?.status === "paid", "the held last unit is paid for", `${lastBack.status} ${order(holdLast.body.orderId)?.status}`);
  check(stock() === 0, "the count reaches zero, not below", `${stock()} of ${STOCK}`);
  const soldOut = await checkout();
  check(soldOut.status === 400 && /قابل خرید نیست/.test(soldOut.body.error ?? ""), "a product at zero is not buyable at all", `${soldOut.status} ${soldOut.body.error ?? ""}`);

  /* ---- the timer closes a lapsed order with nobody watching: no request is made below ---- */
  const tickId = "SSTIMERTICK01";
  const tickAt = new Date(Date.now() - 31 * 60_000).toISOString();
  run(dbFile, `INSERT INTO orders (id, created_at, updated_at, status, provider, customer_name, phone, city, address, postal_code, subtotal, shipping, total, items_json)
    VALUES (?, ?, ?, 'pending', 'zarinpal', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    tickId, tickAt, tickAt, "خریدار رهاشده", "09120000002", "تهران", "خیابان رهاشده، پلاک ۲", "1234567890", 100, 0, 100, "[]");
  const tickStart = Date.now();
  while (Date.now() - tickStart < SWEEP_MS + 20_000 && order(tickId).status === "pending") await sleep(500);
  const tickOrder = order(tickId);
  const tickEvent = all(dbFile, "SELECT actor FROM order_events WHERE order_id = ? AND type = 'failed'", tickId)[0];
  check(tickOrder?.status === "failed" && tickEvent?.actor === "system",
    "the sweep timer closes a lapsed order on its own, with no checkout and no monitor read",
    `${tickOrder?.status} / actor=${tickEvent?.actor} after ${Math.round((Date.now() - tickStart) / 1000)}s, tick=${SWEEP_MS / 1000}s`);

  /* ---- the last stretch of the window gets one nudge, while paying is still possible ---- */
  const soonId = "SSREMINDER01";
  const soonAt = new Date(Date.now() - 25 * 60_000).toISOString(); // five minutes left of the 30-minute window
  run(dbFile, `INSERT INTO orders (id, created_at, updated_at, status, provider, customer_name, phone, city, address, postal_code, subtotal, shipping, total, items_json)
    VALUES (?, ?, ?, 'pending', 'zarinpal', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    soonId, soonAt, soonAt, "خریدار در آستانه پایان", "09120000003", "تهران", "خیابان نزدیک، پلاک ۳", "1234567890", 100, 0, 100, "[]");
  const nudgeStart = Date.now();
  while (Date.now() - nudgeStart < SWEEP_MS + 20_000 && !order(soonId).reminded_at) await sleep(500);
  const soon = order(soonId);
  const soonSms = all(dbFile, "SELECT phone, ok, text FROM sms_log WHERE phone = ? AND kind = 'cart'", "09120000003");
  const soonEvent = all(dbFile, "SELECT note, actor FROM order_events WHERE order_id = ? AND type = 'reminder'", soonId)[0];
  check(soon.status === "pending" && !!soon.reminded_at,
    "a shopper whose payment window is about to close is reminded, and the order stays open",
    `${soon.status} after ${Math.round((Date.now() - nudgeStart) / 1000)}s`);
  check(soonSms.length === 1 && Number(soonSms[0].ok) === 1 && /\/r\//.test(String(soonSms[0].text)),
    "…with one SMS carrying the link that refills their cart", JSON.stringify(soonSms[0] ?? "no cart row"));
  check(/مهلت پرداخت/.test(String(soonEvent?.note ?? "")) && soonEvent?.actor === "system",
    "…recorded on the order's timeline as sent by the system", `${soonEvent?.actor}: ${soonEvent?.note}`);

  /* ---- nothing but paid orders moved stock ---- */
  const moves = all(dbFile, "SELECT order_id, delta, reason FROM stock_moves ORDER BY id");
  const paidIds = [o1.id, holdLast.body.orderId];
  check(moves.length === 2 && moves.every((m) => m.reason === "sale" && paidIds.includes(m.order_id)), "only the paid orders moved stock", JSON.stringify(moves));
  check(moves.reduce((s, m) => s + Number(m.delta), 0) === -STOCK, "…by exactly the units sold", JSON.stringify(moves));

  check(all(dbFile, "SELECT id FROM sms_log WHERE phone = '09120000003'").length === 1,
    "the reminder is not repeated on later ticks",
    `${all(dbFile, "SELECT id FROM sms_log WHERE phone = '09120000003'").length} message(s)`);

  /* ---- the live database was never touched ---- */
  if (liveOrdersBefore !== null) {
    check(Number(get(liveDb, "SELECT count(*) AS n FROM orders").n) === liveOrdersBefore, "the live database still has the same orders", `${liveOrdersBefore} before`);
  }
} catch (e) {
  check(false, "drill aborted", e?.message ?? String(e));
  if (output.length) console.error(`\n— app output (last 30 lines) —\n${output.slice(-30).join("\n")}`);
} finally {
  stopApp();
  if (gateway) await new Promise((done) => gateway.server.close(done)).catch(() => {});
  rmSync(root, { recursive: true, force: true });
  rmSync(join(APP, DIST), { recursive: true, force: true });
}

if (failures) {
  console.error(`\n${failures} payment check(s) failed`);
  process.exit(1);
}
console.log("\npayment drill passed: checkout → gateway → verify → paid, on a throwaway database");
