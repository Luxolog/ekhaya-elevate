CREATE TABLE IF NOT EXISTS competitor_intelligence_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES website_prospects(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS competitor_intelligence_owner_created_idx
  ON competitor_intelligence_reports(owner_user_id, created_at);
CREATE INDEX IF NOT EXISTS competitor_intelligence_prospect_created_idx
  ON competitor_intelligence_reports(prospect_id, created_at);
