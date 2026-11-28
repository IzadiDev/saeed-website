import type { MetadataRoute } from "next";
import { allPosts } from "@/lib/blog";
import { getProducts } from "@/lib/products";
import { categorySeo, listPages } from "@/lib/seo";
import { abs, requirePublicSiteUrl } from "@/lib/site";
import { productPath } from "@/lib/slug";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  requirePublicSiteUrl("sitemap.xml");
  const products = getProducts();
  return [
    { url: abs("/"), changeFrequency: "daily", priority: 1 },
    ...Object.values(categorySeo()).map((c) => ({ url: abs(`/category/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.9 })),
    ...products.map((p) => ({ url: abs(productPath(p)), lastModified: p.updated ?? p.added, changeFrequency: "weekly" as const, priority: 0.8,
      images: p.img ? [abs(p.img)] : undefined })),
    { url: abs("/packs"), changeFrequency: "weekly", priority: 0.7 },
    { url: abs("/quiz"), changeFrequency: "monthly", priority: 0.6 },
    { url: abs("/blog"), changeFrequency: "weekly", priority: 0.7 },
    ...allPosts().map((p) => ({ url: abs(`/blog/${p.slug}`), lastModified: p.date, priority: 0.6, images: [abs(p.cover)] })),
    ...listPages().map((p) => ({ url: abs(`/${p.slug}`), lastModified: p.updatedAt, priority: 0.3 })),
  ];
}
