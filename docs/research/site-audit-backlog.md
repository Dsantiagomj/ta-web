# Site audit backlog: security, reliability, performance, structure, UX and cost

Date: 2026-12-20. Read-only audit of the whole site on `main` at 9262c3a9. The seven later commits up to `origin/main` 8e1c7be8 (import batches, the checklist search placeholder, the Montserrat preload) touch none of the files cited here. The cost figures were read from Railway on 2026-12-21.

## How it was run

- Four read-only code reviews ran in parallel, one each for security, performance, architecture and reliability, and UX with accessibility and SEO. Each finding was checked in the code, and the main ones were checked again by hand: the ads loader's `/api/me` fetch, the missing Payload depth and limit caps, the backup volume, and the healthcheck.
- Items already closed are left out: the 2026-12-14 security audit (`odd/tasks/auditoria-seguridad.md`, S1 to S10) and UI audit rows UX-01 to UX-19 ([`ui-audit-backlog.md`](ui-audit-backlog.md)). S11, the host allowlist for ad scripts, is still an open decision. It appears here only through its effect on member routes (SA-03).
- Costs come from the Railway bill for the period 2026-12-03 to 2027-01-03 and from RailQL metrics over 2026-12-13 14:00 to 2026-12-21 02:40 UTC. The metrics are billed memory (`railway.memory.byte_seconds`), CPU time, public egress, volume usage, and HTTP request counts for the last 24 hours.

Not covered: real touch target sizes and horizontal overflow on phones (SA-29), the live Cloudflare cache rules, and light mode.

## How to read it

The columns follow [`backlog.md`](backlog.md):

