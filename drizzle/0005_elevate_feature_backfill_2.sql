-- Source migration 0014: elevate_prospect_share_reports
CREATE TABLE IF NOT EXISTS elevate_prospect_share_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 prospect_id uuid NOT NULL REFERENCES elevate_prospects(id) ON DELETE CASCADE,
 owner_user_id text NOT NULL,
 token_hash varchar(64) NOT NULL UNIQUE,
 snapshot jsonb NOT NULL,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_prospect_share_reports_owner_idx ON elevate_prospect_share_reports(owner_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS elevate_prospect_share_reports_expiry_idx ON elevate_prospect_share_reports(expires_at);


--> statement-breakpoint

-- Source migration 0015: elevate_performance_rate_limits
-- Atomic per-owner PageSpeed quota buckets.
CREATE TABLE IF NOT EXISTS elevate_performance_limits (
 owner_user_id text NOT NULL,
 window_start timestamptz NOT NULL,
 request_count integer NOT NULL DEFAULT 0 CHECK(request_count >= 0),
 PRIMARY KEY(owner_user_id,window_start)
);


--> statement-breakpoint

-- Source migration 0016: elevate_prospect_crm
-- Ekhaya Elevate prospect CRM completion.
-- Uses the existing Supabase auth user ID in owner_user_id; no standalone users/businesses tables.
ALTER TABLE elevate_prospects
  ADD COLUMN IF NOT EXISTS whatsapp varchar(40),
  ADD COLUMN IF NOT EXISTS contact_person varchar(160),
  ADD COLUMN IF NOT EXISTS last_contact_at timestamptz;

CREATE TABLE IF NOT EXISTS elevate_prospect_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES elevate_prospects(id) ON DELETE CASCADE,
  audit_id uuid NOT NULL REFERENCES elevate_website_audits(id) ON DELETE CASCADE,
  owner_user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT elevate_prospect_audits_prospect_audit_uidx UNIQUE(prospect_id,audit_id)
);
CREATE INDEX IF NOT EXISTS elevate_prospect_audits_owner_prospect_idx
  ON elevate_prospect_audits(owner_user_id,prospect_id);

CREATE TABLE IF NOT EXISTS elevate_prospect_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES elevate_prospects(id) ON DELETE CASCADE,
  owner_user_id text NOT NULL,
  actor_user_id text NOT NULL,
  activity_type varchar(32) NOT NULL CHECK(activity_type IN ('note','call','meeting','email','proposal','follow_up','follow_up_status','service_proposed')),
  title varchar(180) NOT NULL,
  body text,
  due_at timestamptz,
  completed_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_prospect_activities_owner_prospect_idx
  ON elevate_prospect_activities(owner_user_id,prospect_id,created_at DESC);
CREATE INDEX IF NOT EXISTS elevate_prospect_activities_due_idx
  ON elevate_prospect_activities(owner_user_id,due_at,completed_at);

CREATE TABLE IF NOT EXISTS elevate_prospect_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES elevate_prospects(id) ON DELETE CASCADE,
  owner_user_id text NOT NULL,
  service_name varchar(160) NOT NULL,
  description text,
  proposed_price numeric(12,2) CHECK(proposed_price IS NULL OR proposed_price >= 0),
  currency varchar(3) NOT NULL DEFAULT 'ZAR',
  status varchar(24) NOT NULL DEFAULT 'proposed'
    CHECK(status IN ('proposed','accepted','declined','withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_prospect_services_owner_prospect_idx
  ON elevate_prospect_services(owner_user_id,prospect_id,created_at DESC);

CREATE TABLE IF NOT EXISTS elevate_prospect_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES elevate_prospects(id) ON DELETE CASCADE,
  owner_user_id text NOT NULL,
  audit_id uuid REFERENCES elevate_website_audits(id) ON DELETE SET NULL,
  version integer NOT NULL CHECK(version > 0),
  title varchar(220) NOT NULL,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT elevate_prospect_reports_owner_prospect_version_uidx UNIQUE(owner_user_id,prospect_id,version)
);
CREATE INDEX IF NOT EXISTS elevate_prospect_reports_owner_prospect_created_idx
  ON elevate_prospect_reports(owner_user_id,prospect_id,created_at DESC);

CREATE OR REPLACE FUNCTION prevent_elevate_prospect_report_snapshot_update()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Prospect report snapshots are immutable; create a new report version instead.';
END;
$$;
DROP TRIGGER IF EXISTS elevate_prospect_reports_immutable_update ON elevate_prospect_reports;
CREATE TRIGGER elevate_prospect_reports_immutable_update
BEFORE UPDATE ON elevate_prospect_reports
FOR EACH ROW EXECUTE FUNCTION prevent_elevate_prospect_report_snapshot_update();

CREATE OR REPLACE FUNCTION create_elevate_prospect_report(
  p_prospect_id uuid,
  p_owner_user_id text,
  p_audit_id uuid,
  p_title varchar,
  p_snapshot jsonb
)
RETURNS TABLE(id uuid,version integer,title varchar,created_at timestamptz,audit_id uuid,snapshot jsonb)
LANGUAGE plpgsql
AS $$
DECLARE next_version integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_owner_user_id || ':' || p_prospect_id::text, 0));
  SELECT COALESCE(MAX(r.version),0)+1 INTO next_version
    FROM elevate_prospect_reports r
    WHERE r.prospect_id=p_prospect_id AND r.owner_user_id=p_owner_user_id;
  RETURN QUERY
    INSERT INTO elevate_prospect_reports(prospect_id,owner_user_id,audit_id,version,title,snapshot)
    VALUES(p_prospect_id,p_owner_user_id,p_audit_id,next_version,p_title,p_snapshot)
    RETURNING elevate_prospect_reports.id,elevate_prospect_reports.version,elevate_prospect_reports.title,
      elevate_prospect_reports.created_at,elevate_prospect_reports.audit_id,elevate_prospect_reports.snapshot;
