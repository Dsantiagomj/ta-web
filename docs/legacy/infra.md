# Infrastructure reference

What runs where, the decisions in force and what is left. Inventory as of 2026-11-03; dev access updated 2026-11-05. The repo files named here (`.railway/railway.ts` and the workflows in `.github/workflows/`) are the source of truth when they disagree with this page.

## 1. Environments

| | Local | Dev (staging) | Prod |
|---|---|---|---|
| Purpose | Daily work | Every merge to `main`, visible to Torre for review | torrentearcano.com |
| App | `pnpm dev` on the laptop | Railway service `web`, environment `dev` | Railway service `web`, environment `production` |
| Database | Embedded Postgres 17 (`pnpm db:dev`) | Railway `Postgres`, environment `dev` | Railway `Postgres`, environment `production` |
| Media | Local disk | R2 bucket `ta-media-prod`, read-only token | R2 bucket `ta-media-prod` |
| Domain | `localhost:3000` | `ta-web-dev.up.railway.app`; `dev.torrentearcano.com` after the domain transfer | `ta-web-production-7f45.up.railway.app`; `torrentearcano.com` at cutover |
| Email | Logged to the console | Resend, sandbox sender (planned) | Resend, verified domain (planned) |
| Indexing | n/a | `noindex` header and `robots.txt` disallow | Indexed |
| Data | Seed script | Copy of prod content, refreshed with a dump of production restored into dev | Real |
| Secrets | `.env.local` (never committed) | Railway variables of `dev` | Railway variables of `production` |

Rules:
- Dev never sends real email to members and never charges money: payments run in test mode there.
- Dev is public but never indexed (decided 2026-11-05, once Torre had his own panel account). The Next proxy (`src/proxy.ts`) adds `X-Robots-Tag: noindex, nofollow` to every dev response and `robots.txt` disallows everything. The admin panel is protected by the Payload login, which locks an account for 10 minutes after 5 failed attempts. Until 2026-11-05 dev was behind basic auth in the same proxy.
- Prod content is the source of truth. Dev gets a fresh copy from a dump of production restored into the dev database (`pg_dump -Fc`, then `pg_restore --clean --no-owner`), never the other way around.

## 2. Region and host

US East, decided 2026-11-02. The audience is mostly Latin America with a share in Europe, and US East sits between both: roughly 50 to 150 ms from most of Latin America and 80 to 100 ms from Western Europe (estimates). The app runs in Railway US East (Virginia) with the database in the same Railway project and region (until 2026-12-04 it was Neon AWS `us-east-1`). Cloudflare serves images and static files from the edge, so only page renders and API calls travel to Virginia. Railway won over Fly.io and a VPS on effort: environments, GitHub deploys and a pre-deploy command for migrations come built in.

## 3. Services

