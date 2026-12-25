---
type: guide
title: Quickstart
description: Entry point to the ta-web wiki. What the repo is, the four commands to get it running, and which page to read for each kind of task.
tags: [quickstart, onboarding, navigation]
sources:
  - id: openwiki-source-5f5b95b3d6a215fa02ceb945
    resource: repo://.env.example
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
  - id: openwiki-source-b90748180e499c1a3cece1bd
    resource: repo://scripts/changelog.ts
  - id: openwiki-source-71c840280649a7620f8e010f
    resource: repo://scripts/db-dev.ts
  - id: openwiki-source-b086b6b1802f507b0e5a4c8f
    resource: repo://scripts/dungeon-notes.ts
  - id: openwiki-source-b93a596b572b2dc48a8b7bb3
    resource: repo://scripts/import/import-checklist-captures.ts
  - id: openwiki-source-9e87f9929ce6181cecc80fe9
    resource: repo://scripts/import/import-guides.ts
  - id: openwiki-source-fd0bec8778f0f03626754905
    resource: repo://scripts/import/squarespace/to-quest-guide.ts
  - id: openwiki-source-13a4a70459b559cdd8e4d8fd
    resource: repo://scripts/refresh-game-data.ts
  - id: openwiki-source-4a5208ee002f2e6da1e00546
    resource: repo://scripts/zone-backgrounds.ts
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-bd21dc513958bc16410bb85c
    resource: repo://src/app/(frontend)/api/auth/%5B...all%5D/route.ts
  - id: openwiki-source-ccacbacc2e4c63ceb475a736
    resource: repo://src/app/(frontend)/api/comentarios/route.ts
  - id: openwiki-source-fccf4cd8fabea07c7943ed3f
    resource: repo://src/app/(frontend)/api/en-vivo/route.ts
  - id: openwiki-source-f53e61642aff47cc12b7a412
    resource: repo://src/app/(frontend)/api/grupos/route.ts
  - id: openwiki-source-d4851a97f92cb581bf58f9e3
    resource: repo://src/app/(frontend)/api/progress/route.ts
  - id: openwiki-source-803782f80e96170da42df0a4
    resource: repo://src/app/(frontend)/buscar/page.tsx
  - id: openwiki-source-8ef83526baab66750f3eb1a4
    resource: repo://src/app/(frontend)/checklists/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-fc629d38e6f401fc62548b21
    resource: repo://src/app/(frontend)/compacto/%5Bslug%5D/page.tsx
  - id: openwiki-source-3efcbf955d649eb4bf23be6c
    resource: repo://src/app/(frontend)/cuenta/layout.tsx
  - id: openwiki-source-b001e9a5e7c3624fe7a5f94c
    resource: repo://src/app/(frontend)/entrar/page.tsx
  - id: openwiki-source-24e42b7af2de3dbad8efee5f
    resource: repo://src/app/(frontend)/grupo/%5Bcodigo%5D/page.tsx
  - id: openwiki-source-6522b339d59b67e30f8ff8c0
    resource: repo://src/app/(frontend)/guardadas/page.tsx
  - id: openwiki-source-954c0f54667cd990822aed35
    resource: repo://src/app/(frontend)/guias-dofus/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-7fdb201877824d554f987403
    resource: repo://src/app/(frontend)/intercambios/page.tsx
  - id: openwiki-source-21000da0568a7851f60de2a6
    resource: repo://src/app/(frontend)/juegos/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-2e6fee629bc404afc5c7e879
    resource: repo://src/app/(frontend)/juegos/%5Bjuego%5D/page.tsx
  - id: openwiki-source-be63b47a28a2e8db31b2a5e2
    resource: repo://src/app/(frontend)/metalogros/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-280e1af53644023b19557c17
    resource: repo://src/app/(frontend)/not-found.tsx
  - id: openwiki-source-634bf6b3a837758761e92bb2
    resource: repo://src/app/(frontend)/novedades/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-0b11f7aeb08259454875cab7
    resource: repo://src/app/(frontend)/planificador/page.tsx
  - id: openwiki-source-8d77221a74d4c947e2508af0
    resource: repo://src/app/(frontend)/premium/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-c8b5f64889dc78057a8be334
    resource: repo://src/app/(frontend)/sin-conexion/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-65709a1f57b9ac8db2dae8db
    resource: repo://src/app/(frontend)/tablero/page.tsx
  - id: openwiki-source-365a288e787778862b0f084f
    resource: repo://src/app/global-error.tsx
  - id: openwiki-source-3061e3a8e501d4b8bc05c253
    resource: repo://src/app/global-not-found.tsx
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-47d09a9f7525a846c6ab8325
    resource: repo://src/components/admin/devices/DevicesView.tsx
  - id: openwiki-source-b3e5a101dc3bb27b242618da
    resource: repo://src/endpoints/panel-search.ts
  - id: openwiki-source-d7081acbf69d07325e52281b
    resource: repo://src/globals/Ads.ts
  - id: openwiki-source-d1de97b311dc05e8b68ee137
    resource: repo://src/globals/SiteSettings.ts
  - id: openwiki-source-f9cb4541526ba053bc7295a8
    resource: repo://src/lib/ads/ads.ts
  - id: openwiki-source-391f2f14919e5cb5170f6c04
    resource: repo://src/lib/board/flag.ts
  - id: openwiki-source-b8c0196aa6a9180282b357c4
    resource: repo://src/lib/games/rules.ts
  - id: openwiki-source-2f2b90aba3af4142e443ba84
    resource: repo://src/lib/guides/strings.ts
  - id: openwiki-source-418ceab72fa3e80425caa58a
    resource: repo://src/lib/members/device-report.ts
  - id: openwiki-source-e6036bd3951b645f5c24a4c3
    resource: repo://src/lib/members/flags.ts
  - id: openwiki-source-a9b6b69e351ca9422ad1881d
    resource: repo://src/lib/members/groups.ts
  - id: openwiki-source-8c168032ac363c3936a309f8
    resource: repo://src/lib/site-copy/notice.ts
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-3adf5daf916797fac221f9d0
    resource: repo://src/lib/site/panel-host.ts
  - id: openwiki-source-e8f899e04122bc971bcfbf9a
    resource: repo://src/lib/site/title-links.ts
  - id: openwiki-source-b494b075edb5673a1273c652
    resource: repo://src/lib/theme/premium-themes.ts
  - id: openwiki-source-aa3c4bb3373afa113c60c023
    resource: repo://src/lib/theme/theme.ts
  - id: openwiki-source-f3d4bd8f46e919f2de13fd2a
    resource: repo://src/lib/trades/flag.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
