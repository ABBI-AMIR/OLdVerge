# CLAUDE.md — OLDVERGE storefront

Guidance for coding sessions. Full detail: `docs/project-handover.md` (history, append-only) and `docs/code-audit.md` (latest audit).

## Second brain (Obsidian), local only: read first, write last
The owner keeps project memory in an Obsidian vault in the folder above this repo (currently `D:\oldv`), with notes in `../brain/` relative to this repo. The vault is **not part of this repository**. If `../brain/` does not exist (for example on a fresh clone), skip this section.
- Before any non-trivial task, read `../brain/00 Home.md` and the notes relevant to the task (design: `Brand Rules`; products/copy: `Commerce Rules`, `Products`; status: `Known Issues`, `Launch Blockers`).
- After every piece of work, add an entry to `../brain/Session Log.md` (what changed, files, verified / not verified). Log owner decisions in `../brain/Decision Log.md` with the reason; update `Known Issues`, `Launch Blockers`, `Roadmap` and topic notes instead of duplicating facts.
- When the owner says "save this", "remember this" or "add to the brain", file it in the right note and link it with wiki links.
- Never put secrets in the brain. Mark unverified facts as unverified. Rules: `../brain/How to Use This Brain.md`.

## Purpose
OLDVERGE is a watch and menswear brand (Pakistan, prices in PKR). This repo is the **live store** at `oldverge.com`: a React storefront with server-side rendering on Vercel, a Supabase backend and an admin app. **Ordering is open in production** (cash on delivery and Allied Bank transfer, owner-approved 2026-11-13); real customers place real orders. See the Production section at the end.

The code still has two modes (`src/lib/config.js`):
- **Backend mode** (production and staging): catalogue, prices, stock, checkout, accounts, policies, contact details and the footer notice all come from Supabase. This is what customers see.
- **Demo mode** (no Supabase variables set, or `VITE_STORE_MODE=demo`): the original sample storefront from `src/data/products.js`, with sample prices and a checkout that sends nothing. It is for local work only. The "Storefront journey (demo mode)" section below describes it.

Treat any statement below that says orders are not open, prices are samples or nothing is sent as a **demo-mode** rule, not a description of the live site.

