# Ekhaya Elevate — Milestone 1 baseline audit

Audit date: 2026-12-12
Repository: Luxolog/ekhaya-elevate
Implementation branch: milestone-1-foundation
Baseline main commit: ab34dfae85c03633e65622b058197f33d1f56ebb

## Existing foundation
- Next.js 15.5.9, React 19, TypeScript, Neon serverless driver and Drizzle ORM.
- Next.js basePath is /elevate and trailingSlash is enabled.
- Existing Drizzle schema and initial SQL migration define ten business, profile, visibility, content, subscription, billing, integration, activity and suppression tables.
- Existing database health route runs a SELECT against Neon when DATABASE_URL is configured.
- Existing landing page is a marketing page. Its primary get-started actions are anchors; the early-access action is a mailto link.

## Confirmed gaps
- No user identity table, password authentication, session table, email-verification token table or password-reset token table existed in the baseline.
- No business membership/ownership relationship existed in the baseline schema.
- No merchant registration, login, onboarding, merchant dashboard or owner administration route existed in the baseline route tree.
- No automated test script or test suite was present in package.json.
- A database health endpoint exists, but connectivity has not been verified against the dedicated Neon database because no development connection has been configured in this audit.
- Existing migration application state is unknown; no migration was run against any database during this audit.

## Reusable Ekhaya Commerce Platform references
- Account UI and account-role selection exist in the Commerce Platform, but its implementation uses Supabase Auth and browser localStorage tokens. Do not copy this session architecture into Elevate.
- Existing confirmation and password-reset email HTML templates identify the sender as Ekhaya Technologies and document a previously configured sender address. SMTP configuration and permission to reuse it for Elevate must still be verified.
- Owner user administration patterns exist, but rely on Supabase Auth and service-role APIs; adapt the workflow to server-side Neon access rather than copying the implementation.
- The Commerce Platform's documented tenant model uses membership tables, row-level security and composite constraints. Elevate should use equivalent server-side membership checks and database constraints appropriate to Neon.

## Environment and release safety
- No local build, lint, typecheck, browser test or database connectivity test was executed in this repository audit.
- No database migration was applied.
- No Vercel preview or production deployment was started.
- No production domain configuration or production data was changed.

## First implementation slice
- Additive identity schema and migration are being introduced on milestone-1-foundation: users, sessions, one-time email verification tokens, one-time password-reset tokens and business memberships.
- This migration must be applied and verified only against the dedicated development Neon database after its target is positively confirmed.


## Neon database audit and development environment
- Confirmed the dedicated Neon project is `ekhaya-elevate` (project id `polished-sky-43270479`).
- The default Neon branch `main` contains the ten original unprefixed Elevate tables and matches the repository's initial Drizzle schema.
- An existing non-default branch `elevate-integration-test` contains a separate, more advanced set of prefixed `elevate_*` tables for AI usage, analytics, audit logs, automation, campaigns, contacts, content, Google connections and product records. These are prior/future platform capabilities and must not be copied into Milestone 1 or overwritten.
- Created a clean development branch `milestone-1-dev` from the Neon default branch. No production/default-branch data was modified.
- Applied the additive identity migration to `milestone-1-dev` only.
- Verified on `milestone-1-dev` that the original ten tables remain and the following five new tables exist with expected columns: `users`, `auth_sessions`, `email_verification_tokens`, `password_reset_tokens`, and `business_memberships`.
- The existing `elevate-integration-test` branch was inspected read-only. No changes were made to it.

## Current implementation checks
- GitHub Actions successfully installed dependencies and passed ESLint on the early auth implementation.
- The first production build correctly exposed a build-time Neon environment dependency. The database connection was changed to lazy runtime initialization.
- A subsequent CI run passed lint but exposed a TypeScript result-type issue in the database health endpoint; that issue has been corrected and a fresh CI run is pending.
- Database migration execution was verified directly on the isolated Neon development branch. Application registration, email delivery, browser flow and tenant-isolation tests are not yet complete.
