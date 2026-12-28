import { fail, publicJson, siteFromQuery } from "@/lib/server-api";
import { postSummary, publishedPosts } from "@/lib/server-posts";

export async function GET(request: Request) {
  const site = await siteFromQuery(request);
  if (!site) return fail(400, "Add ?site=ibool or ?site=instastrategix");
  return publicJson({ posts: (await publishedPosts(site.id)).map(postSummary) });
}
