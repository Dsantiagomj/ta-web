# Torrente Arcano

The new torrentearcano.com: Dofus quest guides, achievements, classes and checklists, with member accounts and premium features. It replaces the Squarespace site and the embeds served from `silvestre-checklist`.

Stack: Next.js + Payload CMS 3, Postgres, Cloudflare R2, Better Auth.

The generated documentation starts at [openwiki/quickstart.md](openwiki/quickstart.md). The original plan, decisions and phases are in [docs/legacy/plan.md](docs/legacy/plan.md). Agent rules are in [AGENTS.md](AGENTS.md) and visual rules in [DESIGN.md](DESIGN.md).

## Development

### Prerequisites

- Node 24.22.3 or later in the 24 line (`engines.node` in `package.json`; `.nvmrc` says `24`) and pnpm 11 (`corepack enable` picks the version in `package.json`).
- No Docker and no local Postgres. `pnpm db:dev` runs Postgres 17 from the `embedded-postgres` package.
- Optional, for the AI review in the pre-commit hook: [`gga`](https://github.com/Gentleman-Programming/gentleman-guardian-angel) (`brew install gentleman-programming/tap/gga`) and the Claude Code CLI, logged in.

### First run

```sh
pnpm install          # also installs the git hooks
cp .env.example .env  # then set PAYLOAD_SECRET (openssl rand -hex 32)
pnpm db:dev           # terminal 1: Postgres on 127.0.0.1:54329, data in .postgres/
pnpm dev              # terminal 2: http://localhost:3000, panel at /admin
```

`pnpm dev` keeps the local database in sync with the collections through Payload's schema push. Push runs only under `next dev`. Everywhere else, including E2E and CI, the schema comes from the committed migrations in `src/migrations/`, applied with `pnpm migrate`. On an empty database, `/admin` asks for the first panel user.

After changing a collection, run `pnpm migrate:create <name>` and `pnpm generate:types`, and commit both results with the change. `migrate:create` also deletes the previous schema snapshot (`.json`): commit that deletion too.

With `DATABASE_URL` empty, the app connects to the `pnpm db:dev` database. Set `DATABASE_URL` to use another one, such as the dev database on Railway; it always wins. In production the app refuses to start without it.

The component catalog is at `/sistema` under `pnpm dev`: every component from `DESIGN.md` in the five themes and both modes. `?tema=bonta&modo=light` keeps one section. In production it answers 404.

Media uploads go to `./media` unless the four `S3_*` variables point at an R2 bucket. The E2E and Lighthouse CI servers upload to `media/test/<database>` instead (`MEDIA_STATIC_DIR`), one folder per test database, and `pnpm seed:e2e` empties that folder when its database has no media records. `.env.example` explains every variable.

To reset the local database, stop `pnpm db:dev` and delete `.postgres/`.

The local database is called `ta_web` (it was `torrente_arcano` before the repo was renamed). `pnpm db:dev` creates an empty `ta_web` when it is missing, so to keep data from the old one, drop that empty database and rename the old one into its place, once, with `pnpm db:dev` running and the app stopped:

```bash
psql postgres://postgres:postgres@127.0.0.1:54329/postgres \
  -c 'DROP DATABASE IF EXISTS ta_web' \
  -c 'ALTER DATABASE torrente_arcano RENAME TO ta_web'
```

Only do this if `ta_web` is the empty database `pnpm db:dev` just created; dropping it deletes whatever it holds.

Without `psql`, start over instead: stop `pnpm db:dev`, delete `.postgres/` and run `pnpm migrate`.

### Smoke tests against a deployed URL

The `@smoke` tests only read, so they can run against dev or prod after a deploy. Set `SMOKE_BASE_URL` and Playwright skips the build, the migrations and the local database:

```sh
SMOKE_BASE_URL=https://dev.example.com pnpm test:smoke
```

Playwright reads these variables from the shell, never from `.env`, so a leftover value cannot point `pnpm test:e2e` at a deployment. The `Smoke` workflow (`.github/workflows/smoke.yml`) runs the same command from Actions, by hand (`workflow_dispatch`) or from another workflow (`workflow_call`) with a `base_url` input. `Smoke de dev` calls it after every successful dev deploy, and `Release` after every prod deploy (see Deploys).

`GET /api/health` is liveness only. It returns `200` with `{ status, version, commit }` and never queries the database or loads Payload, so it answers even when the server started with the database down (`version` is the release version in production, set by the release workflow as `APP_VERSION`, and the `package.json` version elsewhere). The uptime monitor of the web and anything else periodic call it, so they never load the database. A process that has just started on Railway answers `503` with `"status": "starting"` while it fills its cache, a minute at most: Railway keeps the previous version serving until then.

`GET /api/ready` checks the database. It returns `200` with `{ status, db, version, commit }` when the database answers within 2 s, and `503` with `{ status: 'error', db: 'error' }` when it does not, or when Payload cannot start because of it. The smoke suite, manual checks and the production monitor of the database call it. Nothing periodic may call it in dev, where the database sleeps.

Both need no auth and are never cached.

`tests/e2e/smoke-cache-cuentas.spec.ts` checks the account routes. `/api/me`, `/api/progress` and `/api/auth/get-session` answer `private, no-store` and are never a Cloudflare cache hit, even with a session cookie. A page such as `/` with that cookie sets no cookie and stays cacheable. The checks hold with accounts on or off, so the suite runs against production today.

### Dev gate

Dev is public but never indexed. With `APP_ENV=dev`, or on Railway's `dev` environment (`RAILWAY_ENVIRONMENT_NAME=dev`), `src/proxy.ts` adds `X-Robots-Tag: noindex, nofollow` to every response (pages, `/admin`, the API and static files) and `robots.txt` disallows everything, so search engines never list dev as a copy of production. There is no basic auth. The panel is protected by its own Payload login, which locks an account for 10 minutes after 5 failed attempts (`src/collections/Users.ts`).

Outside dev, on the site's host, the proxy never adds `noindex`, and `robots.txt` allows crawling, except `/admin` and for the crawlers in `BLOCKED_CRAWLERS` (`src/lib/dev-gate/robots.ts`). The panel's own host is never indexed: every response carries `noindex` and its `robots.txt` disallows everything. To try dev mode locally:

```sh
APP_ENV=dev pnpm dev
```

### Deploys

Railway hosts both environments; `docs/legacy/infra.md` has the inventory, the decisions and what is left.

- `.railway/railway.ts` is the service config as code: Railpack with the Node of `.nvmrc`, `pnpm build`, Next started without pnpm (`node … next start`, the same options as `pnpm start`), `pnpm migrate` as the pre-deploy command, the `/api/health` health check, restart on failure, US East. Railway does not read it on deploy. Apply it per environment with `railway config plan` and `railway config apply`. `tests/unit/railway-config.test.ts` evaluates it for both environments.
- Dev: Railway deploys every push to `main` without waiting for the GitHub checks (`checkSuites: false`): each pull request already passed them. `.github/workflows/deploy-dev-smoke.yml` then waits until `/api/health` on `DEV_URL` reports the deployed commit and runs the smoke suite against `DEV_URL`. Railway's deployment `environment_url` points at its dashboard, not the app, so the workflow does not use it.
- Errors: `src/instrumentation.ts` sends server errors to Sentry (org `dsmjdev`, project `ta-web`) when `SENTRY_DSN` is set and the environment is `dev` or `production`. Each event carries the deployed commit as its release, the same one `/api/health` reports. There is no browser SDK, so client errors are not captured. Local runs and CI send nothing. Source maps are uploaded only when `SENTRY_AUTH_TOKEN` is set at build time.
- Prod: `.github/workflows/release.yml`, run by hand from the release's branch, `release/v<version>` (`docs/agents/deploys.md`), with a semver `version`. Cut the branch from `main`, run `pnpm changelog <version>` on it, edit its draft lines and commit them as `docs(changelog): vX.Y.Z`; once the release is live, that commit goes to `main` in its own PR. That command also moves the readers' news the owner approved (`next` in `src/lib/news/news.json`) to the release's day in `/novedades`; `docs/agents/deploys.md` says how to write them. Meanwhile, as soon as the branch is cut, run `pnpm review:release --head origin/release/v<version>` and fix or knowingly accept what it finds; whatever lands later is reviewed with `--since <reviewed commit>`. Only the repository owner can start or re-run it: GitHub offers no required reviewers on environments of private repositories, so that check is the approval, and the `production` environment only accepts deployments from `release/v*`. It checks that `Pruebas` passed on the commit and that all its code passed the whole CI (`scripts/ci/release-gate.ts`), creates the `vX.Y.Z` tag and its GitHub release (the version's section of `CHANGELOG.md`, then the automatic PR list), deploys the tag with the Railway CLI, checks that `/api/health` reports the tagged commit, and then runs the smoke suite against `PROD_URL` while it deploys the weekly `game-data` task.

