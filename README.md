# PulseLedger AI

PulseLedger AI is a full-stack personal finance and budget management application with natural-language voice and text expense logging, an offline deterministic parser fallback, monthly and per-category budget caps, recurring transaction generation, CSV import/export, interactive analytics, and a role-gated admin console.

---

## Features

- **Natural-Language Logging & Analytics**: Type or dictate entries like `"My income is 50,000 for month and I spend 2000 in car"` or ask spending questions; backed server-side by `@google/genai` with a deterministic rule-based offline parser fallback (`src/utils/offlineParser.ts`).
- **Budget & Analytics Views**: Dedicated URL routes (`/overview`, `/ledger`, `/analytics`, `/advisor`, `/admin`, `/login`) with lazy-loaded Recharts visualizations, month-over-month comparisons, and category cap progress tracking.
- **Ledger Management**: Server-side pagination, search, sorting, filtering, inline editing, undoable deletions, CSV formula-injection-safe export, and duplicate-aware CSV import.
- **Admin Console**: Client account creation, per-client budget and ledger inspection, scoped resets, and a queryable security audit log.

---

## Local Setup

### Prerequisites

- **Node.js 22+** (required for built-in `node:sqlite` support in local development)
- **npm 10+**

### Steps

1. Install dependencies:
   ```bash
   npm ci
   ```
2. Copy `.env.example` to `.env` and configure desired variables:
   ```bash
   cp .env.example .env
   ```
3. Start the full-stack development server (Express API + Vite SPA on port `3000`):
   ```bash
   npm run dev
   ```
4. Build and run the production server locally:
   ```bash
   npm run build
   npm start
   ```

---

## Environment Variables

All configurable environment variables are listed in `.env.example`:

| Variable                                                                                     | Required          | Default                    | Purpose                                                             |
| -------------------------------------------------------------------------------------------- | ----------------- | -------------------------- | ------------------------------------------------------------------- |
| `PORT`                                                                                       | No                | `3000`                     | HTTP server port                                                    |
| `SESSION_SECRET`                                                                             | Yes (prod)        | Random in dev              | HMAC key signing `pl_access` session tokens                         |
| `POSTGRES_URL` / `DATABASE_URL`                                                              | Yes (Vercel/prod) | Local SQLite               | PostgreSQL connection string (Neon / Vercel Postgres)               |
| `PULSELEDGER_DB_PATH`                                                                        | No                | `.data/pulseledger.sqlite` | Custom local SQLite file path                                       |
| `GEMINI_API_KEY`                                                                             | No                | —                          | Enables `/api/ai/*` endpoints; app uses offline parser when unset   |
| `GEMINI_MODEL`                                                                               | No                | `gemini-3.5-flash-lite`    | Overrides default Gemini model alias                                |
| `DAILY_AI_QUOTA`                                                                             | No                | `100`                      | Per-user daily limit for Gemini AI requests                         |
| `APP_URL`                                                                                    | Yes (prod)        | Request host               | Base URL used inside password-reset email links                     |
| `ADMIN_EMAIL`                                                                                | Recommended       | —                          | Admin email bound to `ADMIN_PASSCODE` login                         |
| `ADMIN_PASSCODE`                                                                             | Recommended       | —                          | Passcode enabling admin sign-in / promotion                         |
| `ADMIN_SETUP_TOKEN`                                                                          | Dev only          | —                          | One-time token for `/api/auth/admin/claim` (disabled in production) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`               | Optional          | Console log in dev         | SMTP relay settings for `nodemailer` password-reset emails          |
| `DISABLE_HMR`                                                                                | No                | `false`                    | Disables Vite HMR file watching when set to `"true"`                |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Migration only    | —                          | Legacy Redis export credentials for `migrateLegacyDb.ts`            |

---

## Database Setup & Migration

PulseLedger uses a `StorageAdapter` abstraction (`server/storage/`) storing monetary amounts as integer minor units (`amountMinor`):

- **Local Development**: Automatically initializes a SQLite database with WAL mode enabled at `.data/pulseledger.sqlite` (or `PULSELEDGER_DB_PATH`).
- **Production (PostgreSQL)**: When `POSTGRES_URL` or `DATABASE_URL` is set, the adapter runs idempotent `CREATE TABLE IF NOT EXISTS` migrations at startup (`server/storage/postgresSchema.ts`). Note: running in `VERCEL` without Postgres configured throws an explicit configuration error rather than falling back silently to ephemeral files.

### Migrating Legacy Data

To import data from an older `.data/pulseledger-db.json` file or legacy Upstash Redis key (`pulseledger:db`):

```bash
# From local JSON file
npx tsx server/scripts/migrateLegacyDb.ts --file .data/pulseledger-db.json