## Verified stack (from `package.json`, lockfile, and code)
- React 19 + Vite 6 (`@vitejs/plugin-react`), plain JS/JSX (no TypeScript), npm (`package-lock.json`). `engines.node` is `^22.13.0 || >=24.0.0` (ESLint 10 and Vitest 5 need it; the production build itself also works on Node 20.19+); CI uses Node 22 (`.nvmrc`).
- Routing: `react-router-dom` 7, `BrowserRouter` in `src/main.jsx`. Static hosts must rewrite every path to `index.html`.
- State: `zustand` 5 (`src/store.js`). Only the cart lines, the Buy now item and recent searches persist (localStorage `oldverge-store-v4`); signed-in carts also sync to Supabase. In demo mode the sample customer's name/email/phone sit in sessionStorage (`ov-demo-customer`) and addresses and orders are memory only.
- Server rendering: public pages are rendered by `server/` (`entry.jsx`, `handler.mjs`, `runtime.mjs`, `security.mjs`) through the Vercel function `api/render.js`; the browser hydrates from `src/ssr/`. `npm run build` builds both the client (`dist/`) and the server bundle (`server-dist/`).
- Motion: `framer-motion` 12 (carousel/hero). Smooth scrolling is `lenis` (one instance in `SmoothScroll.jsx`, `autoRaf`, touch stays native, off under reduced motion). Entrance reveals are `Reveal.jsx`.
- Icons: `lucide-react`.
- Styling: **hand-written CSS**: `src/styles.css` (small legacy base), `src/home.css` (current design), `src/store.css` (shop journey). Tailwind 3.4 + PostCSS are installed and only `@tailwind base` is loaded (Preflight, the base reset the layout relies on). **No Tailwind utility classes are used.** Do not write Tailwind utilities, and do not remove the directives, without agreeing it first (see `docs/code-audit.md`).
- Backend: Supabase (see Backend section). Browser env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_TURNSTILE_SITE_KEY` (required for production writes), `VITE_STORE_MODE` (`demo` only for intentional demo builds), optional `VITE_CONTACT_FORM_ENDPOINT` (demo mode only). Server/build-only: `SITE_URL`, `OLDVERGE_DEPLOYMENT_TIER`, `STAGING_SUPABASE_URL`, `PRODUCTION_SUPABASE_URL`, `OLDVERGE_PRODUCTION_BACKEND`. See `.env.example`; `src/lib/publicEnv.js` decides what reaches the browser.
- Quality gates: `npm run lint` (ESLint flat config), `npm test` (Vitest unit tests), `npm run test:db` (database tests on embedded Postgres), `npm run build`, `npm run check:bundle`. CI: `.github/workflows/ci.yml`.

## Commands
- `npm ci` (use the lockfile) · `npm run dev` · `npm run lint` · `npm test` · `npm run test:db` · `npm run build` (runs `images:optimize` first) · `npm run check:bundle` · `npm start` (local SSR server) · `npm run preview`

## Directories
- `src/App.jsx` routes and redirects, `src/main.jsx` entry, `src/pages.jsx` HomePage and ShopPage (ShopPage only validates the category and renders the shared `CollectionPage`).
- `src/pages/` Faq, About, Contact, Cart, Checkout, Confirmation, Product, Search, NotFound, `account.jsx`, `support.jsx` (shipping/returns/track order). Backend-mode versions: `src/pages/checkout/` (live checkout and confirmation) and `src/pages/live/` (accounts, sign-in, support, order summary).
- `src/admin/` the owner's admin app at `/admin` (lazy chunk). `src/ssr/` client hydration for server-rendered pages. `server/` and `api/render.js` the SSR runtime. `supabase/` migrations, Edge Functions, seeds, DB tests and operations SQL. `scripts/` build, backup/restore, schema, load-test and deploy helpers (`scripts/out/` is ignored scratch output).
- `src/components/` Shell (Header with dropdowns, Footer, product card), CollectionPage, FilterDrawer, CartDrawer, SearchPanel, ContactForm, NewsletterForm, PolicyPage, HomeHero, TiltedGridHero, FeaturedCarousel, ColorExplorer, ProductArt, Reveal, SmoothScroll, BrandLoader, ui.jsx. Product cards are links only (no quick view).
- `src/data/` `catalog.js` and `site.js` (load the catalogue, settings, policies, payment and shipping options from Supabase in backend mode, or demo defaults), `catalogMapper.js` (database rows to UI shapes), `products.js` (**demo-mode product data only**; the live catalogue is in the database), `uploadedProducts.js`/`uploadedProductData.js`/`localProductImages.js` (owner photos bundled in the repo), `productBuilders.js`, `demoListings.js` (empty on purpose), `collections.js` (routes, brand ids, nav, breadcrumbs), `quarterZipSizes.js`, `siteInfo.js` (demo contact details, all null; page meta), `faq.js` (static, used in both modes), `policies.js` (demo policy text; backend mode uses published `policy_pages` rows), `imageSizes.js`, `productImages.js`, `responsiveImages.js`, `productCopy.js`, `sampleCustomer.js`.
- `src/lib/` `config.js` (mode selection and public-key safety checks), `checkout.js` (live checkout payloads, idempotency keys, error messages), `cartSync.js`, `auth.js`, `api.js`, `money.js` (**the only price formatter**; its delivery rules are demo-mode only, live prices and delivery come from the server quote), `collectionFilters.js` (URL <-> filter state, `sortProducts`), `scrollLock.js` (shared scroll lock: use it, never set `overflow` by hand), `search.js`, `lenisInstance.js`, `useDialogFocus.js`.
- `public/images/` photos, `public/fonts/` self-hosted fonts. `docs/asset-sources.md` records photo provenance.

## Conventions
- Class names: `ov-*` for current design. Only classes that JSX actually emits should have CSS (the dead-CSS purge of 2026-10-18 removed the rest; do not re-add legacy selectors).
- Tokens in `home.css`: `--ov-espresso #30251F`, `--ov-ivory #F4F0E7`, `--ov-paper #FBF9F4`, `--ov-champagne #D7C6A6`, `--ov-sand #E7E1D6`, `--ov-stone #655E54`, `--ov-gold #9B8155`, `--ov-olive #73765E`.
- Wrap section content in `<Reveal>` for entrance animation. Overlays (drawer, modal, menu) must call `useScrollLock` and carry `data-lenis-prevent`.
- One scroll system: Lenis from `SmoothScroll.jsx`. Do not add a second instance, another rAF scroll loop or `scroll-behavior: smooth`.
- Honour `prefers-reduced-motion` on anything new.
- Only `VITE_*` public values may reach the browser. Never put a secret in a `VITE_*` variable.

