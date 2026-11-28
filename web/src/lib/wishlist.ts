"use client";
import { useSyncExternalStore } from "react";

/* Wishlist kept in the browser (works without an account). One shared
   store so every heart button and the header counter stay in sync. */

const KEY = "summerskin-wishlist-v1";
const EMPTY: number[] = [];
let cache: number[] | null = null;
const subs = new Set<() => void>();

function read(): number[] {
  if (cache) return cache;
  try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); cache = Array.isArray(v) ? v.filter(Number.isInteger) : []; }
  catch { cache = []; }
  return cache;
}
function write(ids: number[]) {
  cache = ids;
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
function subscribe(f: () => void) {
  subs.add(f);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; f(); } }; // other tabs
  window.addEventListener("storage", onStorage);
  return () => { subs.delete(f); window.removeEventListener("storage", onStorage); };
}

export function useWishlist() {
  const ids = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    ids,
    has: (id: number) => ids.includes(id),
    toggle: (id: number) => write(ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids]),
    remove: (id: number) => write(ids.filter((x) => x !== id)),
  };
}
