---
type: workflow
title: Performance budgets (Lighthouse CI)
description: How pnpm test:lhci builds and starts the app on the production path, which DESIGN.md budgets lighthouserc.cjs asserts and how runs are aggregated, why LCP uses the best of three runs, and how CI runs it inside the E2E job and keeps the reports.
tags: [performance, lighthouse, ci, budgets, testing]
sources:
  - id: openwiki-source-1f1c0a11ec18da8a9442b5d2
    resource: repo://.github/actions/next-build/action.yml
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-ea70eb6c045047448e446296
    resource: repo://.gitignore
  - id: openwiki-source-f235d856bed1fd44853c5195
    resource: repo://.prettierignore
  - id: openwiki-source-ca9eabc24825e6ff0edc2967
    resource: repo://DESIGN.md
  - id: openwiki-source-c8e16e16c743abca9f070b43
    resource: repo://docs/legacy/security.md
  - id: openwiki-source-2fda883e9b76745f69f487f7
    resource: repo://eslint.config.mjs
  - id: openwiki-source-7382aecd8b46a81ca66efc96
    resource: repo://lighthouserc.cjs
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-cd9d1e763d523a959544b0da
    resource: repo://scripts/ci/ci-scope.ts
  - id: openwiki-source-f0b0dfee6a793bb5e8050714
    resource: repo://scripts/lhci-env.ts
  - id: openwiki-source-95f46342bb37caacc4ce1dbc
    resource: repo://scripts/lhci.ts
  - id: openwiki-source-b8d2cb44b5c8224f8b87d0ce
    resource: repo://scripts/seed-e2e.ts
  - id: openwiki-source-57a1bcccb8c49e3210958ed7
    resource: repo://src/app/(frontend)/%5Bslug%5D/LivePreviewRefresh.tsx
  - id: openwiki-source-365a288e787778862b0f084f
    resource: repo://src/app/global-error.tsx
  - id: openwiki-source-18319f256508213c34533c97
    resource: repo://src/components/checklist/ChecklistIsland.tsx
  - id: openwiki-source-8963d9b23bf5f21e86c24c66
    resource: repo://src/components/checklists/ChecklistsIsland.tsx
  - id: openwiki-source-8cb49708131822abaf046c0d
    resource: repo://src/components/checklists/windows/Windows.tsx
  - id: openwiki-source-9082f56bfbaa6429b25d2661
    resource: repo://src/components/dofus/DofusExplorer.tsx
  - id: openwiki-source-463fe0a8012ca12489f7a2fc
    resource: repo://src/components/dofus/DofusGallery.tsx
  - id: openwiki-source-2ce25ab2ef03efdd83cbef76
    resource: repo://src/components/dofus/DofusGuidePage.tsx
  - id: openwiki-source-a1c982adfb7be602c1115639
    resource: repo://src/components/game/overlay/OverlayPortal.tsx
  - id: openwiki-source-b2dcc3b69dbff1da922eb36e
    resource: repo://src/components/home/HeroSearch.tsx
  - id: openwiki-source-edbfee0f40059a478c25ab03
    resource: repo://src/components/site/footer-live.ts
  - id: openwiki-source-46dd74b36a0234facf9d5720
    resource: repo://src/components/site/HeaderIsland.tsx
  - id: openwiki-source-2527b990816180ac80987e20
    resource: repo://src/components/site/site.css
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-5305ce0c047c685b3c0168ef
    resource: repo://src/lib/site/on-demand.ts
  - id: openwiki-source-7f135c28b19dea5b6aa48c68
    resource: repo://src/lib/site/security-headers.ts
  - id: openwiki-source-c4c76b41a01967eee40f1412
    resource: repo://src/lib/site/when-found.ts
  - id: openwiki-source-3bd66ce842612aa5530166a6
    resource: repo://tests/e2e/checklists-index.spec.ts
  - id: openwiki-source-b79bab515c253ba3955595a0
    resource: repo://tests/e2e/cuentas-intercambios.spec.ts
  - id: openwiki-source-a3df6b60be6c0fe14fb9393f
    resource: repo://tests/e2e/cuentas-peso.spec.ts
  - id: openwiki-source-f67f3bd864c7beae18abefe2
    resource: repo://tests/e2e/cuentas-tablero.spec.ts
  - id: openwiki-source-22c0afe1bb73d255dbdb3537
    resource: repo://tests/e2e/fixtures/peso.ts
  - id: openwiki-source-f2beaf80b1decf5de1f10e4c
    resource: repo://tests/e2e/hojas-de-estilo.spec.ts
  - id: openwiki-source-349bba9237ee8f6bb526add4
    resource: repo://tests/unit/dofus-index-island.test.ts
  - id: openwiki-source-cf83a6bbb1b6a5159842a86a
    resource: repo://tests/unit/lighthouse-ci.test.ts
  - id: openwiki-source-bcfda738f2b44be0563b6b07
    resource: repo://tests/unit/site-search.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Performance budgets (Lighthouse CI)

