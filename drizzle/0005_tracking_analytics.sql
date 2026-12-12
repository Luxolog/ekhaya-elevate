-- Milestone 3 foundation: privacy-conscious website tracking.
CREATE TABLE IF NOT EXISTS tracking_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(180) NOT NULL,
  domain varchar(253) NOT NULL,
  public_key varchar(64) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS tracking_sites_public_key_uidx ON tracking_sites(public_key);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tracking_sites_owner_created_idx ON tracking_sites(owner_user_id, created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tracking_sites_business_idx ON tracking_sites(business_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS tracking_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES tracking_sites(id) ON DELETE CASCADE,
  event_type varchar(30) NOT NULL DEFAULT 'page_view',
  page_url text NOT NULL,
  page_path text NOT NULL,
  page_title varchar(250),
  referrer_host varchar(253),
  utm_source varchar(120),
  utm_medium varchar(120),
  utm_campaign varchar(120),
  visitor_hash varchar(64) NOT NULL,
  session_hash varchar(64) NOT NULL,
  device_type varchar(20) NOT NULL,
  browser_family varchar(40),
  occurred_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tracking_events_site_time_idx ON tracking_events(site_id, occurred_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tracking_events_site_session_idx ON tracking_events(site_id, session_hash);
