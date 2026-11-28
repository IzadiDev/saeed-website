import type { MetadataRoute } from "next";
import { BRAND, BRAND_EN } from "@/data/catalog";

/* Makes the shop installable ("Add to home screen"). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${BRAND_EN} | ${BRAND} — مراقبت پوست و مو`,
    short_name: BRAND,
    description: "فروشگاه تخصصی مراقبت پوست، محصولات ضدریزش مو و آرایشی",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    dir: "rtl",
    lang: "fa",
    background_color: "#0f0a0e",
    theme_color: "#0f0a0e",
    categories: ["shopping", "beauty", "health"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "سفارش‌های من", url: "/account?source=pwa", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "تست پوست و مو", url: "/quiz?source=pwa", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "جستجو", url: "/search?source=pwa", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
