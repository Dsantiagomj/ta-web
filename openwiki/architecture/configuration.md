---
type: reference
title: Environment configuration
description: Every environment variable the app, the tests and the GitHub workflows read, who sets it, and how each resolver turns it into behavior, including the cases that refuse to start.
tags: [configuration, environment, secrets, railway]
sources:
  - id: openwiki-source-5f5b95b3d6a215fa02ceb945
    resource: repo://.env.example
  - id: openwiki-source-4d1d392666be6dfdd7a91a2e
    resource: repo://.github/workflows/release.yml
  - id: openwiki-source-ea70eb6c045047448e446296
    resource: repo://.gitignore
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-7382aecd8b46a81ca66efc96
    resource: repo://lighthouserc.cjs
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-5e753d9d77984cb67aae1517
    resource: repo://playwright.config.ts
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
  - id: openwiki-source-de5a7370ff2798c2513d3fab
    resource: repo://scripts/hooks/gga-review.sh
  - id: openwiki-source-f0b0dfee6a793bb5e8050714
    resource: repo://scripts/lhci-env.ts
  - id: openwiki-source-95f46342bb37caacc4ce1dbc
    resource: repo://scripts/lhci.ts
  - id: openwiki-source-79bd1fcbc3a1d0c1d9f5aa2d
    resource: repo://scripts/refresh-game-data-task.ts
  - id: openwiki-source-13a4a70459b559cdd8e4d8fd
    resource: repo://scripts/refresh-game-data.ts
  - id: openwiki-source-b6d2ac28f484617caef7e1ad
    resource: repo://scripts/review-release.ts
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-2dcb4ef15a24888e2bf6e8b3
    resource: repo://src/instrumentation.ts
  - id: openwiki-source-f9cb4541526ba053bc7295a8
    resource: repo://src/lib/ads/ads.ts
  - id: openwiki-source-805634794c8e4fbf34a2f5bc
    resource: repo://src/lib/analytics/umami.ts
  - id: openwiki-source-23204164139c82e1f4dd2623
    resource: repo://src/lib/billing/index.ts
  - id: openwiki-source-391f2f14919e5cb5170f6c04
    resource: repo://src/lib/board/flag.ts
  - id: openwiki-source-2ad419cae2f45e97a3ca23d7
    resource: repo://src/lib/db/database-url.ts
  - id: openwiki-source-d71565e37020ac0fe77be60d
    resource: repo://src/lib/deploy/commit.ts
  - id: openwiki-source-7ee5f67e4729f9c954d220a0
    resource: repo://src/lib/deploy/liveness.ts
  - id: openwiki-source-cbc6ab52e896365649760a9f
    resource: repo://src/lib/dev-gate/design-catalog.ts
  - id: openwiki-source-6b31d93be9f7026d5af1d752
    resource: repo://src/lib/dev-gate/dev-gate.ts
  - id: openwiki-source-2ce84534e6026072681beb8b
    resource: repo://src/lib/dev-gate/robots.ts
  - id: openwiki-source-4ce5bfd40fc86e2e8680d71f
    resource: repo://src/lib/dofusdb/refresh-quests.ts
  - id: openwiki-source-2822d981a93d66cf16b99eb8
    resource: repo://src/lib/live/flag.ts
  - id: openwiki-source-7b5c191d267f6b1d8e9a9b0a
    resource: repo://src/lib/media/base-url.ts
  - id: openwiki-source-238961e68d3c736e4d4da44e
    resource: repo://src/lib/media/file-redirect.ts
  - id: openwiki-source-47a80445306e82d0ef444872
    resource: repo://src/lib/media/storage.ts
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-cff37b4ebb9dae3adf3c091e
    resource: repo://src/lib/members/client-ip.ts
  - id: openwiki-source-457fabaadd14c1a96558af3a
    resource: repo://src/lib/members/devices.ts
  - id: openwiki-source-6802397cf50b41492fd68023
    resource: repo://src/lib/members/email-webhook.ts
  - id: openwiki-source-6d4ab1d58a468edfa40898e0
    resource: repo://src/lib/members/email.ts
  - id: openwiki-source-e6036bd3951b645f5c24a4c3
    resource: repo://src/lib/members/flags.ts
  - id: openwiki-source-b28aa05db6178a52e6ca44a1
    resource: repo://src/lib/members/gift.ts
  - id: openwiki-source-e7325bc699490ae33cd7cdc6
    resource: repo://src/lib/members/oauth-tokens.ts
  - id: openwiki-source-c9f06609350d992abb6b4550
    resource: repo://src/lib/members/sign-up-cap.ts
  - id: openwiki-source-eb5616af87a3f76ccfc3760e
    resource: repo://src/lib/members/social.ts
  - id: openwiki-source-c31449ae998e78dd836b84bc
    resource: repo://src/lib/monitoring/sentry.ts
  - id: openwiki-source-b8d4f279e5701176cf6805d4
    resource: repo://src/lib/redirects/known-slugs.ts
  - id: openwiki-source-b763b1a62b9ccc8268a46f78
    resource: repo://src/lib/site/boot-checks.ts
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-e917033cef40494d844249a6
    resource: repo://src/lib/site/live.ts
  - id: openwiki-source-2e24cfbb628a19f71e2bf154
    resource: repo://src/lib/site/origin.ts
  - id: openwiki-source-3adf5daf916797fac221f9d0
    resource: repo://src/lib/site/panel-host.ts
  - id: openwiki-source-87c8ca3b9bb3d573f13ceddf
    resource: repo://src/lib/support/config.ts
  - id: openwiki-source-f3d4bd8f46e919f2de13fd2a
    resource: repo://src/lib/trades/flag.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
  - id: openwiki-source-15d81576125ffd9d62dc8605
    resource: repo://tests/e2e/app-server.ts
  - id: openwiki-source-a691469d98d0246cdda073e4
    resource: repo://tests/e2e/cloudflare-access.ts
  - id: openwiki-source-9484de14d1905b6558564507
    resource: repo://tests/e2e/maquetacion.spec.ts
  - id: openwiki-source-ba0c02c20c1203ccdd8a9159
    resource: repo://tests/integration/env.ts
  - id: openwiki-source-e73350ef868f2379d51909ed
    resource: repo://tests/unit/dofusdb-write-concurrency.test.ts
  - id: openwiki-source-6d7290acd85912e8a5ebb6cc
    resource: repo://tests/unit/railway-config.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Environment configuration

