-- Isolated schema/tenant acceptance smoke test for Elevate identity foundation.
-- Runs only against ephemeral CI PostgreSQL; never a production database.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO users (full_name,email,email_normalized,password_hash,status)
VALUES ('CI Merchant','ci-merchant@example.test','ci-merchant@example.test','test-hash','pending_verification')
RETURNING id \gset merchant_
INSERT INTO businesses (name,slug) VALUES ('CI Merchant Business','ci-merchant-ci');
INSERT INTO business_memberships (business_id,user_id,role)
SELECT b.id, :'merchant_id', 'owner' FROM businesses b WHERE b.slug='ci-merchant-ci';
INSERT INTO email_verification_tokens (user_id,token_hash,expires_at)
VALUES (:'merchant_id','sha256-ci-verification-token',now()+interval '24 hours');
INSERT INTO auth_sessions (user_id,token_hash,expires_at)
VALUES (:'merchant_id','sha256-ci-session-token',now()+interval '7 days');
INSERT INTO password_reset_tokens (user_id,token_hash,expires_at)
VALUES (:'merchant_id','sha256-ci-reset-token',now()+interval '1 hour');
DO $$
BEGIN
  IF (SELECT status FROM users WHERE email_normalized='ci-merchant@example.test') <> 'pending_verification' THEN
    RAISE EXCEPTION 'new merchant must remain pending email verification';
  END IF;
  IF (SELECT count(*) FROM business_memberships WHERE user_id=(SELECT id FROM users WHERE email_normalized='ci-merchant@example.test')) <> 1 THEN
    RAISE EXCEPTION 'merchant must have exactly one owner membership in this onboarding smoke test';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM email_verification_tokens WHERE user_id=(SELECT id FROM users WHERE email_normalized='ci-merchant@example.test') AND consumed_at IS NULL AND expires_at > now()) THEN
    RAISE EXCEPTION 'verification token must be active and expiring';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth_sessions WHERE user_id=(SELECT id FROM users WHERE email_normalized='ci-merchant@example.test') AND revoked_at IS NULL AND expires_at > now()) THEN
    RAISE EXCEPTION 'session token must be active and expiring';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM password_reset_tokens WHERE user_id=(SELECT id FROM users WHERE email_normalized='ci-merchant@example.test') AND consumed_at IS NULL AND expires_at > now()) THEN
    RAISE EXCEPTION 'reset token must be active and expiring';
  END IF;
END $$;
-- Database uniqueness must prevent duplicate normalized merchant accounts.
DO $$
BEGIN
  BEGIN
    INSERT INTO users (full_name,email,email_normalized,password_hash)
    VALUES ('Duplicate','other@example.test','ci-merchant@example.test','test-hash');
    RAISE EXCEPTION 'duplicate normalized email unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END $$;
-- Duplicate tenant membership must be rejected.
DO $$
BEGIN
  BEGIN
    INSERT INTO business_memberships (business_id,user_id,role)
    SELECT b.id,u.id,'owner' FROM businesses b CROSS JOIN users u
    WHERE b.slug='ci-merchant-ci' AND u.email_normalized='ci-merchant@example.test';
    RAISE EXCEPTION 'duplicate membership unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END $$;
ROLLBACK;