# From legacy Redis REST store
npx tsx server/scripts/migrateLegacyDb.ts --redis-url "$UPSTASH_REDIS_REST_URL" --redis-token "$UPSTASH_REDIS_REST_TOKEN"
```

---

## Running Tests & Quality Checks

```bash
npm run format:check  # Check code formatting with Prettier
npm run lint          # Run ESLint + TypeScript typecheck (tsc --noEmit)
npm test              # Run Vitest unit and supertest API integration suites
npm run build         # Build production Vite bundle into dist/
npm run test:e2e      # Run Playwright end-to-end smoke test
```

GitHub Actions (`.github/workflows/ci.yml`) runs formatting, linting, typechecking, Vitest tests, production build, and the Playwright E2E smoke suite in two cached jobs on every push and pull request.

---

## Deploying on Vercel

1. Connect the repository to Vercel (`vercel.json` routes `/api/(.*)` to `api/index.ts`).
2. Attach a PostgreSQL database (Neon / Vercel Postgres) so `POSTGRES_URL` or `DATABASE_URL` is available.
3. Configure required production environment variables in Vercel Project Settings:
   - `SESSION_SECRET` (32+ random hex bytes)
   - `APP_URL` (`https://your-app.vercel.app`)
   - `ADMIN_EMAIL` and `ADMIN_PASSCODE`
   - `GEMINI_API_KEY` (optional, for online AI parsing & insights)
   - `SMTP_*` (required for delivering password-reset emails in production)
4. Deploy and verify `GET /api/health` returns `{ "ok": true, ... }`.

---

## Security Model

- **Authentication & Sessions**: Passwords are hashed with asynchronous `crypto.scrypt` (`N=16384, r=8, p=1`, timing-safe comparison). Sessions issue HMAC-signed short-lived access tokens and opaque rotating refresh tokens stored hashed in the database and delivered via `httpOnly`, `SameSite=Lax` cookies (`Secure` in production/HTTPS). State-changing requests require Bearer auth, same-origin headers, or `X-Requested-With: PulseLedger`.
- **Rate Limiting & Lockout**: All auth, password-reset, and AI endpoints enforce database-backed sliding-window rate limits (`rate_limits` table via `enforceRateLimit`), returning HTTP `429` with `Retry-After` headers upon lockout.
- **Role-Based Access & Admin Audit Log**: `requireAdmin` re-verifies the user's `ADMIN` role directly against the database on every request. All privileged admin actions (`ADMIN_LOGIN`, `ADMIN_PROMOTED_ENV`, `ADMIN_CREATE_CLIENT`, `ADMIN_UPDATE_CLIENT`, `ADMIN_RESET_CLIENT`, `ADMIN_DELETE_CLIENT`, `ADMIN_UPDATE_PROFILE`, `PASSWORD_RESET`) are appended to `audit_logs` with actor identity, target, details, and client IP. `/api/auth/admin/claim` is disabled in production.
- **HTTP Hardening & Data Validation**: Helmet CSP headers, opaque `500` errors keyed by `X-Request-Id`, strict Zod input/output schemas across shared endpoints and Gemini AI responses, and formula-injection neutralization on CSV exports.
