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

## WI-4 — Search and competitor intelligence
- Owner selects an existing prospect and compares its public website with one to three manually supplied competitor websites.
- Apply the same bounded public website scanner and safety controls to each site.
- Persist an owner-scoped, dated comparison snapshot with each site's score, HTTP status, pages inspected and observed findings.
- Show unavailable competitor scans as unavailable; do not silently discard or fabricate results.
- Search Console data is excluded unless the site owner separately authorizes a verified connection and grants the relevant scopes.
- Never invent search impressions, clicks, ranking positions, competitor traffic, revenue or conversion rates.

## WI-5 — Prospect acquisition
- Owner can record a prospect name, public website and pipeline status, associate an audit and capture proposed services, notes and next action.
- Keep prospect records owner-only unless a deliberate merchant handoff is implemented.

## WI-6 — Reports and conversion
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


## WI-2 — Performance Intelligence
- Provider: Google PageSpeed Insights API v5, using Lighthouse.
- Each saved WI-1 audit can receive separate mobile and desktop performance snapshots.
- Persisted snapshots are owner-scoped and linked to the originating website audit.
- Lab evidence includes Lighthouse performance score, FCP, LCP, CLS, TBT and Speed Index where returned.
- Field LCP, CLS and INP are displayed only when Google returns CrUX field data; page-level and origin-level samples are identified separately. Missing field data remains unavailable and is never estimated from Lighthouse lab metrics.
- Recommendations are drawn from Lighthouse audits that expose potential time or byte savings.
- Performance scans are limited to 3 per owner per hour. Each mobile/desktop request has a 90-second timeout.
- Optional API key environment variable: `GOOGLE_PAGESPEED_API_KEY`. The API documentation permits requests without a key but recommends a key for frequent automated use. No key is required to compile or deploy this feature.
- Google currently documents PSI field data as CrUX data and has announced that real-world CrUX data in the PSI API is planned for discontinuation; if/when removed, a direct CrUX API integration will be needed for field metrics. Lab results remain separately labelled. See Google's [PageSpeed API getting started guide](https://developers.google.com/speed/docs/insights/v5/get-started/) and [PSI methodology](https://developers.google.com/speed/docs/insights/v5/about).
- No paid third-party provider was added. No production deployment was performed.


## WI-3 — Client-ready reports
- Generate an immutable, versioned report from the latest audit linked to the prospect, the latest saved performance snapshot for that exact audit (when available), prospect details and proposed services.
- Show mobile and desktop Lighthouse evidence separately; display field LCP, CLS and INP only when stored provider data exists.
- Keep audit observations, lab measurements, field measurements and unavailable data clearly distinguished.
- Reports are owner-authenticated and can be printed or saved as PDF from the browser. They are not public share links and must not expose prospect data to unauthenticated visitors.
- Generating a new report creates a new version; older report snapshots remain unchanged.
- Automated tests verify that report snapshots deep-copy performance, audit, prospect and service evidence.
- No live traffic, revenue, ranking or conversion claims are added without authorized data sources.


## WI-4 — Public competitor comparison implementation
- Owner-only workspace at `/owner/competitor-intelligence/`, linked from the owner dashboard and Website Intelligence workspace.
- Select an existing prospect and enter one to three competitor URLs. The prospect must have a public website URL.
- Each comparison scans the prospect and competitors independently using the same WI-1 public website scanner, with up to five same-origin pages per site.
- Competitor results are persisted as immutable, owner-scoped snapshots in `competitor_intelligence_reports`; history can be reopened.
- Two comparison runs per owner per day; up to three competitors per run.
- Competitor failures are retained as unavailable outcomes with an error explanation; a partial comparison remains useful and explicitly labelled.
- Scores are Ekhaya rule-based public website health scores, not search rankings or market performance metrics.
- Search Console OAuth/verified site-owner connection is not implemented in this milestone; no Search Console metrics are displayed.
- Migration `0010_competitor_intelligence` is registered in the Drizzle journal. It still requires development-database application and verification before the feature is considered runtime-ready.
