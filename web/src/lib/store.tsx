"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode, type RefObject } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { ArtSpec } from "../data/catalog";
import { ProductArt } from "@/components/ProductArt";
import type { Category } from "../data/catalog";

export type Filter = "all" | Category;
import { prefersReducedMotion } from "./motion";
import { trackFunnel } from "./funnelClient";
import { useCatalog } from "@/components/Catalog";

/* ---------------- types ---------------- */
export type CartArt = ArtSpec & { img?: string; name?: string; imgW?: number; imgH?: number };
export interface CartLine { id: string; name: string; price: number; art: CartArt; qty: number }
export type AddInput = Omit<CartLine, "qty">;
type FromEl = { getBoundingClientRect(): DOMRect } | null | undefined;

type Action =
  | { type: "add"; item: AddInput }
  | { type: "qty"; id: string; delta: number }
  | { type: "load"; lines: CartLine[] }
  | { type: "reprice"; price: (id: string) => number | undefined }
  | { type: "clear" };

const STORAGE_KEY = "summerskin-cart-v1";

function reducer(state: CartLine[], a: Action): CartLine[] {
  switch (a.type) {
    case "add": {
      const hit = state.find((l) => l.id === a.item.id);
      return hit ? state.map((l) => (l === hit ? { ...l, qty: l.qty + 1 } : l)) : [...state, { ...a.item, qty: 1 }];
    }
    case "qty":
      return state.map((l) => (l.id === a.id ? { ...l, qty: l.qty + a.delta } : l)).filter((l) => l.qty > 0);
    case "load":
      return a.lines;
    case "reprice": {
      let changed = false;
      const next = state.map((l) => { const p = a.price(l.id); if (p != null && p !== l.price) { changed = true; return { ...l, price: p }; } return l; });
      return changed ? next : state;
    }
    case "clear":
      return [];
  }
}

/* ---------------- context ---------------- */
interface Store {
  lines: CartLine[];
  count: number;
  total: number;
  add: (item: AddInput, from?: FromEl, silent?: boolean) => void;
  changeQty: (id: string, delta: number) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  cartBtnRef: RefObject<HTMLButtonElement | null>;
  toast: (msg: string) => void;
  toastMsg: string;
  toastShown: boolean;
  clear: () => void;
  filter: Filter;
  setFilter: (f: Filter) => void;
  /** false until the saved cart has been read from localStorage */
  ready: boolean;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
};

export function StoreProvider({ children }: { children: ReactNode }) {
  // Start empty on both server and client (no hydration mismatch), then load the saved cart.
  const [lines, dispatch] = useReducer(reducer, []);
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  useEffect(() => {
    try { dispatch({ type: "load", lines: JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") }); } catch { /* corrupt → empty */ }
    setReady(true);
  }, []);
  const [open, setOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [toastShown, setToastShown] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const cartBtnRef = useRef<HTMLButtonElement | null>(null);

  // Saved carts keep the price from when they were filled; follow the live catalog
  // (e.g. a timed sale ended) so the drawer matches what checkout will charge.
  const { byId, packs } = useCatalog();
  useEffect(() => {
    if (!ready) return;
    dispatch({ type: "reprice", price: (id) => {
      const k = /^pack(\d+)$/.exec(id);
      return k ? packs.find((x) => x.id === Number(k[1]))?.price : byId(Number(id))?.price;
    } });
  }, [ready, byId, packs]);
  useEffect(() => { if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(lines)); }, [lines, ready]);
  useEffect(() => { document.body.classList.toggle("cart-open", open); }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg); setToastShown(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastShown(false), 2200);
  }, []);

  const bump = useCallback(() => {
    const b = cartBtnRef.current; if (!b) return;
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
  }, []);

  const fly = useCallback((from: FromEl, art: CartArt) => {
    const btn = cartBtnRef.current;
    if (!from || !btn || prefersReducedMotion()) return bump();
    const a = from.getBoundingClientRect(), b = btn.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "fly";
    el.style.left = `${a.left + a.width / 2 - 45}px`;
    el.style.top = `${a.top + a.height / 2 - 45}px`;
    document.body.append(el);
    const root = createRoot(el);
    flushSync(() => root.render(<ProductArt p={art} />));
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    el.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 120}px) scale(.8) rotate(-20deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.15) rotate(-40deg)`, opacity: 0.2 },
    ], { duration: 900, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = () => { root.unmount(); el.remove(); bump(); };
  }, [bump]);

  const add = useCallback((item: AddInput, from?: FromEl, silent?: boolean) => {
    dispatch({ type: "add", item });
    trackFunnel("cart", item.id);
    if (silent) return;
    fly(from, item.art);
    toast(`«${item.name}» به سبد اضافه شد`);
  }, [fly, toast]);

  const changeQty = useCallback((id: string, delta: number) => dispatch({ type: "qty", id, delta }), []);
  const clear = useCallback(() => dispatch({ type: "clear" }), []);

  const value = useMemo<Store>(() => ({
    lines, add, changeQty, open, setOpen, cartBtnRef, toast, toastMsg, toastShown, clear, filter, setFilter, ready,
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + l.qty * l.price, 0),
  }), [lines, add, changeQty, open, toast, toastMsg, toastShown, clear, filter, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Helper: cart payload for a catalog product. */
export const productLine = (p: { id: number; name: string; price: number } & CartArt): AddInput => ({
  id: String(p.id), name: p.name, price: p.price,
      art: { name: p.name, img: p.img, imgW: p.imgW, imgH: p.imgH, shape: p.shape, shade: p.shade, color: p.color },
});
