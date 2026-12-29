/* Content of the API documentation page. Update it together with the matching route. */

/** [name, type, description] */
export type Field = [string, string, string];
export type Param = { name: string; in: "path" | "query" | "body" | "header"; type: string; required?: boolean; description: string };
export type Endpoint = {
  id: string; label: string; method: "GET" | "POST"; path: string; description: string;
  params: Param[]; schema: Field[]; example: unknown; body?: object; key?: boolean; note?: string;
  /** Websites that use it. All websites when left out. */
  sites?: string[];
};
export type Group = { title: string; endpoints: Endpoint[] };
export type DocPage = { slug: string; title: string; meta_title: string | null; meta_description: string | null };

const SITE = "/api/v1/sites/{siteKey}";
const slug = (from: string): Param => ({ name: "slug", in: "path", type: "string", required: true, description: `The slug returned by ${from}` });
const q = (name: string, type: string, description: string, required = false): Param => ({ name, in: "query", type, description, required });
const b = (name: string, type: string, description: string, required = false): Param => ({ name, in: "body", type, description, required });
const paging = [q("page", "integer", "Page number, starting at 1"), q("per_page", "integer", "Records per page, 1 to 200. Default 200")];
const pagingSchema: Field[] = [
  ["meta.page", "integer", "Current page"], ["meta.per_page", "integer", "Records per page"],
  ["meta.total", "integer", "Matching records"], ["meta.total_pages", "integer", "Number of pages"],
];
const meta = { page: 1, per_page: 200, total: 1, total_pages: 1 };
const time = "2026-12-28T09:30:00.000Z";
const bearer: Param = { name: "Authorization", in: "header", type: "string", required: true, description: "Bearer followed by the website's private key. The key decides which website the record belongs to" };

const siteFields: Field[] = [
  ["site_key", "string", "Key used in every other link"], ["name", "string", "Website name"], ["domain", "string", "Domain"],
  ["url", "string", "Full website address"], ["description", "string|null", "Short description"],
];
const siteExample = { site_key: "ibool", name: "iBool Technologies", domain: "ibooltechnologies.vercel.app", url: "https://ibooltechnologies.vercel.app", description: "Technology publication, news and affiliate tech shop" };

const pageFields: Field[] = [
  ["slug", "string", "URL-friendly name"], ["title", "string", "Page title"], ["meta_title", "string|null", "SEO title"],
  ["meta_description", "string|null", "SEO description"], ["updated_at", "ISO 8601", "Last change"],
];
const pageExample = { slug: "about", title: "About", meta_title: "About us", meta_description: "Who we are", updated_at: time };

const contentFields: Field[] = [
  ["page_data", "object", "Page content, exactly as saved in Pages & SEO"], ["page_data.path", "string", "Address of the page on the website"], ["page_data.heading", "string", "Main heading"],
  ["page_data.intro", "string[]", "Opening text"], ["page_data.sections", "array", "Sections with heading, text and items"], ["page_data.image", "string|null", "Sharing image"],
];
const contentExample = { path: "/about", heading: "About us", intro: ["Opening text"], sections: [{ heading: "Our mission", text: ["Section text"], items: [{ title: "Item title", text: ["Item text"] }] }], image: null };

const blogFields: Field[] = [
  ["id", "uuid", "Unique identifier"], ["title", "string", "Headline"], ["slug", "string", "URL-friendly name"], ["category", "string|null", "Category name"],
  ["author", "string|null", "Author name"], ["excerpt", "string|null", "Short summary"], ["featured_image", "string|null", "Image address"], ["tags", "string[]", "Tags"],
  ["reading_time", "integer|null", "Minutes to read"], ["published_at", "ISO 8601|null", "Publishing date"], ["updated_at", "ISO 8601", "Last change"],
  ["meta_title", "string|null", "SEO title"], ["meta_description", "string|null", "SEO description"], ["keywords", "string|null", "SEO keywords"],
];
const blogExample = {
  id: "550e8400-e29b-41d4-a716-446655440000", title: "AI agents for business", slug: "ai-agents-for-business", category: "Artificial Intelligence", author: "Editorial team",
  excerpt: "Where AI agents save time today.", featured_image: null, tags: ["AI"], reading_time: null, published_at: time, updated_at: time,
  meta_title: "AI agents for business", meta_description: "Where AI agents save time today.", keywords: null,
};

