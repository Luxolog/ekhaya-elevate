# Ekhaya Elevate — Milestones 3–5 Acceptance

## Milestone 3: Website tracking foundation

- [ ] A merchant can register a tracking site against a business they are a member of.
- [ ] The owner can register a prospect site without attaching it to a merchant business.
- [ ] Tracking keys are random, unique public identifiers and are never treated as authentication secrets.
- [ ] The browser script sends page views only after explicit analytics consent.
- [ ] Consent can be granted and revoked through `window.EkhayaAnalyticsConsent`.
- [ ] The collector accepts events only from the registered site origin.
- [ ] The collector validates the page URL against the registered site origin.
- [ ] Raw IP addresses and raw user-agent strings are not stored.
- [ ] Visitor and session identifiers are stored as site-scoped SHA-256 hashes.
- [ ] URL query strings are not stored; UTM source, medium and campaign are stored in separate bounded fields.
- [ ] Requests are rate-limited and oversized/invalid events are rejected.
- [ ] The site owner can pause tracking; paused sites reject new events.

## Milestone 4: Merchant and owner analytics

- [ ] Merchants see only analytics for tracking sites attached to businesses where they hold membership.
- [ ] Owner analytics aggregate all merchant and prospect tracking sites.
- [ ] Dashboards show page views, unique pseudonymous browsers, sessions, top pages, referral hosts and daily activity.
- [ ] Date ranges are explicit and consistent.
- [ ] Empty data is shown as zero/no data, never as estimated traffic.
- [ ] Owner-only routes and APIs enforce the verified owner identity.
- [ ] Reports clearly identify the measured period and whether the site has an installed tracker.

## Milestone 5: Prospect acquisition workflow

- [ ] The owner can add a prospect website with its name and domain.
- [ ] The prospect record can generate an installation snippet.
- [ ] Installation is offered only where the owner has permission to add the tracker.
- [ ] Real visitor analytics are not claimed until the site owner installs the script and visitors grant consent.
- [ ] A shareable prospect report can show verified measurements, findings, and recommended next actions.
- [ ] Any public-site assessment is clearly separated from measured visitor analytics.
- [ ] No synthetic/sample data is presented as actual website traffic.

## Current implementation notes

The first tracking schema, collector endpoint, browser script, tracking-site management UI and initial owner/merchant analytics views are implemented on the development branch. They have not yet been run through a full application build or live browser/database acceptance. The current UI supports site creation and installation snippet display; pausing sites, a public-site audit, and shareable prospect reports remain to be implemented and tested.

## Release boundary

All work remains on `feat/elevate-milestones-3-5` and the dedicated Neon development branch. No Vercel preview or production deployment, DNS change, or production database change is authorised by this checklist.
