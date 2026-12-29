# Website integration guide

Base URL placeholders below refer to your deployed CMS, for example `https://cms.example.com`.

## API endpoints

The console's **APIs** screen documents every endpoint per website, with fields, examples and a Try it button. Its content is in `src/lib/api-docs.ts`.

All public endpoints are scoped by `siteKey` and use the origin allow-list in the `cms.sites` table.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/sites` | Every active website. |
| GET | `/api/v1/sites/{siteKey}` | One website and its number of published records. |
| GET | `/api/v1/sites/{siteKey}/pages` | Published pages with SEO details. |
| GET | `/api/v1/sites/{siteKey}/pages/{slug}` | One page with its content. The slug may be nested: `services/seo`. |
| GET | `/api/v1/sites/{siteKey}/blogs` | Published articles. Filters: `category`, `tag`, `search`, `page`, `per_page`. |
| GET | `/api/v1/sites/{siteKey}/blogs/{slug}` | One published article. |
| GET | `/api/v1/sites/{siteKey}/blog-categories` | Categories with published articles. |
| GET | `/api/v1/sites/{siteKey}/products` | Published products. Filters: `category`, `featured`, `search`, `page`, `per_page`. |
| GET | `/api/v1/sites/{siteKey}/products/{slug}` | One published product. |
| GET | `/api/v1/sites/{siteKey}/product-categories` | Categories with published products. |
| POST | `/api/v1/sites/{siteKey}/contact` | Save an enquiry as a lead. |
| GET | `/api/v1/sites/{siteKey}/bookings/availability?date=YYYY-MM-DD` | Open booking slots. |
| POST | `/api/v1/sites/{siteKey}/bookings` | Create Calendar event, Meet link and confirmation email. |

`siteKey` values: `ibool`, `instastrategix`, `elvora`.

## Contact form

Use the site-specific endpoint. For example, on the Instastrategix website:

```ts
const CMS_API = "https://cms.example.com/api/v1/sites/instastrategix";

async function submitContactForm(form: {
  name: string;
  email: string;
  company?: string;
  phone?: string;
  services?: string[];
  budget_range?: string;
  timeline?: string;
  message: string;
}) {
  const response = await fetch(`${CMS_API}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...form, page_url: window.location.href, website: "" }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Could not submit your enquiry.");
  return result;
}
```

Include a hidden honeypot input named `website` or `honeypot` and keep it empty. Do not ask the user to fill it in. The API accepts both the Laravel-style `business_email` / `company_name` / `primary_objective` and the shorter `email` / `company` / `message` fields. It also accepts first/last name, phone, subject, industry, role, services, budget range, timeline, source page and custom metadata. Email, name and message are required.

Possible successful response:

```json
{
  "success": true,
  "message": "Contact form submitted successfully.",
  "submission_id": "IX-1234567890"
}
```

## Blogs

Fetch published articles:

```ts
const response = await fetch(
  "https://cms.example.com/api/v1/sites/ibool/blogs"
);
const { data } = await response.json();
```

Fetch an article by slug:

```ts
const response = await fetch(
  "https://cms.example.com/api/v1/sites/ibool/blogs/ai-agents-for-business"
);
const { data } = await response.json();
```

The list returns title, slug, category, author, excerpt, featured image, tags, reading time, publication date and SEO metadata. The detail endpoint returns the article content as well.

## Editable pages

Fetch a published page by slug:

```ts
const response = await fetch(
  "https://cms.example.com/api/v1/sites/instastrategix/pages/about"
);
const { data } = await response.json();
```

The `page_data` JSON is intentionally flexible. Agree the JSON structure with the page components in the website frontend before moving a production page to CMS-managed content. The CMS cannot safely infer or generate the layout of an existing custom-coded page without adapting that frontend to consume the returned JSON.

## Affiliate products

For iBool Tech Shop:

```ts
const response = await fetch(
  "https://cms.example.com/api/v1/sites/ibool/products"
);
const { data } = await response.json();
```

Render the returned `image_url`, `title`, `description`, `price`, `currency`, `retailer`, `affiliate_url`, `cta_label` and `is_featured`. Add an affiliate disclosure near the product listing and any relevant purchase links. Retailer prices/availability are not automatically refreshed by this CMS; keep them current or omit prices.

## Booking availability and booking request

First load slots for the day:

```ts
const date = "2027-01-15"; // local booking date in configured timezone
const { slots, timezone, slotMinutes } = await fetch(
  `https://cms.example.com/api/v1/sites/instastrategix/bookings/availability?date=${date}`
).then((r) => r.json());
```

Submit the selected slot (an ISO timestamp returned by the availability API):

```ts
const result = await fetch(
  "https://cms.example.com/api/v1/sites/instastrategix/bookings",
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Jane Doe",
      email: "jane@example.com",
      phone: "+91 90000 00000",
      company: "Example Co",
      agenda: "Discuss a website and growth project",
      startAt: slots[0],
      timezone,
      website: ""
    })
  }
).then((r) => r.json());
```

The CMS validates the slot again at submission time; the browser must not assume an old slot is still free. The success response contains `bookingId`, `meetUrl` and `emailSent`. The calendar invitation is sent by Google Calendar, and the CMS attempts a separate HTML confirmation email. The hidden `website` honeypot should remain empty.

## Server API used by the existing websites

These links are called by the websites' servers with `DASHBOARD_URL` and `LEADS_API_KEY`. Submissions need `Authorization: Bearer <key>`; the key is the CMS's `LEADS_API_KEY_<SITE>` value and decides the website.

| Link | Purpose |
|---|---|
| `POST /api/leads` | Contact form. Required: `name`, `email`, `message`. Optional: `company`, `phone`, `page`, `details`, `clientIp`. |
| `POST /api/partner-applications` | Partner form (iBool, Instastrategix). Stored in the leads inbox. |
| `GET /api/bookings/slots?type=discovery` | Free meeting times in UTC (also `proposal`, `ai-automation`). |
| `POST /api/bookings` | Instastrategix meeting. `pending` until Google Calendar is connected. |
| `GET /api/posts?site=ibool`, `GET /api/posts/{slug}?site=ibool` | Published posts. |
| `GET /api/products` | iBool Tech Shop. Returns 404 until a product is published, so the website keeps its built-in products. |
| `GET /api/partners?site=ibool` | Always empty; this CMS has no partner manager. |

Only status 201 means a submission was saved.

## CORS and browser requests

- Browser calls must originate from the matching website origin.
- `cms.sites.origin` is seeded to the production origins from the brief.
- `CMS_EXTRA_ALLOWED_ORIGINS` can temporarily allow exact preview origins; remove them after testing.
- Do not use a wildcard origin and do not place admin credentials in frontend code.
- Public endpoints accept JSON and apply request rate limiting. Contact uses a 5-per-minute IP limit and a 10-per-hour email limit; bookings use an 8-per-hour IP limit.

## Admin API note

Routes under `/api/admin/*` are for authenticated CMS screens only. They require the admin session cookie and should never be called from an unauthenticated public website. Current admin operations include dashboard metrics, sites, blogs, pages, leads, email templates/replies, products, bookings, image upload signing and integration settings.