## Brand constraints (approved current state, do not revert)
- Fonts: homepage Quattrocento + "OV Helvetica" (Inter-based stand-in); header/footer Cormorant Garamond + Manrope. **Rubik was tried and reverted** (its font files were deleted).
- Nav colour espresso `#30251F`. No banner above the nav. No theme button in the nav. Theme is forced light. The header has a search button that opens the search panel.
- Hero H1 is "Timeless Elegance"; the large OLDVERGE heading was removed on purpose.
- Main categories: Watches and Clothes. "Clothes" is the label; route is `/shop/quarter-zips`. Clothes contains Quarter Zips only; do not add other clothing categories.
- Header nav: Watches (All Watches, Rolex, Patek Philippe, Cartier, Franck Muller, Best Win), Clothes (Quarter Zips), Our Story. "Best Win" is the supplied name; do not rename it. No "New Arrivals" link: there is no date data to sort by.
- Elegant, minimal, photo-first, subtle motion.

## Collections and URLs
- Routes: `/shop`, `/shop/watches`, `/shop/quarter-zips`, `/product/:slug`. Watch brands: `/shop/watches?brand=<id>` (id = slugified brand, e.g. `patek-philippe`). Unknown `/shop/<x>` shows the 404 page.
- The URL is the only source of truth for filters: `brand`, `style`, `colour` (repeatable), `price_min`, `price_max`, `sort` (`price-asc`, `price-desc`; default featured). The Filter drawer edits a draft and writes the URL on Apply. Params that do not apply to the collection are ignored. `sort=new` is not supported (no date data).
- A filter is only offered when the data can support it (`getFacets`). Quarter-zip size is hidden because every product lists every size. Do not add stock or availability filters without real data.
- The All/Watches/Clothes switcher links restore each category's last query (sessionStorage `ov-shop-state`); opening a URL directly always wins.
- Route transitions are keyed by pathname only, so filter changes update the page in place.

## Content pages and copy
- One site-wide notice lives in the footer. In backend mode it is the `notice.footer` store setting (production: "Cash on delivery and bank transfer available across Pakistan."); in demo mode it is "Displayed prices are samples. Orders are not open yet." (`src/data/site.js`). Do not repeat it on every page; keep only short statements next to the action they explain (product page, bag, checkout).
- Contact details come from the `contact.*` store settings in backend mode, and the contact form posts to the `submit-contact` function. In demo mode `siteInfo.contact` is all null and the form is labelled demo-only unless `VITE_CONTACT_FORM_ENDPOINT` (https only) is set. Never simulate a successful submission or show invented contact details.
- The four policy pages (Shipping, Returns & Refunds, Privacy, Terms) are linked from the footer. In backend mode their text is the owner-published `policy_pages` rows, edited in the admin app; `src/data/policies.js` is only the demo text and the fallback titles. Never invent delivery, return, refund or legal terms. The Privacy text must match what the code stores; re-check it whenever storage or forms change.
- `src/data/faq.js` has two answer sets. Backend mode (`liveFaqGroups`) follows the ordering switch and the enabled checkout payment methods, and never states delivery times, charges or return terms: it links to the published policy pages and the checkout quote instead. Demo mode keeps the demo answers. Keep the answer ids identical in both (anchors like `/faq#sizing`).
- Product cards are the photograph, then name and price on one line. No buttons, badges or text on top of a photo.
- Product page follows the Hanger reference: large photo at its own proportions on the left, name and price on one row, colour/size, Add to bag, Buy now, description. Keep text minimal.
- Do not describe the site as a demo or preview in the interface beyond the footer notice and the cart/checkout statements.

