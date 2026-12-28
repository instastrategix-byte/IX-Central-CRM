# IX Central CRM: unified multi-website CMS (Next.js)

A single administrator console and shared API for:

- **iBool Technologies** — blogs, pages, leads and affiliate products for the Tech Shop.
- **Instastrategix** — blogs, pages, contact leads and Talk to Sales bookings.
- **ELVORA** — pages, contact leads and future content managed from the same console.

This project is a Next.js replacement foundation for the supplied Laravel CMS. It does not include the previous Laravel database records because no production database export was included in the upload.

## What is included

- One admin login (seeded from `ADMIN_EMAIL` and `ADMIN_PASSWORD`).
- Dashboard overview and website switchers.
- Multi-site blog manager with draft, published and scheduled status, category, author, tags, SEO metadata and featured image.
- Page manager for page JSON and SEO metadata.
- Central leads inbox, site/status filtering, internal notes, lead status updates and HTML email replies.
- HTML email template manager and a preview in the reply panel, and sent/failed email log records.
- iBool affiliate product manager with retailer, affiliate URL, category, price/currency, CTA, image and featured state.
- Google Calendar connection, per-site booking hours/time zone, availability endpoint, event creation, Google Meet conference request and email confirmation.
- Public per-site API endpoints and an API Centre inside the dashboard.
- Cloudflare R2 signed image uploads.
- PostgreSQL schema and setup script.

## Stack

- Next.js App Router / Route Handlers
- React + TypeScript
- PostgreSQL
- HTTP-only signed admin session cookie
- Google Calendar API OAuth
- SMTP email
- Cloudflare R2 (S3-compatible storage)

## Architecture

| Path | Contents |
|---|---|
| `src/app/dashboard` | Admin screens. The layout checks the session on the server. |
| `src/app/api/admin` | Admin API. Every route checks the session cookie. |
| `src/app/api/v1/sites/[siteKey]` | Public website API: origin allow-list, validation, rate limits. |
| `src/app/api/auth` | Login and logout. |
| `src/lib` | Database, sessions, encryption, email, Google Calendar and R2 helpers. |
| `db/schema.sql`, `scripts/setup.mjs` | Database schema and the `db:setup` command. |

## Requirements

- Node.js 22 or newer
- PostgreSQL (this project uses Neon)
- Optional, per feature: SMTP credentials, Google OAuth credentials, Cloudflare R2 credentials

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the required values. Use one file only: Next.js and `db:setup` both read it, and a `.env.local` would override it in both.
3. Choose an `ADMIN_EMAIL` and an `ADMIN_PASSWORD` of at least 14 characters.
4. Generate the secrets:
   - `APP_SESSION_SECRET`: `openssl rand -base64 48`
   - `APP_ENCRYPTION_KEY`: `openssl rand -base64 32`
5. `npm run db:setup`
6. `npm run dev`, then sign in at `http://localhost:3000/login`

## Neon database

- Use the **pooled** connection string in `DATABASE_URL`, with `sslmode=verify-full`.
- The database name of this project ends with a space, so its connection string contains `IX-Central-CRM%20`. The `%20` is required.
- `db:setup` uses Neon's direct endpoint, derived from `DATABASE_URL`. Set `DATABASE_URL_UNPOOLED` to override it.
- All tables are in a separate `cms` schema. The `public` schema of the same database belongs to another application and is never touched. In the Neon console, select the `cms` schema to see these tables.

## Migrations and admin account

`npm run db:setup` runs `db/schema.sql` in one transaction. It only adds missing objects, so it can be run again safely. Changing an existing column needs an explicit `ALTER TABLE` statement added to that file; there is no migration history table.

It also creates the administrator. On later runs it leaves the account alone unless `ADMIN_PASSWORD` changed. To reset a forgotten password, change `ADMIN_PASSWORD` in `.env` and run it again; all existing sessions are signed out. Changing `ADMIN_EMAIL` adds a second administrator and does not remove the first.

