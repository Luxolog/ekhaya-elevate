CREATE TABLE IF NOT EXISTS deployment_otp_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash varchar(64) NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 5),
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS deployment_otp_owner_created_idx ON deployment_otp_challenges(owner_user_id, created_at);
CREATE INDEX IF NOT EXISTS deployment_otp_expiry_idx ON deployment_otp_challenges(expires_at);
