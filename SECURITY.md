# AI Merge Guardian - Security & Production Readiness

## Authentication and account security

- **Two separate auth systems:** Google sign-in establishes the platform account; GitHub OAuth is a separate authorization for repository/PR access. They are never conflated.
- **Least-privilege GitHub permissions:** only `read:user`, `repo`, `read:discussion` scopes requested.
- **Secure sessions:** NextAuth JWT sessions, secure cookies, 30-day max age, CSRF protection where applicable.
- **Owner-only admin:** Admin access restricted to `ADMIN_EMAIL` allowlist, enforced server-side on every admin route/API. Never relies on hiding admin buttons in the frontend.
- **Users can disconnect GitHub** and uninstall repository access.

## Secrets handling

- GitHub access tokens and AI API keys are encrypted at rest (AES-256-GCM) using `ENCRYPTION_KEY`.
- Secrets never exposed in frontend JS, browser responses, client-side env vars, git commits, logs, or public API responses.
- No actual credentials committed to the repository (`.env.example` only).

## Webhook security

- GitHub webhook signatures validated via `X-Hub-Signature-256` HMAC-SHA256 using `GITHUB_WEBHOOK_SECRET`.
- Idempotent webhook processing: every `X-GitHub-Delivery` recorded; duplicates skipped.
- Invalid signatures rejected with 401.

## AI review safety

- AI findings treated as **untrusted data** — validated against a strict Zod schema before storage/display.
- Repository content and PR descriptions treated as untrusted input (may contain prompt-injection attempts).
- AI reviewer never receives payment secrets, auth tokens, or admin credentials.
- Repository code never executed on the application server.
- AI provides suggestions/explanations only — never modifies files, pushes commits, or auto-implements fixes.
- Line numbers validated against the actual diff; never invented.

## Merge protection

- GitHub Check Run named "AI Merge Guardian" tied to the exact commit SHA.
- High-risk finding → check failure; no high-risk → success; still running → pending; AI failure → error/pending, **never** silent pass.
- Stale commit results never clear newer commit checks.
- Required check must be configured by the repo admin in GitHub branch protection/rulesets (not automatic).
- Repository admins with sufficient GitHub permissions may still bypass checks; this is documented, not hidden.

## Credit and payment security

- Immutable credit ledger: every credit change recorded as a transaction (not just a mutable balance).
- Database transactions used for concurrency safety (prevent negative balances and double charging).
- Credits granted **only after genuine Telebro Verifier verification** (`verified === true`).
- Never trust browser-submitted success; never grant credits on receipt upload alone.
- Payment replay protection: transaction IDs stored, duplicate credit grants prevented, failed/pending attempts recorded.
- Payment secrets kept server-side; sensitive payment info not logged unnecessarily.

## Data retention

- Review history retention configurable by the owner (admin dashboard).
- Payment, credit-ledger, and security audit records preserved per their own retention requirements — never deleted merely because a review expires.

## Known limitations / honest disclosures

- AI reviews require a real AI API endpoint/key configured by the owner; not functional until tested against a real provider.
- Telebro Verifier integration untested against a live instance; Telebirr blocks requests from outside Ethiopia (requires Ethiopian connection).
- GitHub required check enforcement requires manual branch-protection/ruleset configuration by the repository admin.
- The Prisma query engine could not be generated in this build environment (network/Termux); `prisma generate`, `tsc`, and `next build` were not run here.