| Service | Provider | Notes |
|---|---|---|
| App | Railway: Railpack, Node from `.nvmrc` (the 24 line; section 9), `pnpm build`, Next started without pnpm, configured in `.railway/railway.ts` | Health check on `/api/health`. Railway bills memory, so the start is tuned from what was measured in production on 2026-12-03. `MALLOC_ARENA_MAX=2`: the Node heap was 160-310 MB while the process held 970 MB, the rest in glibc malloc arenas; with two arenas the native part fell from about 550 MB to about 150 MB. No `pnpm` in front: its process stayed alive only to launch Next, 0.14 GB. `--max-semi-space-size=16`: V8 let the new-object space grow to 128 MB. `pnpm start` carries the same options for local runs and E2E. The container also holds 0.3-0.5 GB of file cache (the build output it reads); a memory limit low enough to reclaim it would be under the 1 GB the process reaches while it fills its caches after a deploy, so there is none |
| Postgres | Railway | Service `Postgres` (image `postgres-ssl:17`) in each environment, declared in `.railway/railway.ts`. The app reaches it over the private network (`postgres.railway.internal`), one URL for the app and migrations. Dev's database sleeps with dev `web` (Serverless) and wakes on the next private-network connection; production's never sleeps. Moved from Neon on 2026-12-04: with production traffic every minute, Neon's compute never suspended and cost about $19 a month. Backups: section 6, «Database backups» |
| Media | Cloudflare R2 | One bucket, `ta-media-prod`. Dev reads it with a read-only token, so uploads, deletes and size regeneration fail on dev. `ta-media-dev`, a full copy, was removed on 2026-12-02 to cut cost |
| DNS, proxy, bots | Cloudflare (Free) | Zone `torrentearcano.com`, nameservers moved from Squarespace on 2026-12-03 (the domain stays registered there). Since 2026-12-03 the apex and `www` CNAMEs to Railway are proxied (orange cloud), with SSL/TLS `Full`, not `Full (strict)`, as Railway asks. Cloudflare does not cache HTML by default, so the Railway CDN still decides page caching and its purge on deploy. Bot Fight Mode, JS detections and «Block AI bots» are on, and a WAF custom rule blocks the `BLOCKED_CRAWLERS` user agents except on `/robots.txt`. Rollback: set both records to DNS only. `media.torrentearcano.com` is the R2 custom domain. Every host needs TLS 1.2 or newer. The plan's single rate-limit rule covers `/api/*`, per IP over 10 seconds: before changing it, measure real peaks per IP in Cloudflare's analytics, because players share addresses and open several guides at once |
| Email | Resend | Pending. Prod sender on the domain with SPF, DKIM and DMARC. Bounce and complaint webhook and quota alerts: section 6, «Email alerts» |
| Errors | Sentry (free tier) | Project `ta-web` in org `dsmjdev`. Server errors only (`src/instrumentation.ts`), no browser SDK. Environments `dev` and `production` appear with their first events |
| Uptime | Better Stack (free) | Two monitors on production, every 3 minutes (the free plan's interval), with alerts by email. `/api/health` tells whether the web answers: down when the body lacks `"status":"ok"`, which includes the seconds a process takes to fill its cache after a restart in place. `/api/ready` tells whether the web reaches the database: down when the body lacks `"db":"ok"`. When only the second one alerts, look at Postgres. Dev has no monitor: it sleeps when idle (Railway Serverless), and a ping every 3 minutes would keep it awake. `/api/health` never queries the database: until 2026-11-13 it ran `select 1` on every call, so neither Neon compute (the database then) ever reached its 5-minute suspend, and both ran out of the free plan's quota. Production Postgres is on Railway since 2026-12-04 and never sleeps, so one `select 1` every 3 minutes is fine there. In dev it would still keep the database awake |
| Analytics | Self-hosted Umami on Railway | Production only, in its own Railway project, `umami`, with its Postgres and Valkey on the private network. The image is pinned to an exact version. To upgrade: read the release notes, run the `umami-backup` service and check its dump (section 6, «Umami backups»), change the tag, then check that `/login` answers and new page views arrive |
| Repository | GitHub | Secret scanning and push protection are on: a push that contains a known kind of secret is rejected |
| AI review | `gga` in the pre-commit hook (`lefthook.yml`) | Blocks the commit when the review fails. Not in CI since 2026-11-13: it ran twice and the CI copy failed on Codex usage limits |

## 4. CI/CD

```
feature branch ──PR──▶ CI: lint, types, unit, integration,─┐
                        build, e2e, dev gate, audit        │
                                                           │ "Pruebas" required
                                                           ▼
                                   merge (rebase or squash) to main
                                                           │
                         Railway deploys main to DEV ◀─────┘
                         pre-deploy: pnpm migrate:deploy (dev DB)
                         "Smoke de dev": waits for DEV_URL to
                         serve the commit, then smoke tests it
                                                           │
                    "Release" workflow, run by the owner   │
                    from release/v<version>, same version  ▼
                         tag vX.Y.Z, railway up to PROD
                         pre-deploy: pnpm migrate:deploy (prod DB)
                         checks the commit on /api/health
                         smoke test against PROD_URL
```

- **Branch protection.** The ruleset `Proteger main` (section 6).
- **Dev deploys.** Every push to `main`, through Railway's GitHub integration, without waiting for the GitHub checks on `main`: each PR already passed the same CI (`Pruebas`) before its rebase merge, and history is linear. No manual step. Then `deploy-dev-smoke.yml` polls `$DEV_URL/api/health` for up to 5 minutes until it reports the deployment's commit, and runs the smoke suite against `DEV_URL`. It never uses the deployment's `environment_url` (section 9).
- **Prod deploys.** Only `release.yml`, run by hand from `release/v<version>` (`docs/agents/deploys.md`) with a semver version. It refuses to run unless the repository owner triggered it, checks that `Pruebas` passed on the commit and that all its code passed the whole CI (`scripts/ci/release-gate.ts`), creates the tag and GitHub release (with the version's section of `CHANGELOG.md`), sets `GIT_COMMIT_SHA`, checks that the `game-data` cron service exists in production, deploys the web with `railway up` and the `RAILWAY_TOKEN` of the GitHub environment `production`, waits until `/api/health` reports the commit, then runs the smoke suite while its own job deploys the same tag to `game-data` with `railway up`. Railway's `production` has no GitHub source, so nothing else deploys it.
- **Migrations.** `pnpm migrate:deploy` is the pre-deploy command in both environments: it waits up to two minutes for the database to answer (`scripts/wait-for-db.ts`; dev's Postgres sleeps and wakes on the first connection) and then runs `pnpm migrate` against `DATABASE_URL`. A failed migration stops the deploy and the previous version keeps serving.
- **Rollback.** For code, redeploy the previous Railway deployment. Schema changes are forward-only: a bad migration gets a new migration. For data, the last resort is a daily dump (section 6, «Database backups»): up to a day of changes can be lost.
- **Smoke tests.** The `@smoke` Playwright subset against the deployed URL: home renders, `/admin` responds, `/api/health` is ok, `/api/ready` reports `db: 'ok'`. Read-only. In production Cloudflare Access sits in front of `/admin` (SEC-1): `release.yml` passes the repository secrets `SMOKE_CF_ACCESS_CLIENT_ID` and `SMOKE_CF_ACCESS_CLIENT_SECRET` to `smoke.yml`, and `tests/e2e/cloudflare-access.ts` adds them as `CF-Access-Client-Id` and `CF-Access-Client-Secret` to the page's requests to the site itself, never to other origins. With strict service token authentication Access returns no cookie, so redirects inside the site are followed with the token and a redirect to another origin goes back to the browser without it. `tests/e2e/smoke-acceso.spec.ts` turns the Playwright trace off for the whole file (trace cannot be set per describe): a retry's trace would keep the headers, and CI uploads the report on failure. The same file checks the panel's security headers on `/admin/login` with the token, and the `/admin` test removes its routes before it ends (`page.unrouteAll({ behavior: 'ignoreErrors' })`): the panel still loads scripts when the test finishes, and a request left inside the handler fails the run with «route.fetch: Test ended». The Access application «ta-web panel» covers `www.torrentearcano.com/admin` and `torrentearcano.com/admin` with a 24-hour session; policy «Editores» allows the panel users' emails through a one-time PIN, policy «Smoke» (service auth) allows only the token «ta-web smoke», which expires 2027-12-07. They are repository secrets, not `production` environment secrets, because a job that calls a reusable workflow cannot declare an environment. Without them nothing is sent; with only one the smoke fails and names the missing variable.
- **PR preview environments.** Later, once Torre reviews content changes in PRs. Railway can create one per PR, each with its own database.

## 5. Secrets and variables

| Variable | Local | Dev | Prod | Stored in |
|---|---|---|---|---|
| `DATABASE_URL` | embedded | `${{Postgres.DATABASE_URL}}` | `${{Postgres.DATABASE_URL}}` | Railway (reference) |
| `PAYLOAD_SECRET` | dummy | random, unique | random, unique | Railway |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | unset (disk) | `ta-media-prod` and its read-only token | `ta-media-prod` and its token | Railway |
| `S3_REGION` | unset | unset (the app defaults to `auto`) | unset | not declared |
| `MEDIA_BASE_URL` | unset | unset | `https://media.torrentearcano.com`, the R2 custom domain of `ta-media-prod` | Railway |
| `NEXT_PUBLIC_SITE_URL` | localhost | dev domain | prod domain | Railway |
| `APP_ENV` | unset | `dev` | unset | `.railway/railway.ts` |
| `GIT_COMMIT_SHA` | unset | unset (Railway injects `RAILWAY_GIT_COMMIT_SHA`) | set by `release.yml` on each deploy | Railway |
| `APP_VERSION` | unset (`package.json` version) | unset (`package.json` version) | set by `release.yml` to the release version | Railway |
| `EMAIL_API_KEY` (planned) | unset | sandbox key | prod key | Railway |
| `RESEND_WEBHOOK_SECRET` | unset (the endpoint answers 404) | signing secret of the dev webhook (`whsec_…`) | signing secret of the prod webhook (`whsec_…`) | Railway |
| `SENTRY_DSN` | unset | set | set | Railway |
| `SENTRY_AUTH_TOKEN` (source maps at build time) | unset | set | set | Railway (both builds run on Railway, so no GitHub secret) |
| `RAILWAY_TOKEN` | n/a | n/a | project token `prod`, scoped to `production` | GitHub environment `production` (secret) |
| `PROD_URL` | n/a | n/a | prod domain | GitHub environment `production` (variable) |
| `DEV_URL` | n/a | dev domain | n/a | GitHub repo variable |

Every variable the app reads goes in `.env.example` in the same PR (AGENTS.md). A Railway variable must be declared in `.railway/railway.ts` (a value, or `preserve()` for secrets) before it is set in Railway, or the next `railway config apply` deletes it (section 9).

## 6. Inventory

### Railway

- Workspace `DSMJProjects`, project `ta-web` (`e7259c49-dfaa-4d86-9c5c-e2461681fdf5`), service `web`.
- Environments `dev` and `production`, region `us-east4-eqdc4a` (US East, Virginia).
- Domains: dev `https://ta-web-dev.up.railway.app`, prod `https://ta-web-production-7f45.up.railway.app`.
- `dev` has the GitHub source `main` with `checkSuites: false` in `.railway/railway.ts`: it deploys without waiting for the checks (applied to `dev` with `railway config apply` on 2026-11-04). `production` has no source; only `release.yml` deploys it, with `railway up`.
- Config comes from `.railway/railway.ts`, applied to both environments with `railway config plan` and `railway config apply` on 2026-11-03.
- First dev deploy succeeded on 2026-11-03: the pre-deploy applied migration `20261103_030359_initial`, `/api/health` answered ok, and basic auth and `X-Robots-Tag` behaved as expected.
- First prod deploy succeeded on 2026-11-03 with release `v0.1.0` (commit `172686b`): the pre-deploy applied `20261103_030359_initial` to Neon `main`, `/api/health` reported the commit, and the smoke suite passed. Prod serves without basic auth, and `robots.txt` allows everything except `/admin`.
- Release `v0.1.1` (commit `004de36`) deployed on 2026-11-03 with `SENTRY_AUTH_TOKEN` applied: the build uploaded source maps to Sentry, `/api/health` reported version `0.1.1` and the commit, and the smoke suite passed.

### Neon (retired)

- Project `ta-web` (`holy-cake-31058356`), AWS `us-east-1`, Postgres 17, Launch plan. It held the database until 2026-12-04, when production and dev moved to Railway (`Postgres`).
- Deleted on 2026-12-04 at the owner's request, once nothing read it. Neon can recover a deleted project for 7 days (until about 2026-12-11); after that the only copies are the Railway database and the `db-backup` dumps.

### Database backups

- Railway copies volumes only on the Pro plan, so the `db-backup` service in `.railway/railway.ts` (production only) does it: a cron at 05:30 UTC runs `pg_dump -Fc` of the `Postgres` database into its own volume `db-backups` (`/backups/ta-web-<UTC timestamp>.dump`) and keeps the 14 newest. It cleans up before dumping (all but the 13 newest dumps, and any leftover `.part`), so a full volume cannot block the next runs. It deletes by count, not by age: when `pg_dump` fails several days in a row, no new dump arrives and none of the good ones is deleted.
- The dump on the volume comes first: neither a network failure nor a missing variable can prevent it. Then the same run uploads it to the R2 bucket `ta-db-backups` (outside Railway), signed with curl's SigV4, under its file name, together with any dump under three days old that never arrived, even when today's `pg_dump` failed (a `HEAD` request per file says whether it is there). Older ones stay on the volume only: R2 keeps each object for 30 days from its upload, so a deleted record leaves the copies in 33 days at most. An upload cut after a minute without progress, or answered with 408, 429 or 5xx, is tried up to 6 times within half an hour; any other refusal (403, or the lock on a dump that was already there) is not repeated, because each try sends the whole dump again. If it still fails, the next two runs try again. The token can only reach that bucket. A bucket lock keeps every object for 30 days (nobody can delete or overwrite it, a leaked token included) and a lifecycle rule deletes it after 30 days, so R2 holds about 30 dumps. The variables are `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID` and `BACKUP_S3_SECRET_ACCESS_KEY`, set by hand on the service (`preserve()`).
- The image (`DB_BACKUP_IMAGE` in `.railway/railway.ts`) is `prodrigestivill/postgres-backup-local`, pinned by digest: the official Debian `postgres:17` plus `curl`, so a run installs nothing. The start command replaces the image's own, so its backup scripts and its scheduler never run. Before pinning it (2026-12-25) every file was compared with the official `postgres:17.12` image: `pg_dump` and all of Postgres are identical, the files that differ are Debian updates released between the two builds and the image's entrypoint, which the start command does not use, and `curl` and `libcurl` match Debian's own packages; the CA bundle is there too. Repeat that comparison before moving to another digest. Move it when Postgres gets a new major version (`pg_dump` refuses a newer server), then «Run now» and read the logs.
- Every run sends two check-ins to the Sentry cron monitor `db-backup`, at the ingest endpoint taken from `SENTRY_DSN` (a reference to the web's): `in_progress` right after the dump, and at the end `ok` when the dump and the upload worked, `error` when anything failed (a failed dump removes its `.part`; a failed upload keeps the dump on the volume). A run that never starts sends nothing, and the monitor marks the day missed 60 minutes after 05:30 UTC. A run killed halfway is marked as timed out 240 minutes after its first check-in; the longest run (four dumps to upload and a very slow R2) takes about 150. The final check-in carries no `check_in_id`, so Sentry closes the monitor's latest `in_progress` one (develop.sentry.dev, Check-Ins, «Updating in_progress Check-Ins»). The check-in carries the monitor's config (schedule, margin, time zone), so the code creates and updates the monitor. A failed or missed run opens an issue in the `ta-web` project (`failure_issue_threshold` 1); the email comes from the project's only issue alert, «Send a notification for high priority issues» (email to the issue owners, falling back to the active members), so it depends on Sentry giving that issue high priority. Not tested end to end yet: a test `error` check-in would confirm it. All Sentry plans include one cron monitor.
- To restore (it overwrites the live data, so stop Torre's edits first):
  1. Set the `db-backup` start command to `sh -c 'pg_restore --clean --if-exists --no-owner --no-privileges -d "$DATABASE_URL" /backups/<file>.dump'` (Railway dashboard, or the Railway MCP `update-service`). The file names are in the logs of the last run.
  2. Run `railway redeploy --from-source --environment production --service db-backup`. A plain `redeploy` reuses the previous deployment and keeps the old command.
  3. Run it at once with «Run now» in the dashboard (or the MCP `run-cron`) and read its logs. Do not wait for 05:30 UTC.
  4. Put the backup command back right away: `railway config apply --environment production`, then the same `redeploy --from-source`, so the next scheduled run dumps instead of restoring.
- Tested on 2026-12-04 with this procedure, restoring the latest dump into a scratch database `restore_check` on the same server: 421 tables and 29,134 `media` rows, as in production; the scratch database was dropped afterwards.
- Restore drill on 2026-12-07 (task SEC-3 of `cuentas-premium`), without touching the production database: the latest dump (`ta-web-20261207T0534Z.dump`, 18 MB) was copied off the volume and restored into a local Postgres 17, and the app was built and started on it.
  1. Set the `db-backup` start command to `sh -c 'ls -lh /backups; sleep 1800'` (no dump, no deletion), `railway redeploy --from-source --environment production --service db-backup`, then «Run now» (MCP `run-cron`).
  2. While it sleeps, copy the file with `railway ssh --service db-backup --environment production -- base64 -w0 /backups/<file>.dump | base64 -d > <file>.dump` and compare `sha256sum` on both sides (a plain `cat` over `railway ssh` goes through a terminal and can alter bytes).
  3. Put the command from `.railway/railway.ts` back right away (MCP `update-service` with the same string, then the same `redeploy --from-source`) and check that `startCommand` and `cronSchedule` (`30 5 * * *`) match the file.
  4. `pg_restore --no-owner --no-privileges` into an empty local database; `pnpm build` and `pnpm start` on it with `MEDIA_BASE_URL=https://media.torrentearcano.com` and `TWITCH_LIVE_URL=off`; `SMOKE_BASE_URL=http://localhost:<port> pnpm test:smoke`.
  5. Delete the dump and the local database: it holds the panel accounts' password hashes, and from AUTH-2 on it will hold member data.
  Result: checksums matched; `pg_restore` finished in 3 s with no errors; 423 tables and 29,134 `media` rows (421 tables on 2026-12-04, before two migrations); build 42 s; `/api/ready` reported `db: ok` 3 s after start; home, a guide, `/metalogros`, `/guias-dofus`, `/checklists` and `/admin/login` answered 200; smoke 6 passed. The whole drill took 3 min 21 s, of which the production service ran the temporary command for about 70 s.
- **RPO 24 h**: one dump a day at 05:30 UTC, so a failure just before the next run loses up to a day of changes. **RTO about 10 minutes** for a restore into production with the procedure above (change the command, redeploy, «Run now», restore an 18 MB dump in seconds, put the command back, and redeploy `web` if its connections need resetting), plus the time to stop Torre's edits. The app is not rebuilt in a restore. Repeat the drill after AUTH-2 and check that the `member*` tables are in the dump.
- The copies on the volume live on Railway, next to the database: they cover mistakes in the data. The copies in R2 also cover losing the volume, the project or the Railway account.
- To restore from R2 (when the volume or the project is gone): download the dump with the backup token, `curl -fsS --aws-sigv4 aws:amz:auto:s3 --user "$KEY:$SECRET" -o <file>.dump "$BACKUP_S3_ENDPOINT/ta-db-backups/<file>.dump"` (list the keys in the Cloudflare dashboard, R2, `ta-db-backups`), then `pg_restore --clean --if-exists --no-owner --no-privileges -d "<DATABASE_URL>" <file>.dump` from a machine that reaches the database (a new Railway Postgres exposes a public TCP proxy). Delete the local file afterwards.
- Set up on 2026-12-22 (SA-01): the bucket (location ENAM), its lock and lifecycle rules, and an account token with only «Workers R2 Storage Bucket Item Write» on `ta-db-backups`. That permission can also read objects (there is no write-only R2 token); a `DELETE` with it answers 409, the lock. A test run («Run now») took 28 s with the `curl` install, uploaded `ta-web-20261222T1858Z.dump` (21.7 MB) and created the Sentry monitor with an `ok` check-in. Restore drill from R2 the same day: the dump downloaded with the backup token and restored with `pg_restore --no-owner --no-privileges` into a scratch local Postgres 17 in 42 s, with no errors: 448 tables, 30,052 `media` rows, 78 migrations and 22 `member*` tables. The scratch cluster and the file were deleted.

### Umami backups

- The `umami-backup` service in the `umami` project runs every day at 05:30 UTC. It dumps Umami's `Postgres` with `pg_dump -Fc`, reads the whole dump back, uploads it to the project's bucket `umami-backups` and compares the size the bucket reports. Fourteen names take turns (`umami-dia-0.dump` to `umami-dia-13.dump`, one per day), so the bucket keeps fourteen days and nothing has to be deleted. Two older dumps stay there: `umami-20261225T0113Z.dump` (by hand) and `umami-semana-6.dump` (2027-01-02, right before Umami 3.6.0).
- `.railway/railway.ts` does not declare the `umami` project: the service was made by hand from `.railway/umami-backup.ts` (image, start command, schedule and variables). After changing that file, set the same values in the service. The image is the one of `db-backup`; its `pg_dump` 17 reads the Postgres 16 of Umami, and the dump needs `pg_restore` 17 or later.
- It reports to the Sentry cron monitor of `db-backup`, in the environment `umami`: a run that fails, hangs or never starts opens an issue. The free plan has one cron monitor, and its schedule applies to every environment, so both tasks run at the same time; move them together. It does not send a normal error, because the free quota of errors runs out and Sentry drops them. `SENTRY_DSN` is the DSN of `ta-web`, set by hand.
- The copies live in the same Railway project as the database. They cover a bad upgrade or a mistake in the data, not the loss of the project or the account.
- To restore: stop `umami`, set the `umami-backup` start command to download the file with the same credentials and run `pg_restore --clean --if-exists --no-owner --no-privileges -d "$DATABASE_URL" <file>`, «Run now», and put the start command back from `.railway/umami-backup.ts`.
- Restore drill on 2027-01-02: `umami-semana-6.dump` (53 MB) restored with no errors into a scratch local Postgres 17, 30 tables and 677,414 events; the two migrations of 3.6.0 then ran on it. The scratch cluster and the file were deleted.

### Cloudflare R2

- Account `DSMJ`, bucket `ta-media-prod`, location ENAM.
- Two account API tokens on that bucket: `ta-web R2 ta-media-prod` (Object Read & Write) for production, and `ta-web R2 ta-media-prod read-only (dev)` (Object Read) for dev. Never give dev write access: the dev panel would delete or overwrite production's files, since Payload deletes the object with the record and checks file names only against its own database.
- `S3_REGION` is not set.
- `media.torrentearcano.com` is the bucket's custom domain (the zone `torrentearcano.com` is on Cloudflare since 2026-12-03), and production's `MEDIA_BASE_URL` points to it: images go from R2 to the visitor through Cloudflare's cache, without touching the web service or the database. Set the variable only on a release that has the `/api/media/file/` redirect (`src/lib/media/file-redirect.ts`).

### Email alerts (OPS-4)

- **Bounces and complaints.** Resend calls `POST /api/correo/webhook` (`src/lib/members/email-webhook.ts`). Register it in Resend, once per environment, as `https://www.torrentearcano.com/api/correo/webhook` for production (the bare domain answers a 301 and webhook senders do not follow it on POST) (dev: its own domain), with the events `email.bounced` and `email.complained`, and set the signing secret it shows (`whsec_…`) as `RESEND_WEBHOOK_SECRET` on `web`. Without the variable the route answers 404. The signature is Svix's: HMAC-SHA256 of `svix-id.svix-timestamp.body`, compared in constant time against each `v1,` signature, with a tolerance of 5 minutes; a bad one gets 401. Other events get 200 and are ignored. Each bounce or complaint becomes one Sentry message with the event type, bounce type, recipient domain and email kind; never the address. A retry with the same `svix-id` is dropped (one row `email-webhook:<id>` in `member_rate_limit`, kept an hour).
- **Quota.** `sendMemberEmail` counts every real Resend send per UTC day and month in `member_rate_limit` (keys `email-quota:d:YYYY-MM-DD` and `email-quota:m:YYYY-MM`; `last_request` is the end of the period, so Better Auth's cleanup of that table deletes them an hour after it ends, never before). Sentry gets a warning when the count reaches 70 % of the free plan (70 a day, 2,100 a month) and an error at 100 % (100 and 3,000), once each. The count is a lower bound: the Resend quota is shared with `rumbo.dsmj.dev`. Counting never fails a send.

### Sentry

- Organization `dsmjdev` (US region), project `ta-web` with its default DSN, set as `SENTRY_DSN` on `web` in both Railway environments.
- Only the server SDK runs (`@sentry/nextjs`, `src/instrumentation.ts`). It sends events only when `SENTRY_DSN` is set and the environment is `dev` or `production`; each event's release is the deployed commit.
- The weekly game data refresh (`pnpm data:refresh`) runs outside Next, so `src/instrumentation.ts` never starts there: `scriptErrorReporter` (`src/lib/monitoring/script-errors.ts`) starts the SDK with the same options and sends the error before the process exits. It starts before anything else loads (the task itself is in `scripts/refresh-game-data-task.ts`), so a bad variable or a config that does not load is reported too. A run cut halfway (out of memory, a deploy) cannot report itself: the next `pnpm data:refresh` that finds it does. A run that never starts sends nothing; its missing row in «Refrescos de datos» is the only sign.
- `SENTRY_AUTH_TOKEN` is an organization token, set in both environments. Builds upload source maps with it, starting with release `v0.1.1` in production.

### GitHub

- Ruleset `Proteger main` on the default branch, active, no bypass: PR required with 0 approvals, rebase or squash merges, required status check `Pruebas`, linear history, no force-push, no deletion.
- Environment `production`: deployments only from `release/v*` (custom branch policy), variable `PROD_URL`, secret `RAILWAY_TOKEN` (the Railway project token `prod`, scoped to `production`). Required reviewers need GitHub Enterprise on private repos, so the approval is the owner-only guard in `release.yml`. While Daniel is the only person with write access, that is the same thing.
- Environment `ta-web / dev`: created by Railway's deployments.
- Repo variable `DEV_URL`. The secrets `SMOKE_BASIC_AUTH_USER` and `SMOKE_BASIC_AUTH_PASSWORD` held the dev basic-auth credentials until 2026-11-05; nothing reads them now.

## 7. Decisions

| Question | Decision |
|---|---|
| Host | Railway, both environments (section 2) |
| Region | US East: Railway US East (Virginia), app and database |
| Prod deploy mechanism | Railway CLI (`railway up`) from `release.yml`, with a project token in the GitHub environment `production`. No auto-deploy on prod |
| Prod approval | The repository owner (Daniel) runs or re-runs `release.yml`; anyone else is refused |
| Dev deploy | Railway's GitHub integration on `main`, without waiting for the checks: the PR already passed them |
| Dev access | Public since 2026-11-05, never indexed: `noindex` header and disallow-all `robots.txt` from the Next proxy; the panel relies on the Payload login and its lockout. Replaced basic auth in the same proxy, once Torre had his own panel account |
| Dev smoke target | Always `DEV_URL`, after `/api/health` reports the deployed commit |
| Schema changes | Forward-only migrations, applied by the pre-deploy command |

## 8. Agent access

Daniel provides the tools once, and the coding agent operates the infrastructure from the session that writes the code. Daniel keeps the accounts and approves anything destructive.

| Service | Preferred | Fallback | What the agent does with it |
|---|---|---|---|
| GitHub | `gh` CLI | GitHub MCP | PRs, checks, rulesets, environments, secrets |
| Railway | Railway MCP (OAuth) | `railway` CLI, project linked | Deploy status, logs, variables, `config plan`/`apply`, redeploys |
| Cloudflare | Cloudflare MCP | `wrangler` | R2 buckets and tokens; DNS, cache and Access after the domain transfer |
| Sentry | Sentry MCP (`mcp.sentry.dev/mcp`) | `sentry-cli` | Issues, stack traces, errors linked to commits |

Access rules:
- **Least privilege.** Full access to dev, read access to prod. Prod writes (variables, redeploys, database changes) go through `release.yml` or need Daniel's explicit yes for that one action.
- **Destructive actions ask first.** Deleting a service, bucket, database branch or DNS record, rotating secrets, restoring a database dump, a forced prod redeploy. The agent states what will change and waits.
- **Secrets never pass through the chat.** Tokens go in through a private prompt or a CLI login on Daniel's machine. The agent never prints, commits or copies them.
- **Scoped tokens.** Where a service supports it, the agent's token is limited to this project and revocable on its own.
- **Audit.** The PR or the conversation records each infra change the agent makes. Railway configuration changes go through `.railway/railway.ts` and a PR.

## 9. Verified behavior

Checked against the real accounts on 2026-11-03:
- Railway's GitHub deployment for dev has the environment `ta-web / dev`, and its `environment_url` is the Railway dashboard URL (`https://railway.com/project/<id>?environmentId=<id>`), not the app. That is why `deploy-dev-smoke.yml` targets `DEV_URL`.
- `railway config apply` deletes Railway variables that `.railway/railway.ts` does not declare. The plan marks them as destructive; the first apply removed `S3_REGION`. Always read `railway config plan` first.
- `preserve()` for a variable that does not exist yet (prod `GIT_COMMIT_SHA`) does nothing: it creates no variable.
- `.nvmrc` alone picks the Node of the Railway builds, as in CI. Railpack's docs put `RAILPACK_NODE_VERSION` first, but its code (v0.46.2, `InstallMisePackages`) applies the variable and then overwrites it with what mise reads from `.nvmrc`: the build log says `idiomatic-version-file`. Running `railpack info` on 2026-12-25 with the variable at 24.22.3 gave 24.24.0 with `.nvmrc` and 24.22.3 without it. So `.railway/railway.ts` does not declare the variable: it had no effect, and a Railpack that followed its docs would have moved the builds back to 24.22.3. `.nvmrc` holds the line (`24`), not an exact version, so new builds pick up its security releases, up to 14 days after they come out (Railpack's `minimum_release_age`); CI takes them at once.
- `production` without a GitHub source did not auto-deploy.
- Railway project tokens cannot be created from the CLI or the OAuth session (the API answers "Not Authorized"). Create them in the dashboard; Railway shows the value only once.
- `railway up` from `release.yml` deploys to a `production` that has no GitHub source, and the release waits for the health check before the smoke runs (release `v0.1.0`).
- A wrong `RAILWAY_TOKEN` fails the release at "Fijar el commit y la versión desplegados" ("Invalid RAILWAY_TOKEN"), before anything is deployed. After fixing the secret, re-running the failed release with the same version works; the tag and GitHub release from the first attempt are reused.
- Sentry members of the `dsmjdev` organization cannot create projects (the API answers 403, "Your organization has disabled this feature for members"). An owner or manager creates them, or enables project creation for members.
- Sentry Uptime cannot monitor `*.railway.app`. Creating the monitor answered 400: "The domain \*.railway.app has already been used in 1000 uptime monitoring alerts, which is the limit." The cap is per domain across all Sentry customers. Uptime runs on Better Stack until the app has its own domain.
- Railway stores its defaults as `null`: restart policy `ON_FAILURE` and no sleeping. Declaring `restartPolicyType: 'ON_FAILURE'` on `web`, or `sleepApplication: false` on production's `web` and `Postgres`, made every plan propose `null → "ON_FAILURE"` and `null → false` again, even right after an apply. Since 2026-12-22 the file leaves them out, and `railway config plan` reports no changes for both environments.
- The `db-backups` volume is declared with `sizeMB: 5000`, the size Railway gave it. Without it, every production plan proposed `config.sizeMB (5000 → null)`.
- `preserve()` on a variable that does not exist yet (`SENTRY_AUTH_TOKEN`) plans no change and no error, so a secret can be declared before it is set.
- A variable added in the Railway dashboard is only staged. It takes effect after Deploy on the environment's staged changes, which redeploys the current build (prod `SENTRY_AUTH_TOKEN`).
- Dev used to wait for every GitHub check on the commit, not only `Pruebas`. A failed Dependabot security update (it could not lift `glob` past 13.x) made Railway skip the deploy of that commit, and a later redeploy of the same commit was skipped too; dismissing the alert as an accepted risk stopped the job. That, plus the time CI on `main` added to every dev deploy, is why `checkSuites: false` was applied to `dev` on 2026-11-04.

## 10. Status and what is left

| Item | Status |
|---|---|
| `/api/health` and the `@smoke` suite | Done |
| Railway and R2 accounts, resources and variables | Done |
| Pre-deploy migrations | Done |
| Dev `noindex` and `robots.txt` (basic auth removed 2026-11-05) | Done |
| Dev smoke workflow | Done |
| Release workflow and first prod deploy | Done (`v0.1.0`, 2026-11-03) |
| Release version in `/api/health` | Done (`APP_VERSION`, `v0.1.1`) |
| Branch protection | Done (ruleset `Proteger main`) |
| Sentry | Done for server errors. Auth token set in both environments |
| Uptime | Done (Better Stack, production only) |
| Off-site database copies | Done (R2 `ta-db-backups` and the Sentry cron monitor `db-backup`, 2026-12-22) |

What is left:
1. Resend, together with sign-in and member accounts.
2. Domain transfer to Cloudflare, then `dev.torrentearcano.com`, the media domains and Cloudflare Access.
