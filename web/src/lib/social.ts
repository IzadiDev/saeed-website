import "server-only";
import { db, getSetting, setSetting } from "./db";
import { saveImageBuffer } from "./uploads";

/* Contact channels (floating button, footer, product page) and the Instagram
   gallery. Iranian visitors often can't reach Instagram, so gallery images are
   always served from our own server. */

export interface SocialSettings {
  phone: string;        // 021…
  whatsapp: string;     // 09…  → wa.me
  telegram: string;     // username without @
  instagram: string;    // username without @
  eitaa: string;        // username
  bale: string;         // username
  hours: string;        // "شنبه تا پنجشنبه ۹ تا ۱۸"
  floating: boolean;
  greeting: string;     // prefilled first message
}
export const DEFAULT_SOCIAL: SocialSettings = { phone: "", whatsapp: "", telegram: "", instagram: "", eitaa: "", bale: "", hours: "شنبه تا پنجشنبه، ۹ تا ۱۸", floating: true, greeting: "سلام، از سایت سامر اسکین پیام می‌دهم." };
export const socialSettings = (): SocialSettings => ({ ...DEFAULT_SOCIAL, ...getSetting<Partial<SocialSettings>>("social", {}) });
export const saveSocialSettings = (s: SocialSettings) => setSetting("social", s);

/** International form for wa.me (09121234567 → 989121234567). */
export const waNumber = (p: string) => p.replace(/\D/g, "").replace(/^0098/, "98").replace(/^0/, "98");

/* ---------------- Instagram gallery ---------------- */
export interface InstaPost { id: number; image: string; url: string; caption: string; hidden: boolean; postedAt: string; imported: boolean }
type Row = Record<string, string | number | null>;
const toPost = (r: Row): InstaPost => ({ id: Number(r.id), image: String(r.image), url: String(r.url), caption: String(r.caption), hidden: !!r.hidden, postedAt: String(r.posted_at), imported: !!r.ext_id });
export const instaPosts = (opts: { all?: boolean; limit?: number } = {}) =>
  (db().prepare(`SELECT * FROM insta_posts ${opts.all ? "" : "WHERE hidden = 0"} ORDER BY posted_at DESC LIMIT ?`).all(opts.limit ?? 100) as Row[]).map(toPost);
export function addInstaPost(p: { image: string; url: string; caption: string; extId?: string; postedAt?: string }) {
  const t = new Date().toISOString();
  db().prepare("INSERT OR IGNORE INTO insta_posts (image, url, caption, ext_id, posted_at, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(p.image, p.url, p.caption.slice(0, 300), p.extId ?? null, p.postedAt ?? t, t);
}
export const setInstaHidden = (id: number, hidden: boolean) => db().prepare("UPDATE insta_posts SET hidden = ? WHERE id = ?").run(hidden ? 1 : 0, id);
export const deleteInstaPost = (id: number) => db().prepare("DELETE FROM insta_posts WHERE id = ?").run(id);

/**
 * Optional automatic import with the Instagram API (Instagram Login):
 * INSTAGRAM_ACCESS_TOKEN from a Meta developer app connected to the shop's
 * professional account. The server must be able to reach graph.instagram.com
 * (a server inside Iran may need an outbound proxy). VERIFY the token setup in
 * Meta's current docs; tokens expire after 60 days unless refreshed.
 */
export async function syncInstagram(limit = 12): Promise<{ added: number; error?: string }> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) return { added: 0, error: "INSTAGRAM_ACCESS_TOKEN تنظیم نشده است" };
  const base = process.env.INSTAGRAM_API_BASE || "https://graph.instagram.com";
  let items: { id: string; caption?: string; media_type: string; media_url?: string; thumbnail_url?: string; permalink: string; timestamp: string }[];
  try {
    const r = await fetch(`${base}/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=${limit}&access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(15_000) });
    const j = await r.json();
    if (!r.ok) return { added: 0, error: `Instagram: ${j?.error?.message ?? r.status}` };
    items = j.data ?? [];
  } catch (e) {
    return { added: 0, error: `اتصال به اینستاگرام برقرار نشد (${(e as Error).message})` };
  }
  const known = new Set((db().prepare("SELECT ext_id FROM insta_posts WHERE ext_id IS NOT NULL").all() as Row[]).map((r) => String(r.ext_id)));
  let added = 0;
  for (const m of items) {
    if (known.has(m.id)) continue;
    const src = m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url;
    if (!src || !/^https:\/\//.test(m.permalink)) continue;
    try {
      const img = await fetch(src, { signal: AbortSignal.timeout(15_000) });
      if (!img.ok) continue;
      const saved = await saveImageBuffer(Buffer.from(await img.arrayBuffer()), "insta", 800);
      if (!saved.url) continue;
      addInstaPost({ image: saved.url, url: m.permalink, caption: m.caption ?? "", extId: m.id, postedAt: new Date(m.timestamp).toISOString() });
      added++;
    } catch { /* skip this one */ }
  }
  return { added };
}
