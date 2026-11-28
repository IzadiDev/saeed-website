/* URL helpers shared by server and client. Persian slugs are fine for Iranian SEO
   (Google shows them decoded) and match the old raazemoo.ir URLs. */

export function slugify(s: string): string {
  return s.trim()
    .replace(/[ي]/g, "ی").replace(/[ك]/g, "ک")
    .replace(/[‌\s_—–]+/g, "-")                 // spaces, ZWNJ, dashes → hyphen
    .replace(/[^\p{L}\p{N}-]+/gu, "")               // keep letters/digits in any script
    .replace(/-+/g, "-").replace(/^-|-$/g, "")
    .slice(0, 120);
}

/** Decodes a route param that may still be percent-encoded. */
export const decodeParam = (v: string) => { try { return decodeURIComponent(v); } catch { return v; } };

export const productPath = (p: { id: number; slug?: string }) => `/product/${p.slug ?? p.id}`;

/** Location headers must be ASCII → percent-encode Persian paths (idempotent for already-encoded ones). */
export const encodePath = (p: string) => (/[^\x00-\x7F]/.test(p) ? encodeURI(p) : p);
