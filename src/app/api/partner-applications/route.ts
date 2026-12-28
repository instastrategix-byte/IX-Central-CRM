import { z } from "zod";
import { saveServerLead } from "@/lib/leads";
import { allowSubmission, fail, optionalText, person, readSubmission, siteFromKey } from "@/lib/server-api";

const schema = z.object({
  ...person,
  message: z.string().trim().min(1).max(10_000),
  website: optionalText(500), type: optionalText(100), region: optionalText(100),
  details: z.record(z.string().trim().min(1).max(60), z.string().trim().max(1000)).default({}).refine((details) => Object.keys(details).length <= 20),
});

/** Partner applications are stored in the leads inbox, marked with their enquiry type. */
export async function POST(request: Request) {
  try {
    const site = await siteFromKey(request);
    if (!site || site.key === "elvora") return fail(401, "Invalid API key");
    const input = await readSubmission(request, schema);
    if (input instanceof Response) return input;
    if (!(await allowSubmission(`partner-${site.key}`, input))) return fail(429, "Too many submissions");
    const details = Object.fromEntries(Object.entries({
      "Enquiry type": "Partner application", "Partner website": input.website, "Partnership type": input.type, Region: input.region, ...input.details,
    }).filter((entry): entry is [string, string] => Boolean(entry[1])));
    return Response.json({ id: await saveServerLead(site, { ...input, page: "/partnerships", details }) }, { status: 201 });
  } catch (error) {
    console.error("Partner application could not be saved:", error);
    return fail(500, "Could not save the application");
  }
}
