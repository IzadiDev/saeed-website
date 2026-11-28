"use client";
import { useEffect } from "react";

/** Keeps the current menu item visible in the (scrolling) admin sidebar / mobile menu strip. */
export function ActiveIntoView() {
  useEffect(() => {
    const a = document.querySelector<HTMLElement>(".adm-side nav a.on");
    const nav = a?.closest("nav"), side = a?.closest(".adm-side");
    if (!a || !nav || !side) return;
    // scroll only the menu containers, never the page itself
    const s = side as HTMLElement;
    if (s.scrollHeight > s.clientHeight) { const r = a.getBoundingClientRect(), sr = s.getBoundingClientRect(); if (r.top < sr.top || r.bottom > sr.bottom) s.scrollTop += r.top - sr.top - sr.height / 2 + r.height / 2; }
    if (nav.scrollWidth > nav.clientWidth) { const r = a.getBoundingClientRect(), nr = nav.getBoundingClientRect(); if (r.left < nr.left || r.right > nr.right) nav.scrollLeft += r.left - nr.left - nr.width / 2 + r.width / 2; }
  }, []);
  return null;
}
