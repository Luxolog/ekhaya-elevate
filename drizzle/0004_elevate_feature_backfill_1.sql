-- Source migration 0004: elevate_profile_enrichment
ALTER TABLE elevate_business_profiles
  ADD COLUMN IF NOT EXISTS contact_email varchar(320) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS contact_phone varchar(40) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS whatsapp_number varchar(40) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS brand_positioning text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS brand_guidelines text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS marketing_preferences jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN elevate_business_profiles.social_links IS 'Seller-owned social URLs and profile handles.';
COMMENT ON COLUMN elevate_business_profiles.marketing_preferences IS 'Seller-defined channels, cadence and marketing preferences.';


--> statement-breakpoint

-- Source migration 0005: elevate_automation_history
CREATE TABLE IF NOT EXISTS elevate_automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id text NOT NULL,
  automation_rule_id uuid REFERENCES elevate_automation_rules(id) ON DELETE CASCADE,
  status varchar(20) NOT NULL CHECK (status IN ('queued','succeeded','failed','skipped')),
  trigger_summary text NOT NULL DEFAULT '',
  action_summary text NOT NULL DEFAULT '',
  error_message text NOT NULL DEFAULT '',
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_automation_runs_owner_time_idx
  ON elevate_automation_runs (owner_user_id, created_at DESC);
COMMENT ON TABLE elevate_automation_runs IS 'Audit history for future approved automation execution. No execution worker is enabled by this migration.';


--> statement-breakpoint

-- Source migration 0006: elevate_google_integrations
CREATE TABLE IF NOT EXISTS elevate_google_oauth_states (
  state_hash TEXT PRIMARY KEY,
  owner_user_id UUID NOT NULL,
  service TEXT NOT NULL CHECK (service IN ('business_profile', 'analytics')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS elevate_google_oauth_states_expiry_idx
  ON elevate_google_oauth_states (expires_at);

CREATE TABLE IF NOT EXISTS elevate_google_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL,
  service TEXT NOT NULL CHECK (service IN ('business_profile', 'analytics')),
  google_email TEXT,
  encrypted_tokens TEXT NOT NULL,
  granted_scopes TEXT[] NOT NULL DEFAULT '{}',
  connected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, service)
);

CREATE INDEX IF NOT EXISTS elevate_google_connections_owner_idx
  ON elevate_google_connections (owner_user_id);


--> statement-breakpoint

-- Source migration 0007: elevate_atomic_ai_usage
-- Atomic Ekhaya Elevate AI reservations and persistence.
-- Apply to the dedicated Elevate test branch first; never to production without approval.

CREATE OR REPLACE FUNCTION elevate_reserve_ai_usage(
  p_owner_user_id text,
  p_request_id uuid,
  p_per_minute_limit integer,
  p_monthly_limit integer
) RETURNS date
LANGUAGE plpgsql
AS $$
DECLARE
  v_usage_month date := date_trunc('month', now())::date;
  v_rate_count integer;
BEGIN
  IF p_per_minute_limit < 1 OR p_monthly_limit < 1 THEN
    RAISE EXCEPTION 'INVALID_AI_LIMITS';
  END IF;

  INSERT INTO elevate_ai_rate_windows (owner_user_id, window_start, request_count)
  VALUES (p_owner_user_id, date_trunc('minute', now()), 1)
  ON CONFLICT (owner_user_id, window_start)
  DO UPDATE SET request_count = elevate_ai_rate_windows.request_count + 1
  WHERE elevate_ai_rate_windows.request_count < p_per_minute_limit
  RETURNING request_count INTO v_rate_count;

  IF v_rate_count IS NULL THEN
    RAISE EXCEPTION 'AI_RATE_LIMITED';
  END IF;

  INSERT INTO elevate_ai_usage_monthly
    (owner_user_id, usage_month, monthly_limit, reserved_requests, used_requests)
  VALUES (p_owner_user_id, v_usage_month, p_monthly_limit, 1, 0)
  ON CONFLICT (owner_user_id, usage_month)
  DO UPDATE SET
    reserved_requests = elevate_ai_usage_monthly.reserved_requests + 1,
    monthly_limit = EXCLUDED.monthly_limit,
    updated_at = now()
  WHERE elevate_ai_usage_monthly.used_requests + elevate_ai_usage_monthly.reserved_requests
    < EXCLUDED.monthly_limit
  RETURNING usage_month INTO v_usage_month;

  IF v_usage_month IS NULL THEN
    RAISE EXCEPTION 'AI_QUOTA_EXCEEDED';
  END IF;

  RETURN v_usage_month;