Take a Neon backup branch before schema changes.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (with SSL for hosted DBs). |
| `DATABASE_URL_UNPOOLED` | Optional direct connection for `db:setup`. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Initial/single administrator account. `db:setup` resets the password when this value changes. |
| `APP_SESSION_SECRET` | Signs the HTTP-only admin session cookie; use a random secret of at least 32 characters. |
| `APP_ENCRYPTION_KEY` | Base64-encoded 32-byte key used to encrypt the stored Google refresh token. |
| `NEXT_PUBLIC_APP_URL` | Canonical CMS URL, e.g. `https://cms.example.com`. |
| `CMS_EXTRA_ALLOWED_ORIGINS` | Optional comma-separated extra origins for local preview/custom domains. Do not use `*`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | SMTP delivery settings. |
| `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL` | Sender identity for messages. |
| `ADMIN_NOTIFY_EMAIL` | Optional address that receives new enquiry and new booking alerts. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth Web application client. |
| `GOOGLE_REDIRECT_URI` | Exact callback URL: `${NEXT_PUBLIC_APP_URL}/api/admin/google/callback`. |
| `GOOGLE_CALENDAR_ID` | Usually `primary`; change only when using a dedicated calendar. |
| `BOOKING_TIMEZONE`, `BOOKING_SLOT_MINUTES`, `BOOKING_START_HOUR`, `BOOKING_END_HOUR` | Default booking schedule; per-site values are stored in the CMS. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Cloudflare R2 credentials. |
| `R2_PUBLIC_BASE_URL` | Public base URL/custom domain for uploaded images. |

Never prefix secrets with `NEXT_PUBLIC_`. Only `NEXT_PUBLIC_APP_URL` is intentionally public.

## Google Calendar / Meet setup

1. Create a Google Cloud project and enable the Google Calendar API.
2. Create an OAuth Client ID of type **Web application**.
3. Add the exact authorised redirect URI: `https://YOUR-CMS-DOMAIN/api/admin/google/callback`.
4. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REDIRECT_URI` in the CMS environment.
5. Deploy/restart the CMS, sign in, open **Settings → Google Calendar & Meet**, and connect the account that owns the booking calendar.
6. Set booking timezone and business hours separately for Instastrategix (and any other website that should accept bookings).
7. Test with a non-production email address before placing the booking widget live.

The booking endpoint checks both Google Calendar busy intervals and locally stored bookings, creates a Calendar event with a Google Meet conference request, adds the invitee as an attendee, and sends a branded HTML confirmation email. Google Calendar may generate the Meet conference asynchronously; the endpoint briefly polls the event before confirming the booking. Calendar invite delivery is handled by Google Calendar's `sendUpdates` option. A separate SMTP email is also attempted.

## Email setup

For Gmail use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true` and a Google app password. A website can have its own mailbox: set `SMTP_USER_<SITEKEY>` and `SMTP_PASS_<SITEKEY>`, for example `SMTP_USER_IBOOL`. Websites without one use `SMTP_USER`.

Configure SMTP before using lead replies, new-lead alerts or booking confirmations. The lead reply composer accepts HTML. Only trusted administrators can send these messages. Build templates with inline CSS for reliable rendering across email clients, and test the email with Gmail and Outlook before using it with leads.

## Image uploads (Cloudflare R2)

1. Create a private R2 bucket and an API token with object read/write permission limited to that bucket.
2. Configure an R2 custom domain or public development URL and set `R2_PUBLIC_BASE_URL`.
3. Permit browser `PUT` requests from the CMS origin in the R2 bucket's CORS rules, allowing the `Content-Type` header.
4. Add all R2 environment values to the server deployment.

The CMS creates a short-lived signed upload URL. Images are limited to 5 MB and the following types: JPG, PNG, WEBP, AVIF and GIF.

## Website API integration

Every site uses a distinct key and API namespace:

