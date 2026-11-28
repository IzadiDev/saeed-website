import type { MetadataRoute } from "next";
import { abs, requirePublicSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

// Note: the admin path is deliberately NOT listed here — listing it would reveal it.
export default function robots(): MetadataRoute.Robots {
  requirePublicSiteUrl("robots.txt");
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/checkout", "/order/", "/pay/"] }, sitemap: abs("/sitemap.xml") };
}
