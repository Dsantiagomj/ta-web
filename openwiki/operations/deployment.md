---
type: operations
title: Deployment and releases
description: How ta-web reaches Railway, from the infrastructure-as-code service definition through dev auto-deploys with a post-deploy smoke to the owner-only production release workflow.
tags: [deployment, railway, release, github-actions, smoke-tests]
sources:
  - id: openwiki-source-e8a8d74e045abdf58230a543
    resource: repo://.github/workflows/deploy-dev-smoke.yml
  - id: openwiki-source-4d1d392666be6dfdd7a91a2e
    resource: repo://.github/workflows/release.yml
  - id: openwiki-source-42271e2e50bb89647a0cb594
    resource: repo://.github/workflows/smoke.yml
  - id: openwiki-source-7c03237a6b57ffb3e526a51b
    resource: repo://.nvmrc
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-ce0f5ad4034d438230e9fb52
    resource: repo://docs/agents/deploys.md
  - id: openwiki-source-2615540ec7553288b52f775d
    resource: repo://docs/legacy/infra.md
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-8a351af10d89cd949447bf39
    resource: repo://scripts/ci/playwright-chromium.sh
  - id: openwiki-source-a25d543fb072b0ddad24458f
    resource: repo://scripts/ci/release-gate.ts
  - id: openwiki-source-329138b63b2cdac2f89c95ad
    resource: repo://scripts/wait-for-db.ts
  - id: openwiki-source-a41c2d29d2458115330bad58
    resource: repo://src/lib/db/wait-for-database.ts
  - id: openwiki-source-afd568aad5a36487f9e5fdbc
    resource: repo://src/lib/dofusdude/release.ts
  - id: openwiki-source-347eb000e18281022fd8e505
    resource: repo://src/lib/site/warm-up.ts
  - id: openwiki-source-a691469d98d0246cdda073e4
    resource: repo://tests/e2e/cloudflare-access.ts
  - id: openwiki-source-8c939ecc0a193e86436aea76
    resource: repo://tests/e2e/smoke-panel.spec.ts
  - id: openwiki-source-a493eb920ff6a7f8859a6c69
    resource: repo://tests/e2e/smoke.spec.ts
  - id: openwiki-source-6d7290acd85912e8a5ebb6cc
    resource: repo://tests/unit/railway-config.test.ts
  - id: openwiki-source-08e650b22bfa14056549a098
    resource: repo://tests/unit/release-workflow.test.ts
  - id: openwiki-source-5aa24ca81d57174a70968ace
    resource: repo://tests/unit/start-script.test.ts
  - id: openwiki-source-3cc3bac17c893a0f803fb3a1
    resource: repo://tests/unit/wait-for-database.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Deployment and releases

The app runs as one long-lived Node container per environment on Railway: service `web`, environments `dev` and `production`, next to the project's own `Postgres` service in each environment (the database moved there from Neon on 2026-12-04). Production also has two cron services: `game-data`, which refreshes the game data from the latest dofusdude release once a week, and `db-backup`, which dumps the database every day; dev has neither. The same build serves both; behavior that differs (the dev `noindex` header, robots, the `/sistema` catalog, the Sentry environment) is read from the environment at runtime.

```
PR ──▶ CI (Pruebas required) ──▶ merge to main
                                   │
                                   ├─▶ Railway dev: GitHub source, deploys main without waiting for checks
                                   │      └─▶ deployment_status ─▶ "Smoke de dev" workflow
                                   │
                                   └─▶ cut release/vX.Y.Z ─▶ "Release" workflow (manual, owner only)
                                          gate ─▶ tag vX.Y.Z ─▶ approve ─▶ railway up ─▶ verify commit ─┬─▶ smoke prod
                                                                                          └─▶ game-data up
```

## Service definition: `.railway/railway.ts`

