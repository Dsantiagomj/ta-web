---
type: workflow
title: Local development
description: How to set up and run ta-web on a laptop with no Docker or system Postgres, the scripts you use day to day, how to change the schema, and how to reset local data.
tags: [development, setup, pnpm, postgres, workflow]
sources:
  - id: openwiki-source-5f5b95b3d6a215fa02ceb945
    resource: repo://.env.example
  - id: openwiki-source-f5a489e5822d87c0b8fc66ef
    resource: repo://.mcp.json
  - id: openwiki-source-7c03237a6b57ffb3e526a51b
    resource: repo://.nvmrc
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-7382aecd8b46a81ca66efc96
    resource: repo://lighthouserc.cjs
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-40275cb92c3610938f16ade3
    resource: repo://pnpm-workspace.yaml
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
  - id: openwiki-source-df920c845ac739b66691fa24
    resource: repo://scripts/build-block-thumbnails.ts
  - id: openwiki-source-a9a5246828020bff813ba3c3
    resource: repo://scripts/build-game-images.ts
  - id: openwiki-source-89f6dc54ef4a053fd767b1cd
    resource: repo://scripts/build-world-tiles.ts
  - id: openwiki-source-b90748180e499c1a3cece1bd
    resource: repo://scripts/changelog.ts
  - id: openwiki-source-9e9b5d590910f91687420cd8
    resource: repo://scripts/create-migration.ts
  - id: openwiki-source-71c840280649a7620f8e010f
    resource: repo://scripts/db-dev.ts
  - id: openwiki-source-b086b6b1802f507b0e5a4c8f
    resource: repo://scripts/dungeon-notes.ts
  - id: openwiki-source-b93a596b572b2dc48a8b7bb3
    resource: repo://scripts/import/import-checklist-captures.ts
  - id: openwiki-source-e26df9e60d30615aa50a4aa6
    resource: repo://scripts/import/import-checklist-progression.ts
  - id: openwiki-source-95f46342bb37caacc4ce1dbc
    resource: repo://scripts/lhci.ts
  - id: openwiki-source-3afed8861dcfde25369bd3e5
    resource: repo://scripts/links-audit.ts
  - id: openwiki-source-52bd7f492006181f268b8ce3
    resource: repo://scripts/media-sizes.ts
  - id: openwiki-source-daca0c6ab730b2b5e2b2ff66
    resource: repo://scripts/migration-snapshots.ts
  - id: openwiki-source-33ad486717598ac43a299bf8
    resource: repo://scripts/old-game-images.ts
  - id: openwiki-source-7ad9a198e69c253980868284
    resource: repo://scripts/redirects/build-stub-redirects.ts
  - id: openwiki-source-13a4a70459b559cdd8e4d8fd
    resource: repo://scripts/refresh-game-data.ts
  - id: openwiki-source-92731ee12f8edc4d50be198e
    resource: repo://scripts/seed-site-copy.ts
  - id: openwiki-source-8092c7bdb3b37e9aac9fb6ad
    resource: repo://scripts/stale-pages-notice.ts
  - id: openwiki-source-329138b63b2cdac2f89c95ad
    resource: repo://scripts/wait-for-db.ts
  - id: openwiki-source-4a5208ee002f2e6da1e00546
    resource: repo://scripts/zone-backgrounds.ts
  - id: openwiki-source-102ac9d3e731f9c02830d89f
    resource: repo://src/app/(frontend)/sistema/page.tsx
  - id: openwiki-source-2ad419cae2f45e97a3ca23d7
    resource: repo://src/lib/db/database-url.ts
  - id: openwiki-source-a41c2d29d2458115330bad58
    resource: repo://src/lib/db/wait-for-database.ts
  - id: openwiki-source-4ce5bfd40fc86e2e8680d71f
    resource: repo://src/lib/dofusdb/refresh-quests.ts
  - id: openwiki-source-afd568aad5a36487f9e5fdbc
    resource: repo://src/lib/dofusdude/release.ts
  - id: openwiki-source-d9d18cd38a41b4aa7eba11eb
    resource: repo://src/lib/game-data/lost-rows.ts
  - id: openwiki-source-eb5616af87a3f76ccfc3760e
    resource: repo://src/lib/members/social.ts
  - id: openwiki-source-4cd5acba535d7e293dbbf2dd
    resource: repo://src/lib/site-copy/seed.ts
  - id: openwiki-source-6f246de931b87d349e0052c4
    resource: repo://src/lib/site/stale-pages.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
  - id: openwiki-source-5db8a19b61baf85b34ca8da2
    resource: repo://tests/unit/stale-pages-notice.test.ts
  - id: openwiki-source-5aa24ca81d57174a70968ace
    resource: repo://tests/unit/start-script.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Local development