The app reads all of its configuration from environment variables. `.env.example` lists each one with a comment, and AGENTS.md requires a new variable to be added there in the same change that starts reading it. `.env*` files are git-ignored except `.env.example`; server-only variables never carry the `NEXT_PUBLIC_` prefix.

Each group of variables has one small resolver function that takes an `env` record instead of reading `process.env` directly. That keeps the rules unit-testable and puts the fail-closed decisions in one place.

## Variables by owner

| Variable | Read by | Set where |
|---|---|---|
| `DATABASE_URL` | `resolveDatabaseUrl` (`src/lib/db/database-url.ts`) | `.env` locally, Railway (a reference to the project's `Postgres` service, `${{Postgres.DATABASE_URL}}`), CI job env |
| `DATABASE_URL_DIRECT` | `resolveDatabaseUrl`, only when `DATABASE_CONNECTION=direct` | Only for a database behind a pooler: its non-pooled URL. Railway has no pooler and does not declare it; tests set it equal to `DATABASE_URL` |
| `DATABASE_CONNECTION` | `resolveDatabaseUrl` | The `pnpm migrate` script sets it to `direct` (`pnpm migrate:deploy`, Railway's pre-deploy, first waits for the database and then runs it); never set by hand |
| `PAYLOAD_SECRET` | `src/payload.config.ts`; `lookupToken` (`src/lib/redirects/known-slugs.ts`) derives from it the header with which the proxy calls `/slug-conocido` | `.env`, Railway, CI (a dummy value) |
| `NEXT_PUBLIC_SITE_URL` | `siteUrl` and `SITE_URL` in `src/lib/site/origin.ts`: `metadataBase` in `src/app/(frontend)/layout.tsx`, canonical URLs, the JSON-LD, the `robots.txt` sitemap line, `/sitemap.xml` and the `Location` of legacy redirects. Trailing slashes are dropped. Required in production; development and tests fall back to `http://localhost:3000` | `.env`, Railway; the E2E and Lighthouse servers set it to their own `localhost` port |
| `PANEL_URL` | `panelOrigin`, `panelAuth` and `routeByHost` (`src/lib/site/panel-host.ts`): the Payload panel's own origin, without a trailing slash. With it, the proxy sends `/admin` and `/vista-previa` from the site host to the panel host and Payload's `serverURL`, `csrf` and session cookies point at it; empty or equal to the site origin, the panel stays on the site's origin. A value that is not an http(s) URL throws. In production with `ADS_ENABLED=1` it is mandatory: `assertSafeBoot` (`src/lib/site/boot-checks.ts`, run from `src/instrumentation.ts`) stops the process when the panel has no host of its own, so Railway keeps the previous deploy. See [Panel host](../operations/panel-host.md) | Railway `web` (`https://panel.torrentearcano.com` in production, empty in dev); empty locally and in tests |
| `MEMBERS_ENABLED`, `MEMBERS_BETA`, `MEMBERS_BETA_EMAILS` | `membersMode` (`src/lib/members/flags.ts`): without `MEMBERS_ENABLED=1` accounts are `off` and the member routes answer 404; with it, `MEMBERS_BETA=1` or a non-blank `MEMBERS_BETA_EMAILS` (comma-separated, case-insensitive) is a closed `beta`, otherwise accounts are open to everyone. In beta the allowed emails are this list plus the panel's «Testers de la beta» collection. See [Member accounts and sign-in](../members/accounts-and-auth.md) | Railway `web`, per environment |
| `MEMBERS_EMAIL_SIGNUPS_PER_DAY`, `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY`, `MEMBERS_SIGNUPS_PER_DEVICE` | `emailSignUpsPerDay` and `emailSignUpsPerIpPerDay` (`src/lib/members/sign-up-cap.ts`) and `signUpsPerDevice` (`src/lib/members/devices.ts`): email and password accounts per UTC day (default 50, `0` closes email sign-up), the same per IP or IPv6 /64 per UTC day (default 10) and accounts one browser registers in 30 days with any method (default 3). An invalid value falls back to the default. See [Sign-up limits and account blocks](../members/sign-up-limits-and-blocks.md) | `MEMBERS_EMAIL_SIGNUPS_PER_DAY` is declared with `preserve()` on Railway `web` (empty means 50); the other two are unset and take their defaults |
| `BOARD_ENABLED` | `boardEnabled` (`src/lib/board/flag.ts`): the notice board exists only with accounts on and `BOARD_ENABLED=1`; otherwise its routes answer 404 and nothing names it (see [Notice board](../members/notice-board.md)) | Railway web service, `preserve()` |
| `TRADES_ENABLED` | `tradesEnabled` (`src/lib/trades/flag.ts`): the soul trades exist only with accounts on and `TRADES_ENABLED=1`, the same way (see [Soul trades](../members/soul-trades.md)) | Railway web service, `preserve()` |
| `LIVE_DISABLED` | `liveEnabled` (`src/lib/live/flag.ts`): the live channel exists while the board or the trades do, and `LIVE_DISABLED=1` turns off only the channel; both features keep working and catch up on reload (see [Live channel](live-channel.md)) | Railway web service, `preserve()` |
| `MEMBERS_GIFT_DISABLED` | `giftOpen` (`src/lib/members/gift.ts`): `1` ends before its date the Christmas gift of Premium that new accounts get until 2026-12-31, and the lines that announce it; accounts that already got it keep it | Railway web service, `preserve()` |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | `src/lib/members/auth.ts`: the secret signs the session cookies (32 characters or more, required in production) and encrypts the Google and Discord tokens stored with each account (`src/lib/members/oauth-tokens.ts`), so it needs no extra key; the URL is the public origin and falls back to `NEXT_PUBLIC_SITE_URL` | Railway `web`, one secret per environment; a new secret signs everyone out |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | `memberSocialProviders` (`src/lib/members/social.ts`): each provider turns on only with both values of its pair | Not set yet in either environment |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | The Turnstile captcha on sign-up, password reset and verification resend: the server checks with the secret (`src/lib/members/auth.ts`), required in production, and outside it no secret means no Turnstile; the `/entrar` screens draw the widget with the public site key | Railway `web`, one widget per hostname |
| `EDGE_SECRET` | `edgeSecretFrom`, `cameThroughEdge` and `withTrustedClientIp` (`src/lib/members/client-ip.ts`): `/api/auth` trusts `cf-connecting-ip` only when the `x-ta-edge` header carries this value, otherwise it uses Railway's `X-Real-IP`; with `PANEL_URL` the panel host answers only requests that carry it; required in production | Railway `web` and the Cloudflare Transform Rule that adds `x-ta-edge`, changed in the same step |
| `RESEND_API_KEY`, `MEMBER_EMAIL_FROM` | `src/lib/members/email.ts` and `email-resend.ts`: member emails go through Resend; without the key, sending fails in production and nothing is sent locally. The sender defaults to `Torrente Arcano <cuentas@torrentearcano.com>` | Railway `web`, a sending-only key per environment |
| `RESEND_WEBHOOK_SECRET` | `handleCorreoWebhook` (`src/lib/members/email-webhook.ts`): the `whsec_` signing key of the Resend webhook for bounces and complaints; without it `POST /api/correo/webhook` answers 404 | Railway `web` |
| `MEMBER_EMAIL_OUTBOX`, `E2E_OUTBOX_ALLOWED` | `src/lib/members/email.ts`: with a folder, each member email is written there as JSON instead of being sent; under `NODE_ENV=production` it throws unless `E2E_OUTBOX_ALLOWED=1` | Only the Playwright account servers; never a deployment |
| `BILLING_PROVIDER`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_SERVER`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_ENVIRONMENT` | `getBilling` (`src/lib/billing/index.ts`): `polar` or `paddle` picks the adapter and names the missing secrets; empty turns billing off. See [Premium entitlements and billing](../members/premium-and-billing.md) | Not set yet: the closed beta grants Premium by hand |
| `KOFI_WEBHOOK_TOKEN` | `kofiToken` (`src/lib/support/config.ts`): the verification token of Ko-fi's webhook, set in Ko-fi with the URL `<origin>/api/apoyos/kofi`. With it and member accounts on, a Ko-fi donation gives Premium; empty or with accounts off, the route answers 404. See [Ko-fi donations for Premium](../members/kofi-support.md) | Railway web service, `preserve()` |
| `APP_ENV` | `isDevEnvironment` (the `noindex` header, `robots.txt`, the `/sistema` catalog), `sentryServerOptions` | Railway `dev` sets `dev`; empty locally and in production |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`, `MEDIA_BASE_URL` | `readS3Settings` (`src/lib/media/storage.ts`); `MEDIA_BASE_URL` is read in one place for everything that only draws (`mediaBaseUrl` in `src/lib/media/base-url.ts`, which does not import the S3 SDK): `mediaFileRedirect` in the proxy (`src/lib/media/file-redirect.ts`) and the world map tiles of the guide, achievement and metalogros pages; its origin joins the CSP `img-src` (`contentSecurityPolicy` in `src/lib/site/csp.ts`) | Railway |
| `MALLOC_ARENA_MAX` | glibc's malloc, not the app: at most two allocator arenas, so the Next process returns freed memory instead of holding it in up to eight arenas per core | Railway sets `2` on `web`; `pnpm start` sets `2` too |
| `MEDIA_STATIC_DIR` | `src/lib/media/static-dir.ts`: another folder instead of `./media` when there is no R2 | Not needed by hand: the E2E and Lighthouse servers set it to `media/test/<database>`, one folder per test database |
| `TWITCH_LIVE_URL` | `liveUrl` (`src/lib/site/live.ts`): the Cloudflare Worker that says whether Torre is live on Twitch, for the home page. Empty means Torre's worker (`TWITCH_LIVE_URL` constant); `off` never asks and the home page is never live | Empty in deployments; the E2E and Lighthouse servers set `off` |
| `UMAMI_HOST`, `UMAMI_WEBSITE_ID` | `umamiConfig` (`src/lib/analytics/umami.ts`): Umami's URL and the website's UUID; the host's origin joins the CSP `connect-src`. Both valid or no tracker renders; never on the dev environment; read when a page is generated (public pages are ISR), so a change needs a restart and reaches a stored page when it regenerates | Railway production only (preserved secrets); the test servers blank them, except the E2E analytics server. See [Analytics with Umami](../operations/analytics.md) |
| `ADS_ENABLED` | `adsEnabled` (`src/lib/ads/ads.ts`): `1` loads the ad networks of the «Publicidad» global on the public site, except for premium members, and opens `https:` in the CSP of the pages that may carry ads; never on the dev environment. Read on each request. See [Advertising](../operations/advertising.md) | Railway production only, set by hand once AdSense's consent message is published; the test and Lighthouse servers blank it |
| `CDN_PURGE_TOKEN` | `cdnPurgeConfig` (`src/lib/site/cdn-purge.ts`): a Railway project token of the production environment with which every panel save purges the CDN's HTML, together with the `RAILWAY_SERVICE_ID` and `RAILWAY_ENVIRONMENT_ID` Railway injects; without it nothing is purged and published changes show within a day. See [Cache revalidation](cache-revalidation.md) | Railway production only (dev has no CDN) |
| `NEXT_DIST_DIR` | `next.config.ts` `distDir`; `.next` when empty | Only `analyticsWebServer` (`tests/e2e/app-server.ts`), which runs on a copy of the build in `.next-analytics`: stored ISR pages carry the environment they were generated with, so two servers with different environments cannot share one build folder |
| `SENTRY_DSN` | `sentryServerOptions` (`src/lib/monitoring/sentry.ts`); `sentryReportUri` in `src/lib/site/csp.ts` derives from it the CSP `report-uri`, under the same conditions, and leaves it out of documents that serve ads | Railway |
| `SENTRY_AUTH_TOKEN` | `next.config.ts`, at build time | Railway (declared, not yet populated) |
| `DOFUSDB_WRITE_CONCURRENCY` | `writeConcurrencyFromEnv` (`src/lib/dofusdb/refresh-quests.ts`), only for `pnpm data:refresh` (alias `pnpm data:quests`) | `.env` or the shell; empty means 8 |
| `GIT_COMMIT_SHA` | `deployedCommit` (`src/lib/deploy/commit.ts`) | The release workflow, for production |
| `APP_VERSION` | `resolveVersion` (`src/lib/deploy/liveness.ts`) | The release workflow, for production; falls back to the `package.json` version |
| `RAILWAY_GIT_COMMIT_SHA`, `RAILWAY_ENVIRONMENT_NAME` | `deployedCommit`, `isDevEnvironment`, Sentry | Injected by Railway |
| `E2E_PORT`, `E2E_DEV_GATE_PORT`, `E2E_ANALYTICS_PORT`, `E2E_SKIP_BUILD` | Playwright configs (`E2E_ANALYTICS_PORT`: the second `pnpm test:e2e` server, with Umami on; default `E2E_PORT` + 2); `pnpm test:lhci` also reads `E2E_SKIP_BUILD` | `.env` or the shell |
| `E2E_DESIGN_CATALOG` | `isDesignCatalogEnabled` (`src/lib/dev-gate/design-catalog.ts`): `1` opens `/sistema` on a production build | Only `playwright.config.ts`, for the `pnpm test:e2e` app; never a deployed environment |
| `CHROME_PATH` | `scripts/lhci.ts`: the browser Lighthouse measures with; Playwright's Chromium when empty | The process environment only, not `.env` |
| `LHCI_PORT` | `scripts/lhci.ts`: the port of the app Lighthouse measures; 3110 when empty, so two worktrees can measure at once | The process environment only |
| `SMOKE_BASE_URL` | `playwright.config.ts` | The shell or the smoke workflow; never `.env` |
| `SMOKE_CF_ACCESS_CLIENT_ID`, `SMOKE_CF_ACCESS_CLIENT_SECRET` | `tests/e2e/cloudflare-access.ts`: the Cloudflare Access service token with which the production smoke enters `/admin`. Both or neither; with only one the smoke fails | The shell, or the smoke workflow from repository secrets |
| `SMOKE_PANEL_URL` | The panel smoke (`tests/e2e/smoke-panel.spec.ts`): the panel's own origin (production's `PANEL_URL`); empty, the smoke looks for `/admin` under `SMOKE_BASE_URL`. The Access service token is only sent to this origin | The shell, or the smoke workflow |
| `RAILWAY_TOKEN`, `PROD_URL`, `DEV_URL` | GitHub workflows only | GitHub environment secrets and repository variables |
| `GGA_CLAUDE_MODEL` | `scripts/hooks/gga-review.sh`: exported as `ANTHROPIC_MODEL` for the per-commit gga review; empty means `claude-sonnet-5-5` | The shell; local tooling only, the app never reads it |
| `LHCI_SHARD` | `lighthouserc.cjs`: `part/total` (CI passes `1/4` to `4/4`) measures one contiguous part of the page list; unset measures every page; a malformed value or more parts than pages throws | CI's four budget jobs; unset locally |
| `RELEASE_REVIEW_MODEL`, `RELEASE_REVIEW_JOBS`, `RELEASE_REVIEW_TIMEOUT_MINUTES`, `RELEASE_REVIEW_BATCH_CHARS` | `scripts/review-release.ts` (`pnpm review:release`): model, parallel batches, minutes per batch and diff characters per batch; empty means `fable`, 3, 20 and 120000 | The shell; local tooling only. See [Release review](../workflows/release-review.md) |
| `LAYOUT_LINT_PANEL_LOGIN`, `LAYOUT_LINT_PANEL_EMAIL`, `LAYOUT_LINT_PANEL_PASSWORD`, `LAYOUT_LINT_PATHS` | `tests/e2e/maquetacion.spec.ts`, the layout review, when it runs against a deployment through `SMOKE_BASE_URL`. There it only reads, unless `LAYOUT_LINT_PANEL_LOGIN` is exactly `1` and both credentials are set: then it signs in to that environment's panel to lint the draft previews, which writes a session it closes at the end. `LAYOUT_LINT_PATHS` adds comma-separated routes. Locally the spec uses the seeded panel account and ignores the credentials | The process environment; local tooling only. See [Test suites](../testing/test-suites.md) |

`NODE_ENV`, `NEXT_PHASE` and `CI` come from Next.js and GitHub Actions and are not listed in `.env.example`.

## Resolvers and their failure modes

### Database URL

`resolveDatabaseUrl` picks the connection string in this order:

1. `DATABASE_URL_DIRECT`, but only when `DATABASE_CONNECTION` is `direct` (set by `pnpm migrate`).
2. `DATABASE_URL`, which always wins over the local default.
3. If neither is set and `NODE_ENV` is `production` outside the build phase, it throws. Production never falls back to a local database.
4. Otherwise the embedded development database from `pnpm db:dev`.

`next build` sets `NEXT_PHASE=phase-production-build` and opens no connections, so the build succeeds without a database URL. See [Database and migrations](../data/database.md).

### Media storage

`readS3Settings` treats the four required S3 variables as all-or-nothing. With none set it returns `null` and Payload writes uploads to `./media`. With some but not all set it throws at startup and names the missing ones, so a half-configured production never silently writes to the container disk. `S3_REGION` defaults to `auto` and `MEDIA_BASE_URL` loses any trailing slash. See [Media storage](../media/storage.md). Code that only needs the domain reads it through `mediaBaseUrl` (`src/lib/media/base-url.ts`): trimmed, without a trailing slash, and empty where there is none (local and tests, where the map tiles fall back to the Twelve's drawing). With `MEDIA_BASE_URL` set, the proxy also answers `GET` and `HEAD` requests for `/api/media/file/<name>` with a 301 to the same file on that domain, because storage-s3 stops serving that path while pages kept in the CDN and outside links still ask for it.

### Dev environment detection

`isDevEnvironment` returns true when either `APP_ENV` or `RAILWAY_ENVIRONMENT_NAME` equals `dev`, ignoring case and surrounding spaces. The proxy, `robots.txt`, the design catalog and the Sentry environment all use it. Dev is public, with no basic auth: when dev is detected, the proxy adds `X-Robots-Tag: noindex, nofollow` to every response (the last of its steps, after the blocked-crawler 403, the media redirect, the canonical host and the legacy redirects) and `robots.txt` disallows everything. See [Dev environment gate](../operations/dev-gate.md).

### The public origin

`siteUrl(env, fallback)` in `src/lib/site/origin.ts` returns `NEXT_PUBLIC_SITE_URL` trimmed and without trailing slashes. When the variable is missing it returns the fallback (`http://localhost:3000` by default), except when `NODE_ENV` is `production` outside `next build` (`NEXT_PHASE` is not `phase-production-build`): then it throws, like the database URL does. The public origin never comes from the request, because behind Railway's proxy the request only knows the internal host. `SITE_URL` is `siteUrl(process.env)`, read once when the server starts. The proxy calls `siteUrl` with the request's own origin as the fallback when it builds a redirect (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)).

### Sentry

`sentryServerOptions` returns options only when `SENTRY_DSN` is set and the environment resolves to `dev` or `production` (through `APP_ENV` or `RAILWAY_ENVIRONMENT_NAME`). Locally and in CI it returns `undefined` and the SDK never initializes. When it returns options, they include `beforeSend: scrubSentryEvent`, which strips personal data before an event leaves the server. See [Error monitoring with Sentry](../operations/error-monitoring.md).

### Deployed commit

`deployedCommit` returns the first non-blank value of `RAILWAY_GIT_COMMIT_SHA` and then `GIT_COMMIT_SHA`. Railway injects the first for git-sourced deploys (dev). Production is deployed with `railway up`, which uploads files without git metadata, so the release workflow writes `GIT_COMMIT_SHA` before deploying. The health endpoint reports `dev` when neither exists.

### Deployed version

`resolveVersion` returns `APP_VERSION` (trimmed) or, when it is missing or blank, the `package.json` version. `package.json` stays at `0.0.0` and is not bumped per release; instead the release workflow writes the tag's version, without the `v`, to `APP_VERSION` on the production service next to `GIT_COMMIT_SHA`. Dev and local runs therefore report the `package.json` version.

### DofusDB write concurrency

`writeConcurrencyFromEnv` reads `DOFUSDB_WRITE_CONCURRENCY` for `pnpm data:refresh` (`scripts/refresh-game-data-task.ts`, which `scripts/refresh-game-data.ts` loads before it starts Payload; `pnpm data:quests` is an alias). Empty or unset gives `DEFAULT_WRITE_CONCURRENCY`, 8. Any value that is not a whole number of at least 1 (`0`, `-2`, `1.5`, `ocho`) throws instead of falling back to the default. The script reads it before starting Payload, so a typo fails at once. Each concurrent write holds one connection from the Postgres pool, whose `max` is 10 (pg's default, written out in `src/payload.config.ts` because during a deploy two webs share the database with `game-data` and the backup), so `.env.example` advises staying at 9 or below. See [DofusDB game data refresh](../data/dofusdb-refresh.md#write-concurrency).

## Railway variable declarations

The web service runs one replica per region (`replicas: { [REGION]: 1 }`), because the live channel keeps its connections in the process memory and a second replica would not reach members connected to the other one.

`.railway/railway.ts` declares every Railway variable for the `web` service. Secrets use `preserve()`, which keeps the value already stored in Railway and never creates one, so secrets are entered in the Railway dashboard. `DATABASE_URL` is not a secret to enter: it is a reference to the `Postgres` service of the same project, reached over the private network, and with no pooler in front migrations use it too. A variable missing from this file is deleted by `railway config apply`, so any new Railway variable must be declared here first. The member account, email, Turnstile, edge and webhook variables are also declared with `preserve()`: their values are set on the `web` service by hand (`README.md`, «Secrets per environment»), and the declaration only keeps `railway config apply` from deleting them. The file sets `APP_ENV=dev` only for `dev`, and `GIT_COMMIT_SHA`, `APP_VERSION`, `UMAMI_HOST` and `UMAMI_WEBSITE_ID` only for `production`. Both environments set `RAILPACK_NODE_VERSION` and `MALLOC_ARENA_MAX=2`: glibc creates up to eight malloc arenas per core and does not return what is left loose in each, and the Next process took 970 MB with a 160-310 MB heap. The web service starts Next with `node --no-deprecation --max-semi-space-size=16 node_modules/next/dist/bin/next start`, the same options as `pnpm start` without pnpm kept alive as a parent process (see [Deployment](../operations/deployment.md)).

The `web` service sets `sleepApplication` only in `dev`: dev sleeps after a few minutes without traffic and the first visit wakes it, which is also why dev has no uptime monitor. Dev's `Postgres` sleeps with it: `database()` only takes the region as a deploy option, so the file spreads the database resource and adds `sleepApplication: true` to its `deploy` only in dev. Production declares neither `sleepApplication` nor `restartPolicyType` (Railway's default, `ON_FAILURE`, applies in both environments), because declaring them made every `railway config plan` propose a change. When dev `web` sleeps it closes its connections, and the next private-network connection wakes the database. Production's database never sleeps.

Only `production` declares the `game-data` service; for `dev` the file returns the project with the web service alone, because dev reads the production bucket with a read-only token and cannot create media. `game-data` is the weekly `pnpm data:refresh --schedule` cron task, on Wednesdays at 05:00 UTC (midnight in Colombia). Its `DATABASE_URL` is the same reference to the `Postgres` service, and its other variables are references to the `web` service's (`PAYLOAD_SECRET`, the `S3_*` set, `MEDIA_BASE_URL`, `SENTRY_DSN` and `NEXT_PUBLIC_SITE_URL`), plus `RAILPACK_NODE_VERSION`, and `GIT_COMMIT_SHA` is a reference to the web's, so the task's Sentry errors carry the release commit. It needs no secret of its own. Production also declares the `db-backup` cron service. Its variables are the same `DATABASE_URL` reference, the R2 backup bucket and its scoped token (`BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY`, declared with `preserve()`), and `SENTRY_DSN` as a reference to the web's, used for the cron check-in (see [Deployment](../operations/deployment.md)).

## Test isolation from real databases

Tests never trust a `DATABASE_URL` that might come from `.env`:

- The Playwright configs load only the four `E2E_*` keys from `.env` (`loadE2eEnvFromFile` in `tests/e2e/app-server.ts`), and the smoke variables only from the process environment.
- `pnpm test:lhci` loads the same keys through `loadE2eEnvFromFile`, then overrides the app's environment with `lhciEnv` (`scripts/lhci-env.ts`): its own database for both URLs, a dummy `PAYLOAD_SECRET` when none is set, `NEXT_PUBLIC_SITE_URL` set to the local server, `APP_ENV` blank so it measures the public site rather than the dev gate, every `S3_*` variable and `MEDIA_BASE_URL` blank with `MEDIA_STATIC_DIR` set to its database's folder, `TWITCH_LIVE_URL=off`, both `UMAMI_*` blank and `ADS_ENABLED` blank, so the budget measures only the site's own JavaScript. See [Performance budgets](../testing/performance-budgets.md).
- E2E servers and the integration setup set `DATABASE_URL_DIRECT` to the same value as `DATABASE_URL`, because `pnpm migrate` prefers the direct URL and a value inherited from the shell would migrate a real database. The E2E app server (`appEnv`) also blanks every `S3_*` variable and `MEDIA_BASE_URL` and points `MEDIA_STATIC_DIR` at its database's own folder, so the seeded image goes to local disk; it sets `TWITCH_LIVE_URL=off` and blanks both `UMAMI_*` and `ADS_ENABLED`, so the tests never reach the network, count a visit or load ads. Only `analyticsWebServer`, the second server, turns Umami on against `https://umami.e2e.invalid`, on its own copy of the build (`NEXT_DIST_DIR=.next-analytics`, made by `scripts/copy-build.ts`).
- `integrationEnv` blanks every `S3_*` variable and `MEDIA_BASE_URL`, so integration uploads go to local disk.

See [Test suites](../testing/test-suites.md).
