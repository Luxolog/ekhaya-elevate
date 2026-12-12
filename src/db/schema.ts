import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  integer,
  boolean,
  date,
  numeric,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  slug: varchar("slug", { length: 180 }).notNull().unique(),
  legalName: varchar("legal_name", { length: 220 }),
  industry: varchar("industry", { length: 120 }),
  websiteUrl: text("website_url"),
  logoUrl: text("logo_url"),
  email: varchar("email", { length: 254 }),
  phone: varchar("phone", { length: 40 }),
  whatsapp: varchar("whatsapp", { length: 40 }),
  countryCode: varchar("country_code", { length: 2 }).default("ZA").notNull(),
  province: varchar("province", { length: 80 }),
  city: varchar("city", { length: 100 }),
  address: text("address"),
  hasGoogleBusinessProfile: boolean("has_google_business_profile"),
  onboardingStatus: varchar("onboarding_status", { length: 30 }).default("draft").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  ...timestamps,
}, (table) => [
  index("businesses_status_idx").on(table.onboardingStatus),
  index("businesses_city_idx").on(table.city),
]);

export const businessProfiles = pgTable("business_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  shortDescription: text("short_description"),
  longDescription: text("long_description"),
  positioningStatement: text("positioning_statement"),
  primaryCategory: varchar("primary_category", { length: 120 }),
  services: jsonb("services").$type<string[]>().default([]).notNull(),
  keywords: jsonb("keywords").$type<string[]>().default([]).notNull(),
  socialBio: text("social_bio"),
  seoTitle: varchar("seo_title", { length: 70 }),
  seoDescription: varchar("seo_description", { length: 170 }),
  completenessScore: integer("completeness_score"),
  ...timestamps,
}, (table) => [uniqueIndex("business_profiles_business_uidx").on(table.businessId)]);

export const visibilityAudits = pgTable("visibility_audits", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  score: integer("score"),
  scoreType: varchar("score_type", { length: 40 }).default("ekhaya_completeness").notNull(),
  summary: text("summary"),
  evidence: jsonb("evidence").$type<Record<string, unknown>>().default({}).notNull(),
  auditedAt: timestamp("audited_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamps.createdAt,
}, (table) => [index("visibility_audits_business_date_idx").on(table.businessId, table.auditedAt)]);

export const auditRecommendations = pgTable("audit_recommendations", {
  id: uuid("id").defaultRandom().primaryKey(),
  auditId: uuid("audit_id").notNull().references(() => visibilityAudits.id, { onDelete: "cascade" }),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  category: varchar("category", { length: 80 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description").notNull(),
  priority: varchar("priority", { length: 20 }).default("medium").notNull(),
  status: varchar("status", { length: 24 }).default("pending").notNull(),
  evidence: jsonb("evidence").$type<Record<string, unknown>>().default({}).notNull(),
  ...timestamps,
}, (table) => [index("audit_recommendations_business_idx").on(table.businessId, table.status)]);

export const generatedContent = pgTable("generated_content", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  contentType: varchar("content_type", { length: 60 }).notNull(),
  title: varchar("title", { length: 220 }),
  body: text("body").notNull(),
  channel: varchar("channel", { length: 60 }),
  status: varchar("status", { length: 24 }).default("draft").notNull(),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  ...timestamps,
}, (table) => [index("generated_content_business_idx").on(table.businessId, table.status)]);

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "restrict" }),
  status: varchar("status", { length: 24 }).default("trialing").notNull(),
  trialStartsAt: timestamp("trial_starts_at", { withTimezone: true }).defaultNow().notNull(),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }).notNull(),
  activatedAt: timestamp("activated_at", { withTimezone: true }),
  activationFee: numeric("activation_fee", { precision: 10, scale: 2 }).default("199.00").notNull(),
  monthlyFee: numeric("monthly_fee", { precision: 10, scale: 2 }).default("99.00").notNull(),
  billingDay: integer("billing_day").default(1).notNull(),
  graceEndsOnDay: integer("grace_ends_on_day").default(5).notNull(),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  nextBillingDate: date("next_billing_date"),
  gateway: varchar("gateway", { length: 40 }),
  gatewayCustomerId: varchar("gateway_customer_id", { length: 180 }),
  gatewaySubscriptionId: varchar("gateway_subscription_id", { length: 180 }),
  ...timestamps,
}, (table) => [index("subscriptions_business_status_idx").on(table.businessId, table.status)]);

