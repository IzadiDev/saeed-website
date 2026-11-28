import "server-only";
import { createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";
import { sendOtp } from "./sms";

/*
 * Customer accounts
 *  - Register/login with mobile + password (scrypt).
 *  - Phone must be verified with a 6-digit SMS code (OTP) from the account panel.
 *    Until verified, guest orders placed with that phone are NOT linked (prevents
 *    someone registering another person's number to read their orders).
 *  - Sessions: random token in an httpOnly cookie; only its hash is stored.
 *  - OTP: hashed, 2-minute expiry, 5 attempts, 60s resend cooldown,
 *    max 8 per phone/day and 20 per IP/day.
 */

const COOKIE = "ss_sess";
const SESSION_DAYS = 30;
const OTP_TTL_MS = 2 * 60_000, OTP_COOLDOWN_MS = 60_000, OTP_MAX_TRIES = 5;

const secret = () => process.env.CUSTOMER_SECRET || process.env.ORDER_SECRET || "dev-only-customer-secret";
const now = () => new Date().toISOString();
const sha = (s: string) => createHmac("sha256", secret()).update(s).digest("hex");

export interface Customer {
  id: number; phone: string; name: string; verified: boolean; verifiedAt: string | null;
  address: { province?: string; city: string; address: string; postalCode: string } | null; createdAt: string;
}
type Row = Record<string, string | number | null>;
const toCustomer = (r: Row): Customer => ({
  id: Number(r.id), phone: String(r.phone), name: String(r.name), verified: !!r.phone_verified_at, verifiedAt: (r.phone_verified_at as string) ?? null,
  address: r.address_json ? JSON.parse(String(r.address_json)) : null, createdAt: String(r.created_at),
});

/* ---------------- phone helpers ---------------- */
export const enDigits = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export const normalizePhone = (raw: string) =>
  enDigits(raw).replace(/[\s-]/g, "").replace(/^\+98/, "0").replace(/^0098/, "0").replace(/^9(\d{9})$/, "09$1");
export const validPhone = (p: string) => /^09\d{9}$/.test(p);
export const maskPhone = (p: string) => `${p.slice(0, 4)}***${p.slice(-4)}`;

/* ---------------- passwords ---------------- */
function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("base64")}:${scryptSync(pw, salt, 64).toString("base64")}`;
}
function checkPassword(pw: string, stored: string) {
  const [, s, h] = stored.split(":");
  if (!s || !h) return false;
  const exp = Buffer.from(h, "base64");
  return timingSafeEqual(scryptSync(pw, Buffer.from(s, "base64"), exp.length), exp);
}
const DUMMY_HASH = hashPassword(randomBytes(8).toString("hex")); // equalise timing for unknown phones

/* ---------------- throttling (in-memory, per process) ---------------- */
const g = globalThis as unknown as { __custLimits?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__custLimits ??= new Map());
function limited(key: string, max: number, windowMs: number) {
  const list = (hits.get(key) ?? []).filter((t) => t > Date.now() - windowMs);
  hits.set(key, list);
  return list.length >= max;
}
const hit = (key: string) => hits.set(key, [...(hits.get(key) ?? []), Date.now()]);

/* ---------------- accounts ---------------- */
export function findByPhone(phone: string): (Customer & { passwordHash: string }) | null {
  const r = db().prepare("SELECT * FROM customers WHERE phone = ?").get(phone) as Row | undefined;
  return r ? { ...toCustomer(r), passwordHash: String(r.password_hash) } : null;
}
export function getCustomerById(id: number): Customer | null {
  const r = db().prepare("SELECT * FROM customers WHERE id = ?").get(id) as Row | undefined;
  return r ? toCustomer(r) : null;
}

export function register(input: { name: string; phone: string; password: string }, ip: string): { customer?: Customer; error?: string; fields?: Record<string, string> } {
  const fields: Record<string, string> = {};
  const phone = normalizePhone(input.phone), name = input.name.trim().slice(0, 80);
  if (name.length < 3) fields.name = "نام و نام خانوادگی را وارد کنید";
  if (!validPhone(phone)) fields.phone = "شماره موبایل معتبر نیست";
  if (input.password.length < 8) fields.password = "رمز عبور حداقل ۸ کاراکتر";
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  if (limited(`reg:${ip}`, 5, 60 * 60_000)) return { error: "تعداد ثبت‌نام از این دستگاه زیاد است. بعداً تلاش کنید." };
  hit(`reg:${ip}`);
  if (findByPhone(phone)) return { error: "این شماره قبلاً ثبت‌نام کرده است. وارد شوید.", fields: { phone: "این شماره قبلاً ثبت شده" } };
  const r = db().prepare("INSERT INTO customers (phone, name, password_hash, created_at) VALUES (?, ?, ?, ?)").run(phone, name, hashPassword(input.password), now());
  return { customer: getCustomerById(Number(r.lastInsertRowid))! };
}

export function login(phoneRaw: string, password: string, ip: string): { customer?: Customer; error?: string } {
  const phone = normalizePhone(phoneRaw);
  if (limited(`login:${phone}`, 8, 15 * 60_000) || limited(`login-ip:${ip}`, 30, 15 * 60_000)) return { error: "تلاش‌های زیاد. ۱۵ دقیقه دیگر امتحان کنید." };
  const c = validPhone(phone) ? findByPhone(phone) : null;
  const ok = checkPassword(password, c?.passwordHash ?? DUMMY_HASH) && !!c;
  if (!ok) { hit(`login:${phone}`); hit(`login-ip:${ip}`); return { error: "شماره موبایل یا رمز عبور اشتباه است" }; }
  db().prepare("UPDATE customers SET last_login_at = ? WHERE id = ?").run(now(), c!.id);
  return { customer: c! };
}

export function updateProfile(id: number, data: { name?: string; address?: Customer["address"] }) {
  if (data.name) db().prepare("UPDATE customers SET name = ? WHERE id = ?").run(data.name.slice(0, 80), id);
  if (data.address) db().prepare("UPDATE customers SET address_json = ? WHERE id = ?").run(JSON.stringify(data.address), id);
}

export function setPassword(id: number, password: string) {
  db().prepare("UPDATE customers SET password_hash = ? WHERE id = ?").run(hashPassword(password), id);
  db().prepare("DELETE FROM customer_sessions WHERE customer_id = ?").run(id); // log out everywhere
}

/* ---------------- sessions ---------------- */
export async function startCustomerSession(customerId: number) {
  const token = randomBytes(32).toString("base64url");
  const exp = new Date(Date.now() + SESSION_DAYS * 864e5);
  db().prepare("INSERT INTO customer_sessions (token_hash, customer_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(sha(token), customerId, now(), exp.toISOString());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: exp });
}

export async function endCustomerSession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) db().prepare("DELETE FROM customer_sessions WHERE token_hash = ?").run(sha(t));
  jar.set(COOKIE, "", { path: "/", maxAge: 0 });
}

/** The logged-in customer for this request, or null. */
export async function currentCustomer(): Promise<Customer | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const r = db().prepare("SELECT customer_id, expires_at FROM customer_sessions WHERE token_hash = ?").get(sha(t)) as Row | undefined;
  if (!r || String(r.expires_at) < now()) return null;
  return getCustomerById(Number(r.customer_id));
}

/* ---------------- OTP ---------------- */
export type OtpPurpose = "verify" | "reset";

/** Sends a code. Returns seconds until a resend is allowed, or an error. */
export async function requestOtp(phone: string, purpose: OtpPurpose, ip: string): Promise<{ ok?: true; wait?: number; error?: string }> {
  if (!validPhone(phone)) return { error: "شماره موبایل معتبر نیست" };
  const last = db().prepare("SELECT created_at FROM otps WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1").get(phone, purpose) as Row | undefined;
  if (last) {
    const wait = Math.ceil((Date.parse(String(last.created_at)) + OTP_COOLDOWN_MS - Date.now()) / 1000);
    if (wait > 0) return { wait, error: `${wait} ثانیه دیگر می‌توانید دوباره درخواست دهید` };
  }
  const day = new Date(Date.now() - 864e5).toISOString();
  const perPhone = Number((db().prepare("SELECT COUNT(*) AS n FROM otps WHERE phone = ? AND created_at > ?").get(phone, day) as Row).n);
  const perIp = Number((db().prepare("SELECT COUNT(*) AS n FROM otps WHERE ip = ? AND created_at > ?").get(ip, day) as Row).n);
  if (perPhone >= 8 || perIp >= 20) return { error: "سقف ارسال کد برای امروز پر شده است" };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  // invalidate older codes for this phone/purpose
  db().prepare("UPDATE otps SET consumed = 1 WHERE phone = ? AND purpose = ? AND consumed = 0").run(phone, purpose);
  db().prepare("INSERT INTO otps (phone, purpose, code_hash, ip, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(phone, purpose, sha(`${phone}:${purpose}:${code}`), ip, now(), new Date(Date.now() + OTP_TTL_MS).toISOString());
  try {
    await sendOtp(phone, code);
  } catch (e) {
    console.error("[otp] send failed:", (e as Error).message);
    return { error: "ارسال پیامک ناموفق بود. لحظاتی بعد دوباره تلاش کنید." };
  }
  return { ok: true, wait: OTP_COOLDOWN_MS / 1000 };
}

/** Checks a code; consumes it on success. */
export function checkOtp(phone: string, purpose: OtpPurpose, codeRaw: string): { ok?: true; error?: string } {
  const code = enDigits(codeRaw).replace(/\s/g, "");
  const r = db().prepare("SELECT * FROM otps WHERE phone = ? AND purpose = ? AND consumed = 0 ORDER BY id DESC LIMIT 1").get(phone, purpose) as Row | undefined;
  if (!r || String(r.expires_at) < now()) return { error: "کد منقضی شده است؛ کد جدید بگیرید" };
  if (Number(r.attempts) >= OTP_MAX_TRIES) return { error: "تلاش‌های زیاد؛ کد جدید بگیرید" };
  db().prepare("UPDATE otps SET attempts = attempts + 1 WHERE id = ?").run(r.id);
  const expected = Buffer.from(String(r.code_hash)), got = Buffer.from(sha(`${phone}:${purpose}:${code}`));
  if (!/^\d{6}$/.test(code) || !timingSafeEqual(expected, got)) return { error: "کد وارد شده اشتباه است" };
  db().prepare("UPDATE otps SET consumed = 1 WHERE id = ?").run(r.id);
  return { ok: true };
}

export function markPhoneVerified(id: number) {
  db().prepare("UPDATE customers SET phone_verified_at = ? WHERE id = ? AND phone_verified_at IS NULL").run(now(), id);
}

/* ---------------- admin ---------------- */
export function listCustomers(q = "", limit = 50, offset = 0) {
  const like = `%${q}%`;
  const rows = db().prepare(`SELECT c.*, COUNT(o.id) FILTER (WHERE o.status = 'paid') AS orders, COALESCE(SUM(o.total) FILTER (WHERE o.status = 'paid'), 0) AS spent
      FROM customers c LEFT JOIN orders o ON o.customer_id = c.id OR (c.phone_verified_at IS NOT NULL AND o.phone = c.phone)
      WHERE c.phone LIKE ? OR c.name LIKE ? GROUP BY c.id ORDER BY c.id DESC LIMIT ? OFFSET ?`).all(like, like, limit, offset) as Row[];
  const total = Number((db().prepare("SELECT COUNT(*) AS n FROM customers WHERE phone LIKE ? OR name LIKE ?").get(like, like) as Row).n);
  return { customers: rows.map((r) => ({ ...toCustomer(r), orders: Number(r.orders), spent: Number(r.spent), lastLoginAt: (r.last_login_at as string) ?? null })), total };
}
