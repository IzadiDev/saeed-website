"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/* Public contact info (no secrets) handed down from the shop layout. */
export interface PublicSocial { phone: string; whatsapp: string; telegram: string; instagram: string; eitaa: string; bale: string; hours: string; floating: boolean; greeting: string }

const ICONS: Record<string, React.ReactNode> = {
  whatsapp: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3 1 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.3-.2z" /></svg>,
  telegram: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.9 4.3 18.7 19.5c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.3l-4.7-1.5c-1-.3-1-1 .2-1.5l18.5-7.1c.9-.3 1.6.2 1.4 1.1z" /></svg>,
  instagram: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" /></svg>,
  phone: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>,
  eitaa: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M8 12.5c2.5-3 5.5-3.5 8-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>,
  bale: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h9a5 5 0 0 1 0 10H9l-4 4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>,
  chat: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M8 10h8M8 13h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>,
};
export const SocialIcon = ({ k }: { k: string }) => <>{ICONS[k] ?? ICONS.chat}</>;

const wa = (p: string) => p.replace(/\D/g, "").replace(/^0098/, "98").replace(/^0/, "98");

/** Channels that are configured, with links (and a prefilled message where the app supports it). */
export function channels(s: PublicSocial, message = "") {
  const text = encodeURIComponent(message || s.greeting);
  return [
    s.whatsapp && { k: "whatsapp", label: "واتساپ", href: `https://wa.me/${wa(s.whatsapp)}?text=${text}` },
    s.telegram && { k: "telegram", label: "تلگرام", href: `https://t.me/${s.telegram.replace(/^@/, "")}` },
    s.eitaa && { k: "eitaa", label: "ایتا", href: `https://eitaa.com/${s.eitaa.replace(/^@/, "")}` },
    s.bale && { k: "bale", label: "بله", href: `https://ble.ir/${s.bale.replace(/^@/, "")}` },
    s.phone && { k: "phone", label: `تماس ${s.phone}`, href: `tel:${s.phone.replace(/[^\d+]/g, "")}` },
  ].filter(Boolean) as { k: string; label: string; href: string }[];
}

/** Floating "پشتیبانی" button with the shop's chat apps. */
export function ContactWidget({ s }: { s: PublicSocial }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const path = usePathname();
  useEffect(() => {
    setOpen(false);
    // on a product page, start the chat with the product name and link
    if (path.startsWith("/product/")) {
      const name = document.querySelector("h1")?.textContent?.trim();
      setMsg(name ? `${s.greeting}\nدرباره «${name}» سوال داشتم:\n${location.origin}${path}` : "");
    } else setMsg("");
  }, [path, s.greeting]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  const list = channels(s, msg);
  if (!s.floating || list.length === 0 || path.startsWith("/checkout")) return null;
  return (
    <div className={`contact-fab ${open ? "open" : ""}`}>
      {open && (
        <div className="contact-panel" role="dialog" aria-label="پشتیبانی">
          <b>سوالی دارید؟ با ما در تماس باشید</b>
          {s.hours && <small>پاسخگویی: {s.hours}</small>}
          <ul>
            {list.map((c) => (
              <li key={c.k}><a href={c.href} target={c.k === "phone" ? undefined : "_blank"} rel="noreferrer" className={`ch-${c.k}`}><i><SocialIcon k={c.k} /></i>{c.label}</a></li>
            ))}
          </ul>
        </div>
      )}
      <button type="button" className="contact-btn" aria-expanded={open} aria-label={open ? "بستن پشتیبانی" : "پشتیبانی و مشاوره"} onClick={() => setOpen((o) => !o)}>
        {open ? <span aria-hidden="true">✕</span> : <SocialIcon k="chat" />}
        {!open && <em>مشاوره رایگان</em>}
      </button>
    </div>
  );
}

/** Footer row of social icons. */
export function SocialRow({ s }: { s: PublicSocial }) {
  const list = [
    s.instagram && { k: "instagram", label: "اینستاگرام", href: `https://instagram.com/${s.instagram.replace(/^@/, "")}` },
    ...channels(s),
  ].filter(Boolean) as { k: string; label: string; href: string }[];
  if (!list.length) return null;
  return (
    <div className="social-row">
      {list.map((c) => <a key={c.k} href={c.href} target={c.k === "phone" ? undefined : "_blank"} rel="noreferrer" aria-label={c.label} title={c.label} className={`ch-${c.k}`}><SocialIcon k={c.k} /></a>)}
    </div>
  );
}