END;
$$;


--> statement-breakpoint

-- Source migration 0017: elevate_modular_subscriptions
-- Ekhaya Elevate modular subscriptions.
-- Dedicated ELEVATE_DATABASE_URL (Neon) only. Do not apply to Hub or Price Checker databases.
-- Prices are the proposed public catalogue; legacy R99 subscriptions remain unchanged.

CREATE TABLE IF NOT EXISTS elevate_module_catalog (
  module_code varchar(60) PRIMARY KEY,
  display_name varchar(120) NOT NULL,
  short_description text NOT NULL,
  monthly_price_zar numeric(10,2) NOT NULL DEFAULT 0 CHECK (monthly_price_zar >= 0),
  included_in_complete boolean NOT NULL DEFAULT true,
  is_available boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO elevate_module_catalog
  (module_code, display_name, short_description, monthly_price_zar, included_in_complete, is_available, sort_order)
VALUES
  ('ai_marketing', 'AI Marketing Studio', 'Create social posts, captions and promotional content for your business.', 79, true, true, 1),
  ('products_services', 'Products & Services', 'Keep the business and product details Elevate uses in your marketing.', 29, true, true, 2),
  ('campaign_manager', 'Campaign Manager', 'Plan promotions, audiences, budgets and campaign dates.', 49, true, true, 3),
  ('content_calendar', 'Content Calendar', 'Organise and review upcoming marketing content.', 39, true, true, 4),
  ('customer_manager', 'Customer Manager', 'Keep customer and enquiry details organised with consent controls.', 39, true, true, 5),
  ('market_intelligence', 'Market Intelligence', 'Research your market and explore competitor information.', 79, true, true, 6),
  ('marketing_automations', 'Marketing Automations', 'Set up approved reminders and repeatable marketing tasks.', 69, true, true, 7),
  ('business_analytics', 'Business Analytics', 'Understand recorded website and marketing activity.', 49, true, true, 8),
  ('google_integrations', 'Google Integrations', 'Connect supported Google business and website services.', 49, true, true, 9)
ON CONFLICT (module_code) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  short_description = EXCLUDED.short_description,
  monthly_price_zar = EXCLUDED.monthly_price_zar,
  included_in_complete = EXCLUDED.included_in_complete,
  is_available = EXCLUDED.is_available,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

CREATE TABLE IF NOT EXISTS elevate_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id text NOT NULL UNIQUE,
  package_type varchar(20) NOT NULL CHECK (package_type IN ('individual','custom','complete','legacy')),
  status varchar(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','past_due','cancelled','expired')),
  monthly_amount_zar numeric(10,2) NOT NULL DEFAULT 0 CHECK (monthly_amount_zar >= 0),
  currency char(3) NOT NULL DEFAULT 'ZAR' CHECK (currency = 'ZAR'),
  billing_provider varchar(40),
  provider_reference varchar(180),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  legacy_plan_code varchar(60),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS elevate_subscription_modules (
  subscription_id uuid NOT NULL REFERENCES elevate_subscriptions(id) ON DELETE CASCADE,
  module_code varchar(60) NOT NULL REFERENCES elevate_module_catalog(module_code),
  monthly_price_zar numeric(10,2) NOT NULL CHECK (monthly_price_zar >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subscription_id, module_code)
);

CREATE TABLE IF NOT EXISTS elevate_subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid REFERENCES elevate_subscriptions(id) ON DELETE SET NULL,
  owner_user_id text NOT NULL,
  event_type varchar(60) NOT NULL,
  amount_zar numeric(10,2),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS elevate_subscription_events_owner_time_idx
  ON elevate_subscription_events (owner_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS elevate_subscription_modules_module_idx
  ON elevate_subscription_modules (module_code, subscription_id);

COMMENT ON TABLE elevate_module_catalog IS 'Public Ekhaya Elevate module catalogue and proposed monthly pricing.';
COMMENT ON TABLE elevate_subscriptions IS 'One independent Elevate subscription per customer; does not include Hub or Price Checker subscriptions.';
COMMENT ON TABLE elevate_subscription_modules IS 'The individual modules enabled by an Elevate subscription.';
COMMENT ON TABLE elevate_subscription_events IS 'Audit trail for Elevate subscription and module changes.';


--> statement-breakpoint

-- Source migration 0018: elevate_three_module_catalogue
-- Reconcile the Elevate catalogue into three commercial modules.
-- Existing feature-level catalogue rows are retained but retired to preserve any historical foreign-key references.
-- Apply only to the dedicated ELEVATE_DATABASE_URL (Neon) database.

UPDATE elevate_module_catalog
SET is_available = false,
    monthly_price_zar = 0,
    updated_at = now()
WHERE module_code IN (
  'ai_marketing', 'products_services', 'campaign_manager',
  'content_calendar', 'customer_manager', 'market_intelligence',
  'marketing_automations', 'business_analytics', 'google_integrations'
);

INSERT INTO elevate_module_catalog
  (module_code, display_name, short_description, monthly_price_zar, included_in_complete, is_available, sort_order)
VALUES
  ('marketing_content', 'Marketing & Content',
   'AI Marketing Studio, Products & Services, and Content Calendar.', 49, true, true, 1),
  ('campaigns_customers', 'Campaigns & Customers',
   'Campaign Manager, Customer Manager, and Marketing Automations.', 49, true, true, 2),
  ('intelligence_insights', 'Intelligence & Insights',
   'Market Intelligence, Business Analytics, and Google Integrations.', 49, true, true, 3)
ON CONFLICT (module_code) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  short_description = EXCLUDED.short_description,
  monthly_price_zar = EXCLUDED.monthly_price_zar,
  included_in_complete = EXCLUDED.included_in_complete,
  is_available = EXCLUDED.is_available,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

COMMENT ON TABLE elevate_module_catalog IS
  'Ekhaya Elevate commercial module catalogue. Three selectable modules at R49/month each; Complete is R199/month. R99 once-off setup fee is application-configured.';


--> statement-breakpoint

-- Source migration 0019: elevate_business_profile_store_link
-- Link each Elevate business profile to the merchant's existing Ekhaya Hub store.
-- store_id is an external identifier owned by the Hub Supabase database; no cross-database FK is possible.
-- Apply only to the dedicated Elevate Neon database after isolated-branch validation.

ALTER TABLE elevate_business_profiles
  ADD COLUMN IF NOT EXISTS store_id uuid;

CREATE INDEX IF NOT EXISTS elevate_business_profiles_store_id_idx
  ON elevate_business_profiles (store_id)
  WHERE store_id IS NOT NULL;

COMMENT ON COLUMN elevate_business_profiles.store_id IS
  'Canonical Ekhaya Hub public.stores.id. Hub remains the source of truth for business identity and contact details.';


--> statement-breakpoint

-- Source migration 0020: elevate_owner_access_overrides
-- Owner-controlled Elevate access overrides. This table affects Elevate only.
CREATE TABLE IF NOT EXISTS elevate_access_overrides (
  owner_user_id text PRIMARY KEY,
  is_suspended boolean NOT NULL DEFAULT false,
  reason text NOT NULL,
  updated_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_access_overrides_suspended_idx
  ON elevate_access_overrides (is_suspended, updated_at DESC);
COMMENT ON TABLE elevate_access_overrides IS 'Owner-authorized Elevate access holds; does not alter Hub, POS or Price Checker entitlements.';

CREATE TABLE IF NOT EXISTS elevate_owner_integration_nonces (
  nonce varchar(36) PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_owner_integration_nonces_created_idx
  ON elevate_owner_integration_nonces (created_at);


--> statement-breakpoint

-- Source migration 0021: elevate_tracking_duration
-- Store bounded, consent-based page duration in seconds.
ALTER TABLE elevate_tracking_events ADD COLUMN IF NOT EXISTS duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0 AND duration_seconds <= 14400);
CREATE INDEX IF NOT EXISTS elevate_tracking_events_site_duration_idx ON elevate_tracking_events(site_id,duration_seconds DESC);
