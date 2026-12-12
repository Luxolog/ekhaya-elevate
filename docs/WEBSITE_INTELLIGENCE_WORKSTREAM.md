# Website Intelligence & SEO Audit Engine — Parallel Workstream

## Isolation and baseline

- Repository: `Luxolog/ekhaya-elevate`
- Integration baseline: `feat/elevate-milestones-3-5`
- Isolated branch: `feat/website-intelligence-audit-engine`
- This branch was created from the active milestone branch. It must not be merged until the active milestone and this workstream have both been reviewed.
- No Vercel preview, production deployment, DNS change, production database migration, or production secret change is authorised.

## Verified architecture

- Next.js App Router 15 and TypeScript.
- Neon PostgreSQL with Drizzle ORM; there is no Supabase configuration in this repository.
- Existing merchant identity: `users`, `auth_sessions`, `business_memberships`.
- Existing business/profile data: `businesses`, `business_profiles`.
- Existing profile-readiness audit: `visibility_audits` with `score_type = ekhaya_completeness`, plus `audit_recommendations`.
- Existing `external_connections` supports provider connections and encrypted credentials.
- Existing `activity_logs` records business activity.
- Existing owner guard: `requireOwner()`.
- Existing merchant workspace: `/businesses/[businessId]/workspace/`.
- Existing profile audit is based on saved business-profile inputs. It does not crawl or verify a public website. Website crawl scores must use a distinct score type and evidence schema, and must never be conflated with profile completeness.

## Integration design

1. Extend the existing visibility workspace with a separate Website Intelligence section; do not replace the existing profile-readiness audit.
2. Merchant scans must be authorised through `business_memberships` and scoped to the selected business.
3. Prospect discovery/scanning and prospect management are owner-only, using `requireOwner()`. Public prospects must not be inserted into merchant business records before conversion.
4. Reuse existing business records and membership creation when an owner explicitly converts a prospect. Preserve the source prospect and audit history.
5. Reuse existing AI drafting only for proposal text when configured; every generated recommendation must cite scan evidence. Do not make external changes or contact prospects automatically.
6. Store scan results as structured, timestamped snapshots so repeat scans can be compared without rewriting history.

## Initial data model proposal

Additive Drizzle tables and SQL migration only:

- `website_prospects`: owner-managed prospect URL, business/contact details, status, notes, and timestamps.
- `website_scans`: optional business/prospect association, normalized URL, scan status, score, summary, structured evidence, scanner version, timestamps and failure code.
- `website_scan_pages`: bounded page-level crawl results and extracted SEO/performance facts.
- `website_competitors`: competitor URLs associated with a merchant business or owner-managed prospect.

Use foreign keys, indexes, unique constraints where appropriate, and tenant checks in every server action/route. Avoid duplicating merchant identity or subscription data.

## Scanner safety requirements

- Accept only public HTTP/HTTPS URLs.
- Reject credentials in URLs, localhost, private, loopback, link-local, multicast, reserved and metadata-service destinations.
- Resolve and validate every hostname and every redirect destination.
- Use manual redirect handling with a strict redirect limit; never follow redirects automatically.
- Apply hard timeouts, response-size limits, page-count limits, per-host rate limits and content-type checks.
- Do not execute page JavaScript or download arbitrary assets.
- Do not fetch non-HTTP protocols, forms, or user-supplied internal resources.
- The implementation must pin validated DNS resolution at connection time or use an equivalent vetted SSRF-safe fetch mechanism. A DNS pre-check followed by an ordinary fetch is not sufficient against DNS rebinding.
- Keep PageSpeed and Search Console integrations server-side. Search Console metrics are available only after explicit OAuth authorisation; crawl-based signals must be labelled estimates, not Google rankings or traffic.

## Delivery slices

### WI-0 — Baseline and isolation
- [x] Verify repository, active branch, stack, existing audit model and owner/merchant boundaries.
- [x] Create isolated workstream branch from the active milestone branch.
- [x] Record this integration and safety plan.
- [x] Inspect existing owner, merchant, database and CI conventions before implementation.

### WI-1 — Safe scan foundation
- Add URL normalization and SSRF-safe transport with pinned DNS.
- Add bounded HTML retrieval and extraction for title, description, headings, canonical, robots directives, sitemap, links, image alt attributes and schema.
- Add deterministic evidence-based scoring and severity rules.
- Add unit tests for URL/IP/redirect protections and HTML extraction.

### WI-2 — Persistence and scan APIs
- Add Drizzle schema and additive SQL migration.
- Add owner-only prospect scan endpoints and membership-scoped merchant scan endpoints.
- Persist immutable scan snapshots and failures.
- Add scan history and repeat-scan comparisons.

### WI-3 — Website Intelligence UI
- Add merchant Website Intelligence view.
- Add owner prospect scanner and pipeline.
- Add issue breakdown, recommendations, scan history and competitor comparisons.
- Keep all views responsive and consistent with the existing design system.

### WI-4 — Integrations and reporting
- Add PageSpeed Insights integration when a key is configured; otherwise clearly show unavailable.
- Add Google Search Console OAuth only with explicit owner/merchant authorisation and secure token storage.
- Add evidence-grounded proposal generation using the configured AI provider.
- Add branded PDF report generation with a tested server-side implementation.

### WI-5 — QA and controlled integration
- Run lint, typecheck, build and targeted tests.
- Verify SSRF protections, tenant isolation, owner-only prospect access and scan limits.
- Verify no regressions in existing visibility audits, authentication, onboarding or content studio.
- Reconcile changes made to the active milestone branch after this branch was created.
- Merge only after both workstreams are reviewed and user approval is obtained.

## Acceptance rules

- No feature is marked complete without test evidence.
- A scan score must be reproducible from stored evidence and a documented scoring version.
- Distinguish profile completeness, crawl-based SEO/technical checks, PageSpeed field/lab data and Search Console verified data.
- Never fabricate ranking, traffic, impressions, conversions or competitor performance.
- No automated outreach.
- No production deployment or preview deployment without explicit user approval.
\n\n## Execution log\n\n- 2026-12-12: Created isolated branch from `feat/elevate-milestones-3-5`; added scanner service, owner scan API, owner dashboard, additive migration, and URL security tests.\n- Automated execution evidence is not yet available: the GitHub Actions workflow-run lookup returned no runs for the branch commit. The commit status currently reports a Vercel `build-rate-limit` failure; no Vercel deployment was invoked by the implementation work. Treat lint, typecheck, build, browser tests and live scan tests as pending until verified.\n- The initial crawler is deliberately limited to five pages and checks basic HTML/robots/sitemap signals. It does not yet measure mobile rendering, Core Web Vitals, Google Search Console data, Google rankings, real search traffic, PDF reports, competitor comparisons, or proposal generation.\n