## Prerequisites

- Node 24, at least 24.22.3 (`engines.node` is `>=24.22.3 <25`; `.nvmrc` says `24`).
- pnpm 11 (`packageManager` pins `pnpm@11.24.0`; `corepack enable` picks it up).
- No Docker and no local Postgres: `pnpm db:dev` runs Postgres 17 from the `embedded-postgres` package.
- Optional, for the AI review in the pre-commit hook: `gga` and a logged-in Claude Code CLI. Without `gga` the hook warns and continues.

`pnpm-workspace.yaml` lists the packages allowed to run install scripts (pnpm 11 blocks them by default): `esbuild`, `lefthook` (installs the git hooks) and the platform builds of `@embedded-postgres/*`.

## First run

```sh
pnpm install          # also installs the git hooks
cp .env.example .env  # then set PAYLOAD_SECRET (openssl rand -hex 32)
pnpm db:dev           # terminal 1: Postgres on 127.0.0.1:54329, data in .postgres/
pnpm dev              # terminal 2: http://localhost:3000, panel at /admin
```

With `DATABASE_URL` empty, the app connects to the `ta_web` database of `pnpm db:dev`. Setting `DATABASE_URL` (for example to another Postgres server) always wins, and `pnpm db:dev` prints a warning when it is set. On an empty database, `/admin` asks you to create the first panel user. The deployed databases are Railway Postgres services reachable only over Railway's private network, so a script that must write to dev or production runs inside the web service (`railway ssh -s web -e dev`, then the script with `--remote`).

Uploads go to `./media` unless the four required `S3_*` variables are set. Setting only some of them stops the app at startup. `MEDIA_STATIC_DIR` picks another folder; you never need to set it, because the E2E and Lighthouse CI servers already use `media/test/<database>`, one folder per test database. See [Media storage](../media/storage.md).

