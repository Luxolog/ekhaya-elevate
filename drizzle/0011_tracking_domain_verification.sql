-- Secure website ownership verification before analytics activation.
ALTER TABLE tracking_sites
  ALTER COLUMN status TYPE varchar(32);

ALTER TABLE tracking_sites
  ALTER COLUMN status SET DEFAULT 'pending_verification';

ALTER TABLE tracking_sites
  DROP CONSTRAINT IF EXISTS tracking_sites_status_check;

-- Existing tracking sites have no recorded ownership proof; require re-verification.
UPDATE tracking_sites SET status = 'pending_verification' WHERE status IN ('active', 'paused');

ALTER TABLE tracking_sites
  ADD CONSTRAINT tracking_sites_status_check
  CHECK (status IN ('pending_verification','active','paused','verification_expired','verification_failed'));

CREATE TABLE IF NOT EXISTS tracking_site_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES tracking_sites(id) ON DELETE CASCADE,
  method varchar(20),
  token_hash varchar(64) NOT NULL,
  expires_at timestamptz NOT NULL,
  verified_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  last_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tracking_site_verifications_method_check
    CHECK (method IS NULL OR method IN ('dns_txt','html_file'))
);

CREATE INDEX IF NOT EXISTS tracking_site_verifications_site_created_idx
  ON tracking_site_verifications(site_id, created_at DESC);

-- Existing active sites are not silently trusted as verified. They remain active
-- only as legacy records pending an explicit owner re-verification workflow.
