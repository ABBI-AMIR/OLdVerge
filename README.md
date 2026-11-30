# OLDVERGE — Storefront & Supabase Backend

The live OLDVERGE store at [oldverge.com](https://oldverge.com): watches and quarter zips for customers in Pakistan, priced in PKR. It is a React 19 + Vite 6 storefront with server-side rendering on Vercel, a Supabase backend (PostgreSQL 17, Auth, Storage, Edge Functions, Row Level Security) and an owner admin app.

**Status:** in production since 13 November 2026, with ordering open (cash on delivery and Allied Bank transfer). Staging is a separate Vercel project and a separate Supabase project. The full record is in [production setup](docs/production-setup-2026-11-13.md); hosting and staging are in [hosting and staging](docs/hosting-and-staging.md); the SSR runtime and load testing are in [SSR and load testing](docs/ssr-and-load-testing.md).

---

## 1. Architecture Overview

- **Frontend**: React 19, Vite 6, React Router 7, Zustand 5, Framer Motion 12, Lenis smooth scrolling, Lucide icons and a hand-written CSS design system (`--ov-espresso #30251F`, `--ov-ivory #F4F0E7`).
- **Server rendering**: public pages (home, shop, product, search, content and policy pages, sitemap) are rendered by `server/` through the Vercel function `api/render.js`, with a short in-memory cache. Account, checkout and admin pages render in the browser.
- **Two modes** (`src/lib/config.js`): *backend mode* when the Supabase variables are set (production and staging), and *demo mode* without them: a sample storefront for local work that stores and sends nothing. Backend failures show an error state and never fall back to sample data.
- **Database**: 17 version-controlled migrations in `supabase/migrations`, with Row Level Security on every exposed table. Prices, stock, idempotency and order rules are enforced in SQL functions.
- **Authentication**: Supabase Auth for customers; admins are listed in `private.admin_members` and must use MFA.
- **Storage**: private buckets for unapproved uploads and order files, and a public bucket (`product-public`) for approved product images.
- **Edge Functions** (12): `quote-order`, `create-order`, `order-status`, `submit-contact`, `newsletter-subscribe`, `newsletter-confirm`, `newsletter-unsubscribe`, `process-outbox` (order email), `maintenance`, `payment-webhook` (refuses all calls until an online payment provider is added), `admin-upload-image`, `admin-approve-image`. Writes from the storefront require Cloudflare Turnstile.
- **Email**: Mailtrap, sent from a queued outbox by an every-minute `pg_cron` job.
- **Admin app**: `/admin/*` (lazy-loaded): Dashboard, Products, Variants, Images, Inventory, Orders, Messages, Newsletter, Policies, Operations, Settings and CSV Exports.

---

## 2. Requirements

- **Node.js**: `^22.13.0 || >=24.0.0` (`.nvmrc` pins 22 for CI)
- **npm**: lockfile v3 (`package-lock.json`)

---

## 3. Quick Start (Local Development)

```sh
npm ci
npm run dev
```

Open `http://localhost:5173`. Without Supabase variables the site runs in **demo mode** with local sample data. To work against a backend, copy `.env.example` to `.env.local` and set the public staging values (never production credentials for local experiments).

---

## 4. Test & Verification Commands

```sh
npm run lint          # ESLint (flat config)
npm test              # Vitest unit, store and SSR tests
npm run test:db       # database tests against embedded PostgreSQL 17
npm run build         # optimizes images, then builds the client (dist/) and the SSR bundle (server-dist/)
npm run check:bundle  # initial JavaScript budget, after a build
npm run check:secrets # scans for credentials before publishing
npm start             # runs the built SSR server locally
```

---

## 5. Environment Variables

Copy `.env.example` to `.env.local` for local development. Only `VITE_*` values reach the browser, and `src/lib/publicEnv.js` limits even those to the list below. Never put a server secret in a `VITE_*` variable.

### Frontend and build (`.env.local` or Vercel Environment Variables)
| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL. Set with the key to switch on backend mode. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key, public by design. Secret or service-role keys are rejected. |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key. Required for production writes. |
| `VITE_STORE_MODE` | Set to `demo` only for an intentional demo build without Supabase. |
| `VITE_CONTACT_FORM_ENDPOINT` | Optional HTTPS form endpoint, demo mode only. |
| `SITE_URL` | Server only. Canonical origin for SSR links, canonical tags and the sitemap. |
| `OLDVERGE_DEPLOYMENT_TIER` | Server/build only. `staging` adds `noindex` and enforces staging isolation; `production` on the live project. |
| `STAGING_SUPABASE_URL`, `PRODUCTION_SUPABASE_URL`, `OLDVERGE_PRODUCTION_BACKEND` | Build-time checks that a staging or preview build can never use the production backend. |

The frontend also accepts the `NEXT_PUBLIC_SUPABASE_*` names set by the Vercel Supabase integration.

### Edge Function secrets (Supabase only)
Set in the Supabase dashboard (Edge Functions → Secrets) or with `supabase secrets set`. Names only; never commit values.

| Variable | Description |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Provided by Supabase to every function. |
| `TOKEN_SECRET` | At least 32 characters. Signs guest order-access tokens and salts rate-limit keys. |
| `CRON_SECRET` | Authorises the scheduled `process-outbox` and `maintenance` calls. |
| `ALLOWED_ORIGINS` | Comma-separated storefront origins for CORS and the Turnstile hostname check. |
| `TURNSTILE_SECRET_KEY` | Turnstile secret. Without it, writes are refused (except in an isolated `ORDER_TEST_MODE`). |
| `ORDER_EMAIL_*`, `MAILTRAP_*`, `COMMERCE_EMAIL_*` | Email provider settings; see `supabase/email-secrets.example`. |

---

## 6. Supabase Project Setup & Database Migrations

The production and staging databases already have every migration applied. Add schema changes as **new forward migrations**; never edit a recorded migration.

### New, empty project: Supabase CLI (recommended)
```sh
supabase link --project-ref <your-project-ref>
supabase db push
```

### New, empty project: SQL Editor
[`supabase/full-schema-setup.sql`](supabase/full-schema-setup.sql) is all 17 migrations concatenated in order. Run it **only on a fresh empty database**. Never replay it against an existing project: compare the schema instead with `npm run schema:reference`, `npm run schema:compare` and `supabase/reconciliation/postconditions.sql` (see [schema reconciliation](docs/staging-schema-reconciliation-2026-10-23.md)).

---

## 7. Seeding Catalogue & Uploading Assets (new projects only)

Production was not seeded: its catalogue was copied from staging's published content (see the production record). For a fresh development or test project:

1. Run [`supabase/seed.sql`](supabase/seed.sql), and [`supabase/seed-demo-publish.sql`](supabase/seed-demo-publish.sql) to publish the sample products.
2. Upload the sample images to Storage:
```sh
npm run assets:dry-run   # verifies checksums and dimensions
# then, with SUPABASE_URL and SUPABASE_SECRET_KEY set in the shell (never in a file in this repo):
node scripts/migrate-assets.mjs --apply --publish-samples
```

Live product photos are uploaded and approved in the admin app and stored in Supabase Storage, not in this repository.

---

## 8. Creating the First Administrator

1. Sign up a user in the storefront and confirm the email.
2. In the Supabase SQL Editor:
```sql
insert into private.admin_members (user_id, role)
select id, 'owner' from auth.users where email = 'your-email@example.com';
```
3. Open `/admin` and enrol MFA when asked. See the [admin owner guide](docs/admin-owner-guide.md).

---

## 9. Deployment

### Frontend (Vercel)
- Staging and production are **separate Vercel projects** built from this repository, each with its own environment variables and function region (production `bom1`, staging `hnd1`). Do not add `regions` to `vercel.json`.
- Git deployments from `main` are **disabled** in `vercel.json`. Deploy with the Vercel CLI from a clean upload folder made by `scripts/prepare-staging-deploy.mjs` (sources only, secret scan, `.env*` excluded), then `vercel deploy --prod` in the linked project. Details: [production setup](docs/production-setup-2026-11-13.md) and [hosting and staging](docs/hosting-and-staging.md).
- `vercel.json` sets the build (`npm ci`, `npm run build`, output `dist`), the security headers, and the routes that send every page to the SSR function `api/render.js`. `server-dist/` is packaged into that function and is never served as static content.

### Edge Functions
```sh
supabase functions deploy   # deploys every function in supabase/functions
```
`supabase/config.toml` sets `verify_jwt = false`; authorisation happens in the shared handlers.

### Backups
Production is on the Supabase Free plan with no platform backups. Weekly logical backups run on the owner's machine; see [backups](docs/backups.md). Backups contain personal data and must never be committed: this repository is public.

---

## 10. Security Highlights

- **Row Level Security** on every exposed table. Anonymous visitors can read only published catalogue content, shipping options and published policies.
- **Customer privacy**: customers can read and change only their own profile, addresses, cart and orders. Guests reach an order only with its access token, which travels in the URL fragment and is stored only as a hash.
- **Privilege separation**: secret and service-role keys are rejected by the frontend configuration and never reach the browser bundle.
- **Checkout integrity**: `create_order` locks inventory rows in a fixed order, re-checks stock, recalculates the total on the server and rejects a changed total. Idempotency keys stop double submissions from creating two orders.
- **Abuse limits**: per-IP limits on every function, per-contact limits on orders, Turnstile on storefront writes, and a honeypot on the contact and newsletter forms. The rate limiter refuses requests if it cannot answer.
- **Headers**: CSP, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a restrictive permissions policy on every response.

## Cart synchronization (2026-10-22)

Apply migration `20261022000100_cart_sync.sql` before deploying this frontend (also included in full-schema-setup.sql). Login waits for the catalog and merges overlapping quantities using the maximum, not addition; retries and repeated logins do not inflate quantities. Signed-in cart changes use the atomic replace_customer_cart RPC, serialized in the browser, including removals and cart-checkout clearing. Buy now leaves the cart unchanged. Changes during login loading are preserved; stale login responses are ignored after signout. Failed sync shows a bag notice and retries on reconnect or the next cart edit. Simultaneous devices use last completed snapshot write; there is no realtime collaborative cart.

## Security and operations update (2026-10-22)

See `docs/security-operations-changes.md` for the new migration, mandatory admin MFA, required production bot verification, explicit build configuration, atomic address saves, newsletter confirmation, CI checks and maintenance setup. These instructions supersede earlier permissive defaults. All of this is now live in production.

## Performance and catalogue paging (2026-10-22)

See `docs/performance-and-scale.md`. Apply migration `20261022000300_catalog_paging.sql` before this frontend: backend collections/search are server-paged, product details are cached and refreshed, routes/drawers are deferred, and fonts are self-hosted. `npm run check:bundle` enforces the initial JavaScript budget. Cart and security rollout requirements remain in force.