const productFields: Field[] = [
  ["id", "uuid", "Unique identifier"], ["title", "string", "Product name"], ["slug", "string", "URL-friendly name"], ["retailer", "string", "Shop, for example Amazon"],
  ["category", "string|null", "Category name"], ["description", "string|null", "Description"], ["image_url", "string|null", "Image address"], ["affiliate_url", "string", "Affiliate link"],
  ["price", "string|null", "Price as a decimal, for example \"1999.00\""], ["currency", "string", "Currency code"], ["cta_label", "string", "Button text"],
  ["is_featured", "boolean", "Shown first when true"], ["updated_at", "ISO 8601", "Last change"],
];
const productExample = {
  id: "7f0c1b1e-6a50-4d0e-9d0f-0a4a8f0a1b2c", title: "Example smart plug", slug: "example-smart-plug", retailer: "Amazon", category: "Smart Home", description: "Wi-Fi smart plug.",
  image_url: null, affiliate_url: "https://www.example.com/product", price: "1999.00", currency: "INR", cta_label: "View deal", is_featured: true, updated_at: time,
};
const categoryFields: Field[] = [["name", "string", "Category name, used as the ?category= value"], ["count", "integer", "Published records in it"]];

const person = [
  b("name", "string", "Visitor's name", true), b("email", "string", "Visitor's email", true),
  b("company", "string", "Company"), b("phone", "string", "Phone number"), b("clientIp", "string", "Visitor's IP address, used for spam limits"),
];
const details = b("details", "object", "Up to 20 extra answers as text, for example { \"Budget\": \"₹50,000\" }");
const postFields: Field[] = [
  ["slug", "string", "URL-friendly name"], ["title", "string", "Headline"], ["summary", "string", "Short summary"], ["category", "string", "Category name"], ["image", "string|null", "Image address"],
  ["author", "string", "Author name"], ["read_mins", "integer", "Minutes to read"], ["published_at", "ISO 8601", "Publishing date"], ["updated_at", "ISO 8601", "Last change"],
];
const postExample = { slug: "ai-agents-for-business", title: "AI agents for business", summary: "Where AI agents save time today.", category: "Artificial Intelligence", image: null, author: "Editorial team", read_mins: 4, published_at: time, updated_at: time };
const postSite = q("site", "string", "ibool or instastrategix", true);
const savedId: Field[] = [["id", "string", "Reference of the saved record"]];