END;
$$;

CREATE OR REPLACE FUNCTION elevate_release_ai_usage(
  p_owner_user_id text,
  p_usage_month date,
  p_request_id uuid,
  p_feature_code varchar,
  p_model varchar,
  p_error_code varchar
) RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
  v_inserted integer;
BEGIN
  INSERT INTO elevate_ai_usage_events
    (owner_user_id, feature_code, model, status, request_id, error_code)
  VALUES (p_owner_user_id, p_feature_code, p_model, 'failed', p_request_id, left(p_error_code, 80))
  ON CONFLICT (request_id) WHERE request_id IS NOT NULL DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RETURN false;
  END IF;

  UPDATE elevate_ai_usage_monthly
  SET reserved_requests = GREATEST(reserved_requests - 1, 0), updated_at = now()
  WHERE owner_user_id = p_owner_user_id AND usage_month = p_usage_month;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION elevate_save_generated_draft(
  p_owner_user_id text,
  p_usage_month date,
  p_request_id uuid,
  p_feature_code varchar,
  p_model varchar,
  p_input_tokens integer,
  p_output_tokens integer,
  p_channel varchar,
  p_content_type varchar,
  p_title varchar,
  p_body text,
  p_metadata jsonb
) RETURNS SETOF elevate_content_drafts
LANGUAGE plpgsql
AS $$
DECLARE
  v_draft elevate_content_drafts%ROWTYPE;
  v_inserted integer;
BEGIN
  INSERT INTO elevate_ai_usage_events
    (owner_user_id, feature_code, model, input_tokens, output_tokens, status, request_id)
  VALUES (p_owner_user_id, p_feature_code, p_model, p_input_tokens, p_output_tokens, 'completed', p_request_id)
  ON CONFLICT (request_id) WHERE request_id IS NOT NULL DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RAISE EXCEPTION 'AI_REQUEST_ALREADY_FINALIZED';
  END IF;

  INSERT INTO elevate_content_drafts
    (owner_user_id, channel, content_type, title, body, metadata)
  VALUES (p_owner_user_id, p_channel, p_content_type, p_title, p_body, p_metadata)
  RETURNING * INTO v_draft;

  UPDATE elevate_ai_usage_monthly
  SET reserved_requests = GREATEST(reserved_requests - 1, 0),
      used_requests = used_requests + 1,
      input_tokens = input_tokens + COALESCE(p_input_tokens, 0),
      output_tokens = output_tokens + COALESCE(p_output_tokens, 0),
      updated_at = now()
  WHERE owner_user_id = p_owner_user_id AND usage_month = p_usage_month;

  INSERT INTO elevate_analytics_events (owner_user_id, event_type, source, metadata)
  VALUES (p_owner_user_id, 'content_generated', 'elevate_ai',
    jsonb_build_object('draft_id', v_draft.id, 'channel', p_channel));

  RETURN NEXT v_draft;
END;
$$;

