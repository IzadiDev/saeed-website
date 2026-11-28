/* Admin config shared by proxy.ts (no server-only imports here).
   ADMIN_PATH: random, unguessable URL segment, e.g. "k7Qx9vR2mWp4Ls8T".
   If it is missing/weak the admin panel does not exist at all. */

export const ADMIN_INTERNAL = "/admin-gate";
export const ADMIN_GATE_HEADER = "x-admin-gate";

export function adminPath(): string | null {
  const p = process.env.ADMIN_PATH || "";
  return /^[A-Za-z0-9_-]{16,64}$/.test(p) ? p : null;
}