export const API_GROUPS: Group[] = [
  { title: "Websites", endpoints: [
    { id: "list-websites", label: "List Websites", method: "GET", path: "/api/v1/sites", description: "Returns every active website managed by this CMS.", params: [], schema: siteFields, example: { data: [siteExample] } },
    { id: "website-detail", label: "Website Detail", method: "GET", path: SITE, description: "Returns one website and how many published records it has. Returns 404 if the key is unknown.", params: [],
      schema: [...siteFields, ["published.pages", "integer", "Published pages"], ["published.blogs", "integer", "Published articles"], ["published.products", "integer", "Published products"]],
      example: { data: { ...siteExample, published: { pages: 4, blogs: 12, products: 8 } } } },
  ] },
  { title: "Pages", endpoints: [
    { id: "list-pages", label: "List Pages", method: "GET", path: `${SITE}/pages`, description: "Returns all published pages with their SEO details. Page content is in Page Detail.", params: [], schema: pageFields, example: { data: [pageExample] } },
    { id: "page-detail", label: "Page Detail", method: "GET", path: `${SITE}/pages/{slug}`, description: "Returns a single published page by its slug. Returns 404 if not found or unpublished.", params: [slug("List Pages")],
      schema: [...pageFields, ...contentFields], example: { data: { ...pageExample, page_data: contentExample } } },
  ] },
  { title: "Blogs", endpoints: [
    { id: "list-blogs", label: "List Blogs", method: "GET", path: `${SITE}/blogs`, description: "Returns published articles, newest first. Scheduled articles appear at their publishing time; drafts never do.",
      params: [q("category", "string", "Exact category name"), q("tag", "string", "Exact tag"), q("search", "string", "Text in the title or excerpt"), ...paging],
      schema: [...blogFields, ...pagingSchema], example: { data: [blogExample], meta } },
    { id: "blog-detail", label: "Blog Detail", method: "GET", path: `${SITE}/blogs/{slug}`, description: "Returns a single published article with its full content. Returns 404 if not found or unpublished.", params: [slug("List Blogs")],
      schema: [...blogFields, ["content", "string", "Article content, as written in the blog manager"], ["faqs", "array", "Questions and answers, empty when none"]],
      example: { data: { ...blogExample, content: "<p>Article text…</p>", faqs: [] } } },
    { id: "blog-categories", label: "Blog Categories", method: "GET", path: `${SITE}/blog-categories`, description: "Returns the categories that have published articles.", params: [], schema: categoryFields, example: { data: [{ name: "Artificial Intelligence", count: 5 }] } },
  ] },
  { title: "Affiliate products", endpoints: [
    { id: "list-products", label: "List Products", method: "GET", path: `${SITE}/products`, description: "Returns published products, featured ones first. Prices are the ones typed in the CMS; they are not updated from shops.",
      params: [q("category", "string", "Exact category name"), q("featured", "boolean", "true for featured products only, false for the others"), q("search", "string", "Text in the name or description"), ...paging],
      schema: [...productFields, ...pagingSchema], example: { data: [productExample], meta } },
    { id: "product-detail", label: "Product Detail", method: "GET", path: `${SITE}/products/{slug}`, description: "Returns a single published product by its slug. Returns 404 if not found or unpublished.", params: [slug("List Products")], schema: productFields, example: { data: productExample } },
    { id: "product-categories", label: "Product Categories", method: "GET", path: `${SITE}/product-categories`, description: "Returns the categories that have published products.", params: [], schema: categoryFields, example: { data: [{ name: "Smart Home", count: 3 }] } },
  ] },
  { title: "Contact form", endpoints: [
    { id: "submit-contact", label: "Submit Contact Form", method: "POST", path: `${SITE}/contact`, description: "Saves an enquiry in the Leads inbox and emails the team. Returns 201 when saved, or 200 with duplicate: true if the same enquiry was sent in the last 10 minutes.",
      note: "Works only from the website's own address. Limit: 5 per minute per visitor and 10 per hour per email.",
      params: [b("name", "string", "Full name. first_name and last_name are also accepted", true), b("email", "string", "Email. business_email is also accepted", true), b("message", "string", "Message, up to 6,000 characters. primary_objective is also accepted", true),
        b("phone", "string", "Phone number"), b("company", "string", "Company. company_name is also accepted"), b("subject", "string", "Subject"), b("industry", "string", "Industry"), b("role", "string", "Job title"),
        b("services", "string[]", "Services of interest, up to 20"), b("budget_range", "string", "Budget"), b("timeline", "string", "Timeline"), b("page_url", "string", "Page the form was sent from"),
        b("metadata", "object", "Any other answers"), b("website", "string", "Hidden spam trap. Keep it empty; filled forms are not saved")],
      body: { name: "Jane Doe", email: "jane@example.com", phone: "+91 90000 00000", company: "Example Co", services: ["SEO"], message: "I would like to discuss a project.", page_url: "https://example.com/contact", website: "" },
      schema: [["success", "boolean", "true when the enquiry is saved"], ["message", "string", "Text you can show the visitor"], ["submission_id", "string", "Lead reference"], ["duplicate", "boolean", "Only present for a repeated enquiry"]],
      example: { success: true, message: "Contact form submitted successfully.", submission_id: "IX-0A1B2C3D4E" } },
  ] },
  { title: "Bookings", endpoints: [
    { id: "booking-availability", label: "Available Times", method: "GET", path: `${SITE}/bookings/availability`, description: "Returns the free meeting times for one day. Returns 503 until Google Calendar is connected in Integrations.", params: [q("date", "string", "Day as YYYY-MM-DD", true)],
      schema: [["date", "string", "Requested day"], ["timezone", "string", "Business time zone"], ["slotMinutes", "integer", "Meeting length"], ["slots", "ISO 8601[]", "Free start times in UTC"]],
      example: { date: "2027-01-15", timezone: "Asia/Kolkata", slotMinutes: 30, slots: ["2027-01-15T04:30:00.000Z", "2027-01-15T05:00:00.000Z"] } },
    { id: "create-booking", label: "Create Booking", method: "POST", path: `${SITE}/bookings`, description: "Books a meeting, creates the Google Meet link and emails the visitor. Returns 409 if the time was just taken and 503 until Google Calendar is connected.",
      note: "Works only from the website's own address. Limit: 8 per hour per visitor.",
      params: [b("name", "string", "Visitor's name", true), b("email", "string", "Visitor's email", true), b("startAt", "ISO 8601", "A time returned by Available Times", true),
        b("phone", "string", "Phone number"), b("company", "string", "Company"), b("agenda", "string", "What to discuss"), b("timezone", "string", "Visitor's time zone, used in the email"), b("website", "string", "Hidden spam trap. Keep it empty")],
      body: { name: "Jane Doe", email: "jane@example.com", startAt: "2027-01-15T04:30:00.000Z", timezone: "Asia/Kolkata", agenda: "New website", website: "" },
      schema: [["success", "boolean", "true when booked"], ["bookingId", "uuid", "Booking identifier"], ["meetUrl", "string", "Google Meet link"], ["emailSent", "boolean", "Whether the confirmation email was sent"], ["message", "string", "Text you can show the visitor"]],
      example: { success: true, bookingId: "3d5f7c0a-2f64-4f0f-8d11-2f7c5a9e4b10", meetUrl: "https://meet.google.com/…", emailSent: true, message: "Your meeting is confirmed." } },
  ] },
  { title: "Website server API", endpoints: [
    { id: "server-leads", label: "Send Lead", method: "POST", path: "/api/leads", key: true, description: "Saves a contact form sent by a website's server. Only status 201 means it was saved.", note: "Limit: 5 per hour per email and 10 per hour per visitor.",
      params: [bearer, ...person, b("message", "string", "Message, up to 10,000 characters", true), b("page", "string", "Page the form was sent from"), details],
      body: { name: "Jane Doe", email: "jane@example.com", message: "I would like to discuss a project.", page: "/contact", details: { Budget: "₹50,000" } }, schema: savedId, example: { id: "IX-0A1B2C3D4E" } },
    { id: "server-partners", sites: ["ibool", "instastrategix"], label: "Send Partner Application", method: "POST", path: "/api/partner-applications", key: true, description: "Saves a partner application in the Leads inbox. iBool and Instastrategix only.", note: "Limit: 5 per hour per email and 10 per hour per visitor.",
      params: [bearer, ...person, b("message", "string", "Message, up to 10,000 characters", true), b("website", "string", "Partner's website"), b("type", "string", "Partnership type"), b("region", "string", "Region"), details],
      body: { name: "Jane Doe", email: "jane@example.com", message: "We would like to partner.", type: "Reseller", region: "India" }, schema: savedId, example: { id: "IX-0A1B2C3D4E" } },
    { id: "server-slots", sites: ["instastrategix"], label: "Meeting Times", method: "GET", path: "/api/bookings/slots", description: "Returns the free Instastrategix meeting times for the next 15 working days.", params: [q("type", "string", "discovery, proposal or ai-automation", true)],
      schema: [["teamTimeZone", "string", "Team's time zone"], ["minutes", "integer", "Meeting length"], ["slots", "ISO 8601[]", "Free start times in UTC"]], example: { teamTimeZone: "Asia/Kolkata", minutes: 30, slots: ["2027-01-15T04:30:00.000Z"] } },
    { id: "server-booking", sites: ["instastrategix"], label: "Send Booking", method: "POST", path: "/api/bookings", key: true, description: "Saves an Instastrategix meeting. It stays pending, without a meeting link, until Google Calendar is connected. Returns 409 if the time is taken.", note: "Limit: 5 per hour per email and 10 per hour per visitor.",
      params: [bearer, ...person, b("meetingType", "string", "discovery, proposal or ai-automation", true), b("start", "ISO 8601", "A time returned by Meeting Times", true), b("timeZone", "string", "Visitor's time zone", true), b("service", "string", "Topic"), b("notes", "string", "Notes, up to 2,000 characters")],
      body: { name: "Jane Doe", email: "jane@example.com", meetingType: "discovery", start: "2027-01-15T04:30:00.000Z", timeZone: "Asia/Kolkata" },
      schema: [["id", "uuid", "Booking identifier"], ["status", "string", "confirmed or pending"], ["meetUrl", "string|null", "Google Meet link"]], example: { id: "3d5f7c0a-2f64-4f0f-8d11-2f7c5a9e4b10", status: "pending", meetUrl: null } },
    { id: "server-posts", sites: ["ibool", "instastrategix"], label: "List Posts", method: "GET", path: "/api/posts", description: "Returns published articles in the format the current websites read.", params: [postSite], schema: postFields, example: { posts: [postExample] } },
    { id: "server-post", sites: ["ibool", "instastrategix"], label: "Post Detail", method: "GET", path: "/api/posts/{slug}", description: "Returns one published article as HTML. Returns 404 if not found.", params: [slug("List Posts"), postSite],
      schema: [...postFields, ["content", "string", "Article as HTML"], ["seo_title", "string", "SEO title"], ["seo_description", "string", "SEO description"]],
      example: { post: { ...postExample, content: "<p>Article text…</p>", seo_title: "AI agents for business", seo_description: "Where AI agents save time today." } } },
    { id: "server-products", sites: ["ibool"], label: "Tech Shop Products", method: "GET", path: "/api/products", description: "Returns the iBool Tech Shop. Returns 404 while no product is published, so the website keeps showing its built-in products.", params: [],
      schema: [["categories", "array", "slug and name of each category"], ["brands", "array", "Always empty"], ["products", "array", "Published products with images and shop links"]],
      example: { categories: [{ slug: "smart-home", name: "Smart Home" }], brands: [], products: [{ id: 1, name: "Example smart plug", slug: "example-smart-plug", category: "smart-home", featured: true, links: [{ merchant: "Amazon", url: "https://www.example.com/product", price: 1999, currency: "INR" }] }] } },
    { id: "server-partner-list", sites: ["ibool", "instastrategix"], label: "List Partners", method: "GET", path: "/api/partners", description: "Always returns an empty list, because this CMS has no partner manager.", params: [postSite], schema: [["partners", "array", "Always empty"]], example: { partners: [] } },
  ] },
];

