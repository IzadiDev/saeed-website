import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { renderMarkdown } from "@/lib/blog";
import { findRedirect, getPage } from "@/lib/seo";
import { encodePath, decodeParam } from "@/lib/slug";

/* Catch-all for anything no other route matched:
   1. CMS pages (/درباره-ما, /تماس-با-ما, /قوانین-و-مقررات)
   2. 301-style permanent redirects for old raazemoo.ir URLs (admin → سئو → ریدایرکت‌ها)
   3. otherwise 404 */

type Props = { params: Promise<{ path: string[] }> };
const slugOf = async (props: Props) => (await props.params).path.map(decodeParam);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const parts = await slugOf(props);
  const page = parts.length === 1 ? getPage(parts[0]) : null;
  return page ? { title: page.title, description: page.metaDescription || undefined, alternates: { canonical: `/${page.slug}` } } : {};
}

export default async function CatchAll(props: Props) {
  const parts = await slugOf(props);
  const page = parts.length === 1 ? getPage(parts[0]) : null;
  if (page) {
    return (
      <main className="page">
        <article className="post">
          <header><h1>{page.title}</h1></header>
          <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.body) }} />
        </article>
      </main>
    );
  }
  const to = findRedirect(`/${parts.join("/")}`);
  if (to) permanentRedirect(encodePath(to));
  notFound();
}
