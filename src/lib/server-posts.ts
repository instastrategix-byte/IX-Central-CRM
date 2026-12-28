import { query } from "@/lib/db";
import { escapeHtml } from "@/lib/email-tokens";
import { slugify } from "@/lib/http";

type Row = {
  slug: string; title: string; excerpt: string | null; category: string | null; featured_image: string | null; author: string | null;
  content: string; meta_title: string | null; meta_description: string | null; published_at: Date | null; created_at: Date; updated_at: Date;
};

export async function publishedPosts(siteId: string, slug: string | null = null) {
  return (await query<Row>(
    `SELECT slug,title,excerpt,category,featured_image,author,content,meta_title,meta_description,published_at,created_at,updated_at FROM cms.blogs
     WHERE site_id=$1 AND ($2::text IS NULL OR slug=$2) AND status IN ('published','scheduled') AND (published_at<=NOW() OR (status='published' AND published_at IS NULL))
     ORDER BY published_at DESC NULLS LAST,created_at DESC LIMIT 500`, [siteId, slug])).rows;
}

const plainText = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").trim();

export function postSummary(post: Row) {
  return {
    slug: post.slug, title: post.title, summary: post.excerpt || "", category: post.category || "", image: post.featured_image, author: post.author || "",
    read_mins: Math.max(1, Math.ceil(plainText(post.content).split(/\s+/).length / 200)),
    published_at: post.published_at || post.created_at, updated_at: post.updated_at,
  };
}

/** Plain text becomes paragraphs. Every h2 gets an id, which the iBool blog uses for its table of contents. */
export function postHtml(content: string) {
  const html = /<[a-z][^>]*>/i.test(content) ? content
    : content.split(/\r?\n\s*\r?\n/).filter((part) => part.trim()).map((part) => `<p>${escapeHtml(part.trim()).replace(/\r?\n/g, "<br>")}</p>`).join("");
  const used = new Set<string>();
  return html.replace(/<h2>([\s\S]*?)<\/h2>/gi, (_match, inner: string) => {
    const base = slugify(plainText(inner)) || "section";
    let id = base;
    for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
    used.add(id);
    return `<h2 id="${id}">${inner}</h2>`;
  });
}
