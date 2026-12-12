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

Set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the dedicated development Neon database. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM` for verification email delivery. Set `OWNER_EMAIL` before enabling owner administration. Never commit `.env.local`.
