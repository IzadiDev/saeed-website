import "server-only";
import { ipFrom } from "@/lib/ip";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ADMIN_GATE_HEADER, adminPath } from "./config";
import { gateToken } from "./gate";

/*
 * Admin auth
 *  - ADMIN_PASSWORD_HASH  "scrypt:<salt b64>:<hash b64>" (see README for the one-liner)
 *  - ADMIN_SESSION_SECRET ≥32 random chars, signs the session cookie
 * The session cookie is scoped to the secret admin path, httpOnly, SameSite=Strict,
 * and bound to the password hash (changing the password logs everyone out).
 */

const COOKIE = "ss_adm";
const TTL_MS = 12 * 60 * 60 * 1000;

const secret = () => {
  const s = process.env.ADMIN_SESSION_SECRET || "";
  return s.length >= 32 ? s : null;
};
const passHash = () => process.env.ADMIN_PASSWORD_HASH || "";

/** Admin exists only when path, secret and password are all configured. */
export const adminEnabled = () => Boolean(adminPath() && secret() && /^scrypt:/.test(passHash()));
export const adminBase = () => `/${adminPath()}`;

const sign = (exp: number) => createHmac("sha256", secret()!).update(`${exp}|${passHash()}`).digest("base64url");
const safeEq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export function checkPassword(pw: string): boolean {
  const [, saltB64, hashB64] = passHash().split(":");
  if (!saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const got = scryptSync(pw, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(got, expected);
}

export async function startSession() {
  const exp = Date.now() + TTL_MS;
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: adminBase(), maxAge: TTL_MS / 1000,
  });
}
export async function endSession() {
  (await cookies()).set(COOKIE, "", { path: adminBase(), maxAge: 0 });
}

/** True only for requests that came through the secret path (signed header set by proxy.ts). */
export async function viaGate(): Promise<boolean> {
  const p = adminPath();
  const token = await gateToken(p, secret() ?? "");
  return Boolean(p && adminEnabled() && token && (await headers()).get(ADMIN_GATE_HEADER) === token);
}

export async function isAuthed(): Promise<boolean> {
  if (!(await viaGate())) return false;
  const v = (await cookies()).get(COOKIE)?.value ?? "";
  const [expStr, sig] = v.split(".");
  const exp = Number(expStr);
  return Boolean(sig && exp > Date.now() && safeEq(sig, sign(exp)));
}

/** Use at the top of every admin page and server action. */
export async function requireAdmin() {
  if (!(await viaGate())) notFound();
  if (!(await isAuthed())) redirect(`${adminBase()}/login`);
}

/* ---- login throttling: 5 failures / 15 min per IP, 30 / 15 min globally ---- */
const WINDOW = 15 * 60 * 1000;
const g = globalThis as unknown as { __admFails?: Map<string, number[]> };
const fails: Map<string, number[]> = (g.__admFails ??= new Map());
const recent = (k: string) => (fails.get(k) ?? []).filter((t) => t > Date.now() - WINDOW);

export async function clientIp() {
  const h = await headers();
  return ipFrom(h);
}
export function loginBlocked(ip: string) { return recent(ip).length >= 5 || recent("*").length >= 30; }
export function recordFailure(ip: string) {
  for (const k of [ip, "*"]) fails.set(k, [...recent(k), Date.now()]);
}
export function clearFailures(ip: string) { fails.delete(ip); }
