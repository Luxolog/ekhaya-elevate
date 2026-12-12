# Prospect Acquisition Pipeline Acceptance

## Data and ownership
- Prospects are stored separately from registered merchant businesses.
- Every prospect is scoped to its creating owner.
- Audit snapshots remain immutable in `website_audits` and are linked through `prospect_audits`.
- Prospect activities are append-only except that a follow-up's completion timestamp may be updated.
- Proposed services and owner-entered prices are stored per prospect.

## Pipeline
The supported stages are New Lead, Researching, Audit Completed, Report Sent, Contacted, Meeting Scheduled, Proposal Sent, Negotiation, Converted, Not Interested and Lost.

Stage changes create timeline activity records.

## Evidence reports
- Reports read the latest linked saved audit snapshot.
- Reports include page-level evidence and saved findings.
- Print / Save as PDF uses the browser print dialog; no third-party PDF service is required.
- Private traffic, search rankings, Search Console, revenue, conversion rates and Core Web Vitals are not claimed by the public scanner.

## Security
- Owner APIs require the configured owner identity.
- Mutating requests require same-origin checks.
- Input payloads are validated with Zod.
- Audit associations verify both prospect and audit ownership.
- The migration is numbered 0007 and must not be run against production until separately approved.

## Current implementation boundaries
- Prospect conversion is tracked as a pipeline stage; automatic creation of a merchant account is not performed.
- Report generation is an owner-accessible print view, not a stored outbound PDF delivery.
- Historical audit snapshots are retained and score changes are displayed; detailed metric-by-metric diffs remain to be completed.
- Browser tests and CI results must be checked against the latest branch commit before milestone sign-off.