## Design skills (local, not in this repo)
- The owner's vault folder (`../.claude/skills/` from this repo) holds UI UX Pro Max and context-engineering skills. Their suggestions never override the OLDVERGE identity: the "Liquid Glass" style recommendation was rejected as not minimal.

## Backend (Supabase, merged into `main`)
- Two explicit modes (`src/lib/config.js`): demo when `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` are unset (the sample storefront described below), backend when both are set. Backend failures show an error state and never fall back to sample data.
- Schema/RLS in `supabase/migrations`, Edge Functions in `supabase/functions`, DB tests `npm run test:db` (embedded Postgres). Admin at `/admin` (`src/admin`, lazy chunk).
- Docs: `docs/backend-architecture.md`, `backend-security.md`, `supabase-setup.md`, `vercel-supabase-deployment.md`, `frontend-backend-map.md`, `admin-owner-guide.md`, `commerce-operations.md`, `backend-verification.md`. Brain snapshot: `docs/brain/` (export only; edit `../brain/`).
- 17 migrations and 12 Edge Functions (`quote-order`, `create-order`, `order-status`, `submit-contact`, `newsletter-subscribe`/`-confirm`/`-unsubscribe`, `process-outbox`, `maintenance`, `payment-webhook` (refuses until a provider exists), `admin-upload-image`, `admin-approve-image`). Prices, stock, idempotency and order rules are enforced in SQL; the functions validate, rate-limit and call one RPC.
- `ordering_enabled` is a database setting changed only through the admin readiness check. It is **on in production** (owner-approved 2026-11-13) and off on staging. Never change it without the owner's explicit instruction. Secrets only in Supabase secrets, never `VITE_*`.

## Storefront journey (demo mode only, owner-approved 2026-10-17)
This section describes demo mode, not the live store. In demo mode there is no real payment, orders, email or auth.
- Routes: `/shop`, `/shop/:category`, `/product/:slug`, `/cart`, `/checkout`, `/order-confirmation`, `/search`, `/account/*`, `/about`, `/faq`, `/contact`, `/pages/shipping|returns|track-order`, policies at `/shipping`, `/refund-policy`, `/privacy-policy`, `/terms-and-conditions`. Shopify-style aliases redirect (`/collections/*`, `/products/*`, `/pages/about|faq|contact`, `/policies/*`). `/wishlist` redirects to `/shop`; `/size-guide` redirects to `/faq#sizing`.
- Cart lines are `{ productId, size, color, quantity }`; names, images and prices always come from `products.js` (`resolveLines`). "Buy now" uses a separate `directItem` and `/checkout?mode=buy-now`; it never touches the cart. A cart checkout clears the cart; a Buy now checkout clears nothing else. Quantity per line is capped at 9 and the UI says so.
- Money: whole-PKR integers, `src/lib/money.js` (demo delivery options, PKR 10,000 free-standard-delivery threshold, taxes not calculated). No discount codes or invented promotions.
- The checkout collects contact and address fields only to show the confirmation; nothing is stored or sent, and there are no card fields. Every demo form is labelled as a demo and never claims a message or email was sent. The sign-in is a demonstration: any valid email and password works and nothing is verified.
- Stock is unknown: nothing is sold out unless a product has `soldOut` or `unavailableSizes`. Never invent stock.
- Wishlist/"Save for later" was removed on purpose.
- Ponytail: `--ov-ponytail` in `store.css` uses `local('Ponytail')` with a Quattrocento fallback. No licensed file exists; add `public/fonts/ponytail-regular.woff2` and a `url()` source to bundle it.

