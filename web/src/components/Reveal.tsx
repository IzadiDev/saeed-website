"use client";
import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";

/** Fades/slides its content in the first time it scrolls into view. */
export function Reveal({ as: Tag = "div", className = "", style, children, ...rest }: {
  as?: ElementType; className?: string; style?: CSSProperties; children?: ReactNode; [k: string]: unknown;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => {
      if (en.isIntersecting) { el.classList.add("in"); io.disconnect(); }
    }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${className}`} style={style} {...rest}>{children}</Tag>;
}
