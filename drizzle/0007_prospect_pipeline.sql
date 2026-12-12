-- Prospect acquisition pipeline. Prospects remain separate from registered merchant businesses.
CREATE TABLE IF NOT EXISTS website_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(180) NOT NULL,
  website_url text,
  normalized_domain varchar(253),
  email varchar(254),
  phone varchar(40),
  whatsapp varchar(40),
  industry varchar(120),
  location varchar(180),
  contact_person varchar(160),
  stage varchar(32) NOT NULL DEFAULT 'new_lead'
    CHECK (stage IN ('new_lead','researching','audit_completed','report_sent','contacted','meeting_scheduled','proposal_sent','negotiation','converted','not_interested','lost')),
  lead_source varchar(80),
  estimated_value numeric(12,2),
  notes text,
  last_contact_at timestamptz,
  next_follow_up_at timestamptz,
  converted_business_id uuid REFERENCES businesses(id) ON DELETE SET NULL,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_prospects_owner_stage_idx ON website_prospects(owner_user_id, stage, created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_prospects_owner_domain_idx ON website_prospects(owner_user_id, normalized_domain);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_prospects_followup_idx ON website_prospects(owner_user_id, next_follow_up_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS prospect_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES website_prospects(id) ON DELETE CASCADE,
  audit_id uuid NOT NULL REFERENCES website_audits(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT prospect_audits_prospect_audit_uidx UNIQUE(prospect_id, audit_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS prospect_audits_owner_prospect_idx ON prospect_audits(owner_user_id, prospect_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS prospect_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES website_prospects(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  activity_type varchar(32) NOT NULL,
  title varchar(180) NOT NULL,
  body text,
  due_at timestamptz,
  completed_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS prospect_activities_owner_prospect_idx ON prospect_activities(owner_user_id, prospect_id, created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS prospect_activities_due_idx ON prospect_activities(owner_user_id, due_at, completed_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS prospect_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES website_prospects(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_name varchar(160) NOT NULL,
  description text,
  proposed_price numeric(12,2),
  currency varchar(3) NOT NULL DEFAULT 'ZAR',
  status varchar(24) NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed','accepted','declined','withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS prospect_services_owner_prospect_idx ON prospect_services(owner_user_id, prospect_id);