export const API_ERRORS: [string, string][] = [
  ["400", "The request body is not valid JSON, or a field in the website server API is wrong."],
  ["401", "The private key is missing or wrong (website server API only)."],
  ["403", "The request came from a website address that is not allowed."],
  ["404", "The website, page, article or product was not found or is not published."],
  ["409", "That meeting time is already taken."],
  ["415", "Send the header Content-Type: application/json."],
  ["422", "A field or filter is missing or wrong. The message says which."],
  ["429", "Too many submissions. Wait and try again."],
  ["500 / 503", "The CMS or Google Calendar is unavailable. Nothing was saved."],
];

export const ADMIN_API: [string, string, string][] = [
  ["Blogs", "/api/admin/blogs", "GET · POST · PATCH · DELETE"], ["Pages", "/api/admin/pages", "GET · POST · PATCH · DELETE"], ["Products", "/api/admin/products", "GET · POST · PATCH · DELETE"],
  ["Leads", "/api/admin/leads", "GET · status update · add note · send reply"], ["Bookings", "/api/admin/bookings", "GET · status update"],
  ["Email templates", "/api/admin/email/templates", "GET · POST · PATCH · DELETE"], ["Image uploads", "/api/admin/uploads", "POST · signed upload link"],
];

const words = (value: string) => value.replace(/-/g, " ").replace(/^./, (letter) => letter.toUpperCase());

