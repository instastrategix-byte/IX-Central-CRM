import { fail, publicJson, siteFromQuery } from "@/lib/server-api";

/** This CMS has no partner manager, so the list is empty. Kept because the websites request it. */
export async function GET(request: Request) {
  if (!(await siteFromQuery(request))) return fail(400, "Add ?site=ibool or ?site=instastrategix");
  return publicJson({ partners: [] });
}