export const billingEvents = pgTable("billing_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  subscriptionId: uuid("subscription_id").references(() => subscriptions.id, { onDelete: "restrict" }),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "restrict" }),
  gateway: varchar("gateway", { length: 40 }).notNull(),
  gatewayEventId: varchar("gateway_event_id", { length: 180 }).notNull(),
  eventType: varchar("event_type", { length: 80 }).notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }),
  currency: varchar("currency", { length: 3 }).default("ZAR").notNull(),
  verified: boolean("verified").default(false).notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}).notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamps.createdAt,
}, (table) => [
  uniqueIndex("billing_events_gateway_event_uidx").on(table.gateway, table.gatewayEventId),
  index("billing_events_business_idx").on(table.businessId, table.createdAt),
]);

export const externalConnections = pgTable("external_connections", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 50 }).notNull(),
  externalAccountId: varchar("external_account_id", { length: 220 }),
  externalLocationId: varchar("external_location_id", { length: 220 }),
  status: varchar("status", { length: 24 }).default("pending").notNull(),
  scopes: jsonb("scopes").$type<string[]>().default([]).notNull(),
  encryptedCredentials: text("encrypted_credentials"),
  connectedAt: timestamp("connected_at", { withTimezone: true }),
  disconnectedAt: timestamp("disconnected_at", { withTimezone: true }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  ...timestamps,
}, (table) => [index("external_connections_business_provider_idx").on(table.businessId, table.provider)]);

export const activityLogs = pgTable("activity_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id").references(() => businesses.id, { onDelete: "set null" }),
  actorId: varchar("actor_id", { length: 180 }),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 80 }),
  entityId: varchar("entity_id", { length: 180 }),
  details: jsonb("details").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamps.createdAt,
}, (table) => [index("activity_logs_business_date_idx").on(table.businessId, table.createdAt)]);

export const suppressionRecords = pgTable("suppression_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 254 }),
  phone: varchar("phone", { length: 40 }),
  reason: varchar("reason", { length: 80 }).notNull(),
  source: varchar("source", { length: 80 }),
  suppressedAt: timestamp("suppressed_at", { withTimezone: true }).defaultNow().notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
}, (table) => [
  index("suppression_records_email_idx").on(table.email),
  index("suppression_records_phone_idx").on(table.phone),
]);


/**
 * Identity and tenant-membership foundation for Milestone 1.
 * Passwords and one-time tokens are stored only as cryptographic hashes.
 */
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  email: varchar("email", { length: 254 }).notNull(),
  emailNormalized: varchar("email_normalized", { length: 254 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  status: varchar("status", { length: 24 }).default("pending_verification").notNull(),
  owner: boolean("is_owner").default(false).notNull(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
}, (table) => [
  uniqueIndex("users_email_normalized_uidx").on(table.emailNormalized),
  index("users_status_idx").on(table.status),
]);

export const authSessions = pgTable("auth_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamps.createdAt,
}, (table) => [
  uniqueIndex("auth_sessions_token_hash_uidx").on(table.tokenHash),
  index("auth_sessions_user_expiry_idx").on(table.userId, table.expiresAt),
]);

export const emailVerificationTokens = pgTable("email_verification_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamps.createdAt,
}, (table) => [
  uniqueIndex("email_verification_tokens_hash_uidx").on(table.tokenHash),
  index("email_verification_tokens_user_idx").on(table.userId, table.expiresAt),
]);

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamps.createdAt,
}, (table) => [
  uniqueIndex("password_reset_tokens_hash_uidx").on(table.tokenHash),
  index("password_reset_tokens_user_idx").on(table.userId, table.expiresAt),
]);

