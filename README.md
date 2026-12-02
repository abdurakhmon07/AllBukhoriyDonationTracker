# All-Buxoriy Masjidi Donation Tracker

A Telegram Mini App for transparent masjid fund balances, monthly reports, campaigns, and an admin-only immutable ledger. The app uses whole Korean won (KRW / ₩).

## Stack

- React + TypeScript + Vite Mini App
- Cloudflare Worker + Hono API
- Cloudflare D1 (SQLite) ledger
- Telegram Mini App `initData` verification in deployed mode

## Local Development

```sh
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

Open <http://localhost:5173>. Vite serves the frontend and proxies `/api` to the local Worker at <http://localhost:8787>. The local-only demo identity is Telegram ID `10001`, seeded as the owner. Demo auth is enabled only through the ignored `.dev.vars` file; it is not configured in `wrangler.jsonc` and must never be enabled in a deployed environment.

The local migration creates the five starter funds. The seed adds only the demo owner; it does not add donation or transaction data.

## Commands

- `npm run build` type-checks the frontend and Worker, then builds the Mini App.
- `npm run typecheck` runs both TypeScript checks.
- `npm run db:migrate:local` applies D1 migrations locally.
- `npm run db:seed:local` adds the local demo owner.
- `npm run dev:worker` starts only the local Worker.
- `npm run dev:app` starts only Vite.

## Structure

```text
worker/
  auth.ts             Telegram signature validation and database-backed roles
  index.ts            Hono API routes and ledger rules
migrations/            D1 schema, initial funds, immutability and zakat triggers
seeds/                 Local-only demo owner
src/
  App.tsx              Public and admin Mini App screens
  api.ts               Authenticated Worker API client
  i18n.ts              Uzbek, Russian, English labels and localized money
  types.ts             API and ledger models
```

## Ledger Rules

- Fund balances, campaign totals, and monthly reports are calculated from transactions.
- Transactions cannot be updated or deleted. Corrections append one equal, opposite entry and preserve the original.
- Database triggers reject edits, deletes, and malformed or duplicate corrections.
- Months are counted in Korea time (UTC+9); timestamps are stored in UTC.
- Only owners and treasurers can record or correct transactions. Viewers can read admin history. Only owners can manage admin accounts.
- The final active owner cannot be deactivated or demoted.
- Full transaction history (notes, admin names) is only returned through admin routes. Public reports show monthly totals and spending purposes only.

## First-Run Deployment Notes

Before deployment, create a Cloudflare D1 database and replace the placeholder `database_id` in `wrangler.jsonc`. Set one or more trusted numeric Telegram IDs in `INITIAL_OWNER_IDS`, configure the bot token with `npx wrangler secret put BOT_TOKEN`, apply migrations remotely, then run `npm run build && npx wrangler deploy`.

Telegram bot setup, campaign/fund editing beyond the current campaign controls, receipt photos, Excel export, scheduled backups, and monthly channel posting are not implemented yet. Donation bank details and cash-box instructions also need to be supplied by the masjid before they can be shown publicly.
