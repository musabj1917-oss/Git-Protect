# AI Merge Guardian - Deployment & Configuration Guide

## Overview

AI Merge Guardian is a Next.js 16 + TypeScript application designed for Vercel deployment with a PostgreSQL database.

## Required environment variables

Copy `.env.example` to `.env` and fill in the values. Never commit actual credentials.

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string (Neon, Supabase, or self-hosted) |
| `NEXTAUTH_SECRET` | Yes | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | Yes | Public URL of the app |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth credentials |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Yes | GitHub OAuth app credentials |
| `GITHUB_APP_ID` / `GITHUB_APP_CLIENT_ID` / `GITHUB_APP_CLIENT_SECRET` | Yes | GitHub App credentials |
| `GITHUB_APP_PRIVATE_KEY` | Yes | GitHub App private key |
| `GITHUB_WEBHOOK_SECRET` | Yes | GitHub webhook secret |
| `ENCRYPTION_KEY` | Yes | `openssl rand -hex 32` (encrypts tokens/keys at rest) |
| `TELEBRO_VERIFIER_URL` | No | Self-hosted Telebro Verifier URL (for credit purchases) |
| `ADMIN_EMAIL` | Yes | Owner email for admin allowlist |

## Free-tier database providers (no credit card required for evaluation)

Evaluate before selecting:
- **Neon** - serverless Postgres, free tier, Vercel-compatible
- **Supabase** - Postgres, free tier
- **Railway** - free trial (credit card may be required)
- **Render** - free tier (may spin down)

Avoid paid dependencies where practical. Document any unavoidable costs.

## Database setup

1. Provision a PostgreSQL database.
2. Set `DATABASE_URL` in `.env`.
3. Run migrations: `npx prisma migrate dev`
4. Generate the Prisma client: `npx prisma generate`

## Google sign-in setup

1. Go to https://console.cloud.google.com/
2. Create a project, enable the Google Identity Services API.
3. Create OAuth 2.0 Client ID credentials (Web application).
4. Authorized redirect URI: `{NEXTAUTH_URL}/api/auth/callback/google`
5. Copy `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env`.

## GitHub App setup

1. Go to https://github.com/settings/apps/new
2. Create a GitHub App.
3. Set the webhook URL: `{NEXTAUTH_URL}/api/webhooks/github`
4. Set a webhook secret and copy to `GITHUB_WEBHOOK_SECRET`.
5. Generate a private key and copy to `GITHUB_APP_PRIVATE_KEY`.
6. Repository permissions (least privilege):
   - Contents: Read
   - Pull requests: Read
   - Checks: Read & Write
   - Metadata: Read
7. Subscribe to events: `installation`, `installation_repositories`, `pull_request`, `check_run`
8. Copy `GITHUB_APP_ID`, client ID/secret to `.env`.

Install the app on your account, then connect repositories from the dashboard.

## GitHub required-check configuration

Creating a check run does NOT automatically block merges. A repository administrator must:

1. Go to repository Settings → Branches → Add branch protection rule (or Rulesets).
2. Require a status check before merging.
3. Add the check named exactly: `AI Merge Guardian`
4. Optionally require it for admins too.

Without this, the check reports status but does not prevent merging.

## AI API configuration

The platform owner configures the AI provider via the admin dashboard:
- Provider, API endpoint, API key (stored encrypted server-side), model identifier, review behavior, max reviews per day.

Automatic model fallback is managed by the owner's existing AI API project — NOT implemented separately here.

AI reviews will not function until a real endpoint and key are configured and tested.

## Telebro Verifier integration

1. Self-host the Telebro Verifier project (Python/Flask recommended, tested against real receipts).
   - https://github.com/musabj1917-oss/telebirr-receipt-verifier
2. Run it and note its URL.
3. Set `TELEBRO_VERIFIER_URL` in `.env`.
4. NOTE: Telebirr often blocks requests from outside Ethiopia. Run from an Ethiopian connection.
5. The platform calls `GET /api/verify?code=<code>&amount=<birr>` server-side and only grants credits when `verified` is true.

## Vercel deployment

1. Push the repository to GitHub.
2. Import the project in Vercel.
3. Add all environment variables from `.env` (no actual secrets in git).
4. Deploy. Vercel will run `next build` automatically.

## Local development

1. `cp .env.example .env` and fill in values.
2. `npm install`
3. `npx prisma migrate dev`
4. `npx prisma generate`
5. `npm run dev`
6. Open http://localhost:3000

## Production readiness checklist

- [ ] DATABASE_URL configured
- [ ] NEXTAUTH_SECRET set
- [ ] Google OAuth configured
- [ ] GitHub App created and webhook configured
- [ ] ENCRYPTION_KEY set
- [ ] ADMIN_EMAIL set
- [ ] TELEBRO_VERIFIER_URL set (for purchases)
- [ ] AI provider configured via admin dashboard
- [ ] GitHub required check "AI Merge Guardian" configured in branch protection
- [ ] Migrations run
- [ ] `npm run build` succeeds
- [ ] `npm run typecheck` passes
- [ ] `npm run lint` passes
