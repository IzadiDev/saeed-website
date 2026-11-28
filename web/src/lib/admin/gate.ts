/*
 * Signed gate token shared by proxy.ts and admin/auth.ts.
 *
 * The proxy rewrites /<ADMIN_PATH>/… to the internal /admin-gate/… and marks the
 * request with this header. The value is an HMAC of the admin path keyed with
 * ADMIN_SESSION_SECRET, so knowing the secret URL alone is not enough to forge
 * the header. Web Crypto keeps it runtime-agnostic (Node and edge).
 */

const encoder = new TextEncoder();

/** base64url(HMAC-SHA256("admin-gate:<path>", ADMIN_SESSION_SECRET)); null when unconfigured. */
export async function gateToken(path: string | null, secret: string): Promise<string | null> {
  if (!path || secret.length < 32) return null;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`admin-gate:${path}`)));
  let bin = "";
  for (const b of sig) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
