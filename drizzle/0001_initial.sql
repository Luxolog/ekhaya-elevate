CREATE TABLE IF NOT EXISTS "businesses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar(180) NOT NULL,
  "slug" varchar(180) NOT NULL UNIQUE,
  "legal_name" varchar(220),
  "industry" varchar(120),
  "website_url" text,
  "email" varchar(254),
  "phone" varchar(40),
  "whatsapp" varchar(40),
  "country_code" varchar(2) DEFAULT 'ZA' NOT NULL,
  "province" varchar(80),
  "city" varchar(100),
  "address" text,
  "has_google_business_profile" boolean,
  "onboarding_status" varchar(30) DEFAULT 'draft' NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "businesses_status_idx" ON "businesses" ("onboarding_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "businesses_city_idx" ON "businesses" ("city");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "business_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "business_id" uuid NOT NULL UNIQUE REFERENCES "businesses"("id") ON DELETE CASCADE,
  "short_description" text,
  "long_description" text,
  "positioning_statement" text,
  "primary_category" varchar(120),
  "services" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "social_bio" text,
  "seo_title" varchar(70),
  "seo_description" varchar(170),
  "completeness_score" integer,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "visibility_audits" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "business_id" uuid NOT NULL REFERENCES "businesses"("id") ON DELETE CASCADE,
  "score" integer,
  "score_type" varchar(40) DEFAULT 'ekhaya_completeness' NOT NULL,
  "summary" text,
  "evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "audited_at" timestamptz DEFAULT now() NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "visibility_audits_business_date_idx" ON "visibility_audits" ("business_id","audited_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "audit_recommendations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "audit_id" uuid NOT NULL REFERENCES "visibility_audits"("id") ON DELETE CASCADE,
  "business_id" uuid NOT NULL REFERENCES "businesses"("id") ON DELETE CASCADE,
  "category" varchar(80) NOT NULL,
  "title" varchar(180) NOT NULL,
  "description" text NOT NULL,
  "priority" varchar(20) DEFAULT 'medium' NOT NULL,
  "status" varchar(24) DEFAULT 'pending' NOT NULL,
  "evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_recommendations_business_idx" ON "audit_recommendations" ("business_id","status");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "generated_content" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "business_id" uuid NOT NULL REFERENCES "businesses"("id") ON DELETE CASCADE,
  "content_type" varchar(60) NOT NULL,
  "title" varchar(220),
  "body" text NOT NULL,
  "channel" varchar(60),
  "status" varchar(24) DEFAULT 'draft' NOT NULL,
  "approved_at" timestamptz,
  "published_at" timestamptz,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "generated_content_business_idx" ON "generated_content" ("business_id","status");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subscriptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "business_id" uuid NOT NULL REFERENCES "businesses"("id") ON DELETE RESTRICT,
  "status" varchar(24) DEFAULT 'trialing' NOT NULL,
  "trial_starts_at" timestamptz DEFAULT now() NOT NULL,
  "trial_ends_at" timestamptz NOT NULL,
  "activated_at" timestamptz,
  "activation_fee" numeric(10,2) DEFAULT 199.00 NOT NULL,
  "monthly_fee" numeric(10,2) DEFAULT 99.00 NOT NULL,
  "billing_day" integer DEFAULT 1 NOT NULL,
  "grace_ends_on_day" integer DEFAULT 5 NOT NULL,
  "suspended_at" timestamptz,
  "cancelled_at" timestamptz,
  "next_billing_date" date,
  "gateway" varchar(40),
  "gateway_customer_id" varchar(180),
  "gateway_subscription_id" varchar(180),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subscriptions_business_status_idx" ON "subscriptions" ("business_id","status");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "billing_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "subscription_id" uuid REFERENCES "subscriptions"("id") ON DELETE RESTRICT,
  "business_id" uuid NOT NULL REFERENCES "businesses"("id") ON DELETE RESTRICT,
  "gateway" varchar(40) NOT NULL,
  "gateway_event_id" varchar(180) NOT NULL,
  "event_type" varchar(80) NOT NULL,
  "amount" numeric(10,2),
  "currency" varchar(3) DEFAULT 'ZAR' NOT NULL,
  "verified" boolean DEFAULT false NOT NULL,
  "payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "processed_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "billing_events_gateway_event_uidx" UNIQUE ("gateway","gateway_event_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "billing_events_business_idx" ON "billing_events" ("business_id","created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "external_connections" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "business_id" uuid NOT NULL REFERENCES "businesses"("id") ON DELETE CASCADE,
  "provider" varchar(50) NOT NULL,
  "external_account_id" varchar(220),
  "external_location_id" varchar(220),
  "status" varchar(24) DEFAULT 'pending' NOT NULL,
  "scopes" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "encrypted_credentials" text,
  "connected_at" timestamptz,
  "disconnected_at" timestamptz,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "external_connections_business_provider_idx" ON "external_connections" ("business_id","provider");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "business_id" uuid REFERENCES "businesses"("id") ON DELETE SET NULL,
  "actor_id" varchar(180),
  "action" varchar(100) NOT NULL,
  "entity_type" varchar(80),
  "entity_id" varchar(180),
  "details" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_logs_business_date_idx" ON "activity_logs" ("business_id","created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "suppression_records" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" varchar(254),
  "phone" varchar(40),
  "reason" varchar(80) NOT NULL,
  "source" varchar(80),
  "suppressed_at" timestamptz DEFAULT now() NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "suppression_records_email_idx" ON "suppression_records" ("email");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "suppression_records_phone_idx" ON "suppression_records" ("phone");
--> statement-breakpoint