- **Size**: S, M or L.
- **Pri**: P0 to P3, ranked by how bad the failure is and how likely it is.
- **Risk**: the AGENTS.md high-risk item, when one applies.
- **Lane**: the parallel lane in [Parallel plan](#parallel-plan).

## P0: losing data

| ID | Area | Item | What and why | Size | Risk | Lane |
|---|---|---|---|---|---|---|
| SA-01 | Reliability | Off-site backups and an alert when they fail | The `db-backup` cron writes `pg_dump` files to a volume in the same Railway project (`.railway/railway.ts:210-229`) and keeps 13. Deleting the project, or losing the volume, loses the database and every backup at once. Nothing reports a failed run: `restartPolicyType: 'NEVER'`, and there is no monitor. Fix: after each dump, copy it to an R2 bucket with a write-only token and a lifecycle rule (keep 30 days). Ping a Sentry cron monitor, or Better Stack's heartbeat, on success. Rehearse one restore from R2 into a scratch database. The 13 dumps take 0.35 GB, inside R2's free 10 GB. | S | 5 | A |

## P1: security gaps and failures users see

| ID | Area | Item | What and why | Size | Risk | Lane |
|---|---|---|---|---|---|---|
| SA-02 | Security | Cap Payload REST on the public host | `payload.config.ts` and `src/collections/*` set no `maxDepth`, `defaultDepth` or `maxLimit`. On the site host, `panel-host.ts:154` blocks only `/api/users` and GraphQL. With `GET /api/quest-guides?limit=100000&depth=10`, anyone can scrape every published guide with its relations in one request and load Postgres while doing it. Fix: `defaultDepth: 1`, a low global `maxDepth`, and `maxLimit` per collection. Better still, refuse `/api/<collection>` on the site host and allow only the custom endpoints the islands call (`/api/search/guides`, `/api/checklists/*`, media). | S | 3 | B |
| SA-03 | Security | Re-authentication for account export and delete | The CSP keeps `https:` in `script-src` for AdSense (S11), and every member write route checks only that Origin equals the site origin (`account-http.ts:70`, `comments/http.ts:73`). A script injected by any ad network runs on our origin and passes that check. `/api/cuenta/exportar` (`account-http.ts:~125`) returns the whole account with no second factor. Delete needs only a session under 10 minutes old for Google or Discord accounts. Fix: before export or delete, require an emailed code or link (or the password, where one exists), plus a per-request token the page holds. Product question: should ads stay off for signed-in members? | M | 2 | D |
| SA-04 | Security | Refuse to start without `PANEL_URL` when ads are on | `panel-host.ts:12-14` turns the panel split off when `PANEL_URL` is empty, and no boot check catches it. One lost variable puts the panel session back on the ads origin, which is exactly what S1 fixed. Fix: in production, throw at boot (`instrumentation.ts`) when `ADS_ENABLED=1` and `PANEL_URL` is empty. | S | 2 | B |
| SA-05 | Security | Bounded request bodies | `/api/cuenta/borrar` calls `request.text()` and checks the size afterwards (`account-http.ts:172`). On `/api/auth/*`, `perEmailLimit` (`auth.ts:~340`) clones and parses the JSON before any limit, so an anonymous caller can make the process buffer bodies of any size. Fix: use `readTextLimited` in delete, and refuse a `Content-Length` above about 8 KB in the `api/auth/[...all]` wrapper. | S | 2 | B (auth) / D (delete) |
| SA-07 | UX | `global-error.tsx` | Only `app/(frontend)/error.tsx` exists. If the layout fails (`layout.tsx:56` does 7 reads in `Promise.all`), Next shows its default error page, in English and unthemed. Fix: a minimal Spanish page with `<html lang="es">` and a reload button. | S | none | C |
| SA-08 | UX | Loading states for dynamic routes | There is no `loading.tsx` anywhere. These routes are `force-dynamic`: `cuenta/(pestanas)`, `personaje`, `privacidad`, `suscripcion`, `guardadas`, `planificador`, `grupo/[codigo]` and `buscar`. After a tap nothing changes until the server answers, so on a slow Payload the click looks dead. Fix: a quiet skeleton per route that follows DESIGN.md motion rules, starting with the account tabs. | S-M | none | C |

## P2: load, abuse limits, smaller UX and SEO gaps

| ID | Area | Item | What and why | Size | Risk | Lane |
|---|---|---|---|---|---|---|
| SA-09 | Security | Close the gap in the global sign-up cap | `sign-up-cap.ts:13-14` allows 50 email sign-ups a day globally and 10 per IP, counted at creation. With about 5 IPs, or by passing Turnstile, one person can fill the day's cap and close email sign-up for everyone until 00:00 UTC. Google and Discord are not affected. Fix: either count only verified accounts toward the global cap, or keep a share of it for IPs with no sign-up today. L3 of the security audit explains why the per-IP cap exists. | S | 2 | J |
| SA-10 | Security | Cap the profiles of a Premium account | `profiles.ts:228` limits profiles only for free accounts, and each profile holds up to 20,000 progress rows (`progress.ts:44`). A Premium account can loop profile creation and grow storage without limit. Exposure is small while Premium is granted by hand. Needs a number from the owner (for example 50). | S | 1 | J |
| SA-11 | Performance | Look up slugs in process in the proxy | `proxy.ts:153-182` sends every single-segment path that reaches the origin through a loopback `fetch` to `/slug-conocido`. That route JSON-parses the whole `{pages, redirects}` payload and checks it with `pages.includes()` and `new Map()` on every request (`known-slugs.ts:61-67`, `site-data.ts:162`). The cost is CPU, GC churn (see C-01) and latency on guide traffic that misses the CDN. Fix: keep a module-level `Set` and `Map` that are rebuilt only when the cached value changes, and drop the loopback. | M | none (run the dev gate suite: it touches `src/proxy.ts`) | F |
| SA-12 | Performance | Skip `/api/me` for anonymous visitors | `AccountSlot.tsx:~37-52` and the ads loader (`ads.ts:105`) fetch `/api/me` on every page view, and the response is `private, no-store`. Measured: 24,355 of 72,160 origin requests in the last 24 h (34 %) were `/api/me`, and most visitors are anonymous. Fix: set a readable hint cookie at sign-in, in the same way as `ta-premium=1`, and skip the fetch when it is missing. The hint only decides whether to ask; the server still checks the session. | M | 2 (session hint) | E |
| SA-13 | Performance | Let the CDN cache public comment threads | `GET /api/comentarios` handled 10,410 origin requests in 24 h (14 %), all `private, no-store` (`comments/http.ts:47`). Anonymous readers all get the same thread. Fix: serve the public thread with a short `s-maxage` and purge it on publish or moderation. Fetch per-member state (own reports, edit rights) separately, only when signed in. | M | 2 (must never cache a member's view) | G |
| SA-14 | Performance | CDN headers for the sitemap, search and JSON endpoints | `app/sitemap.ts:19` and `buscar/page.tsx:~18` are `force-dynamic` with no `s-maxage`, so every crawler hit rebuilds them on the origin. `search-index.ts:13` and the checklist `details` endpoints send `max-age` only. Fix: add `s-maxage`, since tag purges already run on publish. | S | none | G |
| SA-15 | Reliability | Purge expired rate-limit and verification rows | `member_rate_limit` and `member_verification` are only upserted (`progress.ts:411`, `account-http.ts:95`). Rows are deleted only when an account is deleted (`account-data.ts:400-403`), so both tables grow forever. Fix: delete rows past their window in the existing periodic cleanup. | S | 1 (deletes expired rows only) | H |
| SA-16 | Reliability | CDN purge retry survives a restart | `cdn-purge.ts:130-134` retries a failed purge once, on an `unref`'d timer. A deploy between the failure and the retry leaves stale pages with no signal. Fix: store a pending purge and replay it at startup, or report the failure to Sentry so it can be purged by hand. | S | none | H |
| SA-17 | Reliability | Timeouts and silent catches | `media/regenerate.ts:52` calls `fetch(media.url)` with no `AbortSignal`, so one hung download stalls the whole regeneration job. About 15 empty `catch` blocks in `src/lib` and `src/app` (for example `cdn-purge.ts:89`) hide failures. Fix: add `AbortSignal.timeout`, and make each catch either report to Sentry or carry a comment saying why the error is ignored. | S | none | H |
| SA-18 | UX | A useful 404 | `not-found.tsx:9-17` offers only the home page. Fix: add the no-JS search form that posts to `/buscar`, plus links to the indexes. | S | none | I |
| SA-19 | UX | A title per account tab | Every account tab has the title `accountTitle` (`cuenta/layout.tsx:16`), and `personaje`, `privacidad` and `suscripcion` set no `metadata`. Screen readers announce «Mi cuenta» on every tab change, and the tabs look the same in history. Fix: give each tab its own `metadata.title`, taken from `membersStrings.tabs`. | S | none | I |
| SA-20 | SEO | Metadata for `/premium` | `premium/[[...ruta]]/page.tsx:17` sets only `{ title: 'Premium' }`, as a literal outside the strings: no description, canonical or Open Graph. The page is in the sitemap and gets shared. Fix: `indexMetadata('/premium', …)`. | S | none | I |
| SA-21 | SEO | Choose `noindex` or `Disallow` for private routes | `/entrar` and `/cuenta` have both a `Disallow` in robots (`lib/dev-gate/robots.ts`) and `noindex`. A crawler blocked by robots never sees the `noindex` and can still index the bare URL. Fix: drop the `Disallow` for those two and keep `noindex`, as `/guardadas`, `/grupo` and `/planificador` already do. | S | none (run the dev gate suite: it touches `robots.txt`) | I |
| SA-22 | UX | Focus and offline wording in the error view | `ErrorView.tsx:12-27` does not move focus, so a screen reader announces nothing. It also says «La página no se ha podido cargar» whether the network is down or the server failed. Fix: give the `h1` `tabIndex={-1}` and focus it on mount. When `navigator.onLine === false`, change the wording and link to `/guardadas`. | S | none | C |

## P3: structure, tests and CI

| ID | Area | Item | What and why | Size | Risk | Lane |
|---|---|---|---|---|---|---|
| SA-23 | Performance | Page through the game-data refresh | `gameImageTargets` (`dofusdb/game-images.ts:263-390`) uses `pagination: false` over quests, achievements and achievement pages. When the panel starts a refresh, the whole set loads into the web process. Fix: page with `limit`/`page`, or always run it in the `game-data` cron service. | S-M | none | H |
| SA-24 | Structure | Move the `[slug]` query layer into `lib/` | `src/app/(frontend)/[slug]/{data,page-data,achievement-data,checklist-data,dofus-data,redirect-data}.ts` call Payload directly from `app/`. 29 files call `getPayload`. Fix: move them to `lib/<feature>/queries.ts`, the way `lib/checklists/queries.ts` already does, so cache tags and filters live in one place. | M | none | K |
| SA-25 | Structure | A shared page model and smaller big files | `lib/{guides,achievements,checklists,dofus-guides}/page.ts` total about 4,000 lines and look like four copies of load → shape → cache → SEO (not diffed line by line). Nine files are over 700 lines, the biggest being `planner-island.ts` (1,278), `ChecklistParts.tsx` (1,191) and `Checklists.ts` (1,038). Parallel sessions will keep drifting them apart. Fix: after SA-24, pull out the shared steps and split the largest files by responsibility. | L | none | K |
| SA-26 | Docs | AGENTS.md drift | Line 45 lists `src/lib/auth/`, `access/` and `progress/`, none of which exist (they are `members/auth.ts`, `members/progress.ts` and `progress-sync/`). Line 5 still says «most of the rest is planned». The layout table has single cells thousands of characters long. Fix: correct the paths and move the long per-folder detail into `docs/`, leaving one line per folder. | S-M | none | L |
| SA-27 | Tests | Coverage visibility | No coverage gate exists. Thin spots by file reference count: `lib/billing` (623 lines, 3 test files), `lib/zones` (506, 3), `lib/saved-guides` (301, 1), `lib/monitoring` (230, 2), `lib/site-pages` (240, 1), `lib/content-date` (181, 1). Fix: an informational coverage report in CI, then tests for billing first. | M | none | L |
| SA-28 | CI | Make flaky tests visible | `playwright.config.ts:49-50` retries once in CI, which hides flaky tests (the Ko-fi comments E2E is a known one). Fix: list tests that passed only on retry in the run summary, and count them. | S | 5 | L |
| SA-29 | UX | Check touch targets and mobile overflow | Not audited: whether every control meets the 44 px coarse-pointer target that DESIGN.md:660 promises, and whether any page scrolls sideways at 390 px. This needs a browser run, the way the UI audit was done. | S | none | I |

## Checked and dropped

- **Pointing the Railway healthcheck at `/api/ready`.** One review suggested it. Railway runs the healthcheck continuously and restarts a replica that keeps failing ([docs](https://docs.railway.com/deployments/healthchecks#continuous-healthchecks)), so a short Postgres outage would restart `web` without fixing anything. The release smoke (`smoke.yml`) already checks `/api/ready` after each deploy. Keep `/api/health`.
- **The rest of the security surface.** IDOR across profiles, groups and notes; Better Auth cookies and account linking; open redirects; Payload access rules; the Resend webhook; XSS and SSRF sinks; avatars; secrets. All of these were checked and found sound.

## Parallel plan

A lane is one branch in its own worktree. Lanes in the same wave have disjoint edit surfaces and can run at the same time. Two files are shared, with one owner each:

- `account-http.ts` belongs to lane D, so the delete-body part of SA-05 lives there.
- `AGENTS.md` doc updates are rebased one lane at a time as each PR merges.

UI lanes (C, I) still need the screenshot review in AGENTS.md before merging.

| Wave | Lane | Items | Main edit surface | Blocked on |
|---|---|---|---|---|
| 1 | A | SA-01 | `.railway/railway.ts`, an R2 bucket and token, a cron monitor | Owner OK for the Railway, R2 and monitor changes |
| 1 | B | SA-02, SA-04, SA-05 (auth part) | `payload.config.ts`, `collections/*`, `lib/site/panel-host.ts`, `instrumentation.ts`, `api/auth/[...all]` | none |
| 1 | C | SA-07, SA-08, SA-22 | `app/(frontend)/global-error.tsx`, `**/loading.tsx`, `ErrorView.tsx` | none |
| 1 | D | SA-03, SA-05 (delete part) | `lib/members/account-http.ts`, the account privacy UI, emails | Owner choice of re-authentication method (emailed code or link) |
| 2 | E | SA-12 | `components/site/AccountSlot.tsx`, `lib/ads/ads.ts`, Better Auth hooks | none |
| 2 | F | SA-11 | `src/proxy.ts`, `lib/redirects/known-slugs.ts`, `[slug]/site-data.ts` | none |
| 2 | G | SA-13, SA-14 | `lib/comments/http.ts` and the comments island, `app/sitemap.ts`, `buscar/page.tsx`, `src/endpoints/*` | none |
| 2 | H | SA-15, SA-16, SA-17, SA-23 | `lib/members` cleanup, `lib/site/cdn-purge.ts`, `lib/media/regenerate.ts`, `lib/dofusdb/game-images.ts` | none |
| 3 | I | SA-18, SA-19, SA-20, SA-21, SA-29 | `not-found.tsx`, `cuenta/**` metadata, `premium/**`, `lib/dev-gate/robots.ts` | none |
| 3 | J | SA-09, SA-10 | `lib/members/sign-up-cap.ts`, `lib/members/profiles.ts` | A Premium profile cap number |
| 3 | L | SA-26, SA-27, SA-28 | `AGENTS.md`, `docs/`, `vitest.config`, `playwright.config.ts`, `.github/workflows/*` | none |
| 4 | K | SA-24, then SA-25 | `app/(frontend)/[slug]/*-data.ts`, `lib/*/page.ts`, `lib/*/queries.ts` | Waves 1-2 merged (G and F touch nearby files) |
| after 2 | — | C-01 | read-only production inspection | Owner OK for `railway ssh` and the Node inspector |

The waves follow priority, not dependencies. Waves 1 to 3 touch different files, so with enough review capacity they can overlap. Merge in order and release once per wave, not once per PR (see C-03).

## Cost review

**Bill.** Railway Hobby: $13.10 used at 56 % of the period, $23.44 projected. The plan fee is $5 with $5 of usage included, so the bill equals usage. The workspace limits are a soft $25 and a hard $40. At this pace the projection is $1.56 under the soft limit.

**Prices.** These are Railway's published rates (docs.railway.com): memory $10 per GB-month, CPU $20 per vCPU-month, egress $0.05 per GB, volumes $0.15 per GB-month.

Monthly cost per service, from usage between 2026-12-13 14:00 and 2026-12-21 02:40 UTC:

| Service | Measured | ≈ $/month |
|---|---|---|
| prod `web` memory | 1.20 GB average (0.99 GB on 2026-12-10) | 12.0 |
| prod `web` CPU and egress | 0.041 vCPU; 0.78 GB a day out | 2.0 |
| prod `Postgres` | 0.27 GB, 0.009 vCPU | 2.9 |
| umami app | 0.29 GB | 2.9 |
| umami `Postgres` | 0.21 GB | 2.1 |
| umami `Valkey` | 0.016 GB | 0.2 |
| dev `web` + `Postgres` (both sleep) | 0.033 GB + 0.006 GB | 0.4 |
| volumes (prod DB 0.56 GB, backups 0.35 GB) | 0.91 GB | 0.1 |
| `game-data`, `db-backup` crons | minutes a week | ~0 |

Origin traffic, last 24 h: 72,160 requests, double the ~34,000 a day of 2026-12-10. The biggest shares are `/api/me` (34 %), `GET /api/comentarios` (14 %) and `/api/progress` (14 %). On Railway, requests barely cost anything: all of `web`'s CPU is under $1 a month. What sets the bill is resident memory.

Free today, nothing to do: GitHub Actions (the repo is public), Cloudflare (Free plan), Resend (free quota shared with another project), Sentry (errors only), Better Stack (one monitor), R2 (about 19 GB, near the free 10 GB, so pennies).

| ID | Opportunity | Saving | Size | Tradeoff | Needs |
|---|---|---|---|---|---|
| C-01 | **Bring `web` memory back down.** The average rose from 0.99 GB to 1.20 GB in ten days. Every deploy holds about 1.9-2.2 GB for some 3.5 hours. Nobody has measured what grew. Diagnose it the way it was done on 2026-12-03: `railway ssh`, the Node inspector, `/proc` and the heap after a GC. Suspects: the ISR and data caches, module-level caches, and the per-request JSON parsing of SA-11. | ~$2-3 (back to ~0.9 GB) | M | Read-only inspection of production | Owner OK |
| C-02 | **Umami's own database.** Option (a): run Umami on a separate database and role inside the ta-web Postgres, and drop the umami `Postgres` and `Valkey` (Umami runs without Redis). Option (b): replace Umami with Cloudflare Web Analytics, which is free and fits since the zone is already proxied. | (a) ~$2.3; (b) ~$5.2 | S | (a) Analytics shares the production database: more load there, and a joint failure. (b) Loses Umami's dashboards and history. The owner decided on 2026-12-03 to keep Umami | Owner decision |
| C-03 | **Fewer releases.** Seven releases in eight days, each raising memory by ~1 GB for ~3.5 h, about $0.05 each. Releasing per wave instead of per PR saves around $1 a month and halves the post-deploy cache refill. | ~$1 | — | Fixes reach production later | Process only |
| C-04 | **Fewer origin requests** (SA-12, SA-13, SA-14). Removes about half of the origin traffic. | <$1 directly | — | Main win is headroom and database load, not money | Wave 2 |
| C-05 | **Move to a VPS.** One small VPS (2 vCPU, 4 GB) for `web`, Postgres and Umami. | ~$12-15 | L | Lose the Railway CDN, zero-downtime deploys, crons, metrics, managed volumes and the IaC in `.railway/railway.ts`; patching and backups become our job. Not recommended while the bill stays under $25. | Owner decision |

Recommended order: C-01 after wave 2 (SA-11 may account for part of the growth), C-03 starting now, and C-02 only if the bill goes past the soft $25 limit.