CREATE OR REPLACE FUNCTION elevate_save_weekly_plan(
  p_owner_user_id text,
  p_usage_month date,
  p_request_id uuid,
  p_feature_code varchar,
  p_model varchar,
  p_input_tokens integer,
  p_output_tokens integer,
  p_entries jsonb
) RETURNS TABLE(id uuid, content_draft_id uuid, platform varchar, title varchar, scheduled_for timestamptz, status varchar)
LANGUAGE plpgsql
AS $$
DECLARE
  v_entry jsonb;
  v_draft elevate_content_drafts%ROWTYPE;
  v_calendar elevate_content_calendar_entries%ROWTYPE;
  v_inserted integer;
  v_count integer := 0;
BEGIN
  IF jsonb_typeof(p_entries) <> 'array' OR jsonb_array_length(p_entries) <> 7 THEN
    RAISE EXCEPTION 'INVALID_WEEKLY_PLAN';
  END IF;

  INSERT INTO elevate_ai_usage_events
    (owner_user_id, feature_code, model, input_tokens, output_tokens, status, request_id)
  VALUES (p_owner_user_id, p_feature_code, p_model, p_input_tokens, p_output_tokens, 'completed', p_request_id)
  ON CONFLICT (request_id) WHERE request_id IS NOT NULL DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RAISE EXCEPTION 'AI_REQUEST_ALREADY_FINALIZED';
  END IF;

  FOR v_entry IN SELECT value FROM jsonb_array_elements(p_entries)
  LOOP
    INSERT INTO elevate_content_drafts (owner_user_id, channel, content_type, title, body, metadata)
    VALUES (
      p_owner_user_id,
      v_entry->>'platform',
      'social_post',
      left(v_entry->>'title', 240),
      v_entry->>'body',
      jsonb_build_object('source','elevate_weekly_plan','scheduled_for',v_entry->>'scheduled_for')
    )
    RETURNING * INTO v_draft;

    INSERT INTO elevate_content_calendar_entries
      (owner_user_id, content_draft_id, platform, title, scheduled_for, status, notes)
    VALUES (
      p_owner_user_id, v_draft.id, v_entry->>'platform', left(v_entry->>'title',240),
      (v_entry->>'scheduled_for')::timestamptz, 'draft',
      'AI-generated weekly plan. Review and approve before use.'
    )
    RETURNING * INTO v_calendar;

    id := v_calendar.id;
    content_draft_id := v_calendar.content_draft_id;
    platform := v_calendar.platform;
    title := v_calendar.title;
    scheduled_for := v_calendar.scheduled_for;
    status := v_calendar.status;
    RETURN NEXT;
    v_count := v_count + 1;
  END LOOP;

  UPDATE elevate_ai_usage_monthly
  SET reserved_requests = GREATEST(reserved_requests - 1, 0),
      used_requests = used_requests + 1,
      input_tokens = input_tokens + COALESCE(p_input_tokens, 0),
      output_tokens = output_tokens + COALESCE(p_output_tokens, 0),
      updated_at = now()
  WHERE owner_user_id = p_owner_user_id AND usage_month = p_usage_month;

  INSERT INTO elevate_analytics_events (owner_user_id, event_type, source, metadata)
  VALUES (p_owner_user_id, 'weekly_plan_generated', 'elevate_ai', jsonb_build_object('count', v_count));
END;
$$;


CREATE OR REPLACE FUNCTION elevate_save_market_report(
  p_owner_user_id text,
  p_usage_month date,
  p_request_id uuid,
  p_feature_code varchar,
  p_model varchar,
  p_input_tokens integer,
  p_output_tokens integer,
  p_query text,
  p_findings jsonb
) RETURNS SETOF elevate_marketing_research_reports
LANGUAGE plpgsql
AS $$
DECLARE
  v_report elevate_marketing_research_reports%ROWTYPE;
  v_inserted integer;