generated: { by: "claude-code", at: "2026-12-25T09:00:32.948Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
---

# Quickstart

ta-web is the new torrentearcano.com: a Next.js 16 app with Payload CMS 3 inside it, Postgres, Cloudflare R2 and Railway. The skeleton, the site header and footer with search, the home page, quest guide pages, achievement pages, the metalogros index, the Dofus guides with their index, the checklists with their index, standalone pages, the editable site copy and menu navigation, the class and dungeon pages in the panel, Torre's corrections to DofusDB data, the legacy and changed-slug redirects, the sitemap, two free themes and three Premium ones with the header theme picker, the zone backgrounds of guides and achievement pages, the table block, the `/buscar` results page, share cards with JSON-LD, the «Actualizado el» date, Umami analytics, Torre's home notice, the readers' news page at `/novedades`, the free games at `/juegos` and the delta import from Squarespace are built. Member accounts with their sign-in screens at `/entrar` and account pages at `/cuenta`, synced checklist progress, quest guide comments and manual Premium grants exist behind `MEMBERS_ENABLED`, and `MEMBERS_BETA` can limit them to a closed beta. The members notice board at `/tablero` (`BOARD_ENABLED`) and the soul trades at `/intercambios` (`TRADES_ENABLED`) sit on top of the accounts, with private conversations and live updates in open tabs. Premium adds more characters, compact mode and the in-game overlay, saved guides read offline, step notes, «Mi equipo», the Dofus planner with its shopping list, checklist groups that any account joins by invitation and the Premium themes, and the `/premium` page explains the plan; payments are planned. Every document carries a blocking Content-Security-Policy. Start with the [Project overview](overview.md).

## Run it

```sh
pnpm install          # dependencies and git hooks
cp .env.example .env  # set PAYLOAD_SECRET (openssl rand -hex 32)
pnpm db:dev           # terminal 1: embedded Postgres on 127.0.0.1:54329
pnpm dev              # terminal 2: http://localhost:3000, panel at /admin
```

Node 24 (≥ 24.22.3) and pnpm 11. No Docker. Details in [Local development](workflows/local-development.md).

## Before you change anything

- Read `AGENTS.md`: workflow, language and stack rules. UI work also follows `DESIGN.md`.
- Work test-first. `pnpm test` for unit tests; the other suites are in [Test suites](testing/test-suites.md).
- Schema change: `pnpm migrate:create <name>` and `pnpm generate:types`, committed together.

## Find the right page

| I want to… | Read |
|---|---|
| Understand what exists and what is planned | [Project overview](overview.md) |
| Follow a request from the proxy to a route, change what is stored as ISR, the bare-domain redirect, the uncached 404 for unknown addresses or the `/vista-previa/<slug>` preview | [Request pipeline](architecture/request-pipeline.md) |
| Know what an environment variable does, or add one | [Environment configuration](architecture/configuration.md) |
| Change Payload settings, add an endpoint or admin component | [Payload CMS configuration](cms/payload-config.md) |
| Add or change a collection, or its access rules | [Collections and access](cms/collections.md) |
| Change how the panel looks and behaves for Torre: labels, the menu by task and its Ctrl K search (`/api/panel-search`), list columns, the panel look, admin and editor roles, refused deletes, fields that lock once saved | [Admin panel](cms/admin-panel.md) |
| Change the «Pendiente» dashboard, the quest picker, a guide's «Buscar la misión» button and its achievement context card, the panel guide, the «En la web» status line, the preview sizes, form tabs, row labels, the checklist step outline and pickers, the color picker or the accessible names added to Payload's controls | [Panel dashboard and editing aids](cms/panel-editing-aids.md) |
| Write a quest guide in the panel, or change what its DofusDB quest fills in (title, slug, SEO, summary, the "Necesitarás" list), the 15-step template a new guide starts with, and the notes under each field | [Writing a quest guide](cms/guide-authoring.md) |
| Add or change a block in a guide body (rich text, image, YouTube video, callout, fight, table, step) | [Guide body blocks](cms/blocks.md) |
| Let Torre bring any DofusDB item into an item field from the panel («Buscar en DofusDB»), or change the picker's search or its `/api/dofusdb-items` endpoints | [DofusDB item picker](cms/dofusdb-item-picker.md) |
| Change how a published guide renders at `/<slug>`, its breadcrumb, header, steps or next quest card, or the draft preview at `/vista-previa/<slug>` | [Public quest guide page](frontend/guide-page.md) |
| Change which cached pages a panel save expires: the per-document and data cache tags, the none/own/shared change rule, the lookups of the pages that show a document, or the CDN purge that makes a publish show in under a minute | [Cache revalidation on publish](architecture/cache-revalidation.md) |
| Change a quest guide's reward fields (XP, kamas, items, level tiers, other rewards), how the header picks between them and DofusDB, or run the reward maintenance scripts (`pnpm guides:rewards`, `guides:rewards-dofusdb`, `guides:reward-typos`, `guides:shown-items`) | [Quest guide rewards](data/guide-rewards.md) |
| Change the readers' news page at `/novedades`, its entries in `src/lib/news/news.json` or how `pnpm changelog` moves the approved ones to a release | [News page (/novedades)](pages/news-page.md) |
| Add or change a standalone page (emotes, how-tos, legal pages), how `/<slug>` renders it or sends it to Squarespace, import them (`pnpm import:pages`), or change the 404 and error pages | [Standalone pages](pages/standalone-pages.md) |
| Change the class or dungeon pages in the panel (builds, «Sale en el menú»), the menu's class and dungeon lists, or import them (`pnpm import:section-pages`) | [Class and dungeon pages](pages/class-and-dungeon-pages.md) |
| Change the site name, description, share image, footer, social links, the home and index copy or the menu sections and featured Dofus Torre edits in «Ajustes del sitio», «Portada e índices» and «Navegación», or seed them (`pnpm seed:site-copy`) | [Site settings, index texts and navigation](cms/site-copy.md) |
| Change the achievement collections (DofusDB achievements, achievement pages and their paths («Vías»), metalogros, dungeons), the visual route editor of an achievement's quests, their fill from DofusDB and panel notes, or the shared root slug space | [Achievement data model](achievements/achievement-data.md) |
| Change how an achievement page renders at `/<slug>`, including an achievement that splits into paths, or a guide's achievement breadcrumb and "Misión 2 de 3", or number the alignment quests again (`pnpm alignment:numbers`) | [Achievement page](achievements/achievement-page.md) |
| Change the metalogros index at `/metalogros` or its search | [Metalogros index](achievements/metalogros-index.md) |
| Change the Dofus guides collection or the index global (fields, Necesitarás groups, achievement and quest parts, slugs, cache tag) | [Dofus guide data model](dofus-guides/dofus-guide-data.md) |
| Change how a Dofus guide renders at `/<slug>` (header, Necesitarás, achievements and quests, video, previous and next) | [Dofus guide page](dofus-guides/dofus-guide-page.md) |
| Change the `/guias-dofus` index, its search and filters, or the Dofus in the header menu | [Dofus guides index and menu](dofus-guides/dofus-guides-index.md) |
| Change the checklists collection (steps or souls kind), its steps, their sections and their identifiers, or import Torre's checklists (`pnpm import:checklists`) | [Checklist data and import](checklists/checklist-data.md) |
| Change the level 1 to 200 progression checklist, how it is anchored to DofusDB quests (`pnpm import:checklist-progresion`) or the Ocre souls captured in its steps (`pnpm import:checklist-captures`) | [Progression checklist import](data/progression-checklist-import.md) |
| Change how a steps checklist renders at `/<slug>`: the route lines inside each quest, «Objetos», its island and details | [Checklist page](checklists/checklist-page.md) |
| Change the souls checklist (the Ocre): souls derived from a quest and its monsters, stages, regions, the level search and its island | [Souls checklist (Ocre)](checklists/souls-checklist.md) |
| Change the `/checklists` posters, their art (`pnpm import:checklist-cards`), the «???» teaser, the poster progress or the menu entries | [Checklists index](checklists/checklists-index.md) |
| Change how checklist and souls progress is stored in the browser, or how the old app's progress is merged | [Checklist progress engine](checklists/progress.md) |
| Change the site header, footer, menu links (the Dofus and the checklists come from their collections), the search dialog, the `/buscar` results page without JavaScript or the `/api/search/guides` index | [Site header, footer and search](frontend/site-shell-and-search.md) |
| Change how the names of published pages Torre writes by hand become links, where his links to his own site lead, or run the production links audit (`pnpm links:audit`) | [Published-title links and links audit](frontend/title-links.md) |
| Change the home page, its hero quest search or Torre's notice bubble («Aviso» in «Ajustes del sitio») | [Home page](frontend/home-page.md) |
| Work on member accounts: Better Auth at `/api/auth`, `MEMBERS_ENABLED` and the closed beta, email and password, Google and Discord, Turnstile, member mail, `/api/me` and the header's account entry | [Member accounts and sign-in](members/accounts-and-auth.md) |
| Grant Premium by hand at `/admin/miembros`, change how entitlements are checked, the `/premium` page, the Premium lock and plan tags, the «Suscripción» card, the device limit on free accounts (`MEMBERS_FREE_SESSIONS`), or work on the Polar and Paddle billing adapters | [Premium entitlements and billing](members/premium-and-billing.md) |
| Change how a member's checklist progress syncs through `/api/progress`, the import of browser progress on sign-in, switching the active character's progress, or what signing out asks | [Account progress sync](members/progress-sync.md) |
| Work on the `/entrar` sign-in, sign-up and recovery screens, the `/cuenta` welcome step and tabs, the character, avatar uploads, the data export or account deletion | [Member screens](members/member-screens.md) |
| Change quest guide comments: posting, editing, reports and auto-hiding, the comments island, or the moderation queue at `/admin/comentarios` | [Quest guide comments](members/quest-comments.md) |
| Change the member's characters, the free one-character rule and the read-only lock, `/cuenta/personaje`, `/api/personajes` or the active character picker | [Characters and the active character](members/characters.md) |
| Change the Premium compact guide at `/compacto/<slug>` or «Encima del juego», which opens from the quest guide header | [Compact mode and the in-game overlay](frontend/compact-mode-and-overlay.md) |
| Change saved guides (`/api/guardadas`, «Guardar», `/guardadas`), the offline copies `public/sw.js` serves, `/sin-conexion` or the alert when Torre changes a saved guide | [Saved guides and offline copies](members/saved-guides-and-offline.md) |
| Change the personal notes on guide steps (`/api/notas`, the notes island) | [Step notes](members/step-notes.md) |
| Change «Mi equipo»: the other characters' done quests on guide, achievement and Dofus pages (`/api/equipo`) | [Mi equipo (team progress)](members/team-progress.md) |
| Change the Dofus planner at `/planificador`, its data (`/api/planificador`), the route builder, «Antes de empezar», the shopping list or its entry points | [Dofus planner](members/dofus-planner.md) |
| Work on the members notice board at `/tablero` (`BOARD_ENABLED`): Premium posts looking for people for a dungeon, quest or checklist step, the private conversations, blocks and the panel's report queue | [Notice board (/tablero)](members/notice-board.md) |
| Change the games at `/juegos` (guess the map, guess the monster), the daily challenge, the monthly ladder or `pnpm games:images` | [Games and monthly ladder (/juegos)](members/games-and-ladder.md) |
| Work on the soul trades at `/intercambios` (`TRADES_ENABLED`): offers, counteroffers, the two-sided confirmation, timers, blocks and reports | [Soul trades (/intercambios)](members/soul-trades.md) |
| Change the live channel at `/api/en-vivo` that tells signed-in tabs a conversation changed (`LIVE_DISABLED` turns it off), or the conversation core the board and the trades share | [Live channel and shared conversations](architecture/live-channel.md) |
| Change checklist groups: `/api/grupos`, the invitation page at `/grupo/<código>`, the group layer on a checklist or the eight-member and seven-day rules | [Checklist groups](members/checklist-groups.md) |
| Change the daily and per-IP email sign-up caps, the per-browser sign-up limit (`ta-device`), the browsers shared by several accounts at `/admin/dispositivos` or blocking a member | [Sign-up limits and account blocks](members/sign-up-limits-and-blocks.md) |
| Change the schema, connect to the Railway Postgres, find or restore a database backup, reset local data | [Database and migrations](data/database.md) |
| Load or refresh DofusDB quests, the monster and item catalogs, achievements and the NPCs, import game images, change how quest rewards (including per level tier), needs, zone and achievement are computed, change how DofusDB requests are retried, or work on the refresh runs (the «Refrescos de datos» list, «Traer ahora», the weekly cron) (`pnpm data:refresh`); print how dungeon notes match (`pnpm data:dungeon-notes`) | [DofusDB game data refresh](data/dofusdb-refresh.md) |
| Let Torre override a DofusDB name, level or image, or hide a record, and apply that on every page | [Torre corrections to DofusDB data](data/torre-corrections.md) |
| Change how Squarespace pages become quest guides, import them (`pnpm import:guides`, a dry run without `--apply`) or bring imported guides up to date (`pnpm guides:backfill`, `pnpm guides:summary-text`) | [Squarespace import](data/squarespace-import.md) |
| Import Torre's metalogros index onto the achievement pages (`pnpm import:achievements`) or apply targeted fixes afterwards (`pnpm fix:achievements`) | [Importing Torre's achievement pages](data/achievements-import.md) |
| Import the prose of Torre's achievement pages (`pnpm import:achievement-prose`) or create the Alineamiento pages (`pnpm achievements:alineamiento`) | [Achievement prose import](data/achievement-prose-import.md) |
| Import Torre's Dofus guides (`pnpm import:dofus-guides`) or change how a Dofus page becomes a guide | [Importing Torre's Dofus guides](data/dofus-guides-import.md) |
| Download a new inventory of Torre's Squarespace site and bring what he changed there into ta-web without undoing his panel edits (`pnpm import:inventory`, `pnpm import:delta`) | [Inventory and delta import](data/delta-import.md) |
| Check that a converter change or a Squarespace markup change does not alter imported content (`pnpm test:import`, `pnpm import:golden-refresh`) | [Import golden tests](testing/import-golden.md) |
| Upload files, configure R2, serve images and their browser and CDN caching, backfill image sizes (`pnpm media:sizes`) | [Media storage](media/storage.md) |
| Work on the themes (Amakna and Arcano free, Bonta, Brâkmar and Ocre for Premium, Amakna by default, the header theme picker), dark/light mode, the pre-paint script or the browser bar color | [Theme and mode](frontend/theme-and-mode.md) |
| Change the zone landscape behind quest guides and achievement pages, a subarea's «Fondo de la zona», the «Traer fondo de DofusDB» button or `pnpm zones:backgrounds` | [Zone background](frontend/zone-background.md) |
| Use design tokens and the item hues, rem units and the root size, the full-width page frame and its margins, fonts, the three-stylesheet limit, the page shell, the emblem or the favicon, print and forced colors, or change page transitions and motion | [Styles, tokens and site shell](frontend/styles-and-shell.md) |
| Use or change a button, callout, figure, amount or a quest guide component (quest header, rewards bag, icon wells, fight block, steps, next quest card, Torre's tips, video), or the island that copies coordinates and item names, opens images fullscreen and opens the rewards bag | [Design system components](frontend/design-system-components.md) |
| See every component in every theme, or add a new one to the catalog (`/sistema`) | [Component catalog (/sistema)](frontend/component-catalog.md) |
| Run or write tests, or the layout review that checks every public page type at four widths (`maquetacion.spec.ts`) | [Test suites](testing/test-suites.md) |
| Fix a failing Lighthouse budget (LCP, CLS, JavaScript, images) or add a page to `pnpm test:lhci` | [Performance budgets](testing/performance-budgets.md) |
| Fix a failing CI job or a git hook | [CI and quality gates](workflows/ci-and-quality-gates.md) |
| Review everything entering a release with AI before releasing (`pnpm review:release`) | [Release review](workflows/release-review.md) |
| Deploy to dev or release to production, including writing the release's `CHANGELOG.md` section with `pnpm changelog <version>` | [Deployment and releases](operations/deployment.md) |
| Check or monitor app health (`/api/health`, `/api/ready`) | [Health and readiness endpoints](operations/health-check.md) |
| Redirect or retire an old Squarespace URL, regenerate the stubs (`pnpm redirects:stubs`), fix the slugs that lost their «ñ» (`pnpm slugs:lost-letters`), change how a changed slug answers its old address, or change `/sitemap.xml` or `robots.txt` | [Legacy redirects, sitemap and robots.txt](operations/redirects-and-seo.md) |
| List every link still pointing at Squarespace or what this site will answer on every old URL before the domain cutover (`pnpm links:legacy`, `pnpm urls:map`) | [Legacy link reports and URL map](operations/legacy-links.md) |
| Change a page's share image, the Article and WebSite JSON-LD, or the «Actualizado el» date (`contentUpdatedAt`) | [Share cards, JSON-LD and update dates](operations/share-cards-and-structured-data.md) |
| Turn on or change page-view analytics (Umami) | [Analytics with Umami](operations/analytics.md) |
| Turn ads on or off (`ADS_ENABLED`, the panel's «Publicidad» global), add an ad network, or change `/ads.txt` or which pages and members see ads | [Advertising](operations/advertising.md) |
| Serve the panel on its own host (`PANEL_URL`, `panel.torrentearcano.com`), change what each host answers, or the panel session cookie | [Panel host](operations/panel-host.md) |
| Understand why dev is public but never indexed | [Dev environment](operations/dev-gate.md) |
| Find a server error | [Error monitoring with Sentry](operations/error-monitoring.md) |
| Change the security headers or the Content-Security-Policy, or allow a new origin a page loads from | [Security headers and Content-Security-Policy](operations/security-headers-and-csp.md) |
| Set up a laptop | [Local development](workflows/local-development.md) |
