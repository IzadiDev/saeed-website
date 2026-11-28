import "server-only";
import { getSetting, setSetting } from "./db";
import { norm } from "./search";

/* What people search for, and what finds nothing (→ products to stock or articles to write). */
type Stats = Record<string, { n: number; hits: number; at: string }>;

export function logSearch(q: string, hits: number) {
  const k = norm(q).slice(0, 60);
  if (k.length < 2) return;
  const s = getSetting<Stats>("search_stats", {});
  s[k] = { n: (s[k]?.n ?? 0) + 1, hits, at: new Date().toISOString() };
  const keys = Object.keys(s);
  if (keys.length > 500) for (const x of keys.sort((a, b) => s[a].n - s[b].n).slice(0, keys.length - 500)) delete s[x];
  setSetting("search_stats", s);
}

export function searchReport(limit = 8) {
  const s = getSetting<Stats>("search_stats", {});
  const rows = Object.entries(s).map(([q, v]) => ({ q, ...v }));
  return {
    top: rows.filter((r) => r.hits > 0).sort((a, b) => b.n - a.n).slice(0, limit),
    zero: rows.filter((r) => r.hits === 0).sort((a, b) => b.n - a.n).slice(0, limit),
    total: rows.reduce((t, r) => t + r.n, 0),
  };
}