The service is described as code with `railway/iac`. Railway does not read this file on deploy; it is applied by hand per environment with `railway config plan` and `railway config apply`. Railway stores its defaults as `null` (restart policy `ON_FAILURE`, no sleeping), so declaring them made every `railway config plan` propose them again even right after an apply. Since 2026-12-22 the file leaves them out (no `restartPolicyType` on `web`, no `sleepApplication: false` in production), and the plan reports no changes for either environment (`docs/legacy/infra.md`).

| Setting | Value |
|---|---|
| Builder | Railpack, with Node taken from `.nvmrc` (the `24` line), as in CI. `RAILPACK_NODE_VERSION` is not declared: Railpack applies it and then replaces it with what mise reads from `.nvmrc`, so it had no effect (`docs/legacy/infra.md`, checked with `railpack info` on 2026-12-25) |
| Build | `pnpm build` |
| Start | `node --no-deprecation --max-semi-space-size=16 node_modules/next/dist/bin/next start`: Next without pnpm in front, because with `pnpm start` the pnpm process stayed alive only to launch it, 0.14 GB that Railway bills. The flags are those of `pnpm start` in `package.json`: no deprecation warnings and V8's new-object space capped at 16 MB |
| Memory | `MALLOC_ARENA_MAX=2`: glibc creates up to eight malloc arenas per core and never returns what is left loose in each, so the Next process took 970 MB with a 160-310 MB heap (measured in production on 2026-12-03) |
| Pre-deploy | `pnpm migrate:deploy`, timeout 600 s: `scripts/wait-for-db.ts` waits for the database to answer, then `pnpm migrate` migrates (below) |
| Health check | `/api/health`, timeout 120 s. It says the process answers and has warmed its cache (a minute at most, `src/lib/site/warm-up.ts`), and never touches the database |
| Restart policy | Railway's default `ON_FAILURE` (not declared), up to 5 retries |
| Replicas | 1, in `us-east4-eqdc4a` (US East), the region of the project's Postgres too. It must stay one: the live notices of the board and soul trades live in the process's memory, so with two a member connected to one replica would miss what happens on the other (see [Live channel](../architecture/live-channel.md)) |
| Database | `DATABASE_URL` is a reference to the project's `Postgres` service (`ref(postgres, 'DATABASE_URL')`), reached over the private network. There is no pooler in front, so there is no `DATABASE_URL_DIRECT`: `pnpm migrate` uses the same URL as the app |
| Source | `dev`: GitHub `main` with `checkSuites: false`. `production`: none |
| CDN | Production only: `cdn: { enabled: true, defaultTtlSeconds: 86400 }`. Railway's CDN keeps production pages and static files, so what it serves from its copy never reaches the service nor bills egress; a response without its own `Cache-Control` is kept a day. It must be declared, because `railway config apply` turns the CDN off when the file omits it. Dev has none |
| Variables | Both environments declare with `preserve()`: `PAYLOAD_SECRET`, `NEXT_PUBLIC_SITE_URL`, `PANEL_URL` (the panel's own origin, empty in dev; see [Panel host](panel-host.md)), the `S3_*` media variables and `MEDIA_BASE_URL`, `SENTRY_DSN` and `SENTRY_AUTH_TOKEN`, `RESEND_WEBHOOK_SECRET` (the bounce webhook answers 404 without it), and the member account variables: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, the Google and Discord client ids and secrets, `RESEND_API_KEY`, `MEMBER_EMAIL_FROM`, `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `EDGE_SECRET`, `MEMBERS_ENABLED`, `MEMBERS_BETA`, `MEMBERS_BETA_EMAILS` and `MEMBERS_EMAIL_SIGNUPS_PER_DAY` (empty means 50; see [Member accounts and sign-in](../members/accounts-and-auth.md) and [Sign-up limits and account blocks](../members/sign-up-limits-and-blocks.md)), plus the feature switches `BOARD_ENABLED` (1 turns the notice board on), `LIVE_DISABLED` (1 turns the live notices off), `TRADES_ENABLED` (1 turns soul trades on) and `MEMBERS_GIFT_DISABLED` (1 ends the Christmas Premium gift early; see [Premium and billing](../members/premium-and-billing.md)), and `KOFI_WEBHOOK_TOKEN` (with it, Ko-fi donations give Premium; see [Premium through Ko-fi donations](../members/kofi-support.md)). Dev adds `APP_ENV=dev`; production adds `GIT_COMMIT_SHA`, `APP_VERSION`, `UMAMI_HOST`, `UMAMI_WEBSITE_ID`, `ADS_ENABLED` (set by hand once the AdSense consent message is published; see [Advertising](advertising.md)) and `CDN_PURGE_TOKEN` (the project token that lets panel saves empty the CDN's HTML; see [Cache and revalidation](../architecture/cache-revalidation.md)) |
| Sleep | `sleepApplication: true` only in `dev` (production does not declare it): dev sleeps after a few minutes without traffic and the first visit wakes it, so it spends no memory unused. Nothing may poll it every few minutes or it never sleeps, which is why dev has no Better Stack monitor. Production never sleeps, so no visit waits for a cold start. Dev's `Postgres` sleeps with it (below) |