Member accounts stay off locally unless you set `MEMBERS_ENABLED=1`; with it off, `/api/auth/*`, `/api/me` and `/api/progress` answer 404 and the header shows no entry. In production they also need `BETTER_AUTH_SECRET` (32 characters or more), `TURNSTILE_SECRET_KEY` and `EDGE_SECRET`; locally, without a Turnstile secret there is no challenge, and the `/entrar` screens draw the widget with `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (Cloudflare publishes always-passing and always-failing test keys); `MEMBERS_BETA_EMAILS` limits sign-up and sign-in to a list, and `MEMBERS_BETA=1` turns the closed beta on even with that list empty, adding the panel's «Testers de la beta»; Google and Discord sign-in each turn on only with both of their client variables, and with no `RESEND_API_KEY` no member mail is sent locally. `MEMBERS_EMAIL_SIGNUPS_PER_DAY` (default 50, `0` closes email sign-up), `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY` (default 10; the second half of the day goes to networks with no email sign-up that day, one account each) and `MEMBERS_SIGNUPS_PER_DEVICE` (default 3 per browser in 30 days) can stay empty; see [Sign-up limits and account blocks](../members/sign-up-limits-and-blocks.md). So can `MEMBERS_FREE_SESSIONS`, the number of devices a free account keeps signed in (default 2; signing in on one more closes the oldest, and Premium has no limit; see [Premium entitlements and billing](../members/premium-and-billing.md#device-limit-on-free-accounts)). `KOFI_WEBHOOK_TOKEN` is the token of Ko-fi's donation notices, whose URL is `<origin>/api/apoyos/kofi`; with it a donation from 4 euros gives 30 days of Premium, and empty, the route answers 404 (see [Ko-fi support](../members/kofi-support.md)). `RESEND_WEBHOOK_SECRET` signs Resend's bounce and complaint webhook; without it `/api/correo/webhook` answers 404. `BILLING_PROVIDER` (`polar` or `paddle`) stays empty, which turns billing off. `BOARD_ENABLED=1` turns on the notice board and `TRADES_ENABLED=1` the soul trades; both also need the accounts, and with any other value their routes answer 404 and nothing names them. `LIVE_DISABLED=1` turns off the live updates without touching the board or the trades, which then catch up on reload. `MEMBERS_GIFT_DISABLED=1` ends the Christmas gift for new accounts before its date; who already got it keeps it. See [Member accounts and sign-in](../members/accounts-and-auth.md) and [Premium entitlements and billing](../members/premium-and-billing.md).

The other optional variables in `.env.example` can stay empty locally: `TWITCH_LIVE_URL` (`off` never asks Torre's worker whether he is live), `UMAMI_HOST` and `UMAMI_WEBSITE_ID` (analytics, production only; see [Analytics with Umami](../operations/analytics.md)), `ADS_ENABLED` (`1` loads the ads, production only, never in dev, and only with `PANEL_URL`: without it the production process refuses to start; see [Advertising](../operations/advertising.md)), `CDN_PURGE_TOKEN` (a Railway token with which a panel save empties the CDN's HTML; production only, because dev has no CDN) and `PANEL_URL` (the panel's own origin; empty keeps the panel on the site's origin; see [Panel host](../operations/panel-host.md)). The origins of `MEDIA_BASE_URL` and `UMAMI_HOST` also enter the Content-Security-Policy (see [Security headers and Content-Security-Policy](../operations/security-headers-and-csp.md)). `SMOKE_BASE_URL`, `SMOKE_PANEL_URL`, `SMOKE_CF_ACCESS_CLIENT_ID` and `SMOKE_CF_ACCESS_CLIENT_SECRET` are read only from the shell, for `pnpm test:smoke` against a deployed site; `SMOKE_PANEL_URL` names the panel's own host when it has one, the Access token is sent only to that origin, and the two Access variables go together (see [Test suites](../testing/test-suites.md#smoke)).

## Schema changes

`pnpm dev` keeps the local database in sync with the collections through Payload's schema push. Push runs only under `next dev`; everywhere else, including tests and CI, the schema comes from `src/migrations/`.

After changing a collection:

```sh
pnpm migrate:create <name>   # migration for the changes since the last one
pnpm generate:types          # regenerates src/payload-types.ts
```

Commit both with the change. CI fails when `src/payload-types.ts` is stale. After adding admin components, also run `pnpm generate:importmap` and commit the import map. See [Database and migrations](../data/database.md).

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev`, `pnpm build`, `pnpm start` | Next.js. All set `NODE_OPTIONS=--no-deprecation`; `build` also raises the heap to 8000 MB, and `start` caps V8's new-object space at 16 MB (`--max-semi-space-size=16`) and sets `MALLOC_ARENA_MAX=2`, the same options Railway passes when it starts Next without pnpm (see [Deployment and releases](../operations/deployment.md)) |
| `pnpm lint`, `pnpm format`, `pnpm format:check` | ESLint and Prettier |
| `pnpm typecheck` | `next typegen`, then `tsc --noEmit` |
| `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm test:e2e:dev-gate`, `pnpm test:smoke` | The test suites; see [Test suites](../testing/test-suites.md). With `COVERAGE` set, the unit and integration runs also measure coverage, and `pnpm coverage:report` merges the parts into a per-folder summary, as CI's informative coverage job does. `pnpm test:e2e` also starts a second server with Umami pointed at a fake host on `E2E_ANALYTICS_PORT` (default `E2E_PORT` + 2) |
| `pnpm seed:e2e` | Seeds the E2E test guides, the test achievement page and metalogros (with two Alineamiento achievements without quests), the test Dofus guides with the index intro, the test checklists and extra `/checklists` index entries, the test standalone pages (one with a long table), a slug redirect, and the panel users (`tests/e2e/seed/`); refuses any database that is not local. The E2E and Lighthouse runs call it themselves |
| `pnpm test:lhci` | Lighthouse CI against the `DESIGN.md` budgets on the production path (port 3110, or the one `LHCI_PORT` names so two checkouts can measure at once; its own `ta_web_lhci` database); needs Playwright's Chromium (`pnpm exec playwright install chromium`) or `CHROME_PATH`. See [Performance budgets](../testing/performance-budgets.md) |
| `pnpm db:dev` | Embedded Postgres in the foreground; `--verbose` prints its log; Ctrl+C stops it |
| `pnpm migrate` | Applies pending migrations, using `DATABASE_URL_DIRECT` (the direct URL of a database behind a pooler) when set, else `DATABASE_URL`. Railway's Postgres has no pooler, so the deploy migrates with `DATABASE_URL` |
| `pnpm migrate:deploy` | Railway's pre-deploy command: `scripts/wait-for-db.ts` waits until the database answers (a `SELECT 1` every 3 seconds, failing after 2 minutes), then `pnpm migrate`. See [Deployment and releases](../operations/deployment.md) |
| `pnpm data:refresh [--schedule]` (old name `pnpm data:quests`) | Downloads the newest complete game data release from [dofusdude](https://github.com/dofusdude/dofus3-main/releases) (about 200 MB) and takes from it every quest (about 2,000), the whole monster catalog (about 5,000) and the whole item catalog (about 21,500), and writes them to `quests`, `items` and `monsters` in the `DATABASE_URL` database (the `pnpm db:dev` one when empty). Then it saves every achievement category and the achievements under Misiones and Eventos with their icons, saves the quest-giving NPCs to `npcs` with their renders (the first run takes a while: two images per NPC), creates the missing metalogros and achievement pages «En preparación», saves the sub-areas with their areas and the dungeons with their bosses, and imports the images of the items and monsters some page shows, dungeon bosses included, into `media`. Monsters also get their grade levels, boss and archmonster flags and subarea, and dungeons their level, for the souls checklist. At the end it prints the dungeon report: how each dungeon note of the published achievement pages matched (by name, by boss, picked in the panel or not at all) and which rows still carry the generic icon. Writing takes seconds. Network cuts, HTTP 429 and 5xx answers from GitHub are retried up to 6 times with waits doubling from 1 s, about a minute in all; a 404 is not. It writes nothing if the release lacks more than 2 percent of the rows already stored. Writes 8 rows at a time; `DOFUSDB_WRITE_CONCURRENCY` changes that. It never touches Torre's corrections, leaves a row in the panel's «Refrescos de datos», does nothing when another refresh is running, ends with one line per collection, and exits 1 if the refresh failed or a row could not be saved; in production that failure also reaches Sentry. The weekly Railway cron passes `--schedule`. Never against production without the owner's yes; see [Game data refresh](../data/dofusdb-refresh.md) |
| `pnpm data:dungeon-notes` | Prints only the dungeon report of `pnpm data:refresh`: no download, no writes. Against dev: `railway run --service web --environment dev pnpm data:dungeon-notes`, to check how each «Necesitarás» dungeon note matches before or after a matcher change. See [Game data refresh](../data/dofusdb-refresh.md#dungeon-report) |
| `pnpm import:checklist-captures [--apply] [--remote] [--production]` | Fills the «Almas para el Ocre» souls captured in each step of the progression checklist from `scripts/import/checklists/progression-captures.ts`, after bringing the saved checklist to the step order that makes them possible. A step that already has souls is left alone; a step that does not say what is expected, a missing monster or an unpublished draft writes nothing. Everything goes in one save, undone by restoring the previous version in the panel. Dry run without `--apply`. See [Checklist data and import](../checklists/checklist-data.md) |
| `pnpm import:checklist-progresion [--from <file.md>] [--numbering <file.json>] [--apply] [--remote] [--production]` | Writes the level 1 to 200 progression checklist from `docs/research/checklist-progresion-1-200.md`, each step anchored to its DofusDB quests, stops and «Necesitarás»; refuses to write when a step does not hold together. Run after `pnpm data:refresh`; dry run without `--apply`. See [Progression checklist import](../data/progression-checklist-import.md) |
| `pnpm seed:site-copy [--apply] [--remote] [--production]` | Writes the built-in site copy into every empty field of «Ajustes del sitio», «Portada e índices» and «Navegación» (and, with none chosen, the three default featured Dofus), never a field with a value. Dry run without `--apply`. See [Site settings, index texts and navigation](../cms/site-copy.md) |
| `pnpm panel:block-thumbs [--url <origin>]` | Captures each frame of the «Bloques del panel» group of `/sistema` in Arcano dark as a 480 × 320 WebP in `public/img/panel/bloques`, the thumbnails of the panel's block picker. Needs `pnpm dev` running. See [Guide body blocks](../cms/blocks.md) |
| `pnpm redirects:stubs [--from <origin> \| --database [--remote] [--production]] [--dry-run] [--cutover]` | Rewrites the `stubs` section of the legacy redirect table from what a visitor sees: a deployed site's public API (dev by default, or `--from`), or with `--database` the `DATABASE_URL` database through the local API, read only and refusing a remote or production database without its flag, because production does not serve that API on the site's host (`railway run -s web -e production -- pnpm redirects:stubs --database --production --cutover`). Each collection is read whole or the run fails without writing, and an empty database is refused. Always `--cutover` since the cutover (301). See [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md#the-stubs-section) |
| `pnpm links:audit [--base <url>] [--limit <n>] [--out <dir>] [--cache]` | Read-only crawl of a deployed site's sitemap (production by default) that writes `enlaces.csv` with prerequisite rows and page names left unlinked and own-site links that are broken or pass through a redirect; GET requests only, always exits 0, output in `tmp/links-audit/` outside git. See [Published-title links and links audit](../frontend/title-links.md#links-audit) |
| `pnpm media:sizes [--remote] [--production]` | Generates the missing AVIF/WebP sizes of `media` files uploaded before Payload generated them; safe to rerun. Against a non-local database it needs `--remote`, in production `--production`. See [Media storage](../media/storage.md#backfilling-missing-sizes-pnpm-mediasizes) |
| `pnpm media:old-icons [--apply] [--remote] [--production]` | Deletes from Media, with their stored files, the game icons that came from DofusDB and nothing uses any more, each only once the icon that replaces it has been in Media for 30 days. It cannot be undone: take a copy of the database and the storage first, and run it while no data refresh is running. Without `--apply` it only counts; against a non-local database it needs `--remote`, in production `--production` |
| `pnpm games:images [--upload]` | Prepares the `/juegos` games once and by hand, with the data and the monster and item drawings from the newest dofusdude release and the map captures and world map from DofusDB: refreshes the map and monster catalogs in `src/lib/games/`, writes the game images to `tmp/juegos/` and, with `--upload`, uploads the missing ones to the R2 bucket of the `S3_*` variables under `juegos/`. The site calls nothing outside during play. See [Games and ladder](../members/games-and-ladder.md) |
| `pnpm worlds:tiles [--upload] [id…]` | Prepares the world maps of the quest guide's route once and by hand: cuts each world of `src/lib/guides/worlds.ts` from DofusDB into tiles per zoom level in `tmp/mundos/`, skipping a world already made, and with `--upload` sends the missing tiles to the R2 bucket of the `S3_*` variables under `mundos/`. See [World map and quest routes](../frontend/world-map-and-routes.md) |
| `pnpm zones:backgrounds [--apply] [--remote] [--production]` | Fetches the zone background (DofusDB's render of one of its maps) of every subarea that published quest guides and achievement pages use and that has none yet; without `--apply` it only lists them. Run it after the `zone_backgrounds` migration and a `pnpm data:refresh`. Against a non-local database it needs `--remote`, in production `--production`. See [Zone background](../frontend/zone-background.md#pnpm-zonesbackgrounds) |
| `pnpm migrate:create <name>` | Runs `payload migrate:create` through `scripts/create-migration.ts`, then deletes every schema snapshot (`.json`) in `src/migrations/` except the newest, the only one Payload reads to compute the next migration |
| `pnpm changelog [<version>]` | Adds to «Sin publicar» in `CHANGELOG.md` the PRs the current branch carries since the last release that the file does not name yet, one draft line each; with a version, which it accepts only on that version's `release/v<version>` branch, that section becomes the version's and the approved news for readers move to it (see [News page](../pages/news-page.md)). Safe to repeat; needs `gh` signed in. Normal PRs never edit `CHANGELOG.md`. See [Deployment and releases](../operations/deployment.md) |
| `pnpm review:release [--since <ref>] [--head <ref>] [--dry-run]` | AI review of everything between the last published version (the highest `v*` tag on any branch) and `origin/main` or `--head <ref>`, run by hand before `release.yml`; needs the `claude` CLI. See [Release review](release-review.md) |
| `pnpm generate:types`, `pnpm generate:importmap` | Regenerate Payload's types and admin import map |
| `pnpm payload …` | The Payload CLI |
| `node scripts/build-mode-eggs.ts` | Regenerates the AVIF/WebP variants of the mode toggle icons |
| `node scripts/build-icons.ts` | Regenerates the favicon and iOS icon from the emblem and the Arcano colors |

The Squarespace import commands (`import:guides`, `import:achievements`, `fix:achievements`, `import:dofus-guides`, `import:checklists`, `import:checklist-cards`, `import:achievement-prose`, `import:pages`, `import:section-pages`, `achievements:alineamiento`, `import:inventory`, `import:delta`, `import:golden-refresh`, `test:import`), the one-off guide fixes (`guides:backfill`, `guides:summary-text`, `guides:rewards*`, `guides:reward-typos`, `guides:shown-items`), `slugs:lost-letters`, `alignment:numbers` and the cutover reports `links:legacy` and `urls:map` left the repo with the importer on 2026-12-25: what they brought now lives in the database and Torre edits it in the panel. Only the two checklist imports above remain.

Every script that writes public content (the two checklist imports, `pnpm data:refresh`, `pnpm seed:site-copy`, `pnpm media:sizes`, `pnpm media:old-icons`, `pnpm zones:backgrounds`) prints on exit, only when it saved something a visitor sees, that the pages the server already stored keep the old content until the web service restarts or they expire in a day: a script cannot expire them (`scripts/stale-pages-notice.ts`; `tests/unit/stale-pages-notice.test.ts` fails when a new one does not call it).

## The component catalog

Under `pnpm dev`, `/sistema` shows every component from `DESIGN.md` in the five themes and both modes. `?tema=bonta&modo=light` keeps one section, which is handy for screenshots. A production build answers 404 there. See [Component catalog (/sistema)](../frontend/component-catalog.md).

## Previewing a guide

Quest guides render at `http://localhost:3000/<slug>` once published. To see a draft, sign in to `/admin` and use the guide's live preview or preview button, which go through `/vista-previa`. The preview origin comes from `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` in `.env.example`), or the request's own when it is empty. The same variable is the base of canonical URLs, `robots.txt`, the sitemap and the legacy redirects, and a production server (`next start` outside the build) refuses to start without it. See [Public quest guide page](../frontend/guide-page.md#draft-preview).

## Trying dev mode locally

```sh
APP_ENV=dev pnpm dev
```

Every response then carries `X-Robots-Tag: noindex, nofollow` and `robots.txt` disallows everything. See [Dev environment](../operations/dev-gate.md).

## Agent tooling

`.mcp.json` declares the project MCP servers every agent session shares: Neon, Cloudflare and `next-devtools` (pinned to an exact version), which reads errors, routes and logs from the running `pnpm dev`. Third-party agent skills live in `.claude/skills/`, pinned by hash in `skills-lock.json` and updated with `npx skills update`, never by hand (AGENTS.md, Repo layout).

## Resetting local data

- **Whole cluster**: stop `pnpm db:dev` and delete `.postgres/`. The next `pnpm db:dev` runs `initdb` again and creates an empty `ta_web`; `pnpm dev` pushes the schema, or run `pnpm migrate`.
- **Test databases** (`ta_web_e2e`, `ta_web_integration`, `ta_web_lhci`) are dropped and recreated by their suites on every run and never touch `ta_web`. The E2E and Lighthouse servers keep their uploads in `media/test/<database>`, and the seed empties that folder when its database has no media rows.
- **Old database name**: the database used to be called `torrente_arcano`. `pnpm db:dev` creates an empty `ta_web` when it is missing. To keep the old data, with `pnpm db:dev` running and the app stopped, drop the empty `ta_web` and rename the old one into its place (the README has the exact `psql` commands). Only do it when `ta_web` is the empty database just created.

If `pnpm db:dev` fails to start after a hard shutdown, a stale `.postgres/data/postmaster.pid` is the usual cause; delete it when no other Postgres is running.

## Before committing

The pre-commit hook formats, lints and runs the AI review on staged files (with Sonnet 5.5, `claude-sonnet-5-5`, unless `GGA_CLAUDE_MODEL` says otherwise); the commit-msg hook enforces conventional commits without `Co-Authored-By`. Before each push, run lint, the format check, types, unit and integration tests locally. Locally, E2E runs only the specs that cover what changed, once before opening the PR and again after a fix that touches them, never the full suite; the dev environment suite runs only when the change touches the dev gate. CI runs every suite on every push to a PR that changes the site. Report failures verbatim. See [CI and quality gates](ci-and-quality-gates.md).

Feature branches do not touch `openwiki/`. A scheduled task outside the repo refreshes the wiki once a day and opens its own docs PR (AGENTS.md, Wiki).

## Related pages

- [Database and migrations](../data/database.md)
- [Test suites](../testing/test-suites.md)
- [CI and quality gates](ci-and-quality-gates.md)
- [Environment configuration](../architecture/configuration.md)
- [Game data refresh](../data/dofusdb-refresh.md)
- [Quest guide rewards](../data/guide-rewards.md)
- [Performance budgets](../testing/performance-budgets.md)
- [Component catalog (/sistema)](../frontend/component-catalog.md)
- [Member accounts and sign-in](../members/accounts-and-auth.md)
