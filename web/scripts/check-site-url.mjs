/*
 * npm run check:site-url — proves the fail-closed SITE_URL guard in about a
 * second, instead of a second production build.
 *
 * src/lib/site.ts imports nothing, so Node's built-in type stripping loads it
 * straight from source. The origin is read at import time, so each case gets a
 * fresh module instance via a query string, and the cases are the decisions that
 * matter: local/LAN/malformed origins must throw, a public origin must pass and
 * produce the same absolute URL it always did, and the two escape hatches
 * (ALLOW_LOCAL_SITE_URL=1 and non-production) must still work.
 */
import assert from "node:assert/strict";

async function load({ url, nodeEnv = "production", allowLocal = false }) {
  process.env.NODE_ENV = nodeEnv;
  process.env.SITE_URL = url;
  if (allowLocal) process.env.ALLOW_LOCAL_SITE_URL = "1";
  else delete process.env.ALLOW_LOCAL_SITE_URL;
  return import(`../src/lib/site.ts?${encodeURIComponent(`${url}|${nodeEnv}|${allowLocal}`)}`);
}

const refused = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://[::1]:3000",
  "http://192.168.1.20",
  "http://10.0.0.5:8080",
  "http://172.20.0.3",
  "http://shop.local",
  "http://host.docker.internal",
  "not-a-url",
];
for (const url of refused) {
  const { requirePublicSiteUrl } = await load({ url });
  assert.throws(() => requirePublicSiteUrl("canonical URL"), /cannot be published/, `should refuse ${url}`);
}

// a public origin is accepted, and stays byte-identical for canonicals/feeds
const { abs, requirePublicSiteUrl } = await load({ url: "https://shop.example.ir/" });
requirePublicSiteUrl("canonical URL");
assert.equal(abs("/p/1"), "https://shop.example.ir/p/1", "trailing slash must not double up");
assert.equal(abs("https://other.example/x"), "https://other.example/x", "absolute URLs pass through");
assert.match(abs("/p/سلام"), /^https:\/\/shop\.example\.ir\/p\/%D8%B3/, "Persian slugs are percent-encoded");

// the two documented ways through still work
await load({ url: "http://localhost:3000", allowLocal: true }).then((m) => m.requirePublicSiteUrl("canonical URL"));
await load({ url: "http://localhost:3000", nodeEnv: "development" }).then((m) => m.requirePublicSiteUrl("canonical URL"));

console.log(`site URL guard ok: ${refused.length} local/LAN/malformed origins refused, public origin accepted, both escape hatches honoured`);
