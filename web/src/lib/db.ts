import "server-only";
import { Database } from "./sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { PricedLine } from "./pricing";
import { newOrderId } from "./order-id";

/* Single-file SQLite via Node's built-in driver (Node ≥ 22.13): no native deps.
   Swap for Postgres later by re-implementing the functions below. */

const path = resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH || "./data/shop.db");
const g = globalThis as unknown as { __shopDb?: Database };

export function db(): Database {
  if (g.__shopDb) return g.__shopDb;
  mkdirSync(dirname(path), { recursive: true });
  const d = new Database(path);
  d.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS orders (
      seq            INTEGER PRIMARY KEY AUTOINCREMENT,
      id             TEXT UNIQUE NOT NULL,
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL,
      paid_at        TEXT,
      status         TEXT NOT NULL CHECK (status IN ('pending','paid','failed','cancelled')),
      provider       TEXT NOT NULL,
      payment_token  TEXT,
      payment_ref    TEXT,
      customer_name  TEXT NOT NULL,
      phone          TEXT NOT NULL,
      city           TEXT NOT NULL,
      address        TEXT NOT NULL,
      postal_code    TEXT,
      subtotal       INTEGER NOT NULL,
      shipping       INTEGER NOT NULL,
      total          INTEGER NOT NULL,
      torob_clid     TEXT,
      items_json     TEXT NOT NULL,
      error          TEXT
    );
    CREATE INDEX IF NOT EXISTS orders_paid_at ON orders(paid_at);
    CREATE INDEX IF NOT EXISTS orders_token ON orders(payment_token);
    -- the payment sweep looks for pending orders older than the hold, once a minute
    CREATE INDEX IF NOT EXISTS orders_status_created ON orders(status, created_at);
    CREATE TABLE IF NOT EXISTS products (
      id         INTEGER PRIMARY KEY,
      data_json  TEXT NOT NULL,
      hidden     INTEGER NOT NULL DEFAULT 0,
      added      TEXT NOT NULL,
      updated    TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS packs (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      data_json  TEXT NOT NULL,
      hidden     INTEGER NOT NULL DEFAULT 0,
      sort       INTEGER NOT NULL DEFAULT 0,
      updated    TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS posts (
      slug        TEXT PRIMARY KEY,
      title       TEXT NOT NULL,
      description TEXT NOT NULL,
      date        TEXT NOT NULL,
      author      TEXT NOT NULL,
      cover       TEXT NOT NULL,
      tags_json   TEXT NOT NULL,
      products_json TEXT NOT NULL,
      body_md     TEXT NOT NULL,
      published   INTEGER NOT NULL DEFAULT 1,
      updated_at  TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_events (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id   TEXT NOT NULL,
      type       TEXT NOT NULL,   -- created | paid | failed | cancelled | fulfilment
      value      TEXT,            -- e.g. new fulfilment state
      note       TEXT,
      actor      TEXT NOT NULL,   -- system | admin | customer | gateway
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS order_events_order ON order_events(order_id);
    CREATE TABLE IF NOT EXISTS customers (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      phone             TEXT UNIQUE NOT NULL,
      name              TEXT NOT NULL,
      password_hash     TEXT NOT NULL,
      phone_verified_at TEXT,
      address_json      TEXT,
      created_at        TEXT NOT NULL,
      last_login_at     TEXT
    );
    CREATE TABLE IF NOT EXISTS customer_sessions (
      token_hash  TEXT PRIMARY KEY,
      customer_id INTEGER NOT NULL,
      created_at  TEXT NOT NULL,
      expires_at  TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS otps (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      phone      TEXT NOT NULL,
      purpose    TEXT NOT NULL,   -- verify | reset
      code_hash  TEXT NOT NULL,
      attempts   INTEGER NOT NULL DEFAULT 0,
      consumed   INTEGER NOT NULL DEFAULT 0,
      ip         TEXT,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS otps_phone ON otps(phone, purpose);
    CREATE TABLE IF NOT EXISTS redirects (
      from_path  TEXT PRIMARY KEY,   -- decoded path, e.g. /category/شامپو-خاویار
      to_path    TEXT NOT NULL,
      hits       INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pages (
      slug       TEXT PRIMARY KEY,   -- e.g. تماس-با-ما  → /تماس-با-ما
      title      TEXT NOT NULL,
      body_md    TEXT NOT NULL,
      meta_description TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id  INTEGER NOT NULL,
      customer_id INTEGER NOT NULL,
      order_id    TEXT NOT NULL,
      author      TEXT NOT NULL,
      rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      body        TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
      reply       TEXT,
      created_at  TEXT NOT NULL,
      UNIQUE (product_id, customer_id)
    );
    CREATE INDEX IF NOT EXISTS reviews_product ON reviews(product_id, status);
    CREATE TABLE IF NOT EXISTS coupons (
      code              TEXT PRIMARY KEY,
      kind              TEXT NOT NULL CHECK (kind IN ('percent','fixed','shipping')),
      value             INTEGER NOT NULL DEFAULT 0,
      min_total         INTEGER NOT NULL DEFAULT 0,
      max_discount      INTEGER,
      starts_at         TEXT,
      ends_at           TEXT,
      usage_limit       INTEGER,
      once_per_customer INTEGER NOT NULL DEFAULT 1,
      first_order_only  INTEGER NOT NULL DEFAULT 0,
      active            INTEGER NOT NULL DEFAULT 1,
      note              TEXT NOT NULL DEFAULT '',
      created_at        TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stock_alerts (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id  INTEGER NOT NULL,
      phone       TEXT NOT NULL,
      created_at  TEXT NOT NULL,
      notified_at TEXT,
      UNIQUE (product_id, phone)
    );
    CREATE TABLE IF NOT EXISTS points_ledger (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      delta       INTEGER NOT NULL,
      reason      TEXT NOT NULL,          -- referral | referred | manual
      ref         TEXT,                   -- what it is for (friend id, admin note…)
      created_at  TEXT NOT NULL,
      UNIQUE (customer_id, reason, ref)
    );
    CREATE TABLE IF NOT EXISTS stock_moves (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id  INTEGER NOT NULL,
      delta       INTEGER NOT NULL,
      reason      TEXT NOT NULL,          -- sale | restock | adjust
      order_id    TEXT,
      note        TEXT,
      after       INTEGER,                -- stock level after this move
      created_at  TEXT NOT NULL,
      UNIQUE (order_id, product_id, reason)
    );
    CREATE INDEX IF NOT EXISTS stock_moves_product ON stock_moves(product_id, id);
    CREATE TABLE IF NOT EXISTS insta_posts (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      image       TEXT NOT NULL,          -- stored on our server (Instagram is filtered in Iran)
      url         TEXT NOT NULL,
      caption     TEXT NOT NULL DEFAULT '',
      ext_id      TEXT UNIQUE,            -- Instagram media id when imported
      hidden      INTEGER NOT NULL DEFAULT 0,
      posted_at   TEXT NOT NULL,
      created_at  TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sms_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      kind       TEXT NOT NULL,
      phone      TEXT NOT NULL,
      provider   TEXT NOT NULL,
      mode       TEXT NOT NULL,
      text       TEXT NOT NULL,
      ok         INTEGER NOT NULL,
      error      TEXT,
      test       INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    -- purchase funnel: product view / add to cart / checkout start, one row each
    -- (the order and payment steps are read from orders, not copied here)
    CREATE TABLE IF NOT EXISTS funnel_events (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      step       TEXT NOT NULL,   -- product | cart | checkout
      visitor    TEXT NOT NULL,   -- anonymous cookie id; no IP, no phone
      subject    TEXT,            -- product id the step was about
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS funnel_events_step ON funnel_events(step, created_at);
  `);
  // orders: fulfilment column (added after first release → migrate in place)
  const cols = (d.prepare("PRAGMA table_info(orders)").all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("fulfilment")) d.exec("ALTER TABLE orders ADD COLUMN fulfilment TEXT NOT NULL DEFAULT 'new'");
  if (!cols.includes("customer_id")) d.exec("ALTER TABLE orders ADD COLUMN customer_id INTEGER");
  if (!cols.includes("tracking_code")) d.exec("ALTER TABLE orders ADD COLUMN tracking_code TEXT");
  if (!cols.includes("carrier")) d.exec("ALTER TABLE orders ADD COLUMN carrier TEXT");
  if (!cols.includes("request")) d.exec("ALTER TABLE orders ADD COLUMN request TEXT"); // pending customer request: cancel | return
  if (!cols.includes("request_reason")) d.exec("ALTER TABLE orders ADD COLUMN request_reason TEXT");
  if (!cols.includes("reminded_at")) d.exec("ALTER TABLE orders ADD COLUMN reminded_at TEXT"); // abandoned-cart SMS sent
  if (!cols.includes("province")) d.exec("ALTER TABLE orders ADD COLUMN province TEXT");
  if (!cols.includes("shipping_method")) d.exec("ALTER TABLE orders ADD COLUMN shipping_method TEXT");
  const lcols = (d.prepare("PRAGMA table_info(points_ledger)").all() as { name: string }[]).map((c) => c.name);
  if (lcols.length && !lcols.includes("available_at")) d.exec("ALTER TABLE points_ledger ADD COLUMN available_at TEXT"); // null = spendable now
  if (!cols.includes("points_used")) d.exec("ALTER TABLE orders ADD COLUMN points_used INTEGER NOT NULL DEFAULT 0");
  if (!cols.includes("points_value")) d.exec("ALTER TABLE orders ADD COLUMN points_value INTEGER NOT NULL DEFAULT 0"); // Toman off for redeemed points
  if (!cols.includes("points_earned")) d.exec("ALTER TABLE orders ADD COLUMN points_earned INTEGER NOT NULL DEFAULT 0");
  const ccols = (d.prepare("PRAGMA table_info(customers)").all() as { name: string }[]).map((c) => c.name);
  if (!ccols.includes("referral_code")) d.exec("ALTER TABLE customers ADD COLUMN referral_code TEXT; CREATE UNIQUE INDEX IF NOT EXISTS customers_ref ON customers(referral_code);");
  if (!ccols.includes("referred_by")) d.exec("ALTER TABLE customers ADD COLUMN referred_by INTEGER");
  if (!cols.includes("discount")) d.exec("ALTER TABLE orders ADD COLUMN discount INTEGER NOT NULL DEFAULT 0");
  if (!cols.includes("coupon")) d.exec("ALTER TABLE orders ADD COLUMN coupon TEXT");
  d.exec("CREATE INDEX IF NOT EXISTS orders_customer ON orders(customer_id); CREATE INDEX IF NOT EXISTS orders_phone ON orders(phone);");
  g.__shopDb = d;
  return d;
}

export type OrderStatus = "pending" | "paid" | "failed" | "cancelled";
export interface Order {
  seq: number;
  id: string;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  status: OrderStatus;
  provider: string;
  paymentToken: string | null;
  paymentRef: string | null;
  customer: { name: string; phone: string; province: string | null; city: string; address: string; postalCode: string | null };
  /** id of the chosen shipping method (Admin → ارسال) */
  shippingMethod: string | null;
  subtotal: number;
  shipping: number;
  /** Discount-code reduction on the items (Toman); total = subtotal − discount + shipping. */
  discount: number;
  coupon: string | null;
  total: number;
  remindedAt: string | null;
  pointsUsed: number;
  /** Toman off for redeemed points; total = subtotal − discount − pointsValue + shipping */
  pointsValue: number;
  pointsEarned: number;
  torobClid: string | null;
  items: PricedLine[];
  error: string | null;
  fulfilment: Fulfilment;
  customerId: number | null;
  trackingCode: string | null;
  carrier: string | null;
  request: "cancel" | "return" | null;
  requestReason: string | null;
}

/** Post-payment workflow (like large Iranian stores). */
export const FULFILMENT = ["new", "confirmed", "processing", "shipped", "delivered", "returned"] as const;
export type Fulfilment = (typeof FULFILMENT)[number];

export type Row = Record<string, string | number | null>;
export const toOrder = (r: Row): Order => ({
  seq: Number(r.seq),
  id: String(r.id),
  createdAt: String(r.created_at),
  updatedAt: String(r.updated_at),
  paidAt: (r.paid_at as string) ?? null,
  status: r.status as OrderStatus,
  provider: String(r.provider),
  paymentToken: (r.payment_token as string) ?? null,
  paymentRef: (r.payment_ref as string) ?? null,
  customer: { name: String(r.customer_name), phone: String(r.phone), province: (r.province as string) ?? null, city: String(r.city), address: String(r.address), postalCode: (r.postal_code as string) ?? null },
  shippingMethod: (r.shipping_method as string) ?? null,
  subtotal: Number(r.subtotal),
  shipping: Number(r.shipping),
  discount: Number(r.discount ?? 0),
  coupon: (r.coupon as string) ?? null,
  remindedAt: (r.reminded_at as string) ?? null,
  pointsUsed: Number(r.points_used ?? 0),
  pointsValue: Number(r.points_value ?? 0),
  pointsEarned: Number(r.points_earned ?? 0),
  total: Number(r.total),
  torobClid: (r.torob_clid as string) ?? null,
  items: JSON.parse(String(r.items_json)),
  error: (r.error as string) ?? null,
  fulfilment: ((r.fulfilment as string) ?? "new") as Fulfilment,
  customerId: r.customer_id == null ? null : Number(r.customer_id),
  trackingCode: (r.tracking_code as string) ?? null,
  carrier: (r.carrier as string) ?? null,
  request: ((r.request as string) ?? null) as Order["request"],
  requestReason: (r.request_reason as string) ?? null,
});

const now = () => new Date().toISOString();

export function createOrder(o: {
  provider: string; customer: Order["customer"]; items: PricedLine[];
  subtotal: number; shipping: number; total: number; torobClid: string | null; customerId?: number | null;
  discount?: number; coupon?: string | null; pointsUsed?: number; pointsValue?: number; pointsEarned?: number;
  shippingMethod?: string | null; carrier?: string | null;
}): Order {
  const id = newOrderId(), t = now();
  db().prepare(`INSERT INTO orders (id, created_at, updated_at, status, provider, customer_name, phone, city, address, postal_code,
      subtotal, shipping, total, torob_clid, items_json, customer_id, discount, coupon, points_used, points_value, points_earned, province, shipping_method, carrier) VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, t, t, o.provider, o.customer.name, o.customer.phone, o.customer.city, o.customer.address, o.customer.postalCode,
      o.subtotal, o.shipping, o.total, o.torobClid, JSON.stringify(o.items), o.customerId ?? null, o.discount ?? 0, o.coupon ?? null, o.pointsUsed ?? 0, o.pointsValue ?? 0, o.pointsEarned ?? 0, o.customer.province ?? null, o.shippingMethod ?? null, o.carrier ?? null);
  addEvent(id, "created", null, null, o.customerId ? "customer" : "system");
  return getOrder(id)!;
}

/* ---------------- order events (timeline + live monitor) ---------------- */
export interface OrderEvent { id: number; orderId: string; type: string; value: string | null; note: string | null; actor: string; createdAt: string }
const toEvent = (r: Row): OrderEvent => ({ id: Number(r.id), orderId: String(r.order_id), type: String(r.type), value: (r.value as string) ?? null, note: (r.note as string) ?? null, actor: String(r.actor), createdAt: String(r.created_at) });

export function addEvent(orderId: string, type: string, value: string | null, note: string | null, actor: string) {
  db().prepare("INSERT INTO order_events (order_id, type, value, note, actor, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(orderId, type, value, note, actor, now());
}
export const orderEvents = (orderId: string) => (db().prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY id").all(orderId) as Row[]).map(toEvent);
/** Events after `afterId` joined with their order (for the live monitor). */
export function eventsSince(afterId: number, limit = 50): (OrderEvent & { order: Order })[] {
  const rows = db().prepare("SELECT * FROM order_events WHERE id > ? ORDER BY id DESC LIMIT ?").all(afterId, limit) as Row[];
  return rows.map(toEvent).flatMap((e) => { const o = getOrder(e.orderId); return o ? [{ ...e, order: o }] : []; });
}
export const lastEventId = () => Number((db().prepare("SELECT COALESCE(MAX(id), 0) AS n FROM order_events").get() as Row).n);

export function getOrder(id: string): Order | null {
  const r = db().prepare("SELECT * FROM orders WHERE id = ?").get(id) as Row | undefined;
  return r ? toOrder(r) : null;
}

export function setPaymentToken(id: string, token: string) {
  db().prepare("UPDATE orders SET payment_token = ?, updated_at = ? WHERE id = ?").run(token, now(), id);
}

/** Transition helpers only move forward from the expected state (idempotent callbacks). */
export function markPaid(id: string, ref: string | null): boolean {
  const t = now();
  const ok = db().prepare("UPDATE orders SET status = 'paid', paid_at = ?, updated_at = ?, payment_ref = ?, error = NULL WHERE id = ? AND status = 'pending'")
    .run(t, t, ref, id).changes > 0;
  if (ok) { addEvent(id, "paid", null, ref, "gateway"); moveStock(id, "sale"); }
  return ok;
}
export function markFailed(id: string, error: string, actor = "gateway") {
  if (db().prepare("UPDATE orders SET status = 'failed', updated_at = ?, error = ? WHERE id = ? AND status = 'pending'").run(now(), error.slice(0, 500), id).changes)
    addEvent(id, "failed", null, error.slice(0, 300), actor);
}
export function markCancelled(id: string, note: string | null = null, actor = "admin") {
  if (db().prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'paid'").run(now(), id).changes) {
    addEvent(id, "cancelled", null, note, actor);
    moveStock(id, "restock");
  }
}

/** Orders attributable to Torob (have a torob_clid), purchased after `afterIso`, oldest first. */
export function listTorobOrders(afterIso: string, limit: number): Order[] {
  return (db().prepare(`SELECT * FROM orders WHERE torob_clid IS NOT NULL AND paid_at IS NOT NULL
      AND status IN ('paid','cancelled') AND paid_at > ? ORDER BY paid_at ASC, seq ASC LIMIT ?`)
    .all(afterIso, limit) as Row[]).map(toOrder);
}

/* ---------------- admin queries ---------------- */
export function listOrders(opts: { status?: OrderStatus; requests?: boolean; limit?: number; offset?: number } = {}): { orders: Order[]; total: number } {
  const where = opts.requests ? "WHERE request IS NOT NULL" : opts.status ? "WHERE status = ?" : "";
  const args = opts.requests ? [] : opts.status ? [opts.status] : [];
  const total = Number((db().prepare(`SELECT COUNT(*) AS n FROM orders ${where}`).get(...args) as Row).n);
  const orders = (db().prepare(`SELECT * FROM orders ${where} ORDER BY seq DESC LIMIT ? OFFSET ?`)
    .all(...args, opts.limit ?? 50, opts.offset ?? 0) as Row[]).map(toOrder);
  return { orders, total };
}

export function setFulfilment(id: string, f: Fulfilment, opts: { note?: string | null; trackingCode?: string | null; carrier?: string | null; actor?: string } = {}): boolean {
  const o = getOrder(id);
  if (!o || o.status !== "paid") return false;
  // returning or delivering resolves a pending return request
  const clearReq = f === "returned" || (f === "delivered" && o.request === "cancel") ? ", request = NULL, request_reason = NULL" : "";
  db().prepare(`UPDATE orders SET fulfilment = ?, updated_at = ?, tracking_code = COALESCE(?, tracking_code), carrier = COALESCE(?, carrier)${clearReq} WHERE id = ?`)
    .run(f, now(), opts.trackingCode ?? null, opts.carrier ?? null, id);
  addEvent(id, "fulfilment", f, opts.note ?? null, opts.actor ?? "admin");
  if (f === "returned") {
    moveStock(id, "restock");
    // invite bonuses still in their waiting period are cancelled when the friend's order comes back
    const cid = o.customerId ?? (db().prepare("SELECT id FROM customers WHERE phone = ? AND phone_verified_at IS NOT NULL").get(o.customer.phone) as Row | undefined)?.id;
    if (cid != null) db().prepare("DELETE FROM points_ledger WHERE reason IN ('referral','referred') AND available_at > ? AND ((reason = 'referred' AND customer_id = ?) OR (reason = 'referral' AND ref = ?))").run(now(), Number(cid), String(cid));
  }
  return true;
}

/** Shipment checkpoint shown to the customer (e.g. "رسید به مرکز مبادلات تهران"). */
export function addTrackingUpdate(id: string, note: string, actor = "admin") {
  addEvent(id, "tracking", null, note.slice(0, 200), actor);
  db().prepare("UPDATE orders SET updated_at = ? WHERE id = ?").run(now(), id);
}

/* ---- customer requests (cancel before shipping / return after delivery) ---- */
export function openRequest(id: string, kind: "cancel" | "return", reason: string) {
  db().prepare("UPDATE orders SET request = ?, request_reason = ?, updated_at = ? WHERE id = ? AND request IS NULL").run(kind, reason.slice(0, 300), now(), id);
  addEvent(id, `${kind}_request`, null, reason.slice(0, 300), "customer");
}
export function resolveRequest(id: string, approved: boolean, note: string | null) {
  const o = getOrder(id);
  if (!o?.request) return;
  db().prepare("UPDATE orders SET request = NULL, request_reason = NULL, updated_at = ? WHERE id = ?").run(now(), id);
  addEvent(id, `${o.request}_${approved ? "approved" : "rejected"}`, null, note, "admin");
  if (approved && o.request === "cancel") markCancelled(id, note ?? "لغو به درخواست مشتری", "admin");
  if (approved && o.request === "return") setFulfilment(id, "returned", { note: note ?? "مرجوعی تأیید شد" });
}
export const openRequestsCount = () => Number((db().prepare("SELECT COUNT(*) AS n FROM orders WHERE request IS NOT NULL").get() as Row).n);

/** Orders that belong to a customer: placed while logged in, or (once the phone is verified) placed as guest with that phone. */
export function customerOrders(customerId: number, verifiedPhone: string | null): Order[] {
  const rows = verifiedPhone
    ? db().prepare("SELECT * FROM orders WHERE (customer_id = ? OR phone = ?) AND status IN ('paid','cancelled','pending','failed') ORDER BY seq DESC LIMIT 100").all(customerId, verifiedPhone)
    : db().prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY seq DESC LIMIT 100").all(customerId);
  return (rows as Row[]).map(toOrder);
}

/** Live-monitor numbers. */
export function monitorStats() {
  const since = new Date(Date.now() - 864e5).toISOString();
  const r = db().prepare(`SELECT
      COUNT(*) FILTER (WHERE status = 'pending' AND created_at < ?) AS stale,
      COUNT(*) FILTER (WHERE status = 'pending' AND created_at >= ?) AS in_progress,
      COUNT(*) FILTER (WHERE status = 'paid' AND fulfilment = 'new') AS awaiting,
      COUNT(*) FILTER (WHERE status = 'paid' AND fulfilment IN ('confirmed','processing')) AS processing,
      COUNT(*) FILTER (WHERE status = 'paid' AND fulfilment = 'shipped') AS shipped
    FROM orders`).get(new Date(Date.now() - 15 * 60e3).toISOString(), new Date(Date.now() - 15 * 60e3).toISOString()) as Row;
  const gw = (db().prepare(`SELECT provider,
      COUNT(*) FILTER (WHERE status IN ('paid','cancelled')) AS ok,
      COUNT(*) FILTER (WHERE status = 'failed') AS failed
    FROM orders WHERE created_at >= ? GROUP BY provider`).all(since) as Row[])
    .map((x) => ({ provider: String(x.provider), ok: Number(x.ok), failed: Number(x.failed) }));
  return { stale: Number(r.stale), inProgress: Number(r.in_progress), awaiting: Number(r.awaiting), processing: Number(r.processing), shipped: Number(r.shipped), requests: openRequestsCount(), gateways: gw };
}

export function orderStats(sinceIso: string) {
  const r = db().prepare(`SELECT
      COUNT(*) FILTER (WHERE status = 'paid') AS paid,
      COALESCE(SUM(total) FILTER (WHERE status = 'paid'), 0) AS revenue,
      COUNT(*) FILTER (WHERE status = 'pending') AS pending,
      COUNT(*) FILTER (WHERE status = 'failed') AS failed,
      COUNT(*) FILTER (WHERE status = 'paid' AND fulfilment IN ('new','confirmed','processing')) AS to_ship,
      COUNT(*) FILTER (WHERE status = 'paid' AND torob_clid IS NOT NULL) AS from_torob
    FROM orders WHERE created_at >= ?`).get(sinceIso) as Row;
  return { paid: Number(r.paid), revenue: Number(r.revenue), pending: Number(r.pending), failed: Number(r.failed), toShip: Number(r.to_ship), fromTorob: Number(r.from_torob) };
}

export function revenueByProvider(sinceIso: string) {
  return (db().prepare("SELECT provider, COUNT(*) AS n, SUM(total) AS sum FROM orders WHERE status = 'paid' AND created_at >= ? GROUP BY provider")
    .all(sinceIso) as Row[]).map((r) => ({ provider: String(r.provider), count: Number(r.n), sum: Number(r.sum) }));
}

/* ---------------- key/value settings ---------------- */
export function getSetting<T>(key: string, fallback: T): T {
  const r = db().prepare("SELECT value FROM settings WHERE key = ?").get(key) as Row | undefined;
  try { return r ? (JSON.parse(String(r.value)) as T) : fallback; } catch { return fallback; }
}
export function setSetting(key: string, value: unknown) {
  db().prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, JSON.stringify(value));
}

/* ---------------- stock ----------------
   Products with a numeric `stock` are counted. A paid order takes stock ("sale");
   cancelling or returning it puts it back ("restock"). Every move is logged and
   unique per (order, product, reason), so retries never double-count. */

/** Units of each product in an order (packs expanded into their products). */
export function orderUnits(items: PricedLine[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const l of items) {
    const pack = /^pack(\d+)$/.exec(l.id);
    const ids: number[] = pack
      ? (JSON.parse(String((db().prepare("SELECT data_json FROM packs WHERE id = ?").get(Number(pack[1])) as Row | undefined)?.data_json ?? "{}")).ids ?? [])
      : l.productId ? [l.productId] : /^\d+$/.test(l.id) ? [Number(l.id)] : [];
    for (const pid of ids) out.set(pid, (out.get(pid) ?? 0) + l.qty);
  }
  return out;
}

function moveStock(orderId: string, reason: "sale" | "restock") {
  const o = getOrder(orderId);
  if (!o) return;
  const d = db();
  for (const [pid, qty] of orderUnits(o.items)) {
    const row = d.prepare("SELECT json_extract(data_json, '$.stock') AS stock FROM products WHERE id = ?").get(pid) as Row | undefined;
    if (row?.stock == null) continue; // not counted
    if (reason === "restock" && !d.prepare("SELECT 1 FROM stock_moves WHERE order_id = ? AND product_id = ? AND reason = 'sale'").get(orderId, pid)) continue;
    const delta = reason === "sale" ? -qty : qty;
    const after = Number(row.stock) + delta;
    const ins = d.prepare("INSERT OR IGNORE INTO stock_moves (product_id, delta, reason, order_id, after, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(pid, delta, reason, orderId, after, now());
    if (ins.changes) d.prepare("UPDATE products SET data_json = json_set(data_json, '$.stock', json_extract(data_json, '$.stock') + ?) WHERE id = ?").run(delta, pid);
  }
}

/** Manual stock count from the admin (null = stop counting). */
export function setStock(productId: number, stock: number | null, note: string | null = null) {
  const d = db();
  const row = d.prepare("SELECT json_extract(data_json, '$.stock') AS stock FROM products WHERE id = ?").get(productId) as Row | undefined;
  if (!row) return;
  const before = row.stock == null ? null : Number(row.stock);
  if (before === stock) return;
  if (stock == null) d.prepare("UPDATE products SET data_json = json_remove(data_json, '$.stock') WHERE id = ?").run(productId);
  else d.prepare("UPDATE products SET data_json = json_set(data_json, '$.stock', ?) WHERE id = ?").run(stock, productId);
  d.prepare("INSERT INTO stock_moves (product_id, delta, reason, note, after, created_at) VALUES (?, ?, 'adjust', ?, ?, ?)")
    .run(productId, stock == null ? 0 : stock - (before ?? 0), note ?? (stock == null ? "شمارش موجودی خاموش شد" : before == null ? "شروع شمارش موجودی" : "اصلاح موجودی"), stock, now());
}

export interface StockMove { id: number; delta: number; reason: string; orderId: string | null; note: string | null; after: number | null; createdAt: string }
export const stockMoves = (productId: number, limit = 20): StockMove[] =>
  (db().prepare("SELECT * FROM stock_moves WHERE product_id = ? ORDER BY id DESC LIMIT ?").all(productId, limit) as Row[]).map((r) => ({
    id: Number(r.id), delta: Number(r.delta), reason: String(r.reason), orderId: (r.order_id as string) ?? null, note: (r.note as string) ?? null,
    after: r.after == null ? null : Number(r.after), createdAt: String(r.created_at),
  }));

/** How long an unpaid order holds stock — and, because the two must agree, how
    long its gateway callback may still settle it. */
export const PAYMENT_HOLD_MS = 30 * 60_000;

/** True while a pending order is inside that window, i.e. while it still holds stock. */
export const paymentWindowOpen = (createdAt: string) => Date.now() - new Date(createdAt).getTime() < PAYMENT_HOLD_MS;

/** What both the callback guard and the sweep record, so a shopper reads one reason. */
export const PAYMENT_EXPIRED_ERROR = "مهلت پرداخت ۳۰ دقیقه‌ای تمام شد";

/** Close the pending orders whose window has lapsed: nothing can settle them any
    more (the callback refuses them), and left alone they pile up as "stale" on the
    monitor and as phantom rows in the order list. Called by the timer in
    src/instrumentation.ts and at the next checkout. Returns how many were closed. */
export function expirePendingPayments(): number {
  const cutoff = new Date(Date.now() - PAYMENT_HOLD_MS).toISOString();
  const expired = (db().prepare("SELECT id FROM orders WHERE status = 'pending' AND created_at <= ?").all(cutoff) as Row[]).map((r) => String(r.id));
  for (const id of expired) markFailed(id, PAYMENT_EXPIRED_ERROR, "system");
  return expired.length;
}

/** Units held by orders still at the payment gateway (the last PAYMENT_HOLD_MS). */
export function heldUnits(): Map<number, number> {
  const since = new Date(Date.now() - PAYMENT_HOLD_MS).toISOString();
  const out = new Map<number, number>();
  for (const r of db().prepare("SELECT items_json FROM orders WHERE status = 'pending' AND created_at > ?").all(since) as Row[])
    for (const [pid, q] of orderUnits(JSON.parse(String(r.items_json)))) out.set(pid, (out.get(pid) ?? 0) + q);
  return out;
}