The function throws for any environment other than `dev` or `production` rather than guessing. Secrets use `preserve()`, which keeps the value stored in Railway and never writes one; `config apply` deletes undeclared variables, so declare a new variable here before creating it. See [Environment configuration](../architecture/configuration.md).

### The database

Both environments declare a `Postgres` database service with the image `ghcr.io/railwayapp-templates/postgres-ssl:17`, output `DATABASE_URL`, data mounted at `/var/lib/postgresql/data` and the web's region. It is Postgres 17, like the local `pnpm db:dev` database and CI's; Railway's default image is 18. The web, `game-data` and `db-backup` reach it over the private network, so no egress is billed. Dev's database sleeps with dev `web`: `database()` only takes the region as a deploy option, so the file spreads the resource and adds `sleepApplication: true` to its `deploy` in dev only. When dev `web` sleeps it closes its connections, and the next private-network connection wakes the database; production's never sleeps. See [Database](../data/database.md).

### The weekly game data task

Only `production` declares the `game-data` service (`resources: [postgres, web, gameData, backups, dbBackup]`). For `dev` the file returns the project with `Postgres` and the web alone: dev reads the images from the production bucket with a read-only R2 token, so it cannot create media, and a refresh there would fail to import game images.

| Setting | Value |
|---|---|
| Source | None: the release workflow deploys it with the web |
| Build | Railpack with Node from `.nvmrc`; the build command only echoes, because `payload run` transpiles the script and the Next build is not needed |
| Start | `pnpm data:refresh --schedule` |
| Cron | `0 5 * * 3`: Wednesdays at 05:00 UTC (midnight in Colombia), after Ankama's usual Tuesday patch and half an hour before the `db-backup` dump at 05:30 UTC |
| Restart policy | `NEVER`: each download already retries for about a minute (six retries with a doubling wait, `src/lib/dofusdude/release.ts`); a run that still fails is not restarted and stays in «Refrescos de datos» until next week or the panel's «Traer ahora» |
| Replicas | 1, in the same region |
| Variables | `DATABASE_URL` as a reference to the project's `Postgres`, references to the web's (`PAYLOAD_SECRET`, `NEXT_PUBLIC_SITE_URL`, the `S3_*` set, `MEDIA_BASE_URL`, `SENTRY_DSN`), plus `GIT_COMMIT_SHA` as a reference to the web's so the task's Sentry errors carry the release commit; no secret has to be created by hand |

Railway starts the container at the scheduled time, runs the command and stops it, so it costs nothing between runs and the database gets no queries from it. It never migrates: the web's pre-deploy migration owns the schema. Production got the service on 2026-11-18, created once by hand with `railway config apply` with the owner's one-time yes; from then on each release deploys it. The refresh it runs, its run log and its lock against a concurrent panel run are in [Game data refresh](../data/dofusdb-refresh.md).

### Database backups

