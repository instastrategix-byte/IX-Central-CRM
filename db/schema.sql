-- All CMS tables live in their own schema so they can share a database with other
-- applications (the existing "public" tables are never read or changed).
-- This file only adds missing objects, so it is safe to run repeatedly.
CREATE SCHEMA IF NOT EXISTS cms;

CREATE TABLE IF NOT EXISTS cms.sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_key VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  domain VARCHAR(255) NOT NULL,
  origin VARCHAR(255) NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms.cms_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES cms.sites(id) ON DELETE CASCADE,
  slug VARCHAR(180) NOT NULL,
  title VARCHAR(255) NOT NULL,
  page_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  meta_title VARCHAR(255),
  meta_description TEXT,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(site_id, slug)
);

CREATE TABLE IF NOT EXISTS cms.blogs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES cms.sites(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(220) NOT NULL,
  category VARCHAR(120),
  author VARCHAR(160),
  excerpt TEXT,
  content TEXT NOT NULL DEFAULT '',
  featured_image TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  faqs JSONB NOT NULL DEFAULT '[]'::jsonb,
  reading_time INTEGER,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','scheduled')),
  published_at TIMESTAMPTZ,
  meta_title VARCHAR(255),
  meta_description VARCHAR(320),
  keywords TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(site_id, slug)
);
CREATE INDEX IF NOT EXISTS blogs_site_status_published_idx ON cms.blogs(site_id, status, published_at DESC);

CREATE TABLE IF NOT EXISTS cms.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES cms.sites(id) ON DELETE CASCADE,
  reference VARCHAR(24) NOT NULL UNIQUE,
  first_name VARCHAR(120),
  last_name VARCHAR(120),
  name VARCHAR(255),
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40),
  company VARCHAR(255),
  industry VARCHAR(150),
  role VARCHAR(150),
  services TEXT[] NOT NULL DEFAULT '{}',
  budget_range VARCHAR(100),
  timeline VARCHAR(100),
  message TEXT,
  source_page TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','qualified','proposal','won','lost','spam')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_hash VARCHAR(128),
  last_replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS leads_site_created_idx ON cms.leads(site_id, created_at DESC);
CREATE INDEX IF NOT EXISTS leads_status_created_idx ON cms.leads(status, created_at DESC);
CREATE INDEX IF NOT EXISTS leads_email_idx ON cms.leads(email);

CREATE TABLE IF NOT EXISTS cms.lead_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES cms.leads(id) ON DELETE CASCADE,
  admin_id UUID REFERENCES cms.admin_users(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms.email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID REFERENCES cms.sites(id) ON DELETE CASCADE,
  name VARCHAR(160) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  html_body TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms.email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID REFERENCES cms.sites(id) ON DELETE SET NULL,
  lead_id UUID REFERENCES cms.leads(id) ON DELETE SET NULL,
  to_email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  html_body TEXT NOT NULL,
  provider_message_id TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'queued',
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES cms.sites(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(220) NOT NULL,
  retailer VARCHAR(100) NOT NULL DEFAULT 'Other',
  category VARCHAR(120),
  description TEXT,
  image_url TEXT,
  affiliate_url TEXT NOT NULL,
  price NUMERIC(12,2),
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  cta_label VARCHAR(80) NOT NULL DEFAULT 'View deal',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(site_id, slug)
);
CREATE INDEX IF NOT EXISTS products_site_status_idx ON cms.products(site_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS cms.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES cms.sites(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40),
  company VARCHAR(255),
  agenda TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  timezone VARCHAR(100) NOT NULL DEFAULT 'Asia/Kolkata',
  status VARCHAR(24) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled','completed','rescheduled')),
  google_event_id TEXT,
  meet_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS bookings_start_idx ON cms.bookings(starts_at DESC);
CREATE INDEX IF NOT EXISTS bookings_site_start_idx ON cms.bookings(site_id, starts_at DESC);

CREATE TABLE IF NOT EXISTS cms.integrations (
  key VARCHAR(120) PRIMARY KEY,
  encrypted_value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms.site_settings (
  site_id UUID REFERENCES cms.sites(id) ON DELETE CASCADE,
  key VARCHAR(120) NOT NULL,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(site_id, key)
);

CREATE TABLE IF NOT EXISTS cms.api_rate_limits (
  key VARCHAR(180) PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Whole-number product id used by the iBool Tech Shop.
ALTER TABLE cms.products ADD COLUMN IF NOT EXISTS public_id INTEGER GENERATED BY DEFAULT AS IDENTITY;
CREATE UNIQUE INDEX IF NOT EXISTS products_public_id_idx ON cms.products(public_id);

-- "pending": the time is reserved, but no meeting link exists yet.
ALTER TABLE cms.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE cms.bookings ADD CONSTRAINT bookings_status_check CHECK (status IN ('pending','confirmed','cancelled','completed','rescheduled'));

INSERT INTO cms.sites (site_key, name, domain, origin, description) VALUES
  ('ibool', 'iBool Technologies', 'ibooltechnologies.vercel.app', 'https://ibooltechnologies.vercel.app', 'Technology publication, news and affiliate tech shop'),
  ('instastrategix', 'Instastrategix', 'instastrategix.vercel.app', 'https://instastrategix.vercel.app', 'Digital marketing agency website'),
  ('elvora', 'ELVORA', 'elvora-neon.vercel.app', 'https://elvora-neon.vercel.app', 'Private professional and business network')
ON CONFLICT (site_key) DO NOTHING;
