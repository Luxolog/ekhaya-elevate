-- Ekhaya Elevate first-merchant onboarding: bind authenticated identities to tenant businesses.
-- Auth user IDs are issued by the chosen managed identity provider; never accept them
-- from a public form as proof of ownership. Server code must derive actor_id from session.
CREATE TABLE IF NOT EXISTS "business_memberships" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "business_id" uuid NOT NULL REFERENCES "businesses"("id") ON DELETE CASCADE,
  "auth_user_id" varchar(180) NOT NULL,
  "role" varchar(24) DEFAULT 'owner' NOT NULL,
  "status" varchar(24) DEFAULT 'active' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "business_memberships_user_business_uidx" UNIQUE ("business_id","auth_user_id"),
  CONSTRAINT "business_memberships_role_check" CHECK ("role" IN ('owner','admin','member')),
  CONSTRAINT "business_memberships_status_check" CHECK ("status" IN ('active','invited','suspended'))
);
CREATE INDEX IF NOT EXISTS "business_memberships_user_idx" ON "business_memberships" ("auth_user_id","status");
CREATE INDEX IF NOT EXISTS "business_memberships_business_idx" ON "business_memberships" ("business_id","status");
