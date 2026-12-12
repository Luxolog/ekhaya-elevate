-- Website Intelligence: persistent public-site audits and evidence.
CREATE TABLE IF NOT EXISTS website_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id uuid REFERENCES businesses(id) ON DELETE SET NULL,
  prospect_name varchar(180),
  website_url text NOT NULL,
  final_url text,
  score integer NOT NULL CHECK (score >= 0 AND score <= 100),
  http_status integer,
  response_time_ms integer,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_audits_owner_created_idx ON website_audits(owner_user_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_audits_business_created_idx ON website_audits(business_id, created_at DESC);
