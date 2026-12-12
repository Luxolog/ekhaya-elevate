# Ekhaya Elevate — Website Intelligence acceptance

## Workstream intent
Website Intelligence is an integrated public-site assessment and prospecting capability. It reuses Ekhaya Elevate authentication, owner access, business records, visual system and persistence. It does not duplicate consent-based visitor analytics.

## WI-1 — Public website health and SEO evidence
- Accept a public HTTP/HTTPS website URL and scan the homepage plus up to four same-origin HTML pages (maximum five pages total).
- Strip URL fragments, deduplicate candidate URLs, skip non-HTML pages and reject cross-origin navigation or redirects during secondary-page scans.
- Persist per-page observed title, description, heading counts, image/alt counts, link counts, URL and HTTP status in the audit snapshot.
- Check HTTP response, HTTPS, title, meta description, canonical, robots meta, viewport, H1/H2, image alt attributes, internal/external links, Open Graph, JSON-LD, robots.txt, sitemap.xml and selected security headers.
- Store the result with timestamp, score, evidence and findings for history.
- Findings must be evidence-based and show their observed values.
- Scans must use strict time, response-size and redirect limits.
- Reject local/private/reserved IP destinations, validate every redirect and pin DNS resolution to a verified public address for each request.
- Do not follow arbitrary form actions, scripts, links or authenticated areas.

## WI-2 — Performance intelligence
- Integrate PageSpeed Insights / Lighthouse data only after provider availability and any costs/quotas are explicitly approved.
- Show mobile and desktop metrics separately, with source and measurement timestamp.
- Do not label server response time as Core Web Vitals.

## WI-3 — Search and competitor intelligence
- Search Console data is available only after the site owner authorizes the connection and grants the relevant scopes.
- Competitor comparisons use public evidence and clearly identify the comparison date and limits.
- Never invent search impressions, clicks, ranking positions or competitor traffic.

## WI-4 — Prospect acquisition
- Owner can record a prospect name, public website and pipeline status, associate an audit and capture proposed services, notes and next action.
- Keep prospect records owner-only unless a deliberate merchant handoff is implemented.

## WI-5 — Reports and conversion
- Generate branded reports from persisted audit evidence and authorized metrics.
- Preserve historical snapshots; subsequent scans create new records.
- Reports distinguish measured, observed, unavailable and inferred data.
- Provide an actionable proposal/next-step path without claiming a prospect is a customer before conversion.

## Release acceptance
- Unit/integration coverage for URL validation, private-address rejection, redirect revalidation, limits, scan findings and persistence.
- Verify owner authorization, tenant boundaries and graceful upstream failures.
- Verify that unauthorized Search Console or analytics data is never displayed.
- Verify report values match stored evidence and prior milestones regressions remain green.
- No paid API is enabled without explicit cost approval.


## WI-1 scoring and interpretation
The Ekhaya website health score starts at 100 and applies a fixed deduction per recorded finding: high severity = 12 points, medium = 6 points, low = 2 points. The score is floored at 0. This is an Ekhaya rule-based assessment, not a Google ranking, Lighthouse score, Core Web Vitals result or industry certification. Findings are generated from the public HTML and response headers observed during the scan.

The response-duration field represents total audit execution time, including the bounded same-origin page sample and robots/sitemap checks. It is not a pure homepage server timing measurement and must not be represented as Core Web Vitals or a standalone performance benchmark.

An image with an explicitly present empty `alt=""` attribute is treated as intentionally decorative and is not counted as missing alternative text. Only images without an `alt` attribute are counted.

## WI-1 development verification record
- Development database: `website_audits` table and its owner/business indexes, foreign keys and score constraint were inspected on the development branch.
- Migration ledger: entry 6 is present and its recorded hash matches the WI-1 migration hash previously recorded for this migration.
- Production database and Vercel deployments: not accessed or changed.
- Owner end-to-end browser workflow: requires an authenticated development runtime; do not mark this as tested solely from CI build or unit tests.
