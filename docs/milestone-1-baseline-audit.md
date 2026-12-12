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


## Post-integration verification — 2026-12-12

- Coordinated implementation branch: `feat/elevate-milestones-3-5`.
- Latest CI run: [48991763803](https://github.com/Luxolog/ekhaya-elevate/actions/runs/48991763803) — passed dependency installation, ESLint, TypeScript type-check and production build at commit `eb54ef6af0494aad6724233dadd4cdffdc626753`.
- Neon project `ekhaya-elevate`, dedicated `milestone-1-dev` branch: verified the original Elevate tables remain and all six identity/rate-limit tables exist with expected columns, indexes and foreign-key/unique constraints. Test tables contain no user records.
- Read-only inspection of Neon default branch `main`: no identity tables were added there; no production/default-branch database changes were made.
- Replayed migrations 0001–0003 against an isolated temporary Neon branch derived from the existing default schema. All statements succeeded; the temporary branch was discarded without applying changes to the parent.
- Hardened all state-changing application API routes to reject missing or mismatched Origin headers.
- Owner provisioning now requires the verified email to match the server-side `OWNER_EMAIL` setting exactly.
- Owner and merchant dashboard routes remain protected by server-side session and membership checks.

### Remaining Milestone 1 acceptance checks

- Configure the existing Ekhaya SMTP mailbox password in the development environment secret store; no new mailbox is required.
- Configure `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEXT_PUBLIC_APP_URL=https://ekhayatech.co.za`, and the exact `OWNER_EMAIL` in the development runtime.
- Complete live browser tests for registration, delivery/resend of verification email, single-use verification, sign-in/out, password reset, business onboarding/editing, owner access and cross-merchant isolation.
- No preview or production deployment has been started or authorised.
