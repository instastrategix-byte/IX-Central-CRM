import { z } from "zod";
import { saveServerLead } from "@/lib/leads";
import { allowSubmission, fail, optionalText, person, readSubmission, siteFromKey } from "@/lib/server-api";

const schema = z.object({
  ...person,
  message: z.string().trim().min(1).max(10_000),
  page: optionalText(500),
  details: z.record(z.string().trim().min(1).max(60), z.string().trim().max(1000)).default({}).refine((details) => Object.keys(details).length <= 20),
});

/** Called by the websites' servers. Only 201 means the enquiry was saved. */
export async function POST(request: Request) {
  try {
    const site = await siteFromKey(request);
    if (!site) return fail(401, "Invalid API key");
    const lead = await readSubmission(request, schema);
    if (lead instanceof Response) return lead;
    if (!(await allowSubmission(`lead-${site.key}`, lead))) return fail(429, "Too many submissions");
    const details = Object.fromEntries(Object.entries(lead.details).filter(([, value]) => value));
    return Response.json({ id: await saveServerLead(site, { ...lead, details }) }, { status: 201 });
  } catch (error) {
    console.error("Enquiry could not be saved:", error);
    return fail(500, "Could not save the enquiry");
  }
}
