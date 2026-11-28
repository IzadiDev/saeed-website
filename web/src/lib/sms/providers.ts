import "server-only";
import type { ProviderId } from "./registry";

/* Request formats for each panel. Built from each provider's public docs —
   VERIFY against the current docs with a real test send (Admin → پیامک). */

export interface Creds { apiKey: string; sender: string }
export interface SendResult { ok: boolean; error?: string; id?: string }
type Sender = {
  pattern: (c: Creds, phone: string, template: string, vars: [string, string][]) => Promise<SendResult>;
  text: (c: Creds, phone: string, text: string) => Promise<SendResult>;
};

const T = 12_000;
/** Test-only override so automated tests can point every panel at a local fake. */
const base = (real: string) => process.env.SMS_TEST_BASE_URL || real;
const intl = (p: string) => p.replace(/^0/, "98");
async function call(url: string, init: RequestInit): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(T) });
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 200) }; }
  return { status: res.status, body };
}
const form = (o: Record<string, string>) => new URLSearchParams(o).toString();
const FORM = { "Content-Type": "application/x-www-form-urlencoded" };
const JSONH = { "Content-Type": "application/json", Accept: "application/json" };
const msg = (b: Record<string, unknown>, ...keys: string[]) => keys.map((k) => k.split(".").reduce<unknown>((o, x) => (o as Record<string, unknown>)?.[x], b)).find((v) => typeof v === "string" && v) as string | undefined;

/* Kavenegar: GET /v1/{key}/verify/lookup.json — tokens can't contain spaces, so spaces become a half-space. */
const kavenegar: Sender = {
  async pattern(c, phone, template, vars) {
    const names = ["token", "token2", "token3", "token10", "token20"];
    const q: Record<string, string> = { receptor: phone, template };
    vars.slice(0, 5).forEach(([, v], i) => { q[names[i]] = i < 3 ? v.replace(/\s+/g, "‌") : v; });
    const r = await call(`${base("https://api.kavenegar.com")}/v1/${encodeURIComponent(c.apiKey)}/verify/lookup.json?${form(q)}`, { method: "GET" });
    const st = (r.body.return as { status?: number })?.status;
    return st === 200 ? { ok: true, id: String((r.body.entries as { messageid?: number }[] | undefined)?.[0]?.messageid ?? "") } : { ok: false, error: `کاوه‌نگار ${st ?? r.status}: ${msg(r.body, "return.message") ?? ""}` };
  },
  async text(c, phone, text) {
    const r = await call(`${base("https://api.kavenegar.com")}/v1/${encodeURIComponent(c.apiKey)}/sms/send.json`, { method: "POST", headers: FORM, body: form({ receptor: phone, sender: c.sender, message: text }) });
    const st = (r.body.return as { status?: number })?.status;
    return st === 200 ? { ok: true } : { ok: false, error: `کاوه‌نگار ${st ?? r.status}: ${msg(r.body, "return.message") ?? ""}` };
  },
};

/* SMS.ir v1: POST /v1/send/verify {mobile, templateId, parameters:[{name, value}]} with x-api-key. */
const smsir: Sender = {
  async pattern(c, phone, template, vars) {
    const r = await call(`${base("https://api.sms.ir")}/v1/send/verify`, { method: "POST", headers: { ...JSONH, "x-api-key": c.apiKey },
      body: JSON.stringify({ mobile: phone, templateId: Number(template), parameters: vars.map(([name, value]) => ({ name: name.toUpperCase(), value })) }) });
    return r.body.status === 1 ? { ok: true, id: String((r.body.data as { messageId?: number })?.messageId ?? "") } : { ok: false, error: `SMS.ir ${r.body.status ?? r.status}: ${msg(r.body, "message") ?? ""}` };
  },
  async text(c, phone, text) {
    const r = await call(`${base("https://api.sms.ir")}/v1/send/bulk`, { method: "POST", headers: { ...JSONH, "x-api-key": c.apiKey },
      body: JSON.stringify({ lineNumber: Number(c.sender), messageText: text, mobiles: [phone] }) });
    return r.body.status === 1 ? { ok: true } : { ok: false, error: `SMS.ir ${r.body.status ?? r.status}: ${msg(r.body, "message") ?? ""}` };
  },
};

