import type { Metadata, Viewport } from "next";
import { BRAND } from "@/data/catalog";
import { SITE_URL, requirePublicSiteUrl } from "@/lib/site";
import "./globals.css";
import "./pages.css";

// metadataBase feeds every canonical and Open Graph URL, including the 404 pages that
// render without the shop layout — so the guard runs here too, before `new URL` can
// fail with a bare "Invalid URL" for a scheme-less SITE_URL.
requirePublicSiteUrl("canonical and Open Graph URLs (metadataBase)");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND} | رازِ درخشش پوست و مو`, template: `%s | ${BRAND}` },
  description: `${BRAND} — مراقبت پوست، محصولات تخصصی ضدریزش مو و آرایشی با فرمول‌های گیاهی مورینگا و خاویار.`,
  icons: { icon: "/favicon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: BRAND, statusBarStyle: "black-translucent" },
  openGraph: { type: "website", locale: "fa_IR", siteName: BRAND, images: ["/products/pack-hair.webp"] },
  // Google Search Console ownership: set GOOGLE_SITE_VERIFICATION to the token Google gives you
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};
export const viewport: Viewport = { themeColor: "#0f0a0e", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
