import "server-only";
import { db, getSetting, setSetting } from "./db";
import { SENDERS, type Creds } from "./sms/providers";
import { SMS_PROVIDERS, SMS_TYPES, renderSms, smsType, type ProviderId, type SmsKind } from "./sms/registry";

/*
 * All SMS go through here. The panel (Kavenegar, SMS.ir, Melipayamak, IPPanel,
 * Ghasedak or "console" for testing), its keys and every message's wording are
 * set in Admin → پیامک. Each message is sent either through a provider-approved
 * template ("pattern": required by Iranian operators for verification codes) or
 * as free text from your line. Older .env settings still work until the admin
 * page is saved once.
 */

export interface MessageCfg { enabled: boolean; mode: "pattern" | "text"; template: string; text: string }
export interface SmsConfig { provider: ProviderId; creds: Partial<Record<ProviderId, Creds>>; adminPhones: string; messages: Record<SmsKind, MessageCfg> }

function envFallback(): SmsConfig {
  const p = (process.env.SMS_PROVIDER || "console") as ProviderId;
  const creds: SmsConfig["creds"] = {};
  if (process.env.KAVENEGAR_API_KEY) creds.kavenegar = { apiKey: process.env.KAVENEGAR_API_KEY, sender: process.env.KAVENEGAR_SENDER ?? "" };
  if (process.env.SMSIR_API_KEY) creds.smsir = { apiKey: process.env.SMSIR_API_KEY, sender: process.env.SMSIR_LINE ?? "" };
  const tpl = (k: SmsKind) => (p === "kavenegar" ? { otp: process.env.KAVENEGAR_OTP_TEMPLATE, order_paid: process.env.KAVENEGAR_PAID_TEMPLATE, status: process.env.KAVENEGAR_STATUS_TEMPLATE, restock: process.env.KAVENEGAR_RESTOCK_TEMPLATE, cart: process.env.KAVENEGAR_CART_TEMPLATE }
    : p === "smsir" ? { otp: process.env.SMSIR_OTP_TEMPLATE_ID, order_paid: process.env.SMSIR_PAID_TEMPLATE_ID, status: process.env.SMSIR_STATUS_TEMPLATE_ID, restock: process.env.SMSIR_RESTOCK_TEMPLATE_ID, cart: process.env.SMSIR_CART_TEMPLATE_ID } : {} as Record<string, string | undefined>)[k] ?? "";
  return { provider: SMS_PROVIDERS.some((x) => x.id === p) ? p : "console", creds, adminPhones: "",
    messages: Object.fromEntries(SMS_TYPES.map((t) => [t.kind, { enabled: t.defaultEnabled, mode: "pattern", template: tpl(t.kind), text: t.defaultText }])) as SmsConfig["messages"] };
}

export function smsConfig(): SmsConfig {
  const saved = getSetting<Partial<SmsConfig> | null>("sms", null);
  const base = envFallback();
  if (!saved) return base;
  return { ...base, ...saved, creds: { ...base.creds, ...(saved.creds ?? {}) },
    messages: Object.fromEntries(SMS_TYPES.map((t) => [t.kind, { ...base.messages[t.kind], ...(saved.messages?.[t.kind] ?? {}) }])) as SmsConfig["messages"] };
}
export const saveSmsConfig = (c: SmsConfig) => setSetting("sms", c);
export const smsProviderName = () => SMS_PROVIDERS.find((p) => p.id === smsConfig().provider)?.name ?? "console";

const consoleAllowed = () => process.env.NODE_ENV !== "production" || process.env.ALLOW_CONSOLE_SMS === "true";

/** Can this kind of message be sent with the current settings? */
export function smsReady(kind: SmsKind, cfg = smsConfig()): boolean {
  const m = cfg.messages[kind];
  if (!m?.enabled && !smsType(kind).required) return false;
  if (cfg.provider === "console") return consoleAllowed();
  const c = cfg.creds[cfg.provider];
  if (!c?.apiKey) return false;
  return m.mode === "pattern" ? !!m.template && (cfg.provider !== "ippanel" || !!c.sender) : !!c.sender && !!m.text.trim();
}