`DESIGN.md` (Performance budgets) sets four limits. `pnpm test:lhci` enforces them with Lighthouse CI on every PR and push to `main` whose change scope selects the Lighthouse job (documentation-only and news-only changes skip it):

| Budget | Limit | Lighthouse audit |
|---|---|---|
| LCP, mobile on 4G | under 2.5 s | `largest-contentful-paint` |
| CLS | under 0.1 | `cumulative-layout-shift` |
| JavaScript | under 155 KB compressed, 180 KB on checklist pages | `resource-summary:script:size` (bytes transferred, 1000-byte KB) |
| Images | explicit size and an AVIF or WebP source | `unsized-images` (fails) and `image-delivery-insight` (warns) |

DESIGN.md sets the JavaScript limit for guide pages; every page measured is held to it except checklist pages, whose island (tabs, steps, search) gets 180 KB per the checklists plan. The Lighthouse performance score is not asserted, because it varies between runs.

## The page list

`lighthouserc.cjs` keeps one line per page in `PAGES`, measured against `http://localhost:3110`, or the port `LHCI_PORT` names, so two worktrees can measure at once (`baseUrlFor`, which throws on a value that is not a port). Today it holds eleven pages: the home page (`/`); a quest guide, `/seis-pies-bajo-tierra`, and an achievement page, `/la-ocasion-hace-al-ladron`, which `scripts/seed-e2e.ts` seeds from `tests/e2e/seed/`; the metalogros index, `/metalogros`; the Dofus guides index, `/guias-dofus`; the checklists index, `/checklists`; a Dofus guide, `/dofus-ocre`; a checklist, `/checklist-nebuloso`, all seeded the same way; the news page, `/novedades`, which reads the repo's `news.json` (see [News page](../pages/news-page.md)); the games page, `/juegos` (see [Games and monthly ladder](../members/games-and-ladder.md)); and the Almanax page, `/almanax`, which the E2E seed fills with days (see [Almanax page](../pages/almanax.md)).

CI splits the list into parts that run in parallel. `pagesForShard(pages, shard)` reads `LHCI_SHARD` as `part/total` (`1/4`): each part is a contiguous slice, part `i` runs from `ceil((i-1)·n/total)` to `ceil(i·n/total)`, so the sizes differ by at most one page (three, three, three and two with eleven pages; with two parts and an odd count the first takes the extra page) and no part is empty; more parts than pages, or a malformed value, throws. Without `LHCI_SHARD` every page is measured. The module exports `pages` and `pagesForShard` so the tests can check that the parts together cover every page once. The `/sistema` component catalog is deliberately not measured. See [Component catalog (/sistema)](../frontend/component-catalog.md).

## Assertions

Each page is loaded three times (`numberOfRuns: 3`) with no preset, so Lighthouse emulates a phone (412 px wide, DPR 1.75). Throttling is applied for real through DevTools (`throttlingMethod: 'devtools'`) with Lighthouse's slow-4G mobile values adjusted for DevTools: 150 ms RTT, about 1.6 Mbps, 562.5 ms request latency and the CPU four times slower. Simulated throttling (Lantern) charged all main-thread JavaScript to the LCP image: with a guide's first screenshot as LCP it reported about 3 s although the image painted at 150 ms. Real throttling measures when the page paints. On Linux in CI, Chromium runs with `--no-sandbox` because Playwright's build does not start with the user namespace sandbox there.

