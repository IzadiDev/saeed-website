/*
 * npm run csv — refresh data/marketplace-products.csv from the app's own feed.
 *
 * The feed generation needs the database and the product logic, so this asks the
 * running app for it: start `npm run dev` (or `npm start`) first.
 */
import { writeFileSync } from "node:fs";

const port = Number(process.env.PORT) || 3000; // PORT can be set to 0/empty here
const base = process.env.BASE_URL || `http://127.0.0.1:${port}`;
const url = `${base}/feeds/marketplace.csv`;

try {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  writeFileSync("data/marketplace-products.csv", bytes);
  const rows = bytes.toString("utf8").trim().split(/\r\n/).length - 1;
  console.log(`marketplace CSV refreshed: ${rows} products, ${bytes.length} bytes → data/marketplace-products.csv`);
} catch (e) {
  console.error(`could not reach ${url} — ${e.message}`);
  console.error("start the app first (npm run dev), or set BASE_URL to a running instance");
  process.exit(1);
}
