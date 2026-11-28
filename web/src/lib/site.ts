/**
 * Absolute site origin, e.g. https://shop.example.ir (no trailing slash).
 * Everything machine-facing is built from it: canonicals, JSON-LD, sitemap.xml,
 * robots.txt, the Torob feed and payment callbacks.
 */
export const SITE_URL = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Hosts that are not reachable from the internet, so nothing should publish them. */
function isLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    h === "localhost" || h.endsWith(".localhost") ||
    h === "0.0.0.0" || h === "::" || h === "::1" ||
    h === "host.docker.internal" || h.endsWith(".local") || h.endsWith(".internal") ||
    /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^169\.254\./.test(h)
  );
}

let parsed: URL | null = null;
try { parsed = new URL(SITE_URL); } catch { parsed = null; }

/** False when SITE_URL is missing, malformed, or points at this machine or LAN. */
export const siteUrlIsPublic =
  parsed !== null && /^https?:$/.test(parsed.protocol) && !isLocalHost(parsed.hostname);

/** Dev, a public origin, or the explicit opt-out for local production smoke tests. */
const allowed = () =>
  process.env.NODE_ENV !== "production" ||
  siteUrlIsPublic ||
  process.env.ALLOW_LOCAL_SITE_URL === "1";

/** Route chunks can each load this module, so the warning flag lives on the process. */
const seen = globalThis as typeof globalThis & { __siteUrlWarned?: boolean };

/**
 * Nothing that ships may carry a non-public origin. This runs where absolute URLs
 * are produced, so a production build fails while prerendering any page instead of
 * baking localhost into canonicals/JSON-LD, and a production server refuses to
 * serve them if it was started with the wrong env.
 */
export function requirePublicSiteUrl(what: string) {
  if (allowed()) {
    if (process.env.NODE_ENV === "production" && !siteUrlIsPublic && !seen.__siteUrlWarned) {
      seen.__siteUrlWarned = true;
      console.warn(`[site] ALLOW_LOCAL_SITE_URL=1 — absolute URLs (${what}) still use "${SITE_URL}". Do not deploy this.`);
    }
    return;
  }
  throw new Error(
    `SITE_URL is "${SITE_URL}", which cannot be published: ${what} would point at this machine or LAN.\n` +
    `Set SITE_URL to the real public https domain — web/.env.local, or the deploy host's environment\n` +
    `variables (same name, no trailing slash) — then rebuild and restart.\n` +
    `For a local production smoke test only: ALLOW_LOCAL_SITE_URL=1 (never in a deployment).`,
  );
}

/** Absolute URL; non-ASCII paths (Persian slugs) are percent-encoded for machines (Torob, sitemap, JSON-LD). */
export const abs = (path: string) => {
  if (/^https?:\/\//.test(path)) return path;
  requirePublicSiteUrl("canonical, JSON-LD, feed and callback URLs");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${/[^\x00-\x7F]/.test(p) ? encodeURI(p) : p}`;
};
