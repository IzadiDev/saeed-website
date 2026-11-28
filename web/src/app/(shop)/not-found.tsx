import type { Metadata } from "next";
import { NotFound } from "@/components/NotFound";

// Next already emits <meta name="robots" content="noindex"> for 404s; adding ours would duplicate the tag.
export const metadata: Metadata = { title: "صفحه پیدا نشد" };

/** 404 raised inside the shop (deleted product, unknown category, dead old URL): keeps nav/footer. */
export default function ShopNotFound() {
  return <NotFound />;
}
