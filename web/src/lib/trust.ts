import { getSetting, setSetting } from "./db";

/* eNamad & Samandehi badges. The admin pastes the snippet each site gives;
   we keep only the ids we need and render our own markup with links that can
   only point to those two services (pasted HTML is never injected as-is). */

export interface TrustBadges {
  enamad: { id: string; code: string } | null;
  samandehi: { verify: string; logo: string } | null;
  /** value for <meta name="enamad" content="…"> (eNamad site-ownership check) */
  enamadMeta: string;
}
const EMPTY: TrustBadges = { enamad: null, samandehi: null, enamadMeta: "" };
export const trustBadges = (): TrustBadges => ({ ...EMPTY, ...getSetting<Partial<TrustBadges>>("trust", {}) });
export const saveTrustBadges = (t: TrustBadges) => setSetting("trust", t);

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Pull id & Code out of an eNamad snippet (or just its link). */
export function parseEnamad(raw: string): { id: string; code: string } | null | "invalid" {
  const s = decode(raw.trim());
  if (!s) return null;
  const m = /https?:\/\/trustseal\.enamad\.ir\/(?:logo\.aspx)?\?([^"'\s<>]+)/i.exec(s);
  if (!m) return "invalid";
  const q = new URLSearchParams(m[1]);
  const id = q.get("id") ?? "", code = q.get("Code") ?? q.get("code") ?? "";
  return /^\d{1,12}$/.test(id) && /^[A-Za-z0-9]{4,64}$/.test(code) ? { id, code } : "invalid";
}

/** Samandehi gives an <img onclick="window.open('…Verify.aspx?id=…&p=…')" src="…logo.aspx?id=…&p=…">. */
export function parseSamandehi(raw: string): { verify: string; logo: string } | null | "invalid" {
  const s = decode(raw.trim());
  if (!s) return null;
  const clean = (u: string, page: string) => {
    const m = new RegExp(`https?://logo\\.samandehi\\.ir/${page}\\?([^"'\\s<>)]+)`, "i").exec(u);
    if (!m) return null;
    const q = new URLSearchParams(m[1]), id = q.get("id") ?? "", p = q.get("p") ?? "";
    return /^\d{1,12}$/.test(id) && /^[A-Za-z0-9]{2,64}$/.test(p) ? `https://logo.samandehi.ir/${page}?id=${id}&p=${p}` : null;
  };
  const verify = clean(s, "Verify.aspx"), logo = clean(s, "logo.aspx");
  return verify && logo ? { verify, logo } : "invalid";
}

export const enamadLink = (e: { id: string; code: string }) => `https://trustseal.enamad.ir/?id=${e.id}&Code=${e.code}`;
export const enamadLogo = (e: { id: string; code: string }) => `https://trustseal.enamad.ir/logo.aspx?id=${e.id}&Code=${e.code}`;
