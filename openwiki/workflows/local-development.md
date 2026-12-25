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
  - id: openwiki-source-9f5c4ea9e246f4ab67e69333
    resource: repo://scripts/backfill-guides.ts
  - id: openwiki-source-98e4c9799b74da3399687075
    resource: repo://scripts/backfill-summary-text.ts
  - id: openwiki-source-df920c845ac739b66691fa24
    resource: repo://scripts/build-block-thumbnails.ts
  - id: openwiki-source-a9a5246828020bff813ba3c3
    resource: repo://scripts/build-game-images.ts
  - id: openwiki-source-b90748180e499c1a3cece1bd
    resource: repo://scripts/changelog.ts
  - id: openwiki-source-9e9b5d590910f91687420cd8
    resource: repo://scripts/create-migration.ts
  - id: openwiki-source-71c840280649a7620f8e010f
    resource: repo://scripts/db-dev.ts
  - id: openwiki-source-b086b6b1802f507b0e5a4c8f
    resource: repo://scripts/dungeon-notes.ts
  - id: openwiki-source-bcacbc59a75c894fb379881b
    resource: repo://scripts/fix-alignment-numbers.ts
  - id: openwiki-source-82f1b32e478d5fc16ad98ce4
    resource: repo://scripts/fix-lost-letter-slugs.ts
  - id: openwiki-source-e83c2fdd2947ea7668ffa73d
    resource: repo://scripts/import/fix-achievements.ts
  - id: openwiki-source-5f5b0b3a227c3a5603a8af8f
    resource: repo://scripts/import/import-achievement-prose.ts
  - id: openwiki-source-97e144348afe72981f00c973
    resource: repo://scripts/import/import-achievements.ts
  - id: openwiki-source-64606d35f696cb9a48dee37d
    resource: repo://scripts/import/import-alignment-achievements.ts
  - id: openwiki-source-b93a596b572b2dc48a8b7bb3
    resource: repo://scripts/import/import-checklist-captures.ts
  - id: openwiki-source-36d8bf7e37d841ba67a15d0b
    resource: repo://scripts/import/import-checklist-cards.ts
  - id: openwiki-source-e26df9e60d30615aa50a4aa6
    resource: repo://scripts/import/import-checklist-progression.ts
  - id: openwiki-source-5e5a9deaf2d00890b3600afb
    resource: repo://scripts/import/import-checklists.ts
  - id: openwiki-source-d669905ebde3b9714d879fbc
    resource: repo://scripts/import/import-dofus-guides.ts
  - id: openwiki-source-9e87f9929ce6181cecc80fe9
    resource: repo://scripts/import/import-guides.ts
  - id: openwiki-source-8d7caf59736b532597a45b23
    resource: repo://scripts/import/import-pages.ts
  - id: openwiki-source-53ddc95dcdb8a37d238a41f3
    resource: repo://scripts/import/import-section-pages.ts
  - id: openwiki-source-1a0a7b490170f9adbc7441c8
    resource: repo://scripts/import/refresh-golden.ts
  - id: openwiki-source-95f46342bb37caacc4ce1dbc
    resource: repo://scripts/lhci.ts
  - id: openwiki-source-3afed8861dcfde25369bd3e5
    resource: repo://scripts/links-audit.ts
  - id: openwiki-source-52bd7f492006181f268b8ce3
    resource: repo://scripts/media-sizes.ts
  - id: openwiki-source-daca0c6ab730b2b5e2b2ff66
    resource: repo://scripts/migration-snapshots.ts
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
  - id: openwiki-source-7b3f34dd948192f72aa88058
    resource: repo://src/lib/dofusdb/client.ts
  - id: openwiki-source-4ce5bfd40fc86e2e8680d71f
    resource: repo://src/lib/dofusdb/refresh-quests.ts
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
generated: { by: "claude-code", at: "2026-12-25T09:00:32.948Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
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

Member accounts stay off locally unless you set `MEMBERS_ENABLED=1`; with it off, `/api/auth/*`, `/api/me` and `/api/progress` answer 404 and the header shows no entry. In production they also need `BETTER_AUTH_SECRET` (32 characters or more), `TURNSTILE_SECRET_KEY` and `EDGE_SECRET`; locally, without a Turnstile secret there is no challenge, and the `/entrar` screens draw the widget with `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (Cloudflare publishes always-passing and always-failing test keys); `MEMBERS_BETA_EMAILS` limits sign-up and sign-in to a list, and `MEMBERS_BETA=1` turns the closed beta on even with that list empty, adding the panel's «Testers de la beta»; Google and Discord sign-in each turn on only with both of their client variables, and with no `RESEND_API_KEY` no member mail is sent locally. `MEMBERS_EMAIL_SIGNUPS_PER_DAY` (default 50, `0` closes email sign-up), `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY` (default 10; the second half of the day goes to networks with no email sign-up that day, one account each) and `MEMBERS_SIGNUPS_PER_DEVICE` (default 3 per browser in 30 days) can stay empty; see [Sign-up limits and account blocks](../members/sign-up-limits-and-blocks.md). So can `MEMBERS_FREE_SESSIONS`, the number of devices a free account keeps signed in (default 2; signing in on one more closes the oldest, and Premium has no limit; see [Premium entitlements and billing](../members/premium-and-billing.md#device-limit-on-free-accounts)). `RESEND_WEBHOOK_SECRET` signs Resend's bounce and complaint webhook; without it `/api/correo/webhook` answers 404. `BILLING_PROVIDER` (`polar` or `paddle`) stays empty, which turns billing off. `BOARD_ENABLED=1` turns on the notice board and `TRADES_ENABLED=1` the soul trades; both also need the accounts, and with any other value their routes answer 404 and nothing names them. `LIVE_DISABLED=1` turns off the live updates without touching the board or the trades, which then catch up on reload. `MEMBERS_GIFT_DISABLED=1` ends the Christmas gift for new accounts before its date; who already got it keeps it. See [Member accounts and sign-in](../members/accounts-and-auth.md) and [Premium entitlements and billing](../members/premium-and-billing.md).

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
| `pnpm test`, `pnpm test:integration`, `pnpm test:import`, `pnpm test:e2e`, `pnpm test:e2e:dev-gate`, `pnpm test:smoke` | The test suites; see [Test suites](../testing/test-suites.md). With `COVERAGE` set, the unit and integration runs also measure coverage, and `pnpm coverage:report` merges the parts into a per-folder summary, as CI's informative coverage job does. `pnpm test:e2e` also starts a second server with Umami pointed at a fake host on `E2E_ANALYTICS_PORT` (default `E2E_PORT` + 2) |
| `pnpm seed:e2e` | Seeds the E2E test guides, the test achievement page and metalogros (with two Alineamiento achievements without quests), the test Dofus guides with the index intro, the test checklists and extra `/checklists` index entries, the test standalone pages (one with a long table), a slug redirect, and the panel users (`tests/e2e/seed/`); refuses any database that is not local. The E2E and Lighthouse runs call it themselves |
| `pnpm test:lhci` | Lighthouse CI against the `DESIGN.md` budgets on the production path (port 3110, or the one `LHCI_PORT` names so two checkouts can measure at once; its own `ta_web_lhci` database); needs Playwright's Chromium (`pnpm exec playwright install chromium`) or `CHROME_PATH`. See [Performance budgets](../testing/performance-budgets.md) |
| `pnpm db:dev` | Embedded Postgres in the foreground; `--verbose` prints its log; Ctrl+C stops it |
| `pnpm migrate` | Applies pending migrations, using `DATABASE_URL_DIRECT` (the direct URL of a database behind a pooler) when set, else `DATABASE_URL`. Railway's Postgres has no pooler, so the deploy migrates with `DATABASE_URL` |
| `pnpm migrate:deploy` | Railway's pre-deploy command: `scripts/wait-for-db.ts` waits until the database answers (a `SELECT 1` every 3 seconds, failing after 2 minutes), then `pnpm migrate`. See [Deployment and releases](../operations/deployment.md) |
| `pnpm data:refresh [--schedule]` (old name `pnpm data:quests`) | Downloads every quest from the public DofusDB API (about 2,000), the whole monster catalog (about 5,000) and the whole item catalog (about 21,500), and writes them to `quests`, `items` and `monsters` in the `DATABASE_URL` database (the `pnpm db:dev` one when empty). Then it saves every achievement category and the achievements under Misiones and Eventos with their icons, saves the quest-giving NPCs to `npcs` with their renders (the first run takes a while: two images per NPC), creates the missing metalogros and achievement pages «En preparación», saves the sub-areas with their areas and the dungeons with their bosses, and imports the images of the items and monsters some page shows, dungeon bosses included, into `media`. Monsters also get their grade levels, boss and archmonster flags and subarea, and dungeons their level, for the souls checklist. At the end it prints the dungeon report: how each dungeon note of the published achievement pages matched (by name, by boss, picked in the panel or not at all) and which rows still carry the generic icon. The quest download takes about two and a half minutes; writing takes seconds. Network errors and HTTP 429, 502, 503 and 504 are retried up to 4 times with doubling waits; a 500 is not, and a page DofusDB cannot serve because of one broken row is fetched row by row, leaving that row out. Writes 8 rows at a time; `DOFUSDB_WRITE_CONCURRENCY` changes that. It never touches Torre's corrections, leaves a row in the panel's «Refrescos de datos», does nothing when another refresh is running, ends with one line per collection, and exits 1 if the refresh failed or a row could not be saved; in production that failure also reaches Sentry. The weekly Railway cron passes `--schedule`. Never against production without the owner's yes; see [DofusDB game data refresh](../data/dofusdb-refresh.md) |
| `pnpm data:dungeon-notes` | Prints only the dungeon report of `pnpm data:refresh`: no DofusDB download, no writes. Against dev: `railway run --service web --environment dev pnpm data:dungeon-notes`, to check how each «Necesitarás» dungeon note matches before or after a matcher change. See [DofusDB game data refresh](../data/dofusdb-refresh.md#dungeon-report) |
| `pnpm import:guides <dir> [slug…] [--apply] [--remote] [--production]` | Imports Squarespace quest pages from the migration inventory folder into `quest-guides` as drafts, with their images in `media`; without slugs, the five demo guides. Without `--apply` it only counts what it would create, update and upload. Writes to the `DATABASE_URL` database (the `pnpm db:dev` one when empty); a remote database needs `--remote` and production `--production`. Run `pnpm data:quests` first so quests link. Never against production without the owner's yes; see [Squarespace import](../data/squarespace-import.md#running-it) |
| `pnpm import:achievements <datos.json> [--apply] [--remote] [--production]` | Copies Torre's metalogros index (order, names, slugs, states, hand-picked representatives, loose guides) onto `achievement-groups` and `achievement-pages`. Dry run without `--apply`; run after `pnpm data:quests`. See [Importing Torre's achievement pages](../data/achievements-import.md) |
| `pnpm fix:achievements [--apply] [--remote] [--production]` | Applies the targeted fixes in `TORRE_FIXES` to a database that already ran `pnpm import:achievements`, without running the import again: representatives, an achievement page's state, name, slug and position, loose guides. Skips anything with an unpublished draft; a second run changes nothing. Dry run without `--apply`. See [Importing Torre's achievement pages](../data/achievements-import.md#targeted-fixes) |
| `pnpm import:dofus-guides [--from <dir>] [--apply] [--remote] [--production]` | Reads each Dofus page of Torre's site (or `<dir>/<slug>.html`) into `dofus-guides`, linking achievement pages, quest guides and items, fetching missing items from DofusDB and copying video posters to `media`. On a rerun it keeps what Torre changed in the panel. Dry run without `--apply`; run after `pnpm data:quests` and `pnpm import:achievements`. See [Importing Torre's Dofus guides](../data/dofus-guides-import.md) |
| `pnpm import:checklists --from <silvestre-checklist> [--only <id>] [--apply] [--remote] [--production]` | Loads Torre's checklists from a copy of the old `silvestre-checklist` app into `checklists`: the ported ones (the Silvestre, the Hielos and the Nebuloso whole, the Ocre as a souls checklist built from its quest) as drafts «En preparación», the rest as «En preparación» cards linking to Squarespace. Run `pnpm data:quests` first on an environment refreshed before the monster game data existed, or the Ocre's souls are reported without it. A rerun keeps Torre's panel edits and each step's identifier. Fetches missing items and NPCs from DofusDB and uploads start maps and figures to `media`. Dry run without `--apply`. See [Checklist data and import](../checklists/checklist-data.md) |
| `pnpm import:checklist-cards --from <silvestre-checklist> [--apply] [--remote] [--production]` | Brings the poster art of the old checklists hub: each checklist's scene, NPC and framing, and the scene and egg of the «???» teaser, uploaded to `media` once. Keeps what Torre changed in the panel. Run after `pnpm import:checklists`; dry run without `--apply`. See [Checklists index](../checklists/checklists-index.md#card-art-import) |
| `pnpm import:checklist-captures [--apply] [--remote] [--production]` | Fills the «Almas para el Ocre» souls captured in each step of the progression checklist from `scripts/import/checklists/progression-captures.ts`, after bringing the saved checklist to the step order that makes them possible. A step that already has souls is left alone; a step that does not say what is expected, a missing monster or an unpublished draft writes nothing. Everything goes in one save, undone by restoring the previous version in the panel. Dry run without `--apply`. See [Checklist data and import](../checklists/checklist-data.md) |
| `pnpm import:checklist-progresion [--from <file.md>] [--numbering <file.json>] [--apply] [--remote] [--production]` | Writes the level 1 to 200 progression checklist from `docs/research/checklist-progresion-1-200.md`, each step anchored to its DofusDB quests, stops and «Necesitarás»; refuses to write when a step does not hold together. Run after `pnpm data:refresh`; dry run without `--apply`. See [Progression checklist import](../data/progression-checklist-import.md) |
| `pnpm import:achievement-prose [--from <dir>] [--apply] [--remote] [--production]` | Copies the prose of each achievement page's Squarespace page (introduction and closing, with screenshots and videos in place) onto the achievement pages, without overwriting what Torre wrote in the panel; `--from` reads cached `<dir>/<slug>.html`. Dry run without `--apply`. See [Achievement prose import](../data/achievement-prose-import.md) |
| `pnpm import:pages [--from <dir>] [--apply] [--remote] [--production]` | Brings Torre's loose Squarespace pages (emotes, how-tos, the legal pages) into `pages`, creating the missing ones and, on a rerun, leaving alone what Torre changed. Dry run without `--apply`. See [Standalone pages](../pages/standalone-pages.md) |
| `pnpm import:section-pages [--from <dir>] [--apply] [--remote] [--production]` | Brings Torre's class and dungeon pages from Squarespace into `class-pages` and `dungeon-pages` as drafts «En preparación», with the class builds and their links, and on a rerun leaves alone what Torre changed. Dry run without `--apply`. See [Class and dungeon pages](../pages/class-and-dungeon-pages.md) |
| `pnpm guides:rewards`, `pnpm guides:rewards-dofusdb`, `pnpm guides:reward-typos`, `pnpm guides:shown-items` (each `[--apply] [--remote] [--production]`) | One-off maintenance of quest guides: fill the empty reward fields from Torre's text and DofusDB, prefer DofusDB's figure when Torre's is within 10 %, fix item-name typos in the rewards text, and correct «Necesitarás» lists that counted every «Enséñale» objective. Dry run without `--apply`; idempotent. See [Quest guide rewards](../data/guide-rewards.md) |
| `pnpm seed:site-copy [--apply] [--remote] [--production]` | Writes the built-in site copy into every empty field of «Ajustes del sitio», «Portada e índices» and «Navegación» (and, with none chosen, the three default featured Dofus), never a field with a value. Dry run without `--apply`. See [Site settings, index texts and navigation](../cms/site-copy.md) |
| `pnpm panel:block-thumbs [--url <origin>]` | Captures each frame of the «Bloques del panel» group of `/sistema` in Arcano dark as a 480 × 320 WebP in `public/img/panel/bloques`, the thumbnails of the panel's block picker. Needs `pnpm dev` running. See [Guide body blocks](../cms/blocks.md) |
| `pnpm redirects:stubs [--from <origin> \| --database [--remote] [--production]] [--dry-run] [--cutover]` | Rewrites the `stubs` section of the legacy redirect table from what a visitor sees: a deployed site's public API (dev by default, or `--from`), or with `--database` the `DATABASE_URL` database through the local API, read only and refusing a remote or production database without its flag, because production does not serve that API on the site's host (`railway run -s web -e production -- pnpm redirects:stubs --database --production --cutover`). Each collection is read whole or the run fails without writing, and an empty database is refused. Always `--cutover` since the cutover (301). See [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md#the-stubs-section) |
| `pnpm slugs:lost-letters [--apply] [--only <slug,slug>] [--remote] [--production]` | Lists the slugs Squarespace left without their «ñ» (`/la-camarera-doa-claudia`) and, with `--apply`, fixes the published ones without a conflict, keeping the old address as a redirect. See [Redirects and SEO](../operations/redirects-and-seo.md#slugs-that-lost-a-letter) |
| `pnpm alignment:numbers [--apply] [--remote] [--production]` | Numbers the alignment quests on the Alineamiento achievement pages as Squarespace's `/metalogro-alineamiento` did: on each rank page, «Bonta:» and «Brakmar:» become a label and their ten quests an ordered list starting at that page's number. Without `--apply` it only reports; it refuses a remote database without `--remote` and production without `--production`. See [Achievement page](../achievements/achievement-page.md#alignment-quest-numbers) |
| `pnpm achievements:alineamiento [--from <dir>] [--apply] [--remote] [--production]` | Creates the Alineamiento achievement pages, which DofusDB gives without quests so the refresh never creates them, «En preparación» with Torre's slug and his prose. Run after `pnpm data:refresh`; dry run without `--apply`. See [Achievement prose import](../data/achievement-prose-import.md) |
| `pnpm import:inventory --to <dir> [--previous <dir>] [--delay <ms>] [--refresh] [--compare-only]` | Downloads a new copy of Torre's Squarespace site, one page at a time, and reports what changed against the previous inventory. Resumable; exits 1 while any page failed. See [Inventory and delta import](../data/delta-import.md) |
| `pnpm import:delta --from <dir> --previous <dir> [--apply] [--remote] [--production]` | Brings the changes between two inventories into ta-web (new quest guides, updated imported guides, achievement prose) without undoing Torre's panel edits, and reports metalogro differences. Dry run without `--apply`. See [Inventory and delta import](../data/delta-import.md#pnpm-importdelta) |
| `pnpm import:golden-refresh` | Downloads the thirty golden pages of `pnpm test:import` again and prints how their converted output changed; writes only the saved pages. Run before a delta import, then review and accept with `pnpm test:import -u`. See [Import golden tests](../testing/import-golden.md) |
| `pnpm links:legacy [--remote] [--production]`, `pnpm urls:map [--write] [--sitemap <url or file>] [--remote] [--production]` | Read-only cutover reports: every link the site would still render to Squarespace, and what this site will answer on every old Squarespace URL (`--write` rewrites `docs/research/url-map.md`). See [Legacy link reports and URL map](../operations/legacy-links.md) |
| `pnpm links:audit [--base <url>] [--limit <n>] [--out <dir>] [--cache]` | Read-only crawl of a deployed site's sitemap (production by default) that writes `enlaces.csv` with prerequisite rows and page names left unlinked and own-site links that are broken or pass through a redirect; GET requests only, always exits 0, output in `tmp/links-audit/` outside git. See [Published-title links and links audit](../frontend/title-links.md#links-audit) |
| `pnpm guides:summary-text <dir> [--apply] [--remote] [--production]` | Rewrites the summary text (Prerrequisitos, Necesitarás, Recompensas) of guides imported before two importer fixes, only where a field still holds what the last import wrote. Dry run without `--apply`. See [Squarespace import](../data/squarespace-import.md) |
| `pnpm guides:backfill <dir> [--apply] [--remote] [--production]` | Brings guides imported before two importer changes up to date: restores the closing sentence from the cached Squarespace page and turns monster lists into fight blocks. Dry run without `--apply`; run after `pnpm data:quests`. See [Squarespace import](../data/squarespace-import.md#bringing-imported-guides-up-to-date) |
| `pnpm media:sizes [--remote] [--production]` | Generates the missing AVIF/WebP sizes of `media` files uploaded before Payload generated them; safe to rerun. Against a non-local database it needs `--remote`, in production `--production`. See [Media storage](../media/storage.md#backfilling-missing-sizes-pnpm-mediasizes) |
| `pnpm games:images [--upload]` | Prepares the `/juegos` games from DofusDB, once and by hand: refreshes the map and monster catalogs in `src/lib/games/`, writes the game images to `tmp/juegos/` and, with `--upload`, uploads the missing ones to the R2 bucket of the `S3_*` variables under `juegos/`. The site never calls DofusDB during play. See [Games and ladder](../members/games-and-ladder.md) |
| `pnpm zones:backgrounds [--apply] [--remote] [--production]` | Fetches from DofusDB the zone background of every subarea that published quest guides and achievement pages use and that has none yet; without `--apply` it only lists them. Run it after the `zone_backgrounds` migration and a `pnpm data:refresh`. Against a non-local database it needs `--remote`, in production `--production`. See [Zone background](../frontend/zone-background.md#pnpm-zonesbackgrounds) |
| `pnpm migrate:create <name>` | Runs `payload migrate:create` through `scripts/create-migration.ts`, then deletes every schema snapshot (`.json`) in `src/migrations/` except the newest, the only one Payload reads to compute the next migration |
| `pnpm changelog [<version>]` | Adds to «Sin publicar» in `CHANGELOG.md` the PRs merged into `origin/main` since the last release that the file does not name yet, one draft line each; with a version, that section becomes the version's and the approved news for readers move to it (see [News page](../pages/news-page.md)). Safe to repeat; needs `gh` signed in. Normal PRs never edit `CHANGELOG.md`. See [Deployment and releases](../operations/deployment.md) |
| `pnpm review:release [--since <ref>] [--dry-run]` | AI review of everything between the last release tag and `origin/main`, run by hand before `release.yml`; needs the `claude` CLI. See [Release review](release-review.md) |
| `pnpm generate:types`, `pnpm generate:importmap` | Regenerate Payload's types and admin import map |
| `pnpm payload …` | The Payload CLI |
| `node scripts/build-mode-eggs.ts` | Regenerates the AVIF/WebP variants of the mode toggle icons |
| `node scripts/build-icons.ts` | Regenerates the favicon and iOS icon from the emblem and the Arcano colors |

Every script that writes public content (the imports, `pnpm data:refresh`, the `guides:*` and `fix:*` scripts, `pnpm seed:site-copy`, `pnpm media:sizes`, `pnpm zones:backgrounds`, `pnpm slugs:lost-letters`, `pnpm alignment:numbers`) prints on exit, only when it saved something a visitor sees, that the pages the server already stored keep the old content until the web service restarts or they expire in a day: a script cannot expire them (`scripts/stale-pages-notice.ts`; `tests/unit/stale-pages-notice.test.ts` fails when a new one does not call it).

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

The pre-commit hook formats, lints and runs the AI review on staged files (with Sonnet 5.5, `claude-sonnet-5-5`, unless `GGA_CLAUDE_MODEL` says otherwise); the commit-msg hook enforces conventional commits without `Co-Authored-By`. Before each push, run lint, the format check, types, unit, integration and import tests locally. Locally, E2E runs only the specs that cover what changed, once before opening the PR and again after a fix that touches them, never the full suite; the dev environment suite runs only when the change touches the dev gate. CI runs every suite on every push to a PR that changes the site. Report failures verbatim. See [CI and quality gates](ci-and-quality-gates.md).

Feature branches do not touch `openwiki/`. A scheduled task outside the repo refreshes the wiki once a day and opens its own docs PR (AGENTS.md, Wiki).

## Related pages

- [Database and migrations](../data/database.md)
- [Test suites](../testing/test-suites.md)
- [CI and quality gates](ci-and-quality-gates.md)
- [Environment configuration](../architecture/configuration.md)
- [DofusDB game data refresh](../data/dofusdb-refresh.md)
- [Quest guide rewards](../data/guide-rewards.md)
- [Performance budgets](../testing/performance-budgets.md)
- [Component catalog (/sistema)](../frontend/component-catalog.md)
- [Member accounts and sign-in](../members/accounts-and-auth.md)
