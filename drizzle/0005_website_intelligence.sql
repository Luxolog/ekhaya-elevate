-- Website Intelligence: isolated, additive tables. Existing profile audits remain unchanged.
CREATE TABLE IF NOT EXISTS website_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  business_name varchar(180),
  website_url text NOT NULL,
  contact_name varchar(160),
  email varchar(254),
  phone varchar(40),
  notes text,
  status varchar(32) NOT NULL DEFAULT 'new_prospect'
    CHECK (status IN ('new_prospect','scanned','report_generated','contacted','interested','converted','not_interested')),
  converted_business_id uuid REFERENCES businesses(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_prospects_owner_status_idx ON website_prospects(owner_user_id,status);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_prospects_owner_created_idx ON website_prospects(owner_user_id,created_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS website_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid REFERENCES website_prospects(id) ON DELETE CASCADE,
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE,
  requested_url text NOT NULL,
  final_url text,
  status varchar(24) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed')),
  score integer CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  summary text,
  scanner_version varchar(40) NOT NULL DEFAULT 'deterministic-crawl-v1',
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_code varchar(80),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (prospect_id IS NOT NULL OR business_id IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_scans_prospect_date_idx ON website_scans(prospect_id,created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_scans_business_date_idx ON website_scans(business_id,created_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS website_scan_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES website_scans(id) ON DELETE CASCADE,
  url text NOT NULL,
  http_status integer,
  title text,
  meta_description text,
  h1_count integer NOT NULL DEFAULT 0,
  h2_count integer NOT NULL DEFAULT 0,
  image_count integer NOT NULL DEFAULT 0,
  images_missing_alt integer NOT NULL DEFAULT 0,
  canonical_url text,
  robots_directive text,
  has_structured_data boolean NOT NULL DEFAULT false,
  internal_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  text_length integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_scan_pages_scan_idx ON website_scan_pages(scan_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS website_competitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE,
  prospect_id uuid REFERENCES website_prospects(id) ON DELETE CASCADE,
  label varchar(180),
  website_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (business_id IS NOT NULL OR prospect_id IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_competitors_business_idx ON website_competitors(business_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_competitors_prospect_idx ON website_competitors(prospect_id);