## Commerce rules
- Never invent products, prices, reviews, stock, discounts, delivery terms or payment methods. In production these are the owner's records in the database.
- Keep the demo labels in demo mode. Never add card fields or online payment until a provider is integrated (live payment is COD and manual bank transfer only).
- Never label a photo as a brand it does not show. Requested brands without verified photos/model data stay as an empty collection (`src/data/demoListings.js`).
- Do not replace real photos with placeholders. The homepage colour showcase (ColorExplorer, GarmentTurn) uses the owner's quarter-zip photos bundled in this repo, configured in `src/lib/quarterZipShowcase.js` (see `docs/quarter-zip-showcase.md`).
- Never print or commit secrets. Document env var names only.

## Verification requirements
Before saying something works: `npm run lint`, `npm test`, `npm run build`, then check in a browser at 390, 768 and 1440 px (no horizontal overflow, console clean). For scroll, overlay or route changes, test route change, back/forward, and drawer open/close. State what you could not test (real touch swipe, Safari/Firefox, screen readers were never tested).

## Git workflow
See `CONTRIBUTING.md`. Stage intended paths only, check the staged diff for secrets and generated files, never force-push or rewrite published history.

## Known limitations
See `docs/code-audit.md`, `docs/project-handover.md` section 8 and "Still open" in `docs/production-setup-2026-11-13.md`. Current ones: newsletter signup is off until the live confirmation template and links are fixed; no monitoring/uptime alerts and no hosted restore drill yet; Vercel Hobby (non-commercial terms) and Supabase Free (pauses after 7 days without activity, no platform backups) were accepted for now; the Mailtrap sending token expires November 2027. The demo-mode images in `public/images/` include Unsplash stand-ins; live product photos are owner photos managed in Supabase Storage.

## Cart synchronization (2026-10-22)

Apply migration `20261022000100_cart_sync.sql` before deploying this frontend (also included in full-schema-setup.sql). Login waits for the catalog and merges overlapping quantities using the maximum, not addition; retries and repeated logins do not inflate quantities. Signed-in cart changes use the atomic replace_customer_cart RPC, serialized in the browser, including removals and cart-checkout clearing. Buy now leaves the cart unchanged. Changes during login loading are preserved; stale login responses are ignored after signout. Failed sync shows a bag notice and retries on reconnect or the next cart edit. Simultaneous devices use last completed snapshot write; there is no realtime collaborative cart.

## Security and operations update (2026-10-22)

Follow `docs/security-operations-changes.md`: migration 20261022000200 enables admin MFA, production writes require Turnstile, browser environment exposure is explicitly allowed, addresses save atomically, and newsletter addresses are pending until email confirmation. Use VITE_STORE_MODE=demo only for intentional demo builds. No provider adapter or hosted rollout is implied by local tests.

## Performance conventions (2026-10-22)

Backend browsing/search must use catalog_page, not assume getProducts() is the whole catalogue. getProducts() is now a bounded detail cache; protect cart/current-product details and hydrate remote cart slugs before merging. Do not restore full-catalog browser downloads or eager route imports. Run npm run check:bundle after build. Fonts are self-hosted; no Google Fonts runtime stylesheet. See docs/performance-and-scale.md for migration/measurement limits.

## Staging schema reconciliation (2026-10-23)

Existing staging qeczhyiwgvglilwqbveh matches all 14 migrations through 20261022000300; 2,201 application definition/permission entries were compared before/after recording the previously absent migration ledger. Official dry-run is up to date. Do not replay full-schema-setup.sql or seed this project. That script is for empty databases only; its newsletter pending-subscription condition now matches the migrations. Use npm run schema:reference and schema:compare plus supabase/reconciliation/postconditions.sql for future evidence. Keep recorded migrations unchanged and use forward migrations for later fixes. See docs/staging-schema-reconciliation-2026-10-23.md; ordering stays closed.