BEGIN
  INSERT INTO elevate_ai_usage_events
    (owner_user_id, feature_code, model, input_tokens, output_tokens, status, request_id)
  VALUES (p_owner_user_id, p_feature_code, p_model, p_input_tokens, p_output_tokens, 'completed', p_request_id)
  ON CONFLICT (request_id) WHERE request_id IS NOT NULL DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN RAISE EXCEPTION 'AI_REQUEST_ALREADY_FINALIZED'; END IF;

  INSERT INTO elevate_marketing_research_reports
    (owner_user_id, report_type, query, findings, sources, evidence_type)
  VALUES (p_owner_user_id, 'ai_market_analysis', p_query, p_findings, '[]'::jsonb, 'ai_analysis')
  RETURNING * INTO v_report;

  UPDATE elevate_ai_usage_monthly
  SET reserved_requests = GREATEST(reserved_requests - 1, 0),
      used_requests = used_requests + 1,
      input_tokens = input_tokens + COALESCE(p_input_tokens, 0),
      output_tokens = output_tokens + COALESCE(p_output_tokens, 0),
      updated_at = now()
  WHERE owner_user_id = p_owner_user_id AND usage_month = p_usage_month;

  INSERT INTO elevate_analytics_events (owner_user_id, event_type, source, metadata)
  VALUES (p_owner_user_id, 'market_analysis_generated', 'elevate_ai', jsonb_build_object('report_id', v_report.id));
  RETURN NEXT v_report;
END;
$$;


--> statement-breakpoint

-- Source migration 0008: elevate_prospect_pipeline
-- Ekhaya Elevate prospect pipeline foundation.
-- Uses the existing Elevate owner_user_id identity (Supabase auth user ID).
-- No standalone users/auth tables or deployment OTP are introduced.
CREATE TABLE IF NOT EXISTS elevate_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id text NOT NULL,
  name varchar(180) NOT NULL,
  website_url text,
  normalized_domain varchar(253),
  email varchar(254),
  phone varchar(40),
  industry varchar(120),
  location varchar(180),
  stage varchar(32) NOT NULL DEFAULT 'new_lead'
    CHECK (stage IN ('new_lead','researching','audit_completed','report_sent','contacted','meeting_scheduled','proposal_sent','negotiation','converted','not_interested','lost')),
  lead_source varchar(80),
  estimated_value numeric(12,2) CHECK (estimated_value IS NULL OR estimated_value >= 0),
  notes text,
  next_follow_up_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_prospects_owner_stage_idx ON elevate_prospects(owner_user_id,stage,updated_at DESC);
CREATE INDEX IF NOT EXISTS elevate_prospects_owner_domain_idx ON elevate_prospects(owner_user_id,normalized_domain);
CREATE INDEX IF NOT EXISTS elevate_prospects_followup_idx ON elevate_prospects(owner_user_id,next_follow_up_at) WHERE next_follow_up_at IS NOT NULL;
COMMENT ON TABLE elevate_prospects IS 'Tenant-scoped prospect pipeline records for Ekhaya Elevate; identity is the authenticated platform user.';


--> statement-breakpoint

