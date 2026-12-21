# Site audit backlog: security, reliability, performance, structure, UX and cost

Date: 2026-12-20. Read-only audit of the whole site on `main` at 9262c3a9. The seven later commits up to `origin/main` 8e1c7be8 (import batches, the checklist search placeholder, the Montserrat preload) touch none of the files cited here. The cost figures were read from Railway on 2026-12-21.

## How it was run

- Four read-only code reviews ran in parallel, one each for security, performance, architecture and reliability, and UX with accessibility and SEO. Each finding was checked in the code, and the main ones were checked again by hand: the ads loader's `/api/me` fetch, the missing Payload depth and limit caps, the backup volume, and the healthcheck.
- A second read-only review on 2026-12-21 looked for duplicated code: four parallel reviews (content pipeline, member HTTP routes, client state, UI components and CSS), with the main claims checked by hand. Its items are SA-33 to SA-52 in [Duplicated code to unify](#duplicated-code-to-unify). It also corrected SA-25.
- Items already closed are left out: the 2026-12-14 security audit (`odd/tasks/auditoria-seguridad.md`, S1 to S10) and UI audit rows UX-01 to UX-19 ([`ui-audit-backlog.md`](ui-audit-backlog.md)). S11, the host allowlist for ad scripts, is still an open decision. It appears here only through its effect on member routes (SA-03).
- Costs come from the Railway bill for the period 2026-12-03 to 2027-01-03 and from RailQL metrics over 2026-12-13 14:00 to 2026-12-21 02:40 UTC. The metrics are billed memory (`railway.memory.byte_seconds`), CPU time, public egress, volume usage, and HTTP request counts for the last 24 hours.

Not covered: real touch target sizes and horizontal overflow on phones (SA-29), the live Cloudflare cache rules, and light mode.

## How to read it

The columns follow [`backlog.md`](backlog.md):

- **Size**: S, M or L.
- **Pri**: P0 to P3, ranked by how bad the failure is and how likely it is.
- **Risk**: the AGENTS.md high-risk item, when one applies.
- **Thread**: the thread that does it, in [Implementation plan](#implementation-plan).

## P0: losing data

| ID | Area | Item | What and why | Size | Risk | Thread |
|---|---|---|---|---|---|---|
| SA-01 | Reliability | Off-site backups and an alert when they fail | The `db-backup` cron writes `pg_dump` files to a volume in the same Railway project (`.railway/railway.ts:210-229`) and keeps 13. Deleting the project, or losing the volume, loses the database and every backup at once. Nothing reports a failed run: `restartPolicyType: 'NEVER'`, and there is no monitor. Fix: after each dump, copy it to an R2 bucket with a write-only token and a lifecycle rule (keep 30 days). Ping a Sentry cron monitor, or Better Stack's heartbeat, on success. Rehearse one restore from R2 into a scratch database. The 13 dumps take 0.35 GB, inside R2's free 10 GB. | S | 5 | H1 |

## P1: security gaps and failures users see

| ID | Area | Item | What and why | Size | Risk | Thread |
|---|---|---|---|---|---|---|
| SA-02 | Security | Cap Payload REST on the public host | `payload.config.ts` and `src/collections/*` set no `maxDepth`, `defaultDepth` or `maxLimit`. On the site host, `panel-host.ts:154` blocks only `/api/users` and GraphQL. With `GET /api/quest-guides?limit=100000&depth=10`, anyone can scrape every published guide with its relations in one request and load Postgres while doing it. Fix: `defaultDepth: 1`, a low global `maxDepth`, and `maxLimit` per collection. Better still, refuse `/api/<collection>` on the site host and allow only the custom endpoints the islands call (`/api/search/guides`, `/api/checklists/*`, media). | S | 3 | H2 |
| SA-03 | Security | Re-authentication for account export and delete | The CSP keeps `https:` in `script-src` for AdSense (S11), and every member write route checks only that Origin equals the site origin (`account-http.ts:70`, `comments/http.ts:73`). A script injected by any ad network runs on our origin and passes that check. `/api/cuenta/exportar` (`account-http.ts:~125`) returns the whole account with no second factor. Delete needs only a session under 10 minutes old for Google or Discord accounts. Fix: before export or delete, require an emailed code or link (or the password, where one exists), plus a per-request token the page holds. Product question: should ads stay off for signed-in members? | M | 2 | H4 |
| SA-04 | Security | Refuse to start without `PANEL_URL` when ads are on | `panel-host.ts:12-14` turns the panel split off when `PANEL_URL` is empty, and no boot check catches it. One lost variable puts the panel session back on the ads origin, which is exactly what S1 fixed. Fix: in production, throw at boot (`instrumentation.ts`) when `ADS_ENABLED=1` and `PANEL_URL` is empty. | S | 2 | H2 |
| SA-05 | Security | Bounded request bodies | `/api/cuenta/borrar` calls `request.text()` and checks the size afterwards (`account-http.ts:172`). On `/api/auth/*`, `perEmailLimit` (`auth.ts:~340`) clones and parses the JSON before any limit, so an anonymous caller can make the process buffer bodies of any size. Fix: use `readTextLimited` in delete, and refuse a `Content-Length` above about 8 KB in the `api/auth/[...all]` wrapper. | S | 2 | H2 (auth) / H4 (delete) |
| SA-07 | UX | `global-error.tsx` | Only `app/(frontend)/error.tsx` exists. If the layout fails (`layout.tsx:56` does 7 reads in `Promise.all`), Next shows its default error page, in English and unthemed. Fix: a minimal Spanish page with `<html lang="es">` and a reload button. | S | none | H3 |
| SA-08 | UX | Loading states for dynamic routes | There is no `loading.tsx` anywhere. These routes are `force-dynamic`: `cuenta/(pestanas)`, `personaje`, `privacidad`, `suscripcion`, `guardadas`, `planificador`, `grupo/[codigo]` and `buscar`. After a tap nothing changes until the server answers, so on a slow Payload the click looks dead. Fix: a quiet skeleton per route that follows DESIGN.md motion rules, starting with the account tabs. | S-M | none | H3 |

## P2: load, abuse limits, smaller UX and SEO gaps

| ID | Area | Item | What and why | Size | Risk | Thread |
|---|---|---|---|---|---|---|
| SA-09 | Security | Close the gap in the global sign-up cap | `sign-up-cap.ts:13-14` allows 50 email sign-ups a day globally and 10 per IP, counted at creation. With about 5 IPs, or by passing Turnstile, one person can fill the day's cap and close email sign-up for everyone until 00:00 UTC. Google and Discord are not affected. Fix: either count only verified accounts toward the global cap, or keep a share of it for IPs with no sign-up today. L3 of the security audit explains why the per-IP cap exists. | S | 2 | H11 |
| SA-10 | Security | Cap the profiles of a Premium account | `profiles.ts:228` limits profiles only for free accounts, and each profile holds up to 20,000 progress rows (`progress.ts:44`). A Premium account can loop profile creation and grow storage without limit. Exposure is small while Premium is granted by hand. Needs a number from the owner (for example 50). | S | 1 | H11 |
| SA-11 | Performance | Look up slugs in process in the proxy | `proxy.ts:153-182` sends every single-segment path that reaches the origin through a loopback `fetch` to `/slug-conocido`. That route JSON-parses the whole `{pages, redirects}` payload and checks it with `pages.includes()` and `new Map()` on every request (`known-slugs.ts:61-67`, `site-data.ts:162`). The cost is CPU, GC churn (see SA-30) and latency on guide traffic that misses the CDN. Fix: keep a module-level `Set` and `Map` that are rebuilt only when the cached value changes, and drop the loopback. | M | none (run the dev gate suite: it touches `src/proxy.ts`) | H7 |
| SA-12 | Performance | Skip `/api/me` for anonymous visitors | `AccountSlot.tsx:~37-52` and the ads loader (`ads.ts:105`) fetch `/api/me` on every page view, and the response is `private, no-store`. Measured: 24,355 of 72,160 origin requests in the last 24 h (34 %) were `/api/me`, and most visitors are anonymous. Fix: set a readable hint cookie at sign-in, in the same way as `ta-premium=1`, and skip the fetch when it is missing. The hint only decides whether to ask; the server still checks the session. | M | 2 (session hint) | H6 |
| SA-13 | Performance | Let the CDN cache public comment threads | `GET /api/comentarios` handled 10,410 origin requests in 24 h (14 %), all `private, no-store` (`comments/http.ts:47`). Anonymous readers all get the same thread. Fix: serve the public thread with a short `s-maxage` and purge it on publish or moderation. Fetch per-member state (own reports, edit rights) separately, only when signed in. | M | 2 (must never cache a member's view) | H8 |
| SA-14 | Performance | CDN headers for the sitemap, search and JSON endpoints | `app/sitemap.ts:19` and `buscar/page.tsx:~18` are `force-dynamic` with no `s-maxage`, so every crawler hit rebuilds them on the origin. `search-index.ts:13` and the checklist `details` endpoints send `max-age` only. Fix: add `s-maxage`, since tag purges already run on publish. | S | none | H8 |
| SA-15 | Reliability | Purge expired rate-limit and verification rows | `member_rate_limit` and `member_verification` are only upserted (`progress.ts:411`, `account-http.ts:95`). Rows are deleted only when an account is deleted (`account-data.ts:400-403`), so both tables grow forever. Fix: delete rows past their window in the existing periodic cleanup. | S | 1 (deletes expired rows only) | H9 |
| SA-16 | Reliability | CDN purge retry survives a restart | `cdn-purge.ts:130-134` retries a failed purge once, on an `unref`'d timer. A deploy between the failure and the retry leaves stale pages with no signal. Fix: store a pending purge and replay it at startup, or report the failure to Sentry so it can be purged by hand. | S | none | H9 |
| SA-17 | Reliability | Timeouts and silent catches | `media/regenerate.ts:52` calls `fetch(media.url)` with no `AbortSignal`, so one hung download stalls the whole regeneration job. About 15 empty `catch` blocks in `src/lib` and `src/app` (for example `cdn-purge.ts:89`) hide failures. Fix: add `AbortSignal.timeout`, and make each catch either report to Sentry or carry a comment saying why the error is ignored. | S | none | H9 |
| SA-18 | UX | A useful 404 | `not-found.tsx:9-17` offers only the home page. Fix: add the no-JS search form that posts to `/buscar`, plus links to the indexes. | S | none | H10 |
| SA-19 | UX | A title per account tab | Every account tab has the title `accountTitle` (`cuenta/layout.tsx:16`), and `personaje`, `privacidad` and `suscripcion` set no `metadata`. Screen readers announce «Mi cuenta» on every tab change, and the tabs look the same in history. Fix: give each tab its own `metadata.title`, taken from `membersStrings.tabs`. | S | none | H10 |
| SA-20 | SEO | Metadata for `/premium` | `premium/[[...ruta]]/page.tsx:17` sets only `{ title: 'Premium' }`, as a literal outside the strings: no description, canonical or Open Graph. The page is in the sitemap and gets shared. Fix: `indexMetadata('/premium', …)`. | S | none | H10 |
| SA-21 | SEO | Choose `noindex` or `Disallow` for private routes | `/entrar` and `/cuenta` have both a `Disallow` in robots (`lib/dev-gate/robots.ts`) and `noindex`. A crawler blocked by robots never sees the `noindex` and can still index the bare URL. Fix: drop the `Disallow` for those two and keep `noindex`, as `/guardadas`, `/grupo` and `/planificador` already do. | S | none (run the dev gate suite: it touches `robots.txt`) | H10 |
| SA-22 | UX | Focus and offline wording in the error view | `ErrorView.tsx:12-27` does not move focus, so a screen reader announces nothing. It also says «La página no se ha podido cargar» whether the network is down or the server failed. Fix: give the `h1` `tabIndex={-1}` and focus it on mount. When `navigator.onLine === false`, change the wording and link to `/guardadas`. | S | none | H3 |

## P3: structure, tests and CI

| ID | Area | Item | What and why | Size | Risk | Thread |
|---|---|---|---|---|---|---|
| SA-23 | Performance | Page through the game-data refresh | `gameImageTargets` (`dofusdb/game-images.ts:263-390`) uses `pagination: false` over quests, achievements and achievement pages. When the panel starts a refresh, the whole set loads into the web process. Fix: page with `limit`/`page`, or always run it in the `game-data` cron service. | S-M | none | H9 |
| SA-24 | Structure | Move the `[slug]` query layer into `lib/` | `src/app/(frontend)/[slug]/{data,page-data,achievement-data,checklist-data,dofus-data,redirect-data}.ts` call Payload directly from `app/`. 29 files call `getPayload`. Fix: move them to `lib/<feature>/queries.ts`, the way `lib/checklists/queries.ts` already does, so cache tags and filters live in one place. | M | none | H13 |
| SA-25 | Structure | Split the biggest files by responsibility | Corrected on 2026-12-21: the four `lib/{guides,achievements,checklists,dofus-guides}/page.ts` are not copies of one pipeline. They hold different view-model logic; queries already live in `queries.ts`, caching in `[slug]/*-data.ts` and SEO in `seo-data.ts`. The real duplication around them is SA-45 to SA-47. What remains here is size: `ChecklistParts.tsx` (1,191 lines) mixes the header, tabs and search, the step list, the step detail (about 180 lines), prerequisites, totals, the progress dialogs and the toast. `CommentsIsland.tsx` (724), `SiteHeader.tsx` (635) and `AccountButton.tsx` (622) mix several components each, and `checklist.css` has 4,302 lines. Fix: move each part to its own file with its CSS, without changing logic; the existing tests prove the move. | M | none | H18 |
| SA-26 | Docs | AGENTS.md drift | Line 45 lists `src/lib/auth/`, `access/` and `progress/`, none of which exist (they are `members/auth.ts`, `members/progress.ts` and `progress-sync/`). Line 5 still says «most of the rest is planned». The layout table has single cells thousands of characters long. Fix: correct the paths and move the long per-folder detail into `docs/`, leaving one line per folder. | S-M | none | H12 |
| SA-27 | Tests | Coverage visibility | No coverage gate exists. Thin spots by file reference count: `lib/billing` (623 lines, 3 test files), `lib/zones` (506, 3), `lib/saved-guides` (301, 1), `lib/monitoring` (230, 2), `lib/site-pages` (240, 1), `lib/content-date` (181, 1). Fix: an informational coverage report in CI, then tests for billing first. | M | none | H12 |
| SA-28 | CI | Make flaky tests visible | `playwright.config.ts:49-50` retries once in CI, which hides flaky tests (the Ko-fi comments E2E is a known one). Fix: list tests that passed only on retry in the run summary, and count them. | S | 5 | H12 |
| SA-29 | UX | Check touch targets and mobile overflow | Not audited: whether every control meets the 44 px coarse-pointer target that DESIGN.md:660 promises, and whether any page scrolls sideways at 390 px. This needs a browser run, the way the UI audit was done. | S | none | H17 (with SA-51) |

## Duplicated code to unify

Each finding below was traced in the code. This review read `main` at 8946c9ac, a day after the first one, and its line numbers come from that commit.

### Rules that keep behavior identical

- **Pin first.** Every unification thread starts with a commit that only adds tests pinning what the code does today: status codes, headers and error strings of every route; storage key names; cache keys and tags; each collection's hooks, access and versions; dialog attributes; screenshots for visual parts. The migration commits must leave those tests unchanged.
- **One caller per commit.** Move one route, island or component at a time, so a failure points at one place.
- **Named fixes only.** The divergences in SA-33 to SA-39 are the only intended behavior changes. Each one gets its own commit with a test that fails before the fix.
- **Persisted names stay byte-identical**: `localStorage` keys, cookie names, cache tags and rate-limit keys live in users' browsers, the Next cache and Postgres.
- **Inline scripts stay standalone.** The ads loader (`ads.ts:105`) and the pre-hydration theme script cannot import modules. They keep their own copy, guarded by a test, as `OFFLINE_KEY_COPY` already is.
- **Bundle budgets hold** (150 KB on guides and home). A shared client helper must not pull extra code into those pages. `ImportDialog` keeps its own progress bar for that reason.

### Divergences already in the code

These are places where copies of the same logic behave differently today. Each is a bug or a near-bug, so it is fixed when its thread unifies the code, not left for later.

| ID | Area | Item | What and why | Size | Pri | Risk | Thread |
|---|---|---|---|---|---|---|---|
| SA-33 | Reliability | Three hand-copied body readers behave differently | `progress-http.ts:64`, `profiles-http.ts:67` and `avatar-http.ts:51` copy the shared `readTextLimited` (`lib/http/body.ts:6`) with two differences: `reader.cancel()` has no `.catch`, so a failed cancel turns a 413 into a 500, and `Buffer.toString` keeps a leading byte-order mark, so a body starting with one gets `invalid_json` here but parses in notes, groups and comments. Fix: one `readBytesLimited` in `body.ts`, used by all three. | S | P2 | 2 | H14 |
| SA-34 | Performance | Dofus-guide and achievement caches have no 2 MB guard | Only checklists call `warnNearCacheLimit` (`checklists/published.ts:33`) and compact their payload. `dofus-data.ts` and `achievement-data.ts` cache graphs just as large, at depth 2, with no check. Above 2 MB Next drops the value and recomputes on every request without a warning, which costs CPU and memory (SA-30). Fix: move the guard to a shared helper and apply it to every cached document read. | S | P2 | none | H13 |
| SA-35 | Security | Checklist card art reads Dofus guides with `overrideAccess: true` | `checklists/queries.ts:764` is the only read in the public pipeline that skips access rules. It can show the egg and colour of a Dofus guide that is not published. Fix: read as a visitor, like every other query. | S | P2 | 2 | H13 |
| SA-36 | UX | The checklist progress dialog appears and disappears with no motion | `.ck-dlg` (`checklist.css:2340`) has no transition and no `@starting-style`, and its backdrop does not fade. Every other dialog fades and scales, and the site rule is smooth motion everywhere. Fixed by moving it to the shared dialog (SA-48). | S | P2 | none | H17 |
| SA-37 | UX | Toasts can sit under an open dialog and behind the ad bar | Four toast styles exist (`.ck-toast`, `.acct-toast`, `.ov__toast`, `.imp__toast`). Only `.imp__toast` uses the top layer, so the others can be hidden by a modal `<dialog>`. Only `.ck-toast` moves up with `--ads-bottom`. Their z-index values differ (`--z-toast`, `--z-menu`, a literal `5`). Read from the code, not yet seen in a browser. Fixed by the shared toast (SA-49). | S | P2 | none | H17 |
| SA-38 | Performance | Pages with comments call `/api/me` two or three times | `AccountSlot.tsx:37`, the ads loader (`ads.ts:105`) and `beta-reveal.ts:12` each fetch it. `takeSharedMe` reuses the ads request once, but `beta-reveal` never does, and AccountSlot refetches on its own after an account change. The `Me` type is copied in three places. Fixed by the shared session source (SA-41). | S | P2 | 2 | H6 |
| SA-39 | Reliability | Editorial collections differ with no recorded reason | (a) Achievement pages keep `importSnapshot` when duplicated; quest guides, Dofus guides and pages clear it (`clearOnDuplicate`). (b) Quest guides decide who may delete from `originalUrl`; Dofus guides, checklists and pages use `importSnapshot`; achievement pages are admin-only. (c) `refuseReferencedDelete` is missing on pages, which have a `parent` relation to other pages. (d) Two guide link queries (`guides/queries.ts:54-118`) leave out `draft: false`, which the third one sets. Fix: confirm each with the owner, then fix it or write down why it differs, inside the collection factory (SA-46). | S | P3 | 1 (delete rules) | H16 |

### Unifications

| ID | Area | Item | What and why | Saves | Size | Pri | Risk | Thread |
|---|---|---|---|---|---|---|---|---|
| SA-40 | Structure | One toolkit for member API routes | The member routes repeat the same steps by hand: a `reply()` helper with `NO_STORE` (10 copies), the Origin check `originIsOurs` (8), three body readers (SA-33), a 4-step JSON check (6: wrong type 415, too big 413, bad JSON 400, unknown keys 400), and a guard prologue of feature flag 404, Origin 403, session 401, rate limit 429 with `Retry-After`, then a catch that reports and returns 500 (about 20). Rate limiting exists twice: `takeRateLimit` (`progress.ts:410`) copies `takeLimit`, which lives in `account-http.ts` and is imported from there by comments, avatars and saved guides. Fix, in slices: (1) `lib/http/` gets `reply`, `NO_STORE`, `originIsOurs`, `readJsonBody`; (2) one `rate-limit.ts`; (3) a `memberRoute({ origin, premium, limit }, handler)` wrapper, using `groups-http.ts:guarded` as the model, migrated one file at a time. Every current key, window and error string is passed in explicitly, so nothing changes by default. Parity: `tests/integration/member-access-matrix.test.ts`, the per-route tests, and a new table test of every rate-limit key, window and `Retry-After`. | ~600 lines | L | P2 | 2 | H14 |
| SA-41 | Structure | One session source in the browser | Replace the three `/api/me` callers with one `getMe()`: a single cached request that the ads loader seeds, `subscribe` for account changes, and one `Me` type. It is also where SA-12's sign-in hint cookie is read, so both land together. It must stay small, since AccountSlot loads on every page. | ~40 lines, 1-2 requests per page | M | P2 | 2 | H6 |
| SA-42 | Structure | One fetch helper for islands | About 20 client calls to `/api/*` each handle JSON, errors and credentials their own way (`include` in some, `same-origin` in others, none in `avatar-api.ts`). Only `progress-sync/transport.ts` handles 429, and nothing has a timeout. `team-island.ts:97` re-implements `transport.pushEntries` for the same endpoint. Fix: `apiFetch` (same-origin, no-store, JSON, optional timeout); team-island calls `pushEntries`; each caller keeps its own error messages. | ~100 lines | S-M | P3 | none | H15 |
| SA-43 | Structure | One module for browser storage | `localStorage` is reached through three wrappers (`progress-shared.ts:26`, `AccountButton.tsx:81`, `offline/device.ts:51`) and raw calls in about ten files. Each handles a failed write differently: silently, by returning `false`, or by stopping the island. JSON parsing is repeated six times. Fix: typed keys with their parser, one place that catches errors, and a write result of `ok`, `quota` or `unavailable`. A snapshot test of every key name comes first. | ~150-200 lines | M | P2 | 1 (data in users' browsers) | H15 |
| SA-44 | Reliability | One progress store with one writer | Each island keeps its own copy of progress read at startup (planner, quest-done, team, souls), and 11 places outside the store write progress directly. When progress changes elsewhere, the copies are refreshed by fake `storage` events (`character.ts:79`, `switch.ts:105`, `start.ts:126`) plus a second channel, `onProgressWrite`, which only some islands listen to. 13 `storage` listeners filter keys differently. This is the source of the recent import fixes: 9262c3a9 exists because an island wrote its stale copy back. Fix: every write goes through `store.update(fn)`, which reads fresh, writes and notifies; islands subscribe instead of holding copies; import and character switch become one `commit()`. Parity: the `progress-sync*` and island tests, plus two new E2E tests written first: the 9262c3a9 regression, and a change in one tab seen in another. | ~100 lines and the stale-copy class of bug | L | P2 | 1 and 4 (stored progress, write order) | H15 |
| SA-45 | Structure | Shared cache helpers for the content pipeline | Four `[slug]/*-data.ts` files and `checklists/published.ts` repeat the same `unstable_cache` read with the same tags. Eight `lib/*/cache.ts` files are identical apart from the tag. The visitor access options are spelled out in five query files. `site-data.ts` repeats one cached-list block eight times. Only Dofus guides and achievements rebuild `Map`s defensively when read from the cache. Fix: `cachedDoc`, `defineCacheDomain`, `VISITOR`/`readAccess(preview)`, `cachedList` and one hydrate step, with SA-34's size guard inside `cachedDoc`. This replaces the "shared page model" SA-25 proposed. Parity: a table test of every cache key and tag string, written before the move, because a changed string empties the cache in production. | ~200 lines | M | P3 | none | H13 |
| SA-46 | Structure | One factory for editorial collections | Quest guides, achievement pages, Dofus guides, checklists, pages and section pages repeat the same access rules, drafts with 50 versions, the shared-slug check, the slug-move and content-date hooks in a fixed order, the revalidation hooks and the hidden `importSnapshot` field. Fix: `publishedCollection({ slug, revalidation, ... })` and `importSnapshotField()`, keeping the hook order (the content date must be set before the published row is read). Parity: a snapshot of each collection's hooks, access and versions, written first, plus `tests/integration/*-collection.test.ts`. | ~120 lines | M | P3 | none (pinned by the snapshot) | H16 |
| SA-47 | Structure | Shared SEO builders | Title and description fallbacks are written four times (`guideSeo`, `sitePageSeo`, `achievementSeo`, the inline Dofus and checklist branches in `seo-data.ts:79-116`), and the content-date, card and article envelope five times in `slugSeo`. Fix: `seoOf({ override, fallbackTitle, fallbackDescription })` and one envelope builder. Achievements, Dofus guides and checklists have no SEO fields in the panel; adding them is a product decision, not part of this item. | ~55 lines | S | P3 | none | H13 |
| SA-48 | UX | One dialog | There are about ten `<dialog>` implementations and no shared one: `members/privacidad/Dialog.tsx`, `ImportDialog` and `SignOutDialog`, two in `ChecklistParts.tsx`, the comment report, the search and menu sheets, the image viewer, and four in the panel (`ItemPicker` and `QuestPicker` share a byte-identical handler block). They disagree on Escape while busy, on closing when the backdrop is clicked (three different ways), on the exit animation and on the backdrop colour (seven different values). Fix: `ui/Dialog` for React, a small `wireDialog` for server-rendered islands, and one scrim token. The model is the panel picker: Escape blocked while busy, animated close, click outside to close, labelled by its title. `.ck-dlg` moves last (SA-36). | ~350-450 lines | L | P3 | none | H17 |
| SA-49 | UX | One toast and one copy helper | One `Toast` in the top layer that respects `--ads-bottom` and `--z-toast` (SA-37). Copying to the clipboard is written six times (`planner-island.ts:1125`, `CopyValueDescription.tsx:37`, `PageEnhancements.tsx:109`, `OverlayWindow.tsx:158`, `group-ui.ts:317`, `souls-ui.ts:530`), and only some handle a refused copy. Fix: `copyText()`, which returns whether it worked and shows the toast. | ~110 lines | M | P3 | none | H17 |
| SA-50 | UX | Use the primitives that already exist | `ui/Checkbox` exists, yet 11 checkboxes are hand-written. `ui/ProgressBar` exists, yet `ChecklistParts.tsx:188` and `SoulsParts.tsx:38` write their own (with `aria-valuemax` 100 instead of the real maximum). About 12 expand toggles each draw their own chevron, and about 9 empty states each have their own spacing. Fix: use `Checkbox`, add a bar-only `ProgressTrack`, a `Disclosure` and an `EmptyState`. | ~130 lines | M | P3 | none | H17 |
| SA-51 | UX | CSS tokens instead of copied values | `@keyframes sv-spin` is defined twice (`game.css:413`, `members.css:2164`). One easing curve is written by hand 5 times, and about 12 durations skip the `--duration-*` tokens. Focus rings are 2px in some files and 3px in others. 61 reduced-motion blocks follow no single rule. `.hit-target` exists, yet about 69 controls set heights of 36-40px, under the 44px DESIGN.md promises. Fix: one spin animation, an `--ease-inout` token, a focus-ring token, one reduced-motion rule, and the touch-target check of SA-29. Needs the owner to choose the focus ring width. | ~150 lines | M | P3 | none | H17 |
| SA-52 | UX | One card component | About ten card styles (`.dcard`, `.gp-card`, `.live-card`, `.plan-card`, `.mb-card`, `.stile` and others) bypass `ui/Card`. The header's Dofus egg grid and checklist cards (`SiteHeader.tsx:82,117`) re-implement the index pages' cards. Fix: one card with variants, which the header reuses. | ~200 lines | L | P3 | none | H18 |

## Checked and dropped

- **Pointing the Railway healthcheck at `/api/ready`.** One review suggested it. Railway runs the healthcheck continuously and restarts a replica that keeps failing ([docs](https://docs.railway.com/deployments/healthchecks#continuous-healthchecks)), so a short Postgres outage would restart `web` without fixing anything. The release smoke (`smoke.yml`) already checks `/api/ready` after each deploy. Keep `/api/health`.
- **The four `page.ts` files as one shared page model** (the first version of SA-25). Diffed on 2026-12-21: they share about 150 lines, and a common base would cost more than that. The duplication is in the files around them (SA-45 to SA-47).
- **Merging the offline queue with the progress-sync queue.** They have different jobs. Only the online listener and the lock are shared, which is too little to justify the change.
- **The rest of the security surface.** IDOR across profiles, groups and notes; Better Auth cookies and account linking; open redirects; Payload access rules; the Resend webhook; XSS and SSRF sinks; avatars; secrets. All of these were checked and found sound.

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

### Weighing

The memory of `web` is the only lever worth real work. Billed memory per production deployment since 2026-12-13 varies twice over with similar code: v1.21.0 averaged 0.66 GB over 26 h, while v1.19.0 averaged 1.27 GB over 88 h and v1.20.1 1.47 GB over 23 h. So the growth is not only the post-deploy refill. Some processes settle at 1.3-1.5 GB for days, and nobody knows why. Back at ~0.8 GB, `web` would cost about $4 a month less. The projection ($23.44) also sits $1.56 under the soft limit, so a few more heavy days would cross it.

Releases matter less than they looked: each deploy adds roughly 1 GB for ~3.5 h, about $0.05. Releasing per wave instead of per PR saves well under $1 a month, but it also cuts the number of cache refills and smoke runs, so it is worth adopting as a rule.

Request volume is not a cost lever: all of `web`'s CPU is under $1 a month. SA-12, SA-13 and SA-14 stay P2 for load and headroom, not money.

| ID | Area | Item | What and why | Saving | Size | Pri | Risk | Thread |
|---|---|---|---|---|---|---|---|---|
| SA-30 | Cost | Find why `web` memory varies 2× between deployments | Diagnose it the way it was done on 2026-12-03: `railway ssh`, the Node inspector, `/proc` and the heap after a GC, comparing a fresh process with one several days old. Suspects: the ISR and data caches, module-level caches, and the per-request JSON parsing of SA-11. The output is a short report with new rows, or a fix if the cause is small. | ~$4 a month if it settles at ~0.8 GB | M | P1 | none (read-only on production) | H5 |
| SA-31 | Cost | One release per wave | Seven releases in eight days. Release when a wave's PRs are merged, not after each PR; urgent fixes still ship alone. | <$1 a month, fewer refills and smoke runs | — | P1 (process) | none | none |
| SA-32 | Cost | Umami's own database, only if the bill passes $25 | Option (a): run Umami on its own database and role inside the ta-web Postgres, and drop the umami `Postgres` and `Valkey` (~$2.3 a month; analytics then shares load and failures with production). Option (b): Cloudflare Web Analytics, free since the zone is proxied (~$5.2 a month; loses Umami's dashboards and history). The owner chose on 2026-12-03 to keep Umami, so this waits for a period that ends over the soft limit. | $2.3-5.2 a month | S | P3 (conditional) | 5 | none |

Dropped: moving to a VPS. It saves about $12-15 a month, but we would lose the Railway CDN, zero-downtime deploys, crons, metrics, managed volumes and the infrastructure in `.railway/railway.ts`, and patching and backups would become our job. Not worth it while the bill stays under $25.

## Implementation plan

Each thread is one T3 thread working in its own worktree, with one or more PRs. At most five threads run at once, so reviews and CI keep pace. When a thread finishes, the next one in the queue starts, as long as its "starts after" condition is met. Threads that run together never edit the same file. `AGENTS.md` is the exception: each thread updates only its own section and rebases before merge. UI threads (H3, H10) need the screenshot review before merging.

| Order | Thread | Items | Pri | Size | Starts after | Waits on the owner |
|---|---|---|---|---|---|---|
| 1 | H1 Backups off Railway | SA-01 | P0 | S | now | OK for the R2 bucket, the Railway change and the monitor |
| 2 | H2 Public API and panel guards | SA-02, SA-04, SA-05 (auth part) | P1 | S | now | none |
| 3 | H3 Error and loading screens | SA-07, SA-08, SA-22 | P1 | M | now | screenshots before merge |
| 4 | H4 Protect account export and delete | SA-03, SA-05 (delete part) | P1 | M | now | how to confirm identity (emailed code or link) |
| 5 | H5 Memory diagnosis | SA-30 | P1 | M | now | OK to inspect production (read-only) |
| 6 | H6 One session check, only for members | SA-12, SA-38, SA-41 | P2 | M | a free slot | none |
| 7 | H7 Guide address lookup in process | SA-11 (plus H5 findings that land there) | P2 | M | H5 report | none |
| 8 | H8 Cacheable comments, sitemap and search | SA-13, SA-14 | P2 | M | a free slot | none |
| 9 | H9 Housekeeping and timeouts | SA-15, SA-16, SA-17, SA-23 | P2 | S-M | H4 merged (`member_verification`) | none |
| 10 | H10 Navigation and SEO details | SA-18, SA-19, SA-20, SA-21 | P2 | S-M | H3 merged (shared strings) | screenshots before merge |
| 11 | H11 Abuse caps | SA-09, SA-10 | P2 | S | a free slot | the Premium profile cap number |
| 12 | H12 Docs, tests and CI | SA-26, SA-27, SA-28 | P3 | M | H1-H11 merged (`AGENTS.md`) | none |
| 13 | H13 Content pipeline | SA-34, SA-35 first, then SA-24, SA-45, SA-47 | P2 (fixes), P3 | M-L | H7 and H8 merged (`[slug]` data files, `site-data.ts`) | none |
| 14 | H14 Member route toolkit | SA-33 first, then SA-40 in three slices | P2 | L | H2, H4 and H8 merged (auth route, `account-http.ts`, `comments/http.ts`) | none |
| 15 | H15 Browser storage and progress store | SA-43, then SA-44, then SA-42 | P2 | L | H6 merged (`AccountSlot`, theme picker) | none |
| 16 | H16 Editorial collections | SA-39, SA-46 | P3 | M | H2 merged (per-collection `maxLimit`) | which SA-39 differences are intended |
| 17 | H17 Shared UI pieces | SA-36, SA-37, then SA-51 (with SA-29), SA-49, SA-50, SA-48 | P3 | L | H3 and H10 merged (error view, shared strings) | focus ring width; screenshots before merge |
| 18 | H18 Cards and big files | SA-52, SA-25 | P3 | L | H17 merged | screenshots before merge |

Releases (SA-31): one after H1-H5, one after H6-H9, one after H10-H12 with H14-H16, one after H13, H17 and H18.

Threads H13 to H18 follow [the rules that keep behavior identical](#rules-that-keep-behavior-identical): tests that pin today's behavior go in first, and only the divergences SA-33 to SA-39 change behavior on purpose. A P0 or security fix may ship on its own.
