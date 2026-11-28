import type { Metadata } from "next";
import { NotFound } from "@/components/NotFound";

// The root layout's title template appends the brand; Next adds the noindex robots tag itself.
export const metadata: Metadata = { title: "صفحه پیدا نشد" };

/** 404 raised inside the shop (deleted product, unknown category, dead old URL): keeps nav/footer. */
export default function ShopNotFound() {
  return <NotFound />;
}