-- Source migration 0009: elevate_website_audits
-- Shared-platform website audit records; owner IDs are authenticated platform user IDs.
CREATE TABLE IF NOT EXISTS elevate_website_audits (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_user_id text NOT NULL,
 prospect_name varchar(180), website_url text NOT NULL, final_url text,
 score integer NOT NULL CHECK(score BETWEEN 0 AND 100), http_status integer,
 response_time_ms integer, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_website_audits_owner_created_idx ON elevate_website_audits(owner_user_id,created_at DESC);
COMMENT ON TABLE elevate_website_audits IS 'Website audit evidence scoped to authenticated Ekhaya platform users.';


--> statement-breakpoint

-- Source migration 0010: elevate_website_performance
-- PageSpeed/Lighthouse snapshots linked to a saved owner-scoped website audit.
-- owner_user_id is the authenticated Supabase platform user ID; no local users table.
CREATE TABLE IF NOT EXISTS elevate_website_performance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 website_audit_id uuid NOT NULL REFERENCES elevate_website_audits(id) ON DELETE CASCADE,
 owner_user_id text NOT NULL,
 website_url text NOT NULL,
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_website_performance_owner_created_idx ON elevate_website_performance(owner_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS elevate_website_performance_audit_created_idx ON elevate_website_performance(website_audit_id,created_at DESC);
COMMENT ON TABLE elevate_website_performance IS 'Google PageSpeed and Lighthouse snapshots scoped to authenticated Ekhaya users.';


--> statement-breakpoint

-- Source migration 0011: elevate_competitor_intelligence
-- Owner-scoped competitor comparison snapshots and atomic daily usage limit.
CREATE TABLE IF NOT EXISTS elevate_competitor_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 prospect_id uuid NOT NULL REFERENCES elevate_prospects(id) ON DELETE CASCADE,
 owner_user_id text NOT NULL,
 snapshot jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_competitor_reports_owner_created_idx ON elevate_competitor_reports(owner_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS elevate_competitor_reports_prospect_created_idx ON elevate_competitor_reports(prospect_id,created_at DESC);
CREATE TABLE IF NOT EXISTS elevate_competitor_limits (
 owner_user_id text NOT NULL,
 window_start timestamptz NOT NULL,
 request_count integer NOT NULL DEFAULT 0 CHECK(request_count >= 0),
 PRIMARY KEY(owner_user_id,window_start)
);


--> statement-breakpoint

-- Source migration 0012: elevate_tracking_analytics
-- Ekhaya Elevate tracking, aligned to shared Supabase identities and commerce stores.
CREATE TABLE IF NOT EXISTS elevate_tracking_sites (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_user_id text NOT NULL,
 store_id uuid,
 name varchar(180) NOT NULL,
 domain varchar(253) NOT NULL,
 public_key varchar(64) NOT NULL UNIQUE,
 verification_token varchar(64) NOT NULL,
 status varchar(24) NOT NULL DEFAULT 'pending_verification'
   CHECK (status IN ('pending_verification','active','paused')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_tracking_sites_owner_idx ON elevate_tracking_sites(owner_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS elevate_tracking_sites_store_idx ON elevate_tracking_sites(store_id);
CREATE TABLE IF NOT EXISTS elevate_tracking_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 site_id uuid NOT NULL REFERENCES elevate_tracking_sites(id) ON DELETE CASCADE,
 page_path varchar(2048) NOT NULL,
 page_title varchar(250),
 referrer_host varchar(253),
 utm_source varchar(120),
 utm_medium varchar(120),
 utm_campaign varchar(120),
 visitor_hash varchar(64) NOT NULL,
 session_hash varchar(64) NOT NULL,
 device_type varchar(20) NOT NULL CHECK(device_type IN ('mobile','tablet','desktop')),
 browser_family varchar(40),
 occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS elevate_tracking_events_site_time_idx ON elevate_tracking_events(site_id,occurred_at DESC);
CREATE INDEX IF NOT EXISTS elevate_tracking_events_site_visitor_idx ON elevate_tracking_events(site_id,visitor_hash,occurred_at DESC);
CREATE INDEX IF NOT EXISTS elevate_tracking_events_site_session_idx ON elevate_tracking_events(site_id,session_hash,occurred_at DESC);
COMMENT ON TABLE elevate_tracking_events IS 'Consent-based, pseudonymous page-view events; raw IP, user-agent and query strings are not retained.';


--> statement-breakpoint

-- Source migration 0013: elevate_tracking_rate_limits
-- Atomic per-site collector rate limiting; minute buckets are retained briefly for operations.
CREATE TABLE IF NOT EXISTS elevate_tracking_rate_limits (
 site_id uuid NOT NULL REFERENCES elevate_tracking_sites(id) ON DELETE CASCADE,
 minute_bucket timestamptz NOT NULL,
 request_count integer NOT NULL DEFAULT 0 CHECK(request_count >= 0),
 PRIMARY KEY(site_id,minute_bucket)
);
CREATE INDEX IF NOT EXISTS elevate_tracking_rate_limits_bucket_idx ON elevate_tracking_rate_limits(minute_bucket);