/* Melipayamak console REST: POST /api/send/shared/{key} {bodyId, to, args[]} ; /api/send/simple/{key} {from, to, text}. */
const melipayamak: Sender = {
  async pattern(c, phone, template, vars) {
    const r = await call(`${base("https://console.melipayamak.com")}/api/send/shared/${encodeURIComponent(c.apiKey)}`, { method: "POST", headers: JSONH,
      body: JSON.stringify({ bodyId: Number(template), to: phone, args: vars.map(([, v]) => v) }) });
    const id = Number(r.body.recId);
    return r.status < 300 && id > 100 ? { ok: true, id: String(id) } : { ok: false, error: `ملی پیامک ${r.body.recId ?? r.status}: ${msg(r.body, "status") ?? ""}` };
  },
  async text(c, phone, text) {
    const r = await call(`${base("https://console.melipayamak.com")}/api/send/simple/${encodeURIComponent(c.apiKey)}`, { method: "POST", headers: JSONH, body: JSON.stringify({ from: c.sender, to: phone, text }) });
    const id = Number(r.body.recId);
    return r.status < 300 && id > 100 ? { ok: true } : { ok: false, error: `ملی پیامک ${r.body.recId ?? r.status}: ${msg(r.body, "status") ?? ""}` };
  },
};

/* IPPanel (Faraz SMS): POST /api/v1/sms/pattern/normal/send {code, sender, recipient, variable:{}} with apikey header. */
const ippanel: Sender = {
  async pattern(c, phone, template, vars) {
    const r = await call(`${base("https://api2.ippanel.com")}/api/v1/sms/pattern/normal/send`, { method: "POST", headers: { ...JSONH, apikey: c.apiKey },
      body: JSON.stringify({ code: template, sender: c.sender, recipient: intl(phone), variable: Object.fromEntries(vars) }) });
    return r.status < 300 && (r.body.status === "OK" || (r.body.meta as { status?: boolean })?.status === true) ? { ok: true } : { ok: false, error: `IPPanel ${r.status}: ${msg(r.body, "message", "meta.message") ?? ""}` };
  },
  async text(c, phone, text) {
    const r = await call(`${base("https://api2.ippanel.com")}/api/v1/sms/send/webservice/single`, { method: "POST", headers: { ...JSONH, apikey: c.apiKey },
      body: JSON.stringify({ recipient: [intl(phone)], sender: c.sender, message: text }) });
    return r.status < 300 && (r.body.status === "OK" || (r.body.meta as { status?: boolean })?.status === true) ? { ok: true } : { ok: false, error: `IPPanel ${r.status}: ${msg(r.body, "message", "meta.message") ?? ""}` };
  },
};

/* Ghasedak v2: POST /v2/verification/send/simple (type=1, template, param1..) ; /v2/sms/send/simple. */
const ghasedak: Sender = {
  async pattern(c, phone, template, vars) {
    const f: Record<string, string> = { receptor: phone, type: "1", template };
    vars.slice(0, 10).forEach(([, v], i) => { f[`param${i + 1}`] = v; });
    const r = await call(`${base("https://api.ghasedak.me")}/v2/verification/send/simple`, { method: "POST", headers: { ...FORM, apikey: c.apiKey }, body: form(f) });
    const code = (r.body.result as { code?: number })?.code;
    return code === 200 ? { ok: true } : { ok: false, error: `قاصدک ${code ?? r.status}: ${msg(r.body, "result.message") ?? ""}` };
  },
  async text(c, phone, text) {
    const r = await call(`${base("https://api.ghasedak.me")}/v2/sms/send/simple`, { method: "POST", headers: { ...FORM, apikey: c.apiKey }, body: form({ message: text, receptor: phone, linenumber: c.sender }) });
    const code = (r.body.result as { code?: number })?.code;
    return code === 200 ? { ok: true } : { ok: false, error: `قاصدک ${code ?? r.status}: ${msg(r.body, "result.message") ?? ""}` };
  },
};

export const SENDERS: Record<Exclude<ProviderId, "console">, Sender> = { kavenegar, smsir, melipayamak, ippanel, ghasedak };
