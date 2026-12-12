# Prospect Acquisition Pipeline Acceptance

## Data and ownership
- Prospects are stored separately from registered merchant businesses.
- Every prospect is scoped to its creating owner.
- Audit snapshots remain immutable in `website_audits` and are linked through `prospect_audits`.
- Prospect activities are append-only except that a follow-up's completion timestamp may be updated.
- Proposed services and owner-entered prices are stored per prospect.

## Pipeline
The supported stages are New Lead, Researching, Audit Completed, Report Sent, Contacted, Meeting Scheduled, Proposal Sent, Negotiation, Converted, Not Interested and Lost.
- Prospect search, stage filtering, follow-up filtering and sorting are available.
- Stage changes create timeline activity records.
- Detailed latest-versus-previous audit findings compare new, resolved and persistent findings from saved evidence.

## Immutable report history
- `prospect_reports` stores owner-scoped versioned snapshots.
- Each snapshot captures prospect details, the latest linked audit and proposed services at generation time.
- A database trigger rejects updates to saved report rows; create a new version for changed content.
- The report history page lists saved versions and the saved-report page renders the captured snapshot.
- Browser Print / Save as PDF uses the browser print dialog. The application does not claim server-generated PDF storage or delivery.
- Report API reads and creates are owner-scoped; mutating requests require same-origin checks and rate limiting.

## Merchant conversion
- Conversion requires explicit owner confirmation and is performed in a database transaction.
- A matching existing business website domain is reused; otherwise a draft business record is created.
- Only a matching already-registered user with active status and verified email may be associated, and only when membership rules allow it.
- A conversion activity is recorded and the prospect retains its history.
- Conversion does not create a merchant login, verify email, activate a subscription, or record payment.
- Lost, not-interested and already-converted prospects cannot be converted again.

## Owner analytics
- The owner analytics page includes date-range controls for 7, 30 and 90 days, this year, all time and custom dates.
- Website tracking queries are scoped through the authenticated owner's tracking sites.
- Prospect acquisition metrics include counts by stage, lead source and industry, conversion count/rate, estimated active pipeline value, proposed service value and follow-up counts.
- Website Intelligence and report history counts are shown separately from private website tracking metrics.
- Estimated pipeline value is not represented as actual revenue.
- Tracking analytics are consent-based and use pseudonymous visitor/session identifiers.

## Security
- Owner APIs require the configured owner identity.
- Mutating requests require same-origin checks.
- Report and conversion mutations are rate-limited.
- Input payloads are validated with Zod.
- Audit associations verify both prospect and audit ownership.
- Report reads are owner-scoped and immutable at the database update layer.
- Conversion checks prospect ownership, existing domain matches and verified merchant identity before creating a membership.
- Website scanner SSRF protections remain part of the existing security test suite.

## Migrations
- `0007_prospect_pipeline.sql` adds the prospect pipeline.
- `0008_website_performance.sql` adds persisted PageSpeed audit snapshots.
- `0009_prospect_report_history.sql` adds immutable prospect report history and its update-prevention trigger.
- `0010_competitor_intelligence.sql` adds competitor intelligence snapshots.
- Migrations have not been applied to production. Run them only in an approved safe/test environment before release.

## Verification status and remaining boundaries
- Pure workflow tests cover report snapshot deep-copy behaviour, conversion eligibility and business-domain matching.
- The pure workflow test file is included in the quality workflow.
- Browser smoke tests include signed-out access checks for the prospect workspace, report history and conversion APIs.
- Full authenticated API/database integration tests and authenticated owner browser journeys still require a configured test database and test owner account.
- The latest quality and browser smoke workflows for commit `38503e51faca85bc56608b68c3a6f6518e361e7c` completed successfully. These runs do not constitute authenticated API/database acceptance.
- A Neon isolated branch named `elevate-m35-auth-acceptance-test` was created from `milestone-1-dev`. The branch has the core application tables plus prospect, saved-report and competitor-intelligence tables prepared for isolated testing.
- The isolated branch currently has zero owner accounts and zero prospect/report test records. Authenticated tests have therefore not yet been executed.
- The isolated test schema was prepared with SQL on the test branch; the repository's complete migration history has not yet been replayed and verified there. Do not treat manual schema preparation as migration acceptance.
- The development branch `milestone-1-dev` was observed to contain `website_performance_audits` but not the prospect/report/competitor tables when inspected. No migrations were applied to that branch during this acceptance preparation.
- Detailed audit comparison currently compares stored findings; it does not claim changes in private traffic, search rankings, revenue, Search Console data or Core Web Vitals.
- Historical reports use browser print / Save as PDF; no stored PDF file delivery is implemented.

## Acceptance decision
**NOT YET ACCEPTANCE PASSED.**

The current CI checks pass, but authenticated API/database integration tests, authenticated owner browser journeys, and full migration replay/verification on the isolated acceptance branch remain outstanding. Milestones 3–5 must not be declared fully accepted until these checks have been completed and their results recorded.
