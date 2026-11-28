import "server-only";
import { allPosts } from "./blog";
import type { Doc } from "./search";

export const postDocs = (): Doc[] => allPosts().map((p) => ({
  kind: "post", id: `b${p.slug}`, title: p.title, text: `${p.description} ${p.tags.join(" ")}`, href: `/blog/${p.slug}`, img: p.cover, sub: "مقاله",
}));