The assertions use `assertMatrix` so LCP can carry two assertions and the script budget can differ by page. Only the two script-size entries have a `matchingUrlPattern`; the others apply to every page:

- **First entry.** LCP fails when the best of the three runs (`aggregationMethod: 'optimistic'`) is over 2500 ms. CLS (over 0.1) and unsized images fail on the median. Image delivery below a score of 1 only warns: Lighthouse 13 merged responsive images and modern formats into that insight, and at the emulated DPR of 1.75 a 380 px screenshot picks the 800w candidate, which the insight counts as waste, while real phones (DPR 2 to 3) get a fitting width. `Picture` and the media sizes, with their tests, guarantee the AVIF or WebP format.
- **Script size.** Over 155 000 bytes on the median fails on every page whose URL does not contain `/checklist-`; over 180 000 bytes fails on the checklist pages.
- **Last entry, a warning.** LCP over 2500 ms on the median only warns.

The best run absorbs the noise of measuring on localhost. A regression that makes every run slow still fails, and the median warning keeps a slow trend visible without blocking a PR.

## What `pnpm test:lhci` does

`scripts/lhci.ts` runs the app the same way the E2E suite does, on the production path, and then hands the URLs to `lhci autorun`:

1. Loads `E2E_PORT`, `E2E_DEV_GATE_PORT`, `E2E_ANALYTICS_PORT` and `E2E_SKIP_BUILD` from `.env` with the E2E loader (`loadE2eEnvFromFile`); nothing else from `.env`.
2. Builds the app environment with `lhciEnv` (`scripts/lhci-env.ts`): `NEXT_PUBLIC_SITE_URL` is the measured app's origin, because `next start` requires a public origin in production; both `DATABASE_URL` and `DATABASE_URL_DIRECT` point at the configured `DATABASE_URL` or, without one, at the `ta_web_lhci` database of the embedded Postgres; `PAYLOAD_SECRET` gets a dummy value when unset; `APP_ENV` is blank so it measures the production site, without the dev `noindex` header; every `S3_*` variable and `MEDIA_BASE_URL` are blank and `MEDIA_STATIC_DIR` is `media/test/<database>`, so uploads go to that database's own folder even if the shell has R2 credentials; `TWITCH_LIVE_URL` is `off`, so the measured home page never reaches the network or changes when Torre streams; both `UMAMI_*` are blank, so Lighthouse never counts as a visit; and `ADS_ENABLED` is blank even when the shell sets it, because the script budget measures the site's own JavaScript and ads come on top of it (see [Advertising](../operations/advertising.md)). Pointing the direct URL at the same database matters because `pnpm migrate` prefers it, and one inherited from the shell would migrate a real database.
3. Fails early if the browser is missing (`CHROME_PATH`, or Playwright's Chromium from `chromium.executablePath()`) with a hint to run `pnpm exec playwright install chromium`, or if the app's port (3110 or `LHCI_PORT`) is already taken, since Lighthouse would then measure another app.
4. Without `DATABASE_URL`, starts the embedded Postgres if it is not running (`ensureDevDatabase`) and drops and recreates `ta_web_lhci`. See [Database and migrations](../data/database.md).
5. Runs `pnpm build` unless `E2E_SKIP_BUILD=1`, then `pnpm migrate`, then `pnpm seed:e2e` (the pages it measures, on the freshly migrated database), and empties Next's data cache so no guide cached by an earlier run is measured.
6. Deletes `.lighthouseci/`, so the directory only holds this run's reports.
7. Starts `pnpm start` on that port as a detached process group and polls the base URL every 500 ms for up to 120 seconds, failing at once if the process exits first.
8. Runs `pnpm exec lhci autorun` with `CHROME_PATH` set to the chosen browser, and exits with its status.

Whatever happens, cleanup stops the whole `pnpm start` process group (pnpm launches `next` as a child) and the Postgres it started; a Postgres that was already running is left alone. Ctrl-C runs the same cleanup and exits with 130. Any setup error is printed and exits with status 1.

Reports go to `.lighthouseci/reports/` on disk only (`upload.target: 'filesystem'`); nothing is sent to Lighthouse's temporary public storage. `.lighthouseci/` is ignored by git, Prettier and ESLint.

## In CI

The budgets run in their own job, "Presupuestos (Lighthouse CI) 1/4" to "4/4" in `.github/workflows/ci.yml`, a four-part matrix (`fail-fast: false`) that runs in parallel with the E2E jobs when the change scope selects it, after the Build job. The Build job is the run's only `pnpm build`: it restores `.next/cache`, builds and uploads `.next` as the `next-build` artifact. Each Lighthouse part sets `LHCI_SHARD` and `E2E_SKIP_BUILD=1`, gets an empty Postgres 17 service through `DATABASE_URL`, unpacks that build into `.next` through the `.github/actions/next-build` composite action, installs Chromium through `.github/actions/chromium` and runs `pnpm test:lhci`, which migrates and seeds without building.

The "Informes de Lighthouse" step runs unless the workflow was cancelled and uploads `.lighthouseci/reports/` and `.lighthouseci/assertion-results.json` as the `lighthouse-<part>` artifact, kept 7 days. See [CI and quality gates](../workflows/ci-and-quality-gates.md).

`@lhci/cli` used to bring a high advisory in `basic-ftp` 5, accepted because it was reachable only when fetching a PAC file over `ftp://`. On 2026-12-22 `@lhci/cli` went from 0.16.0 to 0.16.1, which moves to `proxy-agent` 8 and `basic-ftp` 6.2.6, and `docs/legacy/security.md` lists no accepted risk since 2026-12-23.

## What keeps the budgets

DESIGN.md names the mechanisms: server components, fonts through `next/font` with fallback metrics, CSS motion, no image work on request, and the Motion library confined to client islands. In the code today:

- `src/styles/fonts.ts` preloads only Montserrat, one variable latin file with every weight, and Rowdies, the page titles (often the LCP element); Lexend and Lilita One load on demand, and `fonts-fallback.css` adds metric fallbacks for systems without Arial, with bold Lexend fallbacks that stopped `/metalogros` from shifting (CLS 0.12) (see [Styles, tokens and site shell](../frontend/styles-and-shell.md)).
- `Picture` always writes `width` and `height` and adds an AVIF source and `srcset` when the asset has them; the guide's first image is loaded with priority.
- The guide and achievement pages ship one small client island (see [Design system components](../frontend/design-system-components.md)). The `/<slug>` route ships every island it imports to every page type it serves, so the checklist's and the preview's code reach quest guides, achievement pages and Dofus guides too. On 2026-11-17 those three passed 150 KB (151,335 bytes): `ChecklistIsland` now only loads `checklist-ui.ts` with `import()`, as the souls island does with `souls-ui.ts`, and `LivePreviewRefresh` loads Payload's `RefreshRouteOnSave` with `lazy` and `import()` only when it renders in the panel preview, which brought them to 148,907 bytes; the checklist page takes one more request (162,046 of its 180,000). The header theme picker's logic (`picker-ui.ts`) also loads with `import()` on first use. Next loads `error.tsx` and `src/app/global-error.tsx` on every page; once the error view and the global error page were added (see [Standalone pages](../pages/standalone-pages.md)), the guides, the home page and the indexes sat about 2 KB under 150 KB, so the budget for every page but the checklists became 155 KB.
- Both searches load their engine, results and the search index (guides, achievement pages, metalogros and the menu's Dofus guides, checklists and standalone pages) with `import()` on first use, never with the page. The guide page and the home page each sat at about 149,700 bytes of script on 2026-11-07, just under the then 150,000-byte limit, so search and result code must stay out of the islands, and a module imported by both an island and a lazy chunk ships whole with the island (see [Site header, footer and search](../frontend/site-shell-and-search.md#keeping-it-out-of-the-initial-javascript)).
- Render-blocking CSS is kept small: the home page avoids importing `game.css`, `Amount` styles live in `globals.css` rather than `ui.css`, and `/metalogros` imports only `metalogros.css`, because importing the guide and achievement stylesheets split them into more chunks and raised its LCP by about half a second. Since the 2026-12-29 redesign the Dofus guide's styles (`dofus-guide.pcss` and `dofus-bar.pcss`) are inlined into its HTML as one `<style>` (`inlineCss`) instead of a linked stylesheet, so the achievement stylesheet no longer carries them, and `/guias-dofus` links only `dofus-index.css`; a separate `dofus.css` had once pushed the guide pages past 2.5 s of LCP in CI. Every page may load at most three stylesheets, which `tests/e2e/hojas-de-estilo.spec.ts` checks on each page of `lighthouserc.cjs`: over HTTP/1.1 the two preloaded fonts and the LCP image already take three of Chrome's six connections, and a fourth stylesheet made the home page's LCP image wait about 450 ms. For that `ui.css` moved inside `site.css` and the breadcrumb's styles into `game.css` (see [Styles, tokens and site shell](../frontend/styles-and-shell.md#stylesheets-per-page)). On the index the first cards' eggs are the LCP and are not lazy-loaded (see [Home page](../frontend/home-page.md#budget) and [Metalogros index](../achievements/metalogros-index.md#server-html)).
- `/guias-dofus` sat at about 145 KB of script on 2026-11-15, close to its budget, then 150 KB. Since the redesign it has two small islands: `DofusExplorer` (the scene of the chosen Dofus, search and filters) imports only the scene, its place image, the filter (`src/lib/dofus-guides/index-search.ts`, dependency-free), the travel and view-transition helpers and its own strings in `src/components/dofus/index-island-strings.ts`, and `DofusShared` (the dungeons several Dofus share) only the view transition, its strings and `shared-dungeons.ts`. The old island once pulled in the strings of every Dofus guide (panel ones included), the achievement and metalogros strings and Payload's image size config. `tests/unit/dofus-index-island.test.ts` walks both islands' runtime import graphs and fails if anything else comes in (see [Dofus guides index and menu](../dofus-guides/dofus-guides-index.md)).
- The size counts bytes transferred, response headers included, so a header on every script adds up. The security headers added on 2026-12-07 put only `X-Content-Type-Options: nosniff` on the `/_next/static` chunks, and the Content-Security-Policy skips them, because each other header would add about 200 bytes to every script (see [Security headers and Content-Security-Policy](../operations/security-headers-and-csp.md)).
- `/checklists` keeps the progress engine out of the page: its island (`ChecklistsIsland`, which opens the windows and drives the finder and the team map) imports `windows/progress-ui` and requests the poster models only when the browser already has saved checklist progress, here, in another tab or on coming back, so a first visit downloads neither. Only the first window loads its place and its character with `fetchPriority` high, because on a phone it is the LCP image; the rest are lazy (see [Checklists index](../checklists/checklists-index.md)).
- On a short page such as `/checklists` the footer's lazy portrait of Torre once became the phone LCP: a CSS `filter` (its drop shadow) made Chrome count the image as a box larger than the posters. The shadow is now a gradient behind the image, and `tests/e2e/checklists-index.spec.ts` checks the footer face is not the LCP on the Lighthouse phone (see [Site header, footer and search](../frontend/site-shell-and-search.md#footer)).
- The footer is on every page, so its live card (2026-12-21) could not add an island: the guide pages and `/metalogros` were a few bytes under the then 150 KB budget, and both an island and an `import()` from the header pushed them over. The card is an inline ES5 script in the HTML (`footerLiveScript` in `src/components/site/footer-live.ts`) with no React and no extra script file, and it asks `/api/directo` only when the footer comes near the screen (see [Site header, footer and search](../frontend/site-shell-and-search.md)).
- «Encima del juego» for guides, checklists, the Ocre soul list and a Dofus guide's arrival is one lazy chunk (`OverlayPortal`, exporting the four entries) that the account button imports only for Premium: a second `import()` in `AccountButton` made its own chunk slower to load on every signed-in page (see [Compact mode and the in-game overlay](../frontend/compact-mode-and-overlay.md)).

## Signed-in pages

Lighthouse measures signed out, so its budgets never see what the account button loads on top. Since 2026-12-24 signed-in pages have their own limits in DESIGN.md (Performance budgets), set just above what they measured: the home page 177 KB free and 183 KB Premium, a guide 190 and 207 KB, a checklist 215 and 225 KB. `tests/e2e/cuentas-peso.spec.ts` checks them with a signed-in browser, service workers blocked, for a free account and again after granting Premium: on each page it waits for the live channel request (`/api/en-vivo`, the last thing to load) and sums the scripts with `scriptKb` (`tests/e2e/fixtures/peso.ts`), which counts each file's encoded size plus 300 bytes of headers in 1000-byte KB, as Lighthouse does, and leaves out what the first visit fetches again to keep offline. A sum of 150 KB or less fails too, so a measurement with nothing to count cannot pass.

The `/tablero` and `/intercambios` pages may each add at most 20 KB over a signed-in page, a cap the owner approved on 2026-12-23; `tests/e2e/cuentas-tablero.spec.ts` and `tests/e2e/cuentas-intercambios.spec.ts` measure `/novedades` signed in, then the page with its content open, and compare the two sums. The board's spec also routes every `.js` request, which turns the browser cache off, so the shared code counts on the second page too instead of weighing 0 KB.

What keeps those limits: what a member only sees after pressing a button loads when the pointer, the focus or a finger gets near it (`onDemand`, `src/lib/site/on-demand.ts`, which asks once, and again only after a failure; if the chunk cannot load, a toast says so and the button stays closed). The account menu, the group panel and the inside of the «Encima del juego» window load that way; «Misiones hechas» and «Mi equipo» load only on a page that has quests (`whenFound`, `src/lib/site/when-found.ts`), and «Mi equipo» only with two or more characters. The limits do not count the offline copy, which a new Premium device downloads once.

## Tests

`tests/unit/lighthouse-ci.test.ts` pins the configuration so a change to it is deliberate:

- three runs per page with no preset and real slow-4G and CPU throttling, against the local home page, the seeded guide and the seeded achievement page;
- `/guias-dofus`, the Dofus guide and the checklist `scripts/seed-e2e.ts` seeds are measured too;
- every matrix entry applies to all pages except the script-size ones;
- LCP errors on the best run over 2.5 s and warns on the median;
- CLS fails on the median, as do unsized images and script size over 155 KB, or 180 KB on checklists; image delivery only warns;
- the performance score is not asserted;
- reports stay on disk and never use the temporary public storage;
- `lhciEnv` uses its own embedded database without `DATABASE_URL`, points the direct URL at the same database, sets the public origin to the measured app, and starts without the dev mode and without R2;
- `pagesForShard` measures every page without `LHCI_SHARD`, splits contiguous parts whose sizes differ by at most one, gives the first of two parts the extra page of an odd list, fails clearly with more parts than pages, and the configuration's list split in two is covered whole.

`tests/unit/dofus-index-island.test.ts` guards the `/guias-dofus` islands' import graphs, and `tests/e2e/hojas-de-estilo.spec.ts` the stylesheet count per page.

## Related pages

- [Test suites](test-suites.md)
- [CI and quality gates](../workflows/ci-and-quality-gates.md)
- [Database and migrations](../data/database.md)
- [Styles, tokens and site shell](../frontend/styles-and-shell.md)
- [Home page](../frontend/home-page.md)
- [Site header, footer and search](../frontend/site-shell-and-search.md)
- [Dofus guides index and menu](../dofus-guides/dofus-guides-index.md)
- [Environment configuration](../architecture/configuration.md)
