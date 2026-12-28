# Laravel → Next.js migration map

This document maps the supplied Laravel application to the Next.js CMS foundation. Existing data is **not** included in the project ZIP; the uploaded source did not contain a usable production database export.

## Feature mapping

| Laravel area / behaviour | New Next.js area | Notes |
|---|---|---|
| Blog list, create/edit, categories, publishing | Dashboard → Blogs | Site-scoped entries; publish/draft status; SEO metadata and image URL. Categories are stored as a text field. |
| Pages and SEO metadata | Dashboard → Pages | Page content is saved as JSON. Update each website's frontend to render the agreed JSON schema. |
| Contact submissions and leads | Dashboard → Leads | One inbox with website and status filters; contact data fields are preserved. |
| Lead notes/tasks/events | Dashboard → Leads | Internal notes and lead status are included. Full legacy task/event history needs a data migration extension if still required. |
| Email templates | Dashboard → Email | HTML templates and email send logs; SMTP is used for replies and confirmations. |
| Calendar provider and booking URL settings | Dashboard → Settings | Replaced by Google OAuth and a real booking flow that checks availability and creates events/Meet links. |
| GA4 settings / Laravel-specific analytics | Not migrated in this starter | Re-add only if needed; website analytics can remain configured per frontend. |
| Tech Shop affiliate catalog | Dashboard → Products | New feature for iBool; affiliate links and image metadata are stored centrally. |

## Data migration steps

1. Back up the Laravel production database and uploaded storage before cutover.
2. Export blogs, categories, page records, contact submissions/leads, email templates and any required historical records to CSV or JSON.
3. Create the Next.js production PostgreSQL database and run `npm run db:setup`.
4. Map each old site/content record to one of the new `sites.site_key` values (`ibool`, `instastrategix`, `elvora`).
5. Import records preserving slug, published timestamp, SEO title/description, image URL, lead status and original created timestamp where possible.
6. Check duplicate slugs per website and duplicate lead reference values before import.
7. Test public APIs against staging frontend builds; only then change the production websites to use the new CMS endpoints.
8. Keep the old Laravel CMS and database read-only until you verify the migration and backup restore.

## Recommended import field mapping

### Blogs

- site → `site_id` selected from `sites.site_key`
- title → `title`
- slug → `slug`
- category name → `category`
- author → `author`
- excerpt → `excerpt`
- body/content → `content`
- image → `featured_image`
- tags → `tags` PostgreSQL text array
- SEO title/description/keywords → `meta_title`, `meta_description`, `keywords`
- status/publication date → `status`, `published_at`

### Leads/contact submissions

- website/site → `site_id`
- external ID → retain in `metadata` if useful
- reference → generate unique `reference` if the old one does not fit/is missing
- first/last/name/email/phone/company → matching columns
- industry/role/services/budget/timeline → matching columns
- message or primary objective → `message`
- page URL/origin → `source_page`
- status → one of `new`, `contacted`, `qualified`, `proposal`, `won`, `lost`, `spam`
- any extra legacy fields → `metadata` JSONB

## Cutover checklist

- [ ] Production DB backup exists and restore has been tested.
- [ ] Blog counts and sample content match for each website.
- [ ] Contact leads match the old CMS and are site-labelled correctly.
- [ ] Images resolve from stable public URLs; private Laravel storage links are copied to R2 or another durable store.
- [ ] Contact forms successfully create leads from all three production origins.
- [ ] HTML lead reply reaches a test inbox and appears in the email log.
- [ ] iBool product links include correct affiliate tags and visible disclosure.
- [ ] Google Meet booking test creates the expected Calendar event and both email notifications.
- [ ] Website builds have switched to the new API only after tests pass.

## Source archive security note

The uploaded Laravel archive contained a nested `calenix.zip` archive with an environment file. This generated Next.js project deliberately does not copy that nested archive or any of its secrets. Treat any real credentials that were ever committed to, shared in, or extracted from that archive as exposed: rotate them before using production systems.
