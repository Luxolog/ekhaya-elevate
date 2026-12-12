CREATE TABLE IF NOT EXISTS prospect_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES website_prospects(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  audit_id uuid REFERENCES website_audits(id) ON DELETE SET NULL,
  version integer NOT NULL,
  title varchar(220) NOT NULL,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS prospect_reports_owner_prospect_version_uidx
  ON prospect_reports(owner_user_id, prospect_id, version);
CREATE INDEX IF NOT EXISTS prospect_reports_owner_prospect_created_idx
  ON prospect_reports(owner_user_id, prospect_id, created_at);

CREATE OR REPLACE FUNCTION prevent_prospect_report_snapshot_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Prospect report snapshots are immutable; create a new report version instead.';
END;
$$;

CREATE TRIGGER prospect_reports_immutable_update
BEFORE UPDATE ON prospect_reports
FOR EACH ROW
EXECUTE FUNCTION prevent_prospect_report_snapshot_update();