Railway copies volumes only on the Pro plan, so production has a `db-backup` cron service. It runs `DB_BACKUP_IMAGE`, `prodrigestivill/postgres-backup-local` pinned by its sha256 digest: the official Debian `postgres:17` (the `pg_dump` of the database's version) plus `curl`, so a run installs nothing. The start command replaces the image's own, so its backup scripts and scheduler never run; `docs/legacy/infra.md` records the file-by-file comparison with `postgres:17.12` made before pinning it (2026-12-25) and asks to repeat it before moving the digest. The service has a volume `db-backups` mounted at `/backups`, `DATABASE_URL` as a reference to the project's `Postgres`, the four `BACKUP_S3_*` variables of an R2 bucket set by hand (`preserve()`), and `SENTRY_DSN` as the web's own value.

| Setting | Value |
|---|---|
| Source | Image `DB_BACKUP_IMAGE` (`postgres-backup-local:17-debian` pinned by digest) |
| Cron | `30 5 * * *`: every day at 05:30 UTC |
| Restart policy | `NEVER` |
| Start | `sh -c` with `DB_BACKUP_SCRIPT`: removes any leftover `.part`, deletes all but the 13 newest `ta-web-*.dump` files, dumps with `pg_dump "$DATABASE_URL" -Fc --no-owner --no-privileges` into `ta-web-<UTC timestamp>.dump.part` and renames it on success, then uploads to R2 and reports to Sentry; an exit `trap` removes the `.part` and sends the check-in |

It cleans up before dumping, so a full volume cannot block the next runs, and keeps 14 dumps with the new one. It deletes by count, not by age: when `pg_dump` fails several days in a row, no new dump arrives and none of the good ones is deleted.

The dump on the volume comes first, so neither the network nor missing R2 variables can prevent it. Then the run uploads today's dump to the R2 bucket, outside Railway, with curl's SigV4 signing, followed by any dump under three days old that never arrived, even when today's `pg_dump` failed. A `HEAD` request says whether a file is already there; older dumps are not uploaded, because R2 keeps each object 30 days from its upload and the privacy policy promises a maximum. An upload stalled for a minute is cut. A transient failure (no answer, 408, 429 or 5xx) is retried up to six times with a doubling wait, within half an hour in total, while an R2 refusal (any other 3xx or 4xx, such as a missing permission or the lock of a dump already there) is not repeated, because every attempt uploads the whole dump; curl's own `--retry-all-errors` could not tell the two apart. The first failure ends the run, leaving the dump on the volume for the next two runs to try. The bucket's lock keeps every object for 30 days, so a leaked token cannot delete or overwrite one.

Every run sends two check-ins to the Sentry cron monitor `db-backup` on the ingest endpoint derived from `SENTRY_DSN`: `in_progress` right after the dump, and at the end `ok` when the dump and the uploads worked or `error` when anything failed, including missing `BACKUP_S3_*` variables. The final check-in carries no `check_in_id`, so Sentry closes the monitor's latest `in_progress`. Each check-in carries the monitor's configuration (the same `DB_BACKUP_CRON` schedule, a 60-minute margin, a 240-minute maximum runtime, UTC), so the first call creates the monitor: a run that never starts is marked missed after 60 minutes, and one cut halfway is marked timed out 240 minutes after its first check-in (the longest run, with four dumps to upload and a very slow R2, takes about 150). Dev has no backups, because its database is a copy of production. The volume is declared with `sizeMB: 5000`, the size Railway gave it when it was created; without it every production `railway config plan` proposed changing it to `null`.

The restore procedure (point the service's start command at `pg_restore`, redeploy from source, run it once, then apply the IaC again) is in `docs/legacy/infra.md`, «Database backups»; it was tested on 2026-12-04 into a scratch database. A restore drill on 2026-12-07 copied the latest dump (18 MB) off the volume, without touching the production database, restored it into a local Postgres 17 and built and started the app on it: `pg_restore` took 3 s with no errors, and the smoke suite passed. The same section states the targets: an RPO of 24 hours (one dump a day) and an RTO of about 10 minutes for a restore into production, plus the time to stop Torre's edits. The copies on the volume live on Railway next to the database and cover mistakes in the data; the copies in R2 also cover losing the volume, the project or the Railway account. `docs/legacy/infra.md` describes restoring from R2 and a drill on 2026-12-22 that downloaded a dump with the backup token and restored it into a scratch local Postgres 17 without errors.

`tests/unit/railway-config.test.ts` evaluates the file for both environments: the CDN on in production with a one-day default and absent in dev, build and the direct Next start command with `MALLOC_ARENA_MAX=2`, migration with timeout after waiting for the database, health check and restart policy, region, secrets preserved, `DATABASE_URL` as a reference to the project's Postgres with no `DATABASE_URL_DIRECT`, dev wired to GitHub `main` with `checkSuites: false`, `APP_ENV=dev` and no basic-auth variables, dev sleeping without traffic and without the weekly task or Umami, production without a GitHub source, never sleeping and with `GIT_COMMIT_SHA` and `APP_VERSION`, unknown environments rejected, the production `game-data` task (its weekly cron and command, no retry, no Next build, the database and the web's secrets by reference, no GitHub source and the web's commit for Sentry), a Postgres 17 in the web's region in both environments, sleeping in dev and never in production, and the production `db-backup` task (image, cron, no retry, cleanup before `pg_dump`, the `.part` trap, the volume, the database reference, the preserved `BACKUP_S3_*` variables and the web's `SENTRY_DSN`; the volume's 5000 MB; runs of the script with stubbed `pg_dump`, `apt-get` and `curl` covering a good run, a failed dump, a failed upload, missing R2 variables, a failed `curl` install, pending dumps of the two previous days, dumps three days old left alone, a dump already in R2 and a stalled upload, each with the right Sentry check-in; and the cleanup on 20 dump files leaving the 13 newest), absent in dev. `tests/unit/start-script.test.ts` pins the same options on `pnpm start`, the local and E2E start: `MALLOC_ARENA_MAX=2`, `--max-semi-space-size=16` and `--no-deprecation` in `NODE_OPTIONS`, then `next start`. `tests/unit/wait-for-database.test.ts` checks that `waitForDatabase` goes on at once with an awake database, retries every 3 s while it wakes, and gives up after 2 minutes with the last error.

### What protects a deploy

1. `pnpm migrate:deploy` runs before the new version starts. It first runs `scripts/wait-for-db.ts`, which opens a connection and runs `SELECT 1` every 3 seconds for up to 2 minutes (`waitForDatabase` in `src/lib/db/wait-for-database.ts`), because dev's database sleeps with its web and the first connection wakes it before it accepts queries: the migration used to give up half a second before Postgres was ready. With an awake database it goes on at the first attempt. Then `pnpm migrate` runs. If the database does not answer in 2 minutes, or the migration fails or times out, the deploy stops and the previous version keeps serving.
2. Railway waits for `/api/health` to return `200`. A freshly started process answers `503` while it requests its own most expensive reads (home, search index, checklists), at most `WARM_UP_LIMIT_MS` (60 s, half the health-check timeout), so the previous version keeps serving until the new one has a warm cache; the database check lives in `/api/ready`. See [Health check endpoint](health-check.md).

The build on Railway skips Next's type check (`typescript.ignoreBuildErrors` when `RAILWAY_ENVIRONMENT_NAME` or `GITHUB_ACTIONS` is set, in `next.config.ts`), because the required `Tipos` CI job already checked the commit; repeating it added about 80 seconds to each deploy.
3. A crashed process restarts up to five times.

There is no automatic down-migration. A bad migration is fixed by a new forward migration.

## Dev: continuous deploys

Railway deploys every push to `main` without waiting for GitHub's check suites (`checkSuites: false`). Branch protection already requires `Pruebas` on each PR, history is linear, and the PR's CI runs on the same code, so running CI again on `main` only delayed every dev deploy. Waiting also had a failure mode: Railway waited for every check on the commit, not only `Pruebas`, so one failed unrelated job (a Dependabot security update, in `docs/legacy/infra.md`) skipped that commit's deploy and any redeploy of it. The setting was applied to `dev` with `railway config apply` on 2026-11-04. Production is unaffected: it has no GitHub source and the release workflow still requires `Pruebas` on the commit.

Railway reports each deploy as a GitHub deployment, and `.github/workflows/deploy-dev-smoke.yml` listens to `deployment_status`:

1. It runs only for a `success` state on an environment containing `dev`. Successful dev deploys share one concurrency group, so a newer deploy cancels an older smoke; other events get their own group and never cancel it.
2. It takes the app URL from the `DEV_URL` repository variable, not from the event: Railway's `environment_url` points at its dashboard. `DEV_URL` must start with `https://`, otherwise the job fails before any credentials are sent.
3. It polls `DEV_URL/api/health` every 10 s, up to 30 times, until the reported `commit` equals the deployed SHA. Railway can mark the deploy done while the old version still serves for a few seconds.
4. It calls the reusable smoke workflow with `DEV_URL`. Dev is public since 2026-11-05, so no credentials are passed.

## Production: the Release workflow

`.github/workflows/release.yml` is started by hand (`workflow_dispatch`) from the release's own branch, `release/v<version>`, with a `version` input. Since 2026-12-29 every release is cut from `main` into that branch, because `main` receives work all day and the branch freezes what goes out; `pnpm changelog <version>` also runs on it (see `docs/agents/deploys.md`). The GitHub `production` environment accepts deployments only from `release/v*` (custom branch policy). Releases never overlap (`concurrency: release`, no cancellation).

**Job `release`** (contents write, checks read):

1. Fails unless both `github.actor` and `github.triggering_actor` are the repository owner. Checking both stops a re-run by someone else from slipping through. GitHub does not offer required reviewers on environments for private repositories, so this is the approval gate.
2. Fails unless `version` matches the official semver.org regex (no `v` prefix) and the ref is exactly `refs/heads/release/v<version>`, so neither `main`, a tag nor another version's branch can ship it (`tests/unit/release-workflow.test.ts` runs the step's script against those refs). A version with a prerelease suffix (`1.2.3-rc.1`) marks the GitHub release as a prerelease.
3. Checks out the commit with the last 50 commits of the branch's history and runs `node scripts/ci/release-gate.ts` on it. The gate fails unless the latest `Pruebas` check run on the commit concluded `success` and `Pruebas completas`, the check CI emits only when every job ran, succeeded on that commit or on an earlier one with nothing but documentation and news changed since (`ciScope` classifies each file, see [CI and quality gates](../workflows/ci-and-quality-gates.md)). A changelog or news commit runs a reduced CI, so `Pruebas` alone no longer proves the whole suite ran. When code changed since the last full run, the message lists up to 10 files and any commit whose `Pruebas` is not green yet. `node scripts/ci/release-gate.ts origin/main` gives the same answer locally with `gh` signed in.
4. Creates tag `vX.Y.Z` and its GitHub release. Its notes open with the version's section of `CHANGELOG.md` (`node scripts/changelog.ts --notes`), followed by GitHub's generated list of PRs; without a section the release still goes out with the list alone and a warning, so an urgent fix does not wait for the changelog (`pnpm review:release` already warned before). If the tag already exists on the same commit, it reuses it (retrying a failed deploy) and creates the release only if missing. A tag on a different commit is never moved; the job fails and asks for another version.

**Job `deploy`** (GitHub environment `production`):

1. Repeats the owner check.
2. Requires the `RAILWAY_TOKEN` secret and `https://` `PROD_URL` and `PANEL_URL` variables in the `production` GitHub environment, and outputs the panel URL without a trailing slash for the smoke job.
3. Checks out the tag and installs a pinned Railway CLI.
4. Sets `GIT_COMMIT_SHA` and `APP_VERSION` (the tag's version, without the `v`) on the production service with `--skip-deploys`. `railway up` uploads files without git metadata, so Railway would not inject `RAILWAY_GIT_COMMIT_SHA`, and `package.json` is not bumped per release, so `/api/health` takes the version from `APP_VERSION`.
5. Runs `railway up` without `--detach`, so the job waits for pre-deploy migrations and the health check and fails if they fail.
6. Polls `PROD_URL/api/health` until it reports the tagged commit (up to 5 minutes).

Before setting the variables (step 4) the job also checks that the `game-data` service exists in production with `railway service list`, so a missing service stops the release before it touches the web rather than halfway through. The job's time limit is 40 minutes. `tests/unit/release-workflow.test.ts` checks that the workflow targets both services in `production`, that both jobs upload the tag's tree, that `game-data` deploys only after production serves the commit and the smoke does not wait for it, that the service is checked first, that the gate runs before anything is created with the history it needs, and that the jobs stay behind the `production` environment and the owner check. `tests/unit/release-gate.test.ts` covers the gate's rules.

**Job `game-data`** (GitHub environment `production`, needs `release` and `deploy`, 15-minute limit) repeats the owner check, checks out the same tag, installs the Railway CLI and runs `railway up --service game-data` without `--detach`. It goes after the web because the web's pre-deploy already migrated the database to this commit's schema, and it runs at the same time as the smoke job, which does not depend on it: deploying a cron only builds the image, and the task runs on Wednesday, not now. Being its own job, a failure there can be re-run without deploying the web again.

**Job `smoke`** calls the reusable smoke workflow against `PROD_URL` with `panel_url` set to the panel's host, passing the repository secrets `SMOKE_CF_ACCESS_CLIENT_ID` and `SMOKE_CF_ACCESS_CLIENT_SECRET` (a Cloudflare Access service token, because Access guards `/admin` in production). They are repository secrets, not `production` environment secrets, because a job that calls a reusable workflow cannot declare an environment.

## Reusable smoke workflow

`.github/workflows/smoke.yml` runs on `workflow_call` (with `base_url` and an optional `panel_url`) or by hand. It installs dependencies and Chromium (cached by Playwright version) through `scripts/ci/playwright-chromium.sh`, the same script CI runs through its `.github/actions/chromium` composite action (see [CI and quality gates](../workflows/ci-and-quality-gates.md)): it skips apt when Chromium already starts with the runner's libraries, and retries each step with a time limit. It then runs `pnpm test:smoke` with `SMOKE_BASE_URL` and `SMOKE_PANEL_URL` set, which makes Playwright test the remote URL without building or starting anything locally. The workflow takes two optional secrets, `cf_access_client_id` and `cf_access_client_secret`, and passes them to the run as `SMOKE_CF_ACCESS_CLIENT_ID` and `SMOKE_CF_ACCESS_CLIENT_SECRET`. `tests/e2e/cloudflare-access.ts` adds them as `CF-Access-Client-Id` and `CF-Access-Client-Secret` only to requests to the tested site's own origin; with neither set nothing is sent (dev and local have no Access in front), and with only one the smoke fails naming the missing variable. The `@smoke` tests only read: the home page, `/api/health`, `/api/ready` (which must report the database as `ok`), the security headers of the site, the API and a public image, and, in `tests/e2e/smoke-acceso.spec.ts` with the token and the Playwright trace off so a retry's trace cannot keep the headers, `/admin` and the panel's security headers, on the panel's host when `SMOKE_PANEL_URL` is set. With it, `tests/e2e/smoke-panel.spec.ts` also checks that the site's host sends `/admin` and `/vista-previa` to the panel host (308 from the app or 301 from Cloudflare) and answers 404 without a cookie for Payload's login, me and GraphQL routes and for its REST API (`/api/quest-guides`, `/api/globals/navigation`), while the site's own `/api/search/guides` answers 200; dev and local runs skip it. See [Test suites](../testing/test-suites.md) and [Security headers and CSP](security-headers-and-csp.md).

## Related pages

- [Health check endpoint](health-check.md)
- [CI and quality gates](../workflows/ci-and-quality-gates.md)
- [Database and migrations](../data/database.md)
- [Environment configuration](../architecture/configuration.md)
