import "server-only";
import { importSPKI, jwtVerify, type KeyObject } from "jose";

/* Torob signs every request to our Product API v3 and Order Tracking API with
   an EdDSA (Ed25519) JWT in the X-Torob-Token header. Official spec:
   https://github.com/torob/Torob-Sync/blob/main/torob_api_token_guide.md */

const TOROB_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAt6Mu4T0pBORY11W+QeM35UsmLO3vsf+6yKpFDEImFk0=
-----END PUBLIC KEY-----`;

let keyPromise: Promise<CryptoKey | KeyObject> | null = null;
const key = () => (keyPromise ??= importSPKI((process.env.TOROB_PUBLIC_KEY || TOROB_PUBLIC_KEY).replace(/\\n/g, "\n"), "EdDSA"));

export type TorobAuth = { ok: true } | { ok: false; status: 401; error: string };

export async function verifyTorobRequest(req: Request): Promise<TorobAuth> {
  const token = req.headers.get("x-torob-token");
  const version = req.headers.get("x-torob-token-version");
  const host = req.headers.get("host");
  if (!token) return { ok: false, status: 401, error: "missing X-Torob-Token" };
  if (version !== "1") return { ok: false, status: 401, error: "unsupported X-Torob-Token-Version" };
  if (!host) return { ok: false, status: 401, error: "missing Host header" };
  try {
    // jose enforces exp/nbf; aud must equal the Host header exactly
    await jwtVerify(token, await key(), { algorithms: ["EdDSA"], audience: host, requiredClaims: ["exp", "nbf", "aud"] });
    return { ok: true };
  } catch (e) {
    return { ok: false, status: 401, error: `invalid token: ${(e as Error).message}` };
  }
}
