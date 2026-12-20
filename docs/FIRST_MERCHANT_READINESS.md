# First Merchant Readiness — Ekhaya Elevate

## Target
Onboard one real South African business into Ekhaya Elevate, with secure sign-in, tenant-owned business data, an onboarding flow, and a working first Discover experience. No Orbit branding. No production deployment until explicitly approved.

## Existing foundation verified
- Next.js App Router + TypeScript
- Neon PostgreSQL + Drizzle
- Businesses, business profiles, visibility audits, recommendations, generated content, subscriptions, external connections, activity logs and suppression records
- Homepage and health endpoint only; no merchant auth/dashboard routes found in the main tree during audit

## Critical security requirement
Choose and configure a managed identity provider before shipping signup/login. Never implement password storage ourselves. On every server request, derive the authenticated user from the verified provider session; do not trust a submitted user ID or business ID. Query business data only through an active business_memberships record for that verified user. Keep secrets server-only.

## First merchant flow
1. Register and verify email through managed auth.
2. Create business record and owner membership atomically on the server.
3. Complete profile: business name, sector, email, phone/WhatsApp, province/city, website (optional), Google Business Profile (optional), description, services, target customers.
4. Dashboard shows setup progress and four workspaces: Discover, Convert, Grow, Insights.
5. Discover v1 runs a transparent profile completeness/readiness audit from user-provided data and records evidence/recommendations; do not claim external web/Google checks unless a real integration successfully runs.
6. Owner can edit profile, save drafts and return later.
7. Validate tenant isolation: merchant A cannot read or change merchant B's profile, audits, recommendations, generated content or billing.
8. Add trial state and terms clearly; do not collect payment details or activate billing until gateway and billing logic are tested.

## Acceptance checks
- Signup, verification, login, logout, password reset and expired-session handling work.
- Required fields validated server-side; malformed URLs and oversized input rejected.
- Business and owner membership created together; duplicate/partial onboarding safely handled.
- Every tenant data query is membership-scoped.
- Cross-tenant access tests fail closed.
- Profile saves and survives refresh/login.
- Audit output distinguishes measured evidence from suggestions.
- Build, lint, typecheck, migration and integration tests pass.
- No live deployment or real merchant invite before these checks pass.

## Decisions still required before auth implementation
- Identity provider and project credentials configured (recommended: managed auth such as Neon Auth or Supabase Auth; pick one, don't mix identities).
- Exact trial / activation / monthly pricing approved and aligned with current product offer.
- First merchant name/email supplied by owner; don't seed a real person's data without permission.
