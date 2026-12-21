# First Merchant Readiness — Ekhaya Elevate

## Target
Onboard one real South African business into Ekhaya Elevate, with secure sign-in, tenant-owned business data, a working onboarding flow, and a usable first Discover experience. No Orbit branding. No production deployment until explicitly approved.

## Implemented foundation
- Next.js App Router + TypeScript
- Neon PostgreSQL + Drizzle
- Managed Neon Auth sign-up/sign-in foundation
- Businesses, business profiles, visibility audits, recommendations, generated content, subscriptions, external connections, activity logs and suppression records
- Signup, sign-in, protected dashboard, business onboarding and membership-scoped dashboard queries
- Business + owner membership + profile + 14-day trial created together on onboarding
- Discover, Convert, Grow and Insights first-release workspace screens
- GitHub Actions install, typecheck, lint and build validation passed for current branch

## Product honesty / current limitations
- Discover currently presents an initial profile/readiness review, not a live Google or search-engine audit.
- Convert and Grow currently provide guided action checklists; lead capture, campaign execution and publishing/scheduling are not integrated.
- Insights currently reflects workspace setup indicators only; external rankings, traffic and enquiry analytics are not connected.
- Trial status is stored in the database. Payment gateway checkout, recurring billing, plan enforcement and paid activation are not connected.
- Signup email verification, password reset and real browser acceptance have not yet been confirmed with production auth/email settings.

## Security requirements
- Derive authenticated user from verified provider session; never trust submitted user ID as proof of ownership.
- Query tenant data only through an active business_memberships record for the verified user.
- Test cross-tenant access fails closed.
- Keep all secrets server-only.

## First merchant path
1. Configure production database/auth secrets and final trusted origin.
2. Set up verified transactional email and enable email verification.
3. Run real signup, verification, login, logout, onboarding and dashboard browser tests.
4. Run cross-tenant negative tests and confirm saved profile data persists.
5. Invite one merchant only after those checks pass.
6. Clearly display the 14-day trial and R49/module or R199/all-modules pricing; do not imply billing is active until gateway and recurring collection are tested.

## Commercial decision
Current approved offer: 14-day free trial, R49/month per module or R199/month for all modules. No once-off activation fee.

## Deployment
No live deployment or merchant invite without explicit approval.
