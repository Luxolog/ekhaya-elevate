# Ekhaya Elevate

**Make Your Brand Impossible to Ignore.**

Ekhaya Elevate is an intelligent business discoverability and marketing workspace for South African businesses. It helps businesses improve their online presence whether or not they have a Google Business Profile.

## Stack

- Next.js App Router + TypeScript
- Neon PostgreSQL
- Managed Neon Auth (Better Auth)
- Drizzle ORM
- Neon serverless SQL driver

## Commercial model

- 14-day free trial
- R199 once-off activation fee when converting
- R99 monthly subscription, billed on the 1st
- 5-day grace period; accounts remain active through the 5th and suspend on the 6th if unpaid

## Merchant signup and onboarding

- `/sign-up` and `/sign-in` use managed Neon Auth; passwords are not stored by Elevate.
- Auth API is served under `/api/auth`; private routes are protected by Neon Auth middleware and server-side session checks.
- `/onboarding` collects business details and calls a server endpoint. The endpoint derives the owner ID from the verified session, creates the business, owner membership, profile and 14-day trial in a single SQL statement. It never trusts a user ID submitted by the browser.
- `/dashboard` reads the merchant's business only through their active membership; users without a business are redirected to onboarding.
- The first workspace is intentionally a scaffold; visibility audits, recommendations and content modules still need implementation.

## Local development

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the dedicated Ekhaya Elevate Neon connection details.
3. Set `NEON_AUTH_BASE_URL` to the project's managed Neon Auth URL.
4. Generate a unique `NEON_AUTH_COOKIE_SECRET` using `openssl rand -base64 32`. Never commit this secret.
5. Install dependencies with `npm install`.
6. Run `npm run db:migrate` to apply the checked-in SQL migrations.
7. Start with `npm run dev` and test sign-up, sign-in, business onboarding, dashboard membership scoping and sign-out.

Neon Auth currently allows local sign-up and uses Neon’s shared test email sender. Before inviting a real merchant, configure and verify production email delivery, enable email verification, add the final trusted production origin, set production secrets, and run build/typecheck/security tests.

Never commit `.env.local` or production credentials. No production deployment is configured or authorised by this repository setup.
