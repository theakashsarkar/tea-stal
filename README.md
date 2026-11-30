# Tea Stall Management System

A lightweight POS web app for a small tea shop: independent bills per customer,
multiple customers per table, tracked payments and dues, counter/parcel orders,
expenses, and daily reports.

## Stack

React Router v8 (framework mode, SSR) · TypeScript · Tailwind v4 + shadcn/ui ·
Drizzle ORM · PostgreSQL (Neon) · Zod · Vitest · Vercel.

## Local development

```bash
npm install
docker compose up -d db        # postgres on localhost:5433
cp .env.example .env           # defaults point at the docker db
npm run db:migrate             # apply schema
npm run db:seed                # shop row, 5 tables, starter menu
npm run dev                    # http://localhost:5173
```

Local login password: whatever `APP_PASSWORD` is in `.env` (`devpass` by default
in `.env.example`; the committed `.env` template sets its own).

## Tests

```bash
npm run test        # unit tests (money, dates)
npm run test:int    # integration tests against docker postgres
```

`test:int` expects the docker db up (`npm run db:up`). It creates a throwaway
`tea_stall_test` database and pushes the schema on first run.

## Database changes

1. Edit `app/db/schema.ts`.
2. `npm run db:generate` — review the SQL in `drizzle/`.
3. Commit the migration.
4. Apply where needed: `npm run db:migrate` (local/dev/prod from your machine).
   Never run migrations inside the Vercel build.

## Deployment (Vercel + Neon)

1. Create a Neon project in **Singapore (ap-southeast-1)**; copy the **pooled**
   connection string.
2. Push the repo to GitHub and import into Vercel (framework auto-detected).
3. Set the Vercel function region to `sin1`.
4. Set env vars (Production + Preview):
   - `DATABASE_URL` — Neon pooled URL (`...-pooler...neon.tech`)
   - `SESSION_SECRET` — `openssl rand -hex 32`
   - `APP_PASSWORD` — the shop password
5. Apply migrations to prod once: `DATABASE_URL=<neon pooled url> npm run db:migrate`
6. Optional: enable the Neon Vercel integration for per-preview database branches.
7. Backups: Neon point-in-time restore (per plan retention).

`@vercel/react-router` currently declares a peer range of RR v7 (v8 support not
yet published), hence `.npmrc` with `legacy-peer-deps=true`. v8 is a
non-breaking upgrade; if npm warns about it, this is expected.

## Financial model

- Money is computed in Postgres `numeric` inside transactions; JS only formats.
- `due = total_amount - paid_amount` is always computed at read time.
- Reports are computed live from base tables and exclude cancelled orders:
  sales = order totals of the day (cancelled excluded); received = payments of
  the day (cancelled orders' payments excluded); profit = received − expenses
  (estimated — no ingredient costs, manual cash refunds off-ledger).
- Orders may be checked out with a remaining due (confirmation dialog); they
  stay in the outstanding report and keep accepting payments.