## Staging commerce email adapter (2026-10-23)

Shared mailer.js/buildDeps implement Mailtrap Sandbox API delivery for newsletter confirmation and the three existing outbox kinds. It is pinned to the existing staging project/site/sandbox, requires an exact recipient allowlist, and refuses non-test orders; there is no live endpoint. Server-only names are in supabase/email-secrets.example. Implementation passed 299 unit/125 DB/all Deno checks. Owner-approved 30-day sandbox-only API token is now configured; newsletter-subscribe/process-outbox ACTIVE v6. One synthetic hosted capture passed without database access, and temporary probe/credentials were removed. Auth SMTP is unchanged. Do not enable schedulers or drain outbox to test delivery; no hosted order/inventory writes. Actual hosted opt-in still needs valid bot protection; do not bypass it. See docs/staging-email-activation-2026-10-23.md and the adapter implementation guide for scope and at-least-once behavior.

## Staging Turnstile/newsletter (2026-10-23)
Real Managed widget is restricted to o-ld-verge.vercel.app, pre-clearance off; private key only Supabase TURNSTILE_SECRET_KEY/public key only Vercel VITE_TURNSTILE_SITE_KEY. ORDER_TEST_MODE absent. Hosted signup→Mailtrap confirmation→UI confirmation→unsubscribe verified for one controlled alias, left unsubscribed. Current staging dpl_EioQHGq9mN2W4qy8J9tVnNWYzAT2. Consent input CSS now distinguishes email/checkbox; current-width QA passed, exact390/768/1440 not claimed. No order/inventory/outbox/domain changes. Next bounded order test requires new explicit write limits; see docs/staging-turnstile-newsletter-2026-10-23.md and staging-to-launch-checklist.md.

## Completed single staging order (2026-10-23)
Supersedes the earlier no-hosted-order checkpoints for this single owner-approved run only. OV-261023-06007E7F, one OV-STAGING-TEST-20261023 unit/PKR100, real Turnstile and unpaid test COD: checkout/readback, browser+remote cart clearing, two Mailtrap captures, owner cancellation and exactly one restock passed. Customer email initially provider-rejected then captured on one controlled retry; cause unknown. Ordering closed, testmode removed, MFAtrue, fixture archived/inactive, temporarymethods off, priorcontact/policycontent restored; otherinventory identical; all15 final checks pass. No furtherorder/stock/domain permission inferred. No source/deployment/security changes for the run. Production/operations and domain/launch gates remain; disabled-payment display in admin-authenticated checkout and status-only email failure diagnostics are follow-ups. See docs/staging-single-order-test-2026-10-23.md.

Staging email diagnostics deployed2026-10-23: newsletter-subscribe/process-outbox ACTIVEv10, each downloaded mailer hash matches tested source; GET/OPTIONS-only smoke and all15 unchanged postconditions pass. No sends/orders/stock/domain activity. See docs/staging-email-rejection-2026-10-23.md. Earlier not-deployed checkpoint is historical.

## Production (2026-11-13)
Production is separate from staging: Vercel `oldverge-production` (bom1 Mumbai) + Supabase `emwxwaefekzxmwbumuik` (ap-south-1, Free plan), serving `oldverge.com` (apex primary, www redirects). Staging stays `o-ld-verge` (hnd1) + `qeczhyiwgvglilwqbveh`. Each Vercel project sets its own function region; never re-add `regions` to `vercel.json`. Catalogue was copied from staging (published content only), stock is owner-verified, products are ready to sell, COD and Allied Bank are on, and **ordering is open** (owner-approved 2026-11-13). Live email works (Mailtrap verified domain, Auth SMTP, every-minute outbox cron); one live test order passed and was cancelled. Product photos are managed in the database/Storage, not in this repo. Full record: `docs/production-setup-2026-11-13.md`. Weekly logical backups run on the owner's PC; scripts and restore procedure: `docs/backups.md`. The GitHub repository is public: never commit backups, personal data or secrets.
