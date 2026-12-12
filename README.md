# Ekhaya Elevate

**Make Your Brand Impossible to Ignore.**

Ekhaya Elevate is an AI-first business discoverability and marketing workspace for South African businesses. It helps businesses improve their online presence whether or not they have a Google Business Profile.

## Stack

- Next.js App Router + TypeScript
- Neon PostgreSQL
- Drizzle ORM
- Neon serverless SQL driver

## Commercial model

- 14-day free trial
- R199 once-off activation fee when converting
- R99 monthly subscription, billed on the 1st
- 5-day grace period; accounts remain active through the 5th and suspend on the 6th if unpaid

## Local development

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to the dedicated Ekhaya Elevate Neon connection string.
3. Install dependencies with `npm install`.
4. Run `npm run db:migrate` to apply the checked-in SQL migrations.
5. Start with `npm run dev`.

Never commit `.env.local` or production credentials. Use the direct Neon connection for migrations. The app's runtime connection is configured separately so it can be moved to a pooled endpoint when available.

## Milestone 1 development status

The coordinated development branch `feat/elevate-milestones-3-5` contains the integrated merchant identity and membership foundation, registration, email verification, login, logout, password recovery, onboarding, business profile editing and a protected owner view. CI has passed lint, type-check and production build. The dedicated Neon development branch has the identity schema; browser-based authentication and live email delivery still require end-to-end verification. No preview or production deployment is authorised by this repository setup.

## Required local environment

Set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the dedicated Neon `milestone-1-dev` branch. Set `NEXT_PUBLIC_APP_URL=https://ekhayatech.co.za` so verification and reset links use the main domain with the `/elevate` application path. Use the existing Ekhaya mailbox settings: `SMTP_HOST=mail.ekhayatech.co.za`, `SMTP_PORT=465`, `SMTP_USER=hello@ekhayatech.co.za`, and `SMTP_FROM=Ekhaya Technologies <hello@ekhayatech.co.za>`. SMTP uses SSL/TLS on port 465. Set `SMTP_PASSWORD` to the existing mailbox password through the development environment's secret manager; do not commit it or paste it into chat. Set `OWNER_EMAIL` before enabling owner administration. Never commit `.env.local`.

## Owner access setup

Owner access is deliberately restricted to the configured Ekhaya owner mailbox:

1. Set `OWNER_EMAIL` to the exact mailbox that should administer Elevate in the development environment.
2. Register using that mailbox.
3. Verify the email using the link delivered to that mailbox. The verification flow grants the owner flag only when the verified, normalized email exactly matches `OWNER_EMAIL`.
4. Sign in and open `/elevate/owner/` (the merchant dashboard also displays the owner link).

Do not grant owner access based on a name, a form field or an unverified email. The owner dashboard is read-only at this stage.

## Authentication protections

- Passwords are hashed with bcrypt.
- Session, verification and reset tokens are random opaque values; only SHA-256 hashes are stored.
- Verification and reset tokens expire and are consumed once.
- Persistent rate limits are stored in PostgreSQL so throttling is shared across serverless instances.
- State-changing browser endpoints validate the exact request origin.
- Sessions use HTTP-only, SameSite=Lax cookies scoped to `/elevate/`.


## Ekhaya email sender

Elevate uses the existing Ekhaya Technologies sender identity: `Ekhaya Technologies <hello@ekhayatech.co.za>`. Configure the SMTP host, port, username and password for the already-established Ekhaya email service in the development environment. Do not create a separate mailbox for Elevate. The sender address must be authorised by that mail service.

## AI content drafting

The content studio uses a server-side OpenAI-compatible chat-completions endpoint. Configure `AI_API_URL`, `AI_API_KEY` and `AI_MODEL` in the development environment secret store. The endpoint must use HTTPS. Never expose the key to the browser or commit it. If these settings are absent, the content studio remains visible but draft generation is disabled. Generated content is saved as a draft; approval does not publish it to any external platform.
