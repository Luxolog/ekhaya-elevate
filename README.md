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

The `milestone-1-foundation` branch contains the initial merchant identity and membership schema, SQL migration, registration, email verification, login, logout, session handling, and a protected starter dashboard. SMTP delivery and the Neon development database still require configuration and end-to-end verification. No production deployment is authorised by this repository setup.

## Required local environment

Set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the dedicated development Neon database. Set `NEXT_PUBLIC_APP_URL=https://ekhayatech.co.za` (the site origin, without `/elevate`) so verification and password-reset emails resolve to the correct `/elevate/` routes. Use the existing Ekhaya mailbox settings: `SMTP_HOST=mail.ekhayatech.co.za`, `SMTP_PORT=465`, `SMTP_USER=hello@ekhayatech.co.za`, and `SMTP_FROM=Ekhaya Technologies <hello@ekhayatech.co.za>`. SMTP uses SSL/TLS on port 465. Set `SMTP_PASSWORD` to the existing mailbox password through the development environment's secret manager; do not commit it or paste it into chat. Set `OWNER_EMAIL` before enabling owner administration. Never commit `.env.local`.

## Owner access setup

Owner access is deliberately not granted through public registration. After registering and verifying the designated Ekhaya owner email on the development environment:

1. Set `OWNER_EMAIL` to that exact verified email in the development environment.
2. In the Neon **milestone-1-dev** SQL editor, run the following statement with the designated email substituted:

```sql
UPDATE users
SET is_owner = true, updated_at = now()
WHERE email_normalized = lower('YOUR_VERIFIED_OWNER_EMAIL')
  AND email_verified_at IS NOT NULL;
```

3. Confirm exactly one row was updated. The owner route requires both this database flag and the matching `OWNER_EMAIL` environment setting.

Never run this bootstrap statement on the default/production branch as part of Milestone 1 development. The owner dashboard is read-only at this stage.

## Authentication protections

- Passwords are hashed with bcrypt.
- Session, verification and reset tokens are random opaque values; only SHA-256 hashes are stored.
- Verification and reset tokens expire and are consumed once.
- Persistent rate limits are stored in PostgreSQL so throttling is shared across serverless instances.
- Registration, sign-in and password reset validate same-origin requests.
- Sessions use HTTP-only, SameSite=Lax cookies scoped to `/elevate/`.


## Ekhaya email sender

Elevate uses the existing Ekhaya Technologies sender identity: `Ekhaya Technologies <hello@ekhayatech.co.za>`. Configure the SMTP host, port, username and password for the already-established Ekhaya email service in the development environment. Do not create a separate mailbox for Elevate. The sender address must be authorised by that mail service.
