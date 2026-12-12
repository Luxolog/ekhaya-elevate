-- WI-2: persist mobile and desktop Lighthouse performance snapshots.
CREATE TABLE IF NOT EXISTS website_performance_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  website_audit_id uuid NOT NULL REFERENCES website_audits(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  website_url text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_performance_audits_owner_created_idx
  ON website_performance_audits(owner_user_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS website_performance_audits_audit_created_idx
  ON website_performance_audits(website_audit_id, created_at DESC);
