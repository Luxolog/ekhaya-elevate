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
