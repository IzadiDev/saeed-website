import "server-only";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { marked } from "marked";
import { db } from "./db";

/* Posts live in SQLite and are edited in the admin panel. On first run the
   table is filled from /content/blog/*.md (filename = slug). */

export interface PostMeta {
  slug: string; title: string; description: string; date: string; author: string;
  cover: string; tags: string[]; products: number[]; published: boolean; readingMinutes: number;
}
export interface Post extends PostMeta { body: string; html: string }

const SEED_DIR = join(/*turbopackIgnore: true*/ process.cwd(), "content", "blog");
let seeded = false;
function ensureSeeded() {
  if (seeded) return;
  const d = db();
  const n = Number((d.prepare("SELECT COUNT(*) AS n FROM posts").get() as { n: number }).n);
  if (n === 0 && existsSync(SEED_DIR)) {
    for (const f of readdirSync(SEED_DIR).filter((x) => x.endsWith(".md"))) {
      const { data, content } = matter(readFileSync(join(SEED_DIR, f), "utf8"));
      savePost(null, {
        slug: f.replace(/\.md$/, ""),
        title: String(data.title),
        description: String(data.description ?? ""),
        date: data.date instanceof Date ? data.date.toISOString().slice(0, 10) : String(data.date),
        author: String(data.author ?? "تیم تحریریه"),
        cover: String(data.cover ?? "/products/pack-hair.webp"),
        tags: (data.tags as string[]) ?? [],
        products: (data.products as number[]) ?? [],
        body: content.trim(),
        published: true,
      }, true);
    }
  }
  seeded = true;
}

type Row = Record<string, string | number>;
const minutes = (md: string) => Math.max(1, Math.round(md.split(/\s+/).filter(Boolean).length / 200));
const toPost = (r: Row): Post => {
  const body = String(r.body_md);
  return {
    slug: String(r.slug), title: String(r.title), description: String(r.description), date: String(r.date),
    author: String(r.author), cover: String(r.cover), tags: JSON.parse(String(r.tags_json)), products: JSON.parse(String(r.products_json)),
    published: !!r.published, readingMinutes: minutes(body), body,
    html: renderMarkdown(body),
  };
};

export function allPosts(opts: { includeDrafts?: boolean } = {}): PostMeta[] {
  ensureSeeded();
  const rows = db().prepare(`SELECT * FROM posts ${opts.includeDrafts ? "" : "WHERE published = 1"} ORDER BY date DESC, slug`).all() as Row[];
  return rows.map((r) => {
    const { body: _b, html: _h, ...meta } = toPost(r);
    void _b; void _h;
    return meta;
  });
}

export function getPost(slug: string, opts: { includeDrafts?: boolean } = {}): Post | null {
  ensureSeeded();
  const r = db().prepare("SELECT * FROM posts WHERE slug = ?").get(slug) as Row | undefined;
  if (!r || (!r.published && !opts.includeDrafts)) return null;
  return toPost(r);
}

export type PostInput = Omit<PostMeta, "readingMinutes"> & { body: string };
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Create (originalSlug = null) or update a post. Returns an error message or null. */
export function savePost(originalSlug: string | null, p: PostInput, skipSeed = false): string | null {
  if (!skipSeed) ensureSeeded();
  if (!SLUG_RE.test(p.slug)) return "نشانی (slug) فقط حروف کوچک انگلیسی، عدد و خط تیره";
  const d = db();
  const clash = d.prepare("SELECT slug FROM posts WHERE slug = ?").get(p.slug) as Row | undefined;
  if (clash && p.slug !== originalSlug) return "نوشته‌ای با این نشانی وجود دارد";
  const vals = [p.slug, p.title, p.description, p.date, p.author, p.cover, JSON.stringify(p.tags), JSON.stringify(p.products), p.body, p.published ? 1 : 0, new Date().toISOString()];
  if (originalSlug == null) {
    d.prepare("INSERT INTO posts (slug, title, description, date, author, cover, tags_json, products_json, body_md, published, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(...vals);
  } else {
    d.prepare("UPDATE posts SET slug = ?, title = ?, description = ?, date = ?, author = ?, cover = ?, tags_json = ?, products_json = ?, body_md = ?, published = ?, updated_at = ? WHERE slug = ?").run(...vals, originalSlug);
  }
  return null;
}

export function deletePost(slug: string) {
  db().prepare("DELETE FROM posts WHERE slug = ?").run(slug);
}

export const renderMarkdown = (md: string) => (marked.parse(md, { async: false }) as string).replace(/<img(?=\s)/g, '<img loading="lazy" decoding="async"');
export const faDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