export const businessMemberships = pgTable("business_memberships", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 24 }).default("owner").notNull(),
  createdAt: timestamps.createdAt,
  updatedAt: timestamps.updatedAt,
}, (table) => [
  uniqueIndex("business_memberships_business_user_uidx").on(table.businessId, table.userId),
  index("business_memberships_user_idx").on(table.userId, table.createdAt),
  index("business_memberships_business_role_idx").on(table.businessId, table.role),
]);


/** Persistent request throttling shared across serverless instances. */
export const authRateLimits = pgTable("auth_rate_limits", {
  keyHash: varchar("key_hash", { length: 64 }).primaryKey(),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
  attempts: integer("attempts").default(1).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("auth_rate_limits_window_idx").on(table.windowStartedAt)]);

/** Website intelligence: immutable public-site scan snapshots and owner-managed prospects. */
export const websiteProspects = pgTable("website_prospects", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerUserId: uuid("owner_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  businessName: varchar("business_name", { length: 180 }),
  websiteUrl: text("website_url").notNull(),
  contactName: varchar("contact_name", { length: 160 }),
  email: varchar("email", { length: 254 }),
  phone: varchar("phone", { length: 40 }),
  notes: text("notes"),
  status: varchar("status", { length: 32 }).default("new_prospect").notNull(),
  convertedBusinessId: uuid("converted_business_id").references(() => businesses.id, { onDelete: "set null" }),
  ...timestamps,
}, (table) => [
  index("website_prospects_owner_status_idx").on(table.ownerUserId, table.status),
  index("website_prospects_owner_created_idx").on(table.ownerUserId, table.createdAt),
]);

export const websiteScans = pgTable("website_scans", {
  id: uuid("id").defaultRandom().primaryKey(),
  prospectId: uuid("prospect_id").references(() => websiteProspects.id, { onDelete: "cascade" }),
  businessId: uuid("business_id").references(() => businesses.id, { onDelete: "cascade" }),
  requestedUrl: text("requested_url").notNull(),
  finalUrl: text("final_url"),
  status: varchar("status", { length: 24 }).default("queued").notNull(),
  score: integer("score"),
  summary: text("summary"),
  scannerVersion: varchar("scanner_version", { length: 40 }).default("deterministic-crawl-v1").notNull(),
  evidence: jsonb("evidence").$type<Record<string, unknown>>().default({}).notNull(),
  errorCode: varchar("error_code", { length: 80 }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamps.createdAt,
}, (table) => [
  index("website_scans_prospect_date_idx").on(table.prospectId, table.createdAt),
  index("website_scans_business_date_idx").on(table.businessId, table.createdAt),
]);

export const websiteScanPages = pgTable("website_scan_pages", {
  id: uuid("id").defaultRandom().primaryKey(),
  scanId: uuid("scan_id").notNull().references(() => websiteScans.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  httpStatus: integer("http_status"),
  title: text("title"),
  metaDescription: text("meta_description"),
  h1Count: integer("h1_count").default(0).notNull(),
  h2Count: integer("h2_count").default(0).notNull(),
  imageCount: integer("image_count").default(0).notNull(),
  imagesMissingAlt: integer("images_missing_alt").default(0).notNull(),
  canonicalUrl: text("canonical_url"),
  robotsDirective: text("robots_directive"),
  hasStructuredData: boolean("has_structured_data").default(false).notNull(),
  internalLinks: jsonb("internal_links").$type<string[]>().default([]).notNull(),
  textLength: integer("text_length").default(0).notNull(),
  createdAt: timestamps.createdAt,
}, (table) => [index("website_scan_pages_scan_idx").on(table.scanId)]);

export const websiteCompetitors = pgTable("website_competitors", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id").references(() => businesses.id, { onDelete: "cascade" }),
  prospectId: uuid("prospect_id").references(() => websiteProspects.id, { onDelete: "cascade" }),
  label: varchar("label", { length: 180 }),
  websiteUrl: text("website_url").notNull(),
  createdAt: timestamps.createdAt,
}, (table) => [
  index("website_competitors_business_idx").on(table.businessId),
  index("website_competitors_prospect_idx").on(table.prospectId),
]);
