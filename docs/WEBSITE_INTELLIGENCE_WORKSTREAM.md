# Website Intelligence & SEO Audit Engine — Parallel Workstream

## Isolation and baseline

- Repository: \`Luxolog/ekhaya-elevate\`
- Integration baseline: \`feat/elevate-milestones-3-5\`
- Isolated branch: \`feat/website-intelligence-audit-engine\`
- The branch was created from the active milestone branch. Do not merge until both workstreams are reviewed.
- No production deployment, preview release, DNS change, production database migration or production secret change is authorised.

## Verified architecture

- Next.js App Router 15 and TypeScript.
- Neon PostgreSQL with Drizzle ORM; no Supabase configuration exists in this repository.
- Existing identity: \`users\`, \`auth_sessions\`, \`business_memberships\`.
- Existing business/profile data: \`businesses\`, \`business_profiles\`.
- Existing profile-readiness audit: \`visibility_audits\` and \`audit_recommendations\`.
- Existing provider connection table: \`external_connections\`.
- Existing owner guard: \`requireOwner()\`.
- Existing merchant workspace: \`/businesses/[businessId]/workspace/\`.
- The existing profile-readiness audit uses saved profile data; it does not crawl a website. Website crawl scores remain a separate data model.

## Implemented foundation

- Isolated branch and this workstream plan.
- SSRF-aware URL normalization: HTTP/HTTPS only, no credentials, IP-literal destinations, localhost/internal hostnames or custom ports.
- DNS resolution validates all returned addresses and pins the selected public IP into the HTTP(S) request. Redirects are followed manually, revalidated and capped.
- Response size, request timeout, redirect count and sampled-page count are bounded.
- Homepage and a small sample of same-origin HTML pages are inspected.
- Extracted signals include title, meta description, H1/H2 counts, image alt attributes, canonical URL, robots meta, JSON-LD presence, internal links, robots.txt and sitemap availability.
- Deterministic preliminary health score and severity-labelled findings.
- Owner-only scan API with same-origin validation and persistent per-owner rate limiting.
- Additive Neon/Drizzle tables for prospects, scan snapshots, page evidence and competitor URL records.
- Initial owner Website Intelligence page with scan form, findings, prospect list and scan history.
- URL safety tests have been added but have not yet been executed.

## Known limitations — not accepted as complete

- The crawler is a bounded HTML fetcher, not a browser renderer. Mobile layout, JavaScript-rendered content and accessibility tree checks are not measured.
- Broken-link checks cover only a small sample of same-origin linked HTML pages.
- The current score is a preliminary deterministic crawl score, not a Google score or a recognised industry metric.
- PageSpeed Insights, Core Web Vitals, Google Search Console OAuth/data, PDF reports, proposal generation, full prospect status management, competitor comparison and merchant self-service scans are not implemented yet.
- The current prospect workflow does not contact a business or claim permission to access private systems.
- Competitor records have a database foundation only; comparison screens and actions remain outstanding.

## Data model

Additive migration \`0005_website_intelligence.sql\`:

- \`website_prospects\`: owner-managed public website prospect and optional contact details.
- \`website_scans\`: immutable scan snapshots, status, score, summary, evidence and failure details.
- \`website_scan_pages\`: page-level crawl evidence.
- \`website_competitors\`: competitor URL records linked to a merchant business or prospect.

Existing merchant identity, subscriptions, profile audits and content records are not recreated or overwritten.

## Delivery slices

### WI-0 — Baseline and isolation
- [x] Verify repository, active branch, stack, audit model and owner/merchant boundaries.
- [x] Create isolated branch from the active milestone branch.
- [x] Record integration and security plan.
- [x] Inspect owner, merchant, database and CI conventions.

### WI-1 — Safe scan foundation
- [x] Add URL normalization and DNS-pinned public HTTP(S) transport.
- [x] Add bounded HTML extraction for SEO and crawlability signals.
- [x] Add robots.txt and sitemap checks.
- [x] Add deterministic preliminary scoring and severity-labelled findings.
- [x] Add URL/SSRF input guard tests.
- [ ] Execute unit tests, lint and TypeScript checks.
- [ ] Add integration tests for redirects, mixed DNS answers, DNS rebinding resistance and internal-link failures.
- [ ] Review IP range coverage and transport implementation before accepting security.

### WI-2 — Persistence and scan APIs
- [x] Add Drizzle schema and additive SQL migration.
- [x] Add owner-only prospect scan API with same-origin validation and persistent per-owner throttling.
- [x] Persist scan snapshots, page evidence and failed scan records.
- [x] Add owner dashboard scan history and prospect list.
- [ ] Add membership-scoped merchant scan API and merchant workspace integration.
- [ ] Add repeat-scan comparisons and before/after history.
- [ ] Verify migration on a dedicated development database.

### WI-3 — Website Intelligence UI
- [x] Add initial owner prospect scanner and findings view.
- [x] Add initial prospect list and scan history.
- [ ] Add full prospect status pipeline and outreach activity tracking.
- [ ] Add competitor management and comparable audit screens.
- [ ] Add recommendations mapped to services and evidence.
- [ ] Complete responsive visual and accessibility QA.

### WI-4 — Integrations and reporting
- [ ] Add optional PageSpeed Insights integration; keep credentials server-side and show unavailable when not configured.
- [ ] Add Google Search Console OAuth only after explicit account authorisation and secure token storage.
- [ ] Display verified Search Console metrics separately from crawl estimates.
- [ ] Add evidence-grounded personalised proposals using the configured AI provider.
- [ ] Add branded PDF report generation and scan-to-scan score tracking.

### WI-5 — QA and controlled integration
- [ ] Run lint, typecheck, build and targeted tests with recorded evidence.
- [ ] Verify SSRF protections, tenant isolation, owner-only prospect access and rate limits.
- [ ] Verify no regressions in profile audits, authentication, onboarding and content studio.
- [ ] Reconcile changes made to the active milestone branch after branch creation.
- [ ] Integrate only after both workstreams are reviewed and explicit approval is received.

## Acceptance rules

- No feature is complete without test evidence.
- Store scan version and evidence so scores can be reproduced.
- Distinguish profile completeness, crawl-based checks, PageSpeed lab/field metrics and verified Search Console data.
- Never fabricate Google rankings, traffic, impressions, clicks, conversions or competitor performance.
- Never contact a prospect automatically.
- No preview or production deployment without explicit approval.

## Execution log

- 2026-12-12: Created isolated branch from \`feat/elevate-milestones-3-5\`.
- 2026-12-12: Added initial scanner, owner scan API, owner dashboard, additive database migration and URL safety tests.
- The GitHub Actions workflow-run lookup returned no runs for the inspected branch commit. The latest inspected commit status reported a Vercel \`build-rate-limit\` failure. No Vercel deployment command was invoked; successful preview or production deployment is not evidenced by the available status result.
- Lint, typecheck, build, browser tests, migration execution and live website scans remain unverified. Do not mark this workstream accepted until those checks are run and recorded.