### Secrets per environment

Railway holds every secret on the `web` service, one value per environment; nothing secret lives in the repo. Set them with `railway variable set NAME --stdin -s web -e <env> --skip-deploys` so the value never reaches the shell history, then redeploy. Every account variable has a different value in dev and production. `.env.example` explains each variable, and AGENTS.md, Secrets and environment, says which code reads it.

| Variable | Dev | Production | Where it comes from |
| --- | --- | --- | --- |
| `DATABASE_URL`, `PAYLOAD_SECRET` | set | set | Railway Postgres; `openssl rand -hex 32` |
| `S3_*`, `MEDIA_BASE_URL` | set (read-only on `ta-media-prod`) | set | Cloudflare R2 |
| `SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | set | set | Sentry project `ta-web` |
| `UMAMI_HOST`, `UMAMI_WEBSITE_ID` | unset | set | Umami on Railway |
| `CDN_PURGE_TOKEN` | unset | set | Railway, project settings, Tokens: a project token of the production environment (dev has no CDN) |
| `EDGE_SECRET` | set | set | `openssl rand -hex 32`; the same value goes in the Cloudflare Transform Rule that adds `x-ta-edge` |
| `BETTER_AUTH_SECRET` | set | set | `openssl rand -hex 32` |
| `BETTER_AUTH_URL` | unset | unset | falls back to `NEXT_PUBLIC_SITE_URL` |
| `RESEND_API_KEY` | set (`ta-web-dev`) | set (`ta-web-prod`) | Resend, sending-only keys restricted to `torrentearcano.com` |
| `MEMBER_EMAIL_FROM` | unset | unset | defaults to `Torrente Arcano <cuentas@torrentearcano.com>` |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | set (widget `ta-web-dev`) | set (widget `ta-web-prod`) | Cloudflare Turnstile, one managed widget per hostname |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | set | Google Cloud, OAuth client; without them that button does not exist |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | optional | set | Discord developer portal; without them that button does not exist |
| `MEMBERS_ENABLED` | optional | set | not a secret; `1` turns accounts on |

The payment keys arrive with phase 5. To rotate a secret, set the new value and redeploy. A new `BETTER_AUTH_SECRET` signs everyone out. A new `EDGE_SECRET` must reach the Transform Rule in the same step, or `/api/auth` falls back to Railway's `X-Real-IP`.

### Scripts

| Script | What it does |
|---|---|
| `pnpm dev`, `pnpm build`, `pnpm start` | Next.js |
| `pnpm lint`, `pnpm format`, `pnpm format:check` | ESLint (Next config) and Prettier. Prettier skips Markdown, so doc tables stay hand-aligned |
| `pnpm typecheck` | `next typegen`, then `tsc --noEmit` |
| `pnpm test` | Vitest unit tests in `tests/unit/` |
| `pnpm test:integration` | Vitest tests in `tests/integration/` that boot Payload with `getPayload` and check access rules through the local API. A global setup runs `pnpm migrate` first. With `DATABASE_URL` empty it starts `pnpm db:dev` if needed (and stops it afterwards) and recreates the separate `ta_web_integration` database. Uploads go to `./media`; the `S3_*` variables are ignored |
| `pnpm test:e2e` | Playwright tests in `tests/e2e/`, on the production path: `pnpm build`, `pnpm migrate` on an empty database, then `pnpm start` on port 3100. With `DATABASE_URL` empty it starts `pnpm db:dev` if needed and recreates the separate `ta_web_e2e` database, so your dev data is untouched. `E2E_SKIP_BUILD=1` reuses the last build. Install the browser once with `pnpm exec playwright install chromium` |
| `pnpm test:e2e:dev-gate` | Playwright tests in `tests/e2e-dev-gate/` against the app with `APP_ENV=dev` on port 3101. `E2E_SKIP_BUILD=1` reuses the build of `pnpm test:e2e` |
| `pnpm test:lhci` | Lighthouse CI (`lighthouserc.cjs`) against the production path, like `pnpm test:e2e`: `pnpm build`, `pnpm migrate` on an empty database, then `pnpm start` on port 3110. Three mobile runs per page with slow 4G and a 4x CPU slowdown, applied through DevTools and not simulated, against the budgets in `DESIGN.md`: the median must meet each one, except LCP, which fails only when the best run misses it and warns when the median does, because LCP on localhost is noisy. With `DATABASE_URL` empty it starts `pnpm db:dev` if needed and recreates the separate `ta_web_lhci` database. `E2E_SKIP_BUILD=1` reuses the last build. It measures with Playwright's Chromium unless `CHROME_PATH` names another browser. Reports go to `.lighthouseci/` and never leave the machine. Pages are listed in `lighthouserc.cjs`, one line each |
| `pnpm changelog [<version>]` | Adds to «Sin publicar» in `CHANGELOG.md` the PRs the current branch carries since the last release that the file does not link yet, one draft line each. With a version (`1.27.0`), only on `release/v1.27.0`, «Sin publicar» becomes that version's section. Safe to repeat. Needs `gh` signed in. Normal PRs never edit the file. With a version it also moves the approved news for readers to it (`src/lib/news/news.json`, the page `/novedades`) and warns when they are missing or not approved |
| `pnpm review:release` | AI review of the next release, run by hand before `release.yml`. It reviews the diff from the last published version, the highest `v*` tag on any branch (or `--since <ref>`), to `origin/main` (or `--head <ref>`), filtered by the patterns in `.gga` and split into batches of about 120k characters. Each batch goes to `claude --print` on Fable (`RELEASE_REVIEW_MODEL` picks another), three at a time, on a detached worktree of the reviewed commit with only Read, Grep and Glob. The Markdown report lands in `../ta-web-worktrees/`, outside the repo. It exits 1 when a batch fails or errors. It also warns, without failing, when `CHANGELOG.md` lacks the release's section or a merged PR, and when the news for readers are missing or not approved. `--dry-run` lists the batches without calling Claude |
| `pnpm test:smoke` | The `@smoke` Playwright subset: home, `/admin`, `/api/health`, `/api/ready` and the cache headers of the account routes. Without `SMOKE_BASE_URL` it runs against the local server, like `pnpm test:e2e`. With it, it tests that URL and starts nothing locally (see below) |
| `pnpm db:dev` | Embedded Postgres in the foreground; `--verbose` prints its log |
| `pnpm migrate` | Applies pending migrations from `src/migrations/` to `DATABASE_URL_DIRECT` (a non-pooled URL, for a database behind a pooler) when it is set, otherwise to `DATABASE_URL` |
| `pnpm data:refresh [--schedule]` | Its old name, `pnpm data:quests`, still works. Leaves a row in the panel's «Refrescos de datos» and does nothing if another refresh is running (the weekly Railway cron passes `--schedule`; an admin can also start one from that list with «Traer ahora»). It ends with one line per collection (created, updated, unchanged, failed) and exits 1 if the refresh failed or any row could not be saved. Downloads the newest complete release of the game data from [dofusdude](https://github.com/dofusdude/dofus3-main/releases) (about 200 MB) and takes from it every quest (about 2,000), the whole monster catalog (about 5,000, so the fight blocks of the guides can name any monster) and the whole item catalog (about 21,500, so a guide can list any item), and writes them to the `quests`, `items` and `monsters` collections of the `DATABASE_URL` database, or the `pnpm db:dev` one when it is empty. Writing takes about 10 seconds on the first run against `pnpm db:dev` and under a second after that. Runs with `payload run`. Then it saves every achievement category and the achievements of the categories under Misiones and Eventos (about 450): their quests in order, one row per quest with its alternatives, the points, the rewards for a level 200 character with the formula of Torre's pages, and the game meta-achievements that require them, and imports their icons. It saves every subarea with its area (about 570), since quest objectives keep only the subarea ID. After that it saves the NPCs that give a quest or that a quest objective names (about 2,500) and imports their renders, and imports the 128px icon of every item a quest rewards or needs or a guide lists, and the image of every monster a quest needs, a fight block names or a dungeon has as its boss, into Media (`DESIGN.md`, Imagery). It also saves every dungeon with its bosses (about 190), and at the end prints the dungeon report: every dungeon note of the published achievement pages, Dofus guides and quest guides, how it matched (by name, by boss, picked in the panel, or not at all) and which rows keep the generic dungeon icon. It writes nothing if the release lacks more than 2 percent of the rows already stored. Re-running it changes only what the game changed, downloads no image it already has and never deletes a row. The first run after the objective NPCs were added (November 2026) is long: on dev it creates about 1,781 NPCs and imports about 3,562 renders, which should take roughly 25 to 60 minutes (each render took about 0.7 s to download and resize in a local measurement, plus its upload to R2; four NPCs go at a time). If it stops halfway, run it again: it finds the NPCs and renders it already saved and carries on with the rest |
| `pnpm data:dungeon-notes` | Prints the dungeon report of `pnpm data:refresh` and nothing else: no download, no writes. Run it against dev with `railway run --service web --environment dev pnpm data:dungeon-notes` to check how each «Necesitarás» dungeon note matches before or after a matcher change |
| `pnpm media:sizes [--remote] [--production]` | Generates the AVIF and WebP width variants that `media` records are missing, such as files uploaded before Payload generated them on upload. It re-uploads each original through Payload under the same filename, so the variants land next to it in R2 or on disk. Records that already have their variants are skipped, so re-running it is free. Writes to the `DATABASE_URL` database, or the `pnpm db:dev` one when it is empty; it refuses a remote database without `--remote` and production without `--production`. With R2 it reads each original from `MEDIA_BASE_URL` when that is set, and otherwise from the bucket with the `S3_*` credentials. Runs with `payload run`, which drops options placed before `--`, so the script ends in `--` and the flags reach it |
| `pnpm migrate:create <name>` | Writes a migration for the schema changes since the last one, and keeps only its schema snapshot |
| `pnpm generate:types` | Regenerates `src/payload-types.ts`. Run it after changing a collection and commit the result; CI fails when the file is stale |
| `pnpm generate:importmap` | Regenerates Payload's admin import map after adding admin components |

### Git hooks and gga

`lefthook.yml` defines the hooks and `pnpm install` installs them.

- **pre-commit** formats and lints the staged files, then runs `gga run`. The hook joins `AGENTS.md` and `docs/agents/*.md` into one rules file, and gga sends it with the staged files to the Claude Code CLI and blocks the commit when the review fails. `.gga` holds its settings. Without `gga` installed, the hook prints a warning and lets the commit through.
- **commit-msg** rejects titles that are not conventional commits and any `Co-Authored-By` line.

The hook runs the review on Sonnet 5.5 (`claude-sonnet-5-5`), even when Claude Code's default model is a pricier one. `GGA_CLAUDE_MODEL` picks another model for one run (`GGA_CLAUDE_MODEL=opus git commit …`). `GGA_PROVIDER` overrides the provider in `.gga` for one run (`GGA_PROVIDER=codex git commit …`). `LEFTHOOK_EXCLUDE=gga git commit …` skips the review once.

### CI

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`. `Cambios` first reads which files a pull request changed and picks the jobs it needs (`scripts/ci/ci-scope.ts`); on `main` they all run unless the push brings only docs or the readers' news. Lint, types, unit tests, integration tests and build then run in parallel, and E2E and Lighthouse start when the build is ready and use it; none waits for `Instalación`, which only checks that `pnpm install --frozen-lockfile` passes. Integration runs `pnpm test:integration` in three shards, each against its own empty Postgres 17 service. E2E runs in four shards: each takes the build of the `Build` job, runs `pnpm migrate` against its own empty Postgres 17 service and tests `pnpm start`; the first one also runs the dev gate suite on the same build. `pnpm test:lhci` runs in four jobs of its own, each with part of the pages, and uploads its reports as `lighthouse-<part>`, kept 7 days. `Auditoría` runs `pnpm audit --prod` from the lockfile alone: it fails on a critical advisory and warns on a high one (`docs/legacy/security.md`). The `Pruebas` job passes only when every job that had to run passes; branch protection on `main` requires it.

`renovate.json` groups the weekly dependency updates; Next, Payload, Better Auth and Postgres are updated by hand (`docs/legacy/security.md`, Dependency updates).