| Website | Site key | API base |
|---|---|---|
| iBool Technologies | `ibool` | `/api/v1/sites/ibool` |
| Instastrategix | `instastrategix` | `/api/v1/sites/instastrategix` |
| ELVORA | `elvora` | `/api/v1/sites/elvora` |

The complete endpoints and request examples are in [`docs/WEBSITE-INTEGRATION.md`](docs/WEBSITE-INTEGRATION.md).

The three production website origins are seeded in `db/schema.sql`. If a frontend moves to another domain, update that site's `origin` value in the `cms.sites` table. Add preview origins only through `CMS_EXTRA_ALLOWED_ORIGINS` while testing; keep the allow-list narrow.

## Vercel deployment

> Live at `https://ix-central-crm.vercel.app` (Vercel project `ix-central-crm`) since 28 December 2026. It replaced an earlier CRM whose last deployment is `ix-central-l7i53jna7`; its tables remain in the `public` schema. Pushing to GitHub does not deploy: automatic Git deployments are turned off for this project. Deploy with `vercel deploy --prod`.

1. Link the folder: `vercel link --project ix-central-crm`.
2. Run `npm run db:setup` against the production database.
3. Add these for **Production**, as sensitive values where they are secret: `DATABASE_URL`, `APP_SESSION_SECRET`, `APP_ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_URL=https://ix-central-crm.vercel.app`, `CMS_EXTRA_ALLOWED_ORIGINS=https://ix-central-crm.vercel.app`, plus the SMTP, Google and R2 values in use. `ADMIN_*` values are only read by `db:setup` and are not needed on Vercel.
4. For Google, set `GOOGLE_REDIRECT_URI=https://ix-central-crm.vercel.app/api/admin/google/callback` and add the same URL in Google Cloud.
5. `vercel deploy --prod`
6. Update each website to call its API base, then test every form from the live website.

Do not expose the admin APIs to the public websites. The website frontends should call the public `/api/v1/sites/{siteKey}/...` endpoints only. Admin endpoints rely on the signed session cookie.

## Legacy Laravel migration

See [`docs/LEGACY-MIGRATION.md`](docs/LEGACY-MIGRATION.md) for what maps over from Laravel and how to export/import existing content and leads. This ZIP contains the Next.js code and schema, not an automatic import of the Laravel database.

## Important production checks

- Configure database backups and test a restore.
- Use a dedicated Google Calendar account or calendar, and review who has access to it.
- Configure SPF, DKIM and DMARC for the sending domain; start with low-volume testing.
- Add privacy/consent language and a retention policy to all lead forms.
- Add affiliate disclosure to the iBool Tech Shop and comply with each affiliate programme's rules.
- Restrict admin login access appropriately; this starter has one seeded admin account, a 7-day signed session and sign-in throttling.
- Review HTML email content before sending. Never insert untrusted lead input into email HTML without escaping it.
- Test APIs from the deployed website origins; browser CORS restrictions are enforced.

## Troubleshooting

| Problem | Cause and fix |
|---|---|
| `getaddrinfo ENOTFOUND …neon.tech` | Your network's DNS refuses the Neon hostname. Set the PC's DNS to `8.8.8.8` / `1.1.1.1` or use another network. |
| `database "IX-Central-CRM" does not exist` | `%20` was removed from the connection string. |
| `Missing required environment values` | `.env` is missing or incomplete. |
| "Unable to sign in. Check the server configuration." | The database is unreachable or `APP_SESSION_SECRET` is missing. See the server log. |
| "Too many sign-in attempts" | Wait 15 minutes. |
| Replies fail | SMTP is not configured or rejected the message. The reason is in the lead's email history. |
| Website form gets "Origin not allowed" | The site's address differs from `origin` in `cms.sites`. |
| Booking returns 503 | Google Calendar is not connected. See the server log. |

## Known limits

- Meetings cannot be moved from the CMS. "Rescheduled" is only a label and does not change the Google event. Cancelling does cancel the Google event.
- Page content is edited as JSON.
- "Sent" means the SMTP server accepted the email, not that it reached the inbox.
