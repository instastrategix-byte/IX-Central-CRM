import { fail, publicJson, siteFromQuery } from "@/lib/server-api";
import { postHtml, postSummary, publishedPosts } from "@/lib/server-posts";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const site = await siteFromQuery(request);
  if (!site) return fail(400, "Add ?site=ibool or ?site=instastrategix");
  const [post] = await publishedPosts(site.id, (await params).slug);
  if (!post) return fail(404, "Post not found");
  return publicJson({ post: { ...postSummary(post), content: postHtml(post.content), seo_title: post.meta_title || post.title, seo_description: post.meta_description || post.excerpt || "" } });
}
