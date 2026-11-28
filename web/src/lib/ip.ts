/* The visitor's IP for rate limits. Deploy behind nginx (or similar) with
     proxy_set_header X-Real-IP $remote_addr;
     proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
   X-Real-IP is then set by your proxy and can't be faked. Without it we use the
   LAST X-Forwarded-For entry (the one your proxy appended) — never the first,
   which the visitor controls and could change on every request to dodge limits. */
export function ipFrom(h: Headers): string {
  const real = h.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  const xff = h.get("x-forwarded-for");
  if (xff) { const parts = xff.split(",").map((s) => s.trim()).filter(Boolean); if (parts.length) return parts[parts.length - 1].slice(0, 64); }
  return "local";
}