/** Every API of one website, including one entry for each of its published pages. */
export function websiteApis(site: string, pages: DocPage[]): Group[] {
  const forSite = (endpoint: Endpoint) => !endpoint.sites || endpoint.sites.includes(site);
  const nested = new Map<string, DocPage[]>();
  for (const page of pages) {
    const parent = page.slug.includes("/") ? page.slug.split("/")[0] : "";
    nested.set(parent, [...(nested.get(parent) ?? []), page]);
  }
  const pageGroups = [...nested].sort(([a], [z]) => a.localeCompare(z)).map(([parent, list]) => ({
    title: parent ? `${words(parent)} pages` : "Main pages",
    endpoints: [...list].sort((a, z) => Number(z.slug === "home") - Number(a.slug === "home") || a.title.localeCompare(z.title)).map((page): Endpoint => ({
      id: `page-${page.slug.replaceAll("/", "--")}`, label: page.title, method: "GET", path: `${SITE}/pages/${page.slug}`, params: [],
      description: page.meta_description || `Returns the ${page.title} page: content and SEO details.`,
      schema: [...pageFields, ...contentFields],
      example: { data: { ...pageExample, slug: page.slug, title: page.title, meta_title: page.meta_title, meta_description: page.meta_description, page_data: { ...contentExample, path: page.slug === "home" ? "/" : `/${page.slug}` } } },
    })),
  }));
  return API_GROUPS.flatMap((group) => {
    const own = { ...group, endpoints: group.endpoints.filter(forSite) };
    return group.title === "Pages" ? [own, ...pageGroups] : [own];
  }).filter((group) => group.endpoints.length);
}
