# Ekhaya Elevate — Master Release Acceptance

This document reconciles the release workstreams in the owner execution brief with the repository's existing milestone acceptance documents. It is the release-level index; the detailed acceptance criteria remain in the linked workstream documents.

## Scope and terminology

The release brief uses WI-1 through WI-6 as functional workstreams:

| Release workstream | Scope | Existing repository evidence |
|---|---|---|
| WI-1 | Public website health and SEO evidence | `docs/WEBSITE_INTELLIGENCE_ACCEPTANCE.md` |
| WI-2 | PageSpeed / Lighthouse performance intelligence | `docs/WEBSITE_INTELLIGENCE_ACCEPTANCE.md` |
| WI-3 | Immutable client audit reports | `docs/WEBSITE_INTELLIGENCE_ACCEPTANCE.md`, `docs/PROSPECT_PIPELINE_ACCEPTANCE.md` |
| WI-4 | Public competitor comparison | `docs/WEBSITE_INTELLIGENCE_ACCEPTANCE.md` |
| WI-5 | Prospect acquisition and sales pipeline | `docs/PROSPECT_PIPELINE_ACCEPTANCE.md` |
| WI-6 | Owner reporting, conversion and consent-based visitor analytics | `docs/PROSPECT_PIPELINE_ACCEPTANCE.md`, `docs/MILESTONE_3_5_ACCEPTANCE.md` |

The repository's Milestone 3–5 numbering is a separate historical delivery sequence:
- Milestone 3: website tracking foundation.
- Milestone 4: merchant and owner analytics.
- Milestone 5: prospect acquisition.

Do not rename or duplicate existing features to make these numbering systems appear identical. Use the WI labels for release workstream reporting and retain the repository milestone names in their own acceptance records.

## Product truth and data boundaries

- Public website audits are observations of publicly accessible website responses; they are not private visitor analytics.
- Lighthouse results are lab measurements; CrUX field metrics are shown only when actually returned by the provider.
- Visitor analytics require authorised tracker installation and explicit visitor consent.
- Prospect pipeline estimates and proposed service values are not revenue.
- Search Console metrics require an authorised, verified property connection.
- Missing measurements must remain unavailable, not estimated or fabricated.

## Current implementation checkpoint

Repository: `Luxolog/ekhaya-elevate`  
Working branch: `feat/elevate-milestones-3-5`  
Release gate: no preview or production deployment, no DNS changes, and no production database changes without separate explicit approval.

### Tracking pause/resume increment

- Added owner/merchant-authorised PATCH endpoint at `/api/tracking/sites/[id]`.
- Supports only `active` and `paused` states.
- Requires authentication, same-origin validation, UUID validation and rate limiting.
- Site owner, platform owner or a member of the linked business may change status.
- Tracking manager now exposes Pause tracking / Resume tracking controls.
- Collector already rejects events when a tracking site is not active.
- Added a browser acceptance assertion that signed-out users cannot change tracking status.

This increment is implemented in source. Its automated workflow results and authenticated database behaviour remain pending verification; do not mark the tracking milestone accepted yet.

## Database acceptance environment

A clean isolated branch was created from the development branch for migration replay and authenticated acceptance:

- Neon project: `polished-sky-43270479`
- Branch: `elevate-m35-acceptance-clean`
- Branch ID: `br-little-sky-bhavf9as`
- Parent: `milestone-1-dev` (`br-soft-wind-bhdckhmu`)

The older branch `elevate-m35-auth-acceptance-test` contains manually prepared prospect/report/competitor tables, but its Drizzle ledger records only seven migrations and it has no owner test account. It is not sufficient evidence of a clean migration replay.

The clean acceptance branch currently inherits the development schema and migration ledger. Pending migration work must be applied and recorded in order, with schema and ledger verification after each step. Do not use the production/default branch.

## Release acceptance status

No release workstream is accepted solely because its code exists or CI builds.

- WI-1: implementation present; authenticated runtime acceptance still required.
- WI-2: implementation present; provider-backed mobile/desktop runtime acceptance still required.
- WI-3: implementation present; authenticated generation, history and print acceptance still required.
- WI-4: implementation present; migration and authenticated comparison/persistence acceptance still required.
- WI-5: prospect pipeline implementation present; authenticated create/update/follow-up/conversion acceptance still required.
- WI-6: tracking and owner analytics implementation present; tracking pause/resume, consent, tenant isolation and real event reporting acceptance still required.

## Required release sequence

1. Replay and verify the missing development migrations on the clean isolated acceptance branch.
2. Configure a dedicated test owner using secret-store credentials only.
3. Run authenticated owner and merchant browser/API acceptance.
4. Verify tracker consent, pause/resume, origin validation, data minimisation and merchant isolation.
5. Verify website audit, performance, competitor comparison, report history and prospect conversion workflows.
6. Re-run all quality and browser workflows against the exact latest branch HEAD.
7. Record every passed, failed, skipped and unverified acceptance item.
8. Prepare a single release candidate and wait for separate deployment approval.

## Deployment boundary

No Vercel preview or production deployment, DNS modification, production environment change or production database migration is authorised by this document.