function logSms(kind: string, phone: string, provider: string, mode: string, text: string, ok: boolean, error: string | null, test: boolean) {
  const d = db();
  d.prepare("INSERT INTO sms_log (kind, phone, provider, mode, text, ok, error, test, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(kind, phone, provider, mode, text.slice(0, 600), ok ? 1 : 0, error?.slice(0, 300) ?? null, test ? 1 : 0, new Date().toISOString());
  d.prepare("DELETE FROM sms_log WHERE id <= (SELECT id FROM sms_log ORDER BY id DESC LIMIT 1 OFFSET 2000)").run();
}

/** Send one message. Variables are named as in src/lib/sms/registry.ts. Never throws. */
export async function sendSms(kind: SmsKind, phone: string, vars: Record<string, string>, opts: { test?: boolean; cfg?: SmsConfig } = {}): Promise<{ ok: boolean; error?: string }> {
  const cfg = opts.cfg ?? smsConfig(), t = smsType(kind), m = cfg.messages[kind];
  const text = renderSms(m.text || t.defaultText, vars);
  const ordered = t.vars.map((v): [string, string] => [v.key, vars[v.key] ?? ""]);
  if (!opts.test && !smsReady(kind, cfg)) { logSms(kind, phone, cfg.provider, m.mode, text, false, "تنظیم نشده یا غیرفعال", false); return { ok: false, error: "پیامک این مورد تنظیم یا فعال نشده است" }; }
  let r: { ok: boolean; error?: string };
  if (cfg.provider === "console") {
    if (!consoleAllowed()) r = { ok: false, error: "حالت آزمایشی در محیط اصلی غیرفعال است؛ یک پنل پیامک انتخاب کنید" };
    else { console.log(`[sms:console] → ${phone} (${kind}) ${ordered.map(([, v]) => v).join(" | ")}`); r = { ok: true }; }
  } else {
    const c = cfg.creds[cfg.provider];
    if (!c?.apiKey) r = { ok: false, error: "کلید API وارد نشده است" };
    else if (m.mode === "pattern" && !m.template) r = { ok: false, error: "شناسه/نام قالب وارد نشده است" };
    else if (m.mode === "text" && !c.sender) r = { ok: false, error: "شماره خط ارسال وارد نشده است" };
    else {
      try { r = m.mode === "pattern" ? await SENDERS[cfg.provider].pattern(c, phone, m.template, ordered) : await SENDERS[cfg.provider].text(c, phone, text); }
      catch (e) { r = { ok: false, error: `ارتباط با پنل برقرار نشد: ${(e as Error).message}` }; }
    }
  }
  logSms(kind, phone, cfg.provider, m.mode, m.mode === "pattern" && cfg.provider !== "console" ? `[قالب ${m.template}] ${ordered.map(([k, v]) => `${k}=${v}`).join(" ، ")}` : text, r.ok, r.error ?? null, !!opts.test);
  if (!r.ok) console.error(`[sms] ${kind} → ${phone} failed: ${r.error}`);
  return r;
}

export interface SmsLogRow { id: number; kind: string; phone: string; provider: string; mode: string; text: string; ok: boolean; error: string | null; test: boolean; createdAt: string }
export const smsLog = (limit = 40): SmsLogRow[] => (db().prepare("SELECT * FROM sms_log ORDER BY id DESC LIMIT ?").all(limit) as Record<string, string | number | null>[]).map((r) => ({
  id: Number(r.id), kind: String(r.kind), phone: String(r.phone), provider: String(r.provider), mode: String(r.mode), text: String(r.text), ok: !!r.ok, error: (r.error as string) ?? null, test: !!r.test, createdAt: String(r.created_at),
}));

/* ---- the calls used around the shop ---- */
/** Verification code. Throws on failure so the caller can tell the user. */
export async function sendOtp(phone: string, code: string) {
  const r = await sendSms("otp", phone, { code });
  if (!r.ok) throw new Error(r.error);
}
export async function sendStatusSms(phone: string, orderId: string, statusFa: string, tracking?: string | null, name = "") {
  await sendSms("status", phone, { name: name || "مشتری", order: orderId, status: statusFa, tracking: tracking || "-" });
}
export async function sendRestockSms(phone: string, product: string, link: string) {
  const r = await sendSms("restock", phone, { product: product.slice(0, 40), link });
  if (!r.ok) throw new Error(r.error);
}
export async function sendCartSms(phone: string, firstName: string, link: string) {
  const r = await sendSms("cart", phone, { name: firstName.slice(0, 20) || "مشتری", link });
  if (!r.ok) throw new Error(r.error);
}
/** After a successful payment: receipt to the customer + alert to the shop owner (each only if switched on). */
export async function sendPaidSms(o: { id: string; total: number; customer: { name: string; phone: string; city: string } }, link: string) {
  const cfg = smsConfig(), total = o.total.toLocaleString("fa-IR"), name = o.customer.name.split(/\s+/)[0] || "مشتری";
  if (cfg.messages.order_paid.enabled) await sendSms("order_paid", o.customer.phone, { name, order: o.id, total, link }, { cfg });
  if (cfg.messages.admin_order.enabled)
    for (const p of cfg.adminPhones.split(/[\s,،]+/).filter((x) => /^09\d{9}$/.test(x)))
      await sendSms("admin_order", p, { order: o.id, total, name: o.customer.name, city: o.customer.city }, { cfg });
}
