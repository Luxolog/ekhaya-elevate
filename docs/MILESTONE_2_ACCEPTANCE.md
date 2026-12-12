# Milestone 2 — Acceptance and Release Gate

This checklist is the acceptance record for Ekhaya Elevate Milestone 2. A successful lint, TypeScript check, and production build are necessary but do not constitute end-to-end acceptance.

## Environment boundary

- [ ] Use only the dedicated Neon development branch.
- [ ] Use development-only AI and SMTP secrets configured in the secret manager.
- [ ] Use existing Ekhaya mail infrastructure; do not create another mailbox.
- [ ] Use dedicated test merchant accounts and the configured owner account.
- [ ] Do not use production credentials, production data, DNS changes, Vercel previews, or deployments as part of this test pass.

## Configuration prerequisites

- [ ] `DATABASE_URL` and `DATABASE_URL_UNPOOLED` point to the dedicated development database.
- [ ] `OWNER_EMAIL` is set to the authorised existing Ekhaya owner mailbox.
- [ ] `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_FROM`, and `SMTP_PASSWORD` are configured for the existing Ekhaya mailbox. Use SSL/TLS on port 465 where that is the mailbox configuration.
- [ ] `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL` are configured in the server-side development secret store. The endpoint must use HTTPS.
- [ ] No secret is pasted into chat, committed, exposed to browser code, or added to a public build variable.

## Functional acceptance tests

### Identity and onboarding
- [ ] Register a new merchant with a unique email address.
- [ ] Confirm verification email is delivered to the intended mailbox.
- [ ] Confirm verification link expires and is single-use.
- [ ] Confirm unverified accounts cannot access protected merchant functions.
- [ ] Complete onboarding and confirm the business and profile records persist.
- [ ] Edit the business profile and confirm saved values reload correctly.
- [ ] Verify owner privileges are granted only after verified email matches `OWNER_EMAIL`.

### Tenant isolation
- [ ] Create two independent merchant accounts and businesses.
- [ ] Confirm Merchant A cannot read or modify Merchant B's profile, audits, recommendations, content, subscription, or activity by changing IDs in requests.
- [ ] Confirm Merchant B cannot read or modify Merchant A's records.
- [ ] Confirm unauthenticated requests cannot access merchant or owner data.

### Visibility audits and recommendations
- [ ] Run an audit and confirm the score, summary, evidence, and timestamp persist.
- [ ] Run a second audit and confirm score and signal changes compare against the prior audit.
- [ ] Confirm recommendations persist against the correct business and audit.
- [ ] Change a recommendation status and confirm its previous and new status are recorded in history.
- [ ] Confirm audit results are based on saved profile inputs and are not represented as a live external website crawl.

### AI content studio
- [ ] Generate a draft through the configured HTTPS AI provider.
- [ ] Confirm provider errors are handled without exposing credentials or sensitive provider responses.
- [ ] Save, edit, and reload a draft.
- [ ] Approve and reject drafts and confirm status/timestamps persist.
- [ ] Confirm approval does not publish content to an external platform.

### Subscription access
- [ ] Confirm an in-date trial grants access.
- [ ] Confirm an expired trial is restricted and moved to suspended.
- [ ] Confirm a past-due subscription remains accessible only through the configured grace day.
- [ ] Confirm a past-due subscription is suspended after the grace day.
- [ ] Confirm no access check marks an invoice paid or changes payment status.
- [ ] Confirm a missing subscription is denied access.

### Owner and responsive experience
- [ ] Sign in using the verified owner mailbox and confirm the owner view loads.
- [ ] Confirm owner merchant inspection is read-only and does not expose secrets.
- [ ] Confirm non-owner users cannot access owner routes or data.
- [ ] Complete the core merchant and owner journeys on a mobile viewport.
- [ ] Complete the same journeys on a desktop viewport.

## Separate implementation dependency: logo file upload

The current milestone stores and displays a validated logo URL. It does not upload files or provide managed object storage. Do not represent URL support as file-upload support. File upload can be accepted only after an approved storage provider/bucket, private write credentials, public or signed read strategy, file type/size validation, and delete/replace behaviour are configured and tested in development.

## Separate implementation dependency: payments

Subscription access rules exist, but a verified payment-provider webhook/callback flow is not accepted by this checklist. Do not activate paid subscriptions manually based on an unverified browser return URL. Payment integration must verify provider signatures, amount, currency, merchant/subscription mapping, idempotency, and event replay before updating payment or subscription state.

## CI and release evidence

- [ ] Latest branch commit passes lint.
- [ ] Latest branch commit passes TypeScript type-check.
- [ ] Latest branch commit passes production build.
- [ ] Browser acceptance results above are recorded with test account identifiers that are not secrets.
- [ ] Development migration status is verified.
- [ ] No production environment or deployment was changed during acceptance.

## Acceptance decision

Milestone 2 remains **NOT ACCEPTED** until all applicable functional tests pass and the logo-upload and payment dependencies are either implemented and tested or explicitly excluded from the agreed launch scope. Keep Milestones 3–5 on the same development branch; do not merge or deploy until the coordinated release is approved.
