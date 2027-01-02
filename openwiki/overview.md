---
type: overview
title: Project overview
description: What ta-web is, the stack it runs on, which parts exist in code today (guides, achievements, Dofus guides, checklists, standalone pages, class and dungeon pages in the panel, editable site copy and navigation, game data from the game files with Torre's corrections) and which are still planned, and how the subsystems connect.
tags: [overview, architecture, nextjs, payload, roadmap]
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-46a5fe0601ecffbcc4ce1280
    resource: repo://docs/legacy/README.md
  - id: openwiki-source-7382aecd8b46a81ca66efc96
    resource: repo://lighthouserc.cjs
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
  - id: openwiki-source-89f6dc54ef4a053fd767b1cd
    resource: repo://scripts/build-world-tiles.ts
  - id: openwiki-source-b086b6b1802f507b0e5a4c8f
    resource: repo://scripts/dungeon-notes.ts
  - id: openwiki-source-b93a596b572b2dc48a8b7bb3
    resource: repo://scripts/import/import-checklist-captures.ts
  - id: openwiki-source-e26df9e60d30615aa50a4aa6
    resource: repo://scripts/import/import-checklist-progression.ts
  - id: openwiki-source-13a4a70459b559cdd8e4d8fd
    resource: repo://scripts/refresh-game-data.ts
  - id: openwiki-source-b6d2ac28f484617caef7e1ad
    resource: repo://scripts/review-release.ts
  - id: openwiki-source-4a5208ee002f2e6da1e00546
    resource: repo://scripts/zone-backgrounds.ts
  - id: openwiki-source-8b054a832ae70e24221792f3
    resource: repo://src/app/(frontend)/%5B%5B...inicio%5D%5D/page.tsx
  - id: openwiki-source-cb49e3c4d1015b8673e71275
    resource: repo://src/app/(frontend)/%5Bslug%5D/page.tsx
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-5beb9ff60355f75dd53289c8
    resource: repo://src/app/(frontend)/api/apoyos/kofi/route.ts
  - id: openwiki-source-bd21dc513958bc16410bb85c
    resource: repo://src/app/(frontend)/api/auth/%5B...all%5D/route.ts
  - id: openwiki-source-ccacbacc2e4c63ceb475a736
    resource: repo://src/app/(frontend)/api/comentarios/route.ts
  - id: openwiki-source-424a702b86cb9da1fb58c6f9
    resource: repo://src/app/(frontend)/api/directo/route.ts
  - id: openwiki-source-d4851a97f92cb581bf58f9e3
    resource: repo://src/app/(frontend)/api/progress/route.ts
  - id: openwiki-source-8ef83526baab66750f3eb1a4
    resource: repo://src/app/(frontend)/checklists/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-fc629d38e6f401fc62548b21
    resource: repo://src/app/(frontend)/compacto/%5Bslug%5D/page.tsx
  - id: openwiki-source-246060189f8afd4f26fb2d73
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/page.tsx
  - id: openwiki-source-9a16274111ee656fb3ed5c25
    resource: repo://src/app/(frontend)/cuenta/importar/page.tsx
  - id: openwiki-source-3efcbf955d649eb4bf23be6c
    resource: repo://src/app/(frontend)/cuenta/layout.tsx
  - id: openwiki-source-b001e9a5e7c3624fe7a5f94c
    resource: repo://src/app/(frontend)/entrar/page.tsx
  - id: openwiki-source-24e42b7af2de3dbad8efee5f
    resource: repo://src/app/(frontend)/grupo/%5Bcodigo%5D/page.tsx
  - id: openwiki-source-954c0f54667cd990822aed35
    resource: repo://src/app/(frontend)/guias-dofus/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-be63b47a28a2e8db31b2a5e2
    resource: repo://src/app/(frontend)/metalogros/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-0b11f7aeb08259454875cab7
    resource: repo://src/app/(frontend)/planificador/page.tsx
  - id: openwiki-source-102ac9d3e731f9c02830d89f
    resource: repo://src/app/(frontend)/sistema/page.tsx
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-4bc03cfbb356f5cb5b290aa6
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/page.tsx
  - id: openwiki-source-931b952fdbc6f599d8c88e75
    resource: repo://src/collections/AchievementPages.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-c78752655126ed640ba9a6d7
    resource: repo://src/collections/game-data-access.ts
  - id: openwiki-source-30fb9110f08cd9302abaca1a
    resource: repo://src/collections/Items.ts
  - id: openwiki-source-24de97f928cdb5ae90f176b5
    resource: repo://src/collections/published-collection.ts
  - id: openwiki-source-f6a77b87c2cce3530ab6695f
    resource: repo://src/collections/quest-guide-autofill.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-633cb155d38055ddc4af30fc
    resource: repo://src/collections/Quests.ts
  - id: openwiki-source-899ad2bd146eda3e8bb742c7
    resource: repo://src/collections/section-pages.ts
  - id: openwiki-source-4563c6781f32461806ff9616
    resource: repo://src/collections/SubAreas.ts
  - id: openwiki-source-c59753480751a9469ce8e192
    resource: repo://src/collections/torre-correction.ts
  - id: openwiki-source-c46dfd6e94656494b7d9df7b
    resource: repo://src/collections/Users.ts
  - id: openwiki-source-2f1dd3b66405eb81991b80aa
    resource: repo://src/components/game/overlay/ChecklistOverlay.tsx
  - id: openwiki-source-11e4848571e8336bcc6e489f
    resource: repo://src/components/members/personaje/ImportsSection.tsx
  - id: openwiki-source-96b94ee077b0d0a0987ef203
    resource: repo://src/components/quest-guide-admin/QuestAutofill.tsx
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-edbfee0f40059a478c25ab03
    resource: repo://src/components/site/footer-live.ts
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-6b6e580c1a038dee5598f21f
    resource: repo://src/components/site/own-pages.ts
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-89adbedeb13374903e7f2cfe
    resource: repo://src/components/site/use-page-slots.tsx
  - id: openwiki-source-def7d1eb211fec2407ad644c
    resource: repo://src/endpoints/search-index.ts
  - id: openwiki-source-66dbb4d960232b7c95cf77e8
    resource: repo://src/globals/Navigation.ts
  - id: openwiki-source-589bfa7373a4546b25115691
    resource: repo://src/lib/admin/strings.ts
  - id: openwiki-source-f9cb4541526ba053bc7295a8
    resource: repo://src/lib/ads/ads.ts
  - id: openwiki-source-3c0b2a14d67a21a47ab72bcf
    resource: repo://src/lib/ads/networks.ts
  - id: openwiki-source-391f2f14919e5cb5170f6c04
    resource: repo://src/lib/board/flag.ts
  - id: openwiki-source-ede372402a144740e1c5a80c
    resource: repo://src/lib/derive/checklist.ts
  - id: openwiki-source-cbc6ab52e896365649760a9f
    resource: repo://src/lib/dev-gate/design-catalog.ts
  - id: openwiki-source-09d6fe64c97ce6ea0a1d16e8
    resource: repo://src/lib/dofusdb/refresh-game-data.ts
  - id: openwiki-source-4ce5bfd40fc86e2e8680d71f
    resource: repo://src/lib/dofusdb/refresh-quests.ts
  - id: openwiki-source-341b3d89058768ee2d2ee988
    resource: repo://src/lib/games/path.ts
  - id: openwiki-source-b8c0196aa6a9180282b357c4
    resource: repo://src/lib/games/rules.ts
  - id: openwiki-source-2822d981a93d66cf16b99eb8
    resource: repo://src/lib/live/flag.ts
  - id: openwiki-source-b5f27e3b24f020fe430aa8be
    resource: repo://src/lib/members/blocks.ts
  - id: openwiki-source-6bdd611d52be476d90bd5ec5
    resource: repo://src/lib/members/client/character.ts
  - id: openwiki-source-457fabaadd14c1a96558af3a
    resource: repo://src/lib/members/devices.ts
  - id: openwiki-source-e6036bd3951b645f5c24a4c3
    resource: repo://src/lib/members/flags.ts
  - id: openwiki-source-a9b6b69e351ca9422ad1881d
    resource: repo://src/lib/members/groups.ts
  - id: openwiki-source-f2e464bcebd581e2e8c68943
    resource: repo://src/lib/members/profiles.ts
  - id: openwiki-source-6fdd7aa50d31dad7b9acf68e
    resource: repo://src/lib/members/progress-imports.ts
  - id: openwiki-source-74f660aa202d66dce680d99a
    resource: repo://src/lib/members/session-limit-config.ts
  - id: openwiki-source-f2bc8416179f915f92701fb0
    resource: repo://src/lib/members/session-limit.ts
  - id: openwiki-source-c9f06609350d992abb6b4550
    resource: repo://src/lib/members/sign-up-cap.ts
  - id: openwiki-source-55a33bc05ac9a9e853ca925e
    resource: repo://src/lib/members/summary.ts
  - id: openwiki-source-5955129fd3df25ca432ef8fb
    resource: repo://src/lib/progress-sync/offer.ts
  - id: openwiki-source-6f1014e367f65576c0cc5a42
    resource: repo://src/lib/search/guide-index.ts
  - id: openwiki-source-3adf5daf916797fac221f9d0
    resource: repo://src/lib/site/panel-host.ts
  - id: openwiki-source-e8f899e04122bc971bcfbf9a
    resource: repo://src/lib/site/title-links.ts
  - id: openwiki-source-87c8ca3b9bb3d573f13ceddf
    resource: repo://src/lib/support/config.ts
  - id: openwiki-source-d401d3ee88f0a41c38966b64
    resource: repo://src/lib/support/kofi-http.ts
  - id: openwiki-source-d23143983db6739c17a87725
    resource: repo://src/lib/support/rules.ts
  - id: openwiki-source-aa3c4bb3373afa113c60c023
    resource: repo://src/lib/theme/theme.ts
  - id: openwiki-source-f3d4bd8f46e919f2de13fd2a
    resource: repo://src/lib/trades/flag.ts
  - id: openwiki-source-c306fbe28866186a2df852b4
    resource: repo://src/migrations/index.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Project overview

ta-web is the new torrentearcano.com: Torre's Dofus quest guides, achievements, classes, Dofus guides and checklists, with member accounts, per-member progress and premium features. It replaces the current Squarespace site and the checklist embeds served from the separate `silvestre-checklist` repo.

The site, the CMS panel and the UI copy are in Spanish. The repo's docs are in English.

## Stack

| Layer | In use today | Planned |
|---|---|---|
| App | Next.js 16 App Router, React 19, TypeScript, server components | |
| CMS | Payload CMS 3, inside the Next app | Classes and dungeon guides, navigation and announcement globals, the dialogue block |
| Database | Postgres 17 through Payload's adapter: the project's Railway `Postgres` service when deployed (Neon until 2026-12-04), embedded Postgres locally; a daily `pg_dump` in production; Drizzle tables for member accounts, progress and entitlements on the same pool | |
| Media | Cloudflare R2 through `@payloadcms/storage-s3`, local disk as fallback; AVIF/WebP sizes generated by Payload on upload | |
| Styles | Tailwind v4 with the tokens from `DESIGN.md` | |
| Members | Better Auth (email and password with verification, Google, Discord), behind `MEMBERS_ENABLED` (off, closed beta or open) | Magic link, payments (Polar or Paddle) |
| Search | Name search over a JSON index of published quest guides, achievement pages and metalogros, plus the Dofus guides, checklists and standalone pages the menu links (`GET /api/search/guides`), shared by the header dialog, the home page and `/buscar` | Postgres full text (`spanish` plus `unaccent`) |
| Hosting | One Node container per environment on Railway (`dev`, `production`) next to that environment's `Postgres` service; dev's web and database sleep without traffic; production also runs a weekly `game-data` cron service and a daily `db-backup` cron service that also copies each dump to R2 | |
| Errors | Sentry, server only | |
| Analytics | Self-hosted Umami, page views through an inline script, no cookies, production only | |

Runtime: Node 24 (`>=24.22.3 <25`) and pnpm 11, pinned in `package.json`; Next.js 16.5 and Payload 3.97.

## What exists today

The skeleton is done, and quest guides, achievement pages, Dofus guides, checklists and standalone pages are live in the app. Member accounts, their sign-in and account screens, characters, progress sync, quest guide comments, manual Premium grants, Premium from Ko-fi donations and the Premium features are built behind `MEMBERS_ENABLED`, and `MEMBERS_BETA` limits them to a closed beta. On top of the accounts, the notice board at `/tablero` (behind `BOARD_ENABLED`) and soul trades at `/intercambios` (behind `TRADES_ENABLED`) are built too, with live notices pushed to signed-in members through `GET /api/en-vivo`. `/juegos` holds two guessing games, «Adivina el mapa» and «Adivina el monstruo», free for everyone in their free mode, with a daily challenge that needs an account and feeds a monthly ladder (see [Games and monthly ladder](members/games-and-ladder.md)).

- **Public site**: a site-wide header (a flat bar with the Sello lockup, a menu panel per section with the current section marked (Herramientas lists the notice board and soul trades only while accounts are open to everyone and their switch is on), the news speaker with the latest news and a dot for what is new since the last visit, the search dialog, the theme picker and the dark/light mode switch), a floating Ko-fi button and the footer; the home page, where Torrente-Arcano deals a card per section beside the quest and achievement search and Torre's dated notice bubble, followed by the checklists lineup, the latest news («Lo último en la web»), the tools, every guide over the world map, a guide tour and the author section, its `/buscar` results page that works without JavaScript (in the Dofus temple, with the site's indexes when nothing is found), the 404, error and offline pages with a game scene beside the text, and Torre's Twitch live state read from his own worker, which the footer's Torre card also shows on every other page through `GET /api/directo`; quest guide pages at `/<slug>` in the v5 single column, left aligned and as wide as the page frame (breadcrumb to the achievement, quest giver NPC, the prerequisites, «Necesitarás» and rewards band with the rewards bag, steps separated by a line next to the quest's route on the world map, fight blocks, an ending with «Hecha» that shows the next quest as a scene with the achievement chain, «Esta guía, encima del juego» for readers without Premium, and the members' comments; a quest opened from a Dofus guide keeps that Dofus's path above it); achievement pages and Dofus guides at the same `/<slug>`; the metalogros index at `/metalogros`, drawn on the game's world map; the Dofus guides index at `/guias-dofus`, a scene with the chosen Dofus over its place and the path to its egg, whose list also feeds the header's Dofus menu; a Dofus guide walks from the arrival down a path of quest stops to the egg; and checklists at `/<slug>` with the `/checklists` index, a row of posters that show the browser's progress per checklist. A checklist is either a steps route (the Silvestre, the Dofus de los Hielos, the Nebuloso) with Torre's stops and resolves drawn inside each quest's objectives, or a souls checklist (the Ocre) derived from one quest and its monsters, grouped by stage or region with a level-aware search; progress is kept in the browser, and a checklist still «En preparación» redirects to its Squarespace page. Achievement pages show a side sheet with prerequisites, «Necesitarás en total» and rewards beside their quests, and an achievement that splits into paths shows one card per path with its own total. Standalone pages (emotes, how-tos, the legal pages) also live at `/<slug>`, and one still «En preparación» redirects to its Squarespace page like a checklist. Public pages are generated once and stored (ISR, at most once a day or when a save in the panel expires their cache tags; Railway's CDN keeps them that day in production, and when a tag expires the server empties that page from the CDN so a publish shows in under a minute; the data they read is cached for a day) and never read the request; guides, achievement pages, Dofus guides, standalone pages and checklists have a draft preview at `/vista-previa/<slug>`, the only page that reads the panel session. The bare domain redirects to `www`, and an address that is no page gets an uncached 404. Pages the app does not have yet (classes, dungeons) are linked on the legacy Squarespace site, and their sections show «Próximamente» in the menu; quest, achievement, Dofus guide and checklist links never go there. Old Squarespace URLs without a page of their own get a redirect or a 410 from one table before Next renders, a slug Torre changes answers its old address with a 308, and `/sitemap.xml` lists what a visitor can open. `/almanax` shows the Almanax: each day's offering and bonus, the current month painted on the server and other months asked from `GET /api/almanax/<YYYY-MM>` when a visitor opens them, a free search over the year's bonuses and a free offering list, linked from the footer's Explorar column (see [Almanax](pages/almanax.md)). `/novedades` tells readers, day by day, what changed on the site (see [News page](pages/news-page.md)). The site name, description, share image, footer, social links and the copy of the home page and the three indexes come from two editable globals, and the menu sections and featured Dofus from a third, «Navegación», with the built-in text as fallback. A layer of particles («Ambience») sits at the top of every page. Every link loads the whole page, which the browser crosses with a view transition while the header and footer stay still, and panels, dialogs and lists animate in and out (DESIGN.md, Motion). Every page uses the full width, left aligned, with side margins that grow with the screen up to a 110rem frame. Two free themes (Amakna, the default, and Arcano) and three Premium themes (Bonta, Brâkmar and Ocre, painted only with the member's Premium), chosen in the header, kept in a cookie and applied by a script before first paint, and a dark/light mode. List items take one of eight theme hues. Quest guides and achievement pages show the landscape of their zone behind the whole page, from the page's own upload or its subarea's cropped DofusDB map render. The game's world maps, drawn from DofusDB tiles that `pnpm worlds:tiles` cuts into R2, carry a guide's route, an achievement's quests, the metalogros index and the checklists team map (see [World map, tiles and quest routes](frontend/world-map-and-routes.md)). Pages print light on white paper. There is an error page with the 404's look. Each page header says when Torre last published a change to it («Actualizado el», from a `contentUpdatedAt` date only a person moves), each page has its own share card drawn on the server (`/<slug>/og`) and an Article JSON-LD, and the home page a WebSite JSON-LD with its search. Links to other sites open in a new tab, and Torre's links to his own site become relative where this site serves the path. Guide bodies can hold tables pasted from a spreadsheet. Achievements without quests (the «Alineamiento» ones) show what they ask for instead. Page views go to a self-hosted Umami through a small inline script, without cookies, in production only. Ads (AdSense and flower-ads) load only when `ADS_ENABLED` is on and the panel's «Publicidad» global turns them on, never on the panel, preview, sign-in or account screens, and never for Premium members. Fonts are Montserrat, Rowdies for page titles, Lexend for the interface and Lilita One. See [Advertising](operations/advertising.md), [Home page](frontend/home-page.md), [Site header, footer and search](frontend/site-shell-and-search.md), [Public quest guide page](frontend/guide-page.md), [Achievement page](achievements/achievement-page.md), [Metalogros index](achievements/metalogros-index.md), [Dofus guide page](dofus-guides/dofus-guide-page.md), [Dofus guides index and menu](dofus-guides/dofus-guides-index.md), [Checklist page](checklists/checklist-page.md), [Souls checklist (Ocre)](checklists/souls-checklist.md), [Checklists index](checklists/checklists-index.md), [Checklist progress engine](checklists/progress.md), [Standalone pages](pages/standalone-pages.md), [Site settings and index texts](cms/site-copy.md), [Legacy redirects, sitemap and robots.txt](operations/redirects-and-seo.md), [Styles, tokens and site shell](frontend/styles-and-shell.md), [Theme and mode](frontend/theme-and-mode.md) and [Zone background](frontend/zone-background.md), [Share cards, JSON-LD and update dates](operations/share-cards-and-structured-data.md) and [Analytics with Umami](operations/analytics.md).
- **Design system**: the generic components (`src/components/ui/`) and the quest guide components (`src/components/game/`) from `DESIGN.md`, with one client island on guide and achievement pages, `PageEnhancements`, that copies coordinates and item names, plays videos on click, opens images fullscreen and opens and closes the rewards bag. The guide page renders them, and `/sistema` shows every component in the five themes and both modes; it answers 404 in production. See [Design system components](frontend/design-system-components.md) and [Component catalog (/sistema)](frontend/component-catalog.md).
- **Links between pages**: names Torre writes by hand that are exactly the title of a published page become links when a page renders, and his links to his own site go straight to the page that answers them or render as text when they lead nowhere; `pnpm links:audit` crawls production and reports what is still unlinked or broken. See [Published-title links and links audit](frontend/title-links.md).
- **Security headers**: every response carries HSTS, `nosniff`, `X-Frame-Options`, a referrer policy and a permissions policy, and no `X-Powered-By`; every document also carries a blocking Content-Security-Policy, built per request by the proxy, with violation reports sent to Sentry. Sentry events pass through a scrubber that removes emails and private request data before they leave. See [Security headers and Content-Security-Policy](operations/security-headers-and-csp.md) and [Error monitoring](operations/error-monitoring.md).
- **CMS**: Payload with twenty-two collections and six globals: `users` (panel accounts with an administrator or editor role, at least one administrator always kept, locked for ten minutes after five failed logins), `media`; `quests`, `items`, `monsters`, `dungeons`, `npcs`, `subareas`, `achievements`, `achievement-categories` and `almanax-days` (game data from the game files the panel cannot edit, except the «Corrección de Torre» group on quests, items, monsters, dungeons, NPCs and achievements, which overrides a name, level or image, or hides the record, on every page, and a subarea's zone background, which only an administrator sets, by upload or with «Traer fondo del juego»); `game-data-refreshes` (one row per game data refresh), `redirects` (old slugs and where they go now) and `beta-testers` (the emails let into the members' closed beta); and Torre's editorial collections with drafts and versions, readable by the public only once published: `quest-guides`, `achievement-pages`, `achievement-groups` (metalogros), `dofus-guides` (one guide per Dofus, pointing at achievement pages and quest guides, with its «Necesitarás» in a fixed list of groups), `checklists` (Torre's route to one Dofus, as steps or as the souls of one quest), `pages` (standalone pages), and `class-pages` and `dungeon-pages` (Torre's class builds and dungeon pages, edited in the panel, still without a public page, feeding the menu's class and dungeon lists); plus the `dofus-guides-index` global with the index's intro, the `checklists-index` global with the «???» poster, the `site-settings` («Ajustes del sitio») and `index-texts` («Portada e índices») globals with the site copy, the `navigation` («Navegación») global with the menu sections and the featured Dofus, and the `ads` («Publicidad») global with the ad settings. Editors write; only an administrator deletes, and nothing a guide still uses, nor game art, can be deleted. Spanish admin UI and a single `es` locale. The panel opens on «Pendiente», a dashboard of drafts and pages in preparation, has a side menu arranged by task with a Ctrl K search over every editorial collection, drafts included, a panel guide at `/admin/guia`, a visual editor for an achievement's quests and its paths («Vías», for achievements that split), a quest picker that shows each quest's level, zone and achievement, list columns for guide coverage and each guide's achievement step, says in one line what a visitor sees of each document, splits long forms into tabs, picks checklist steps by name and stop objectives by text, and names every control for screen readers. Guides, achievement pages, metalogros, Dofus guides and checklists share one slug space at the root, which never takes a slug from the legacy redirect table. A guide starts from its game quest, one per guide: picking it fills the empty title, slug, SEO fields and summary (prerequisites, the "Necesitarás" item list, rewards with their level tiers, start NPC and coordinates) live in the panel form; on save the server fills the SEO and summary only when the guide is created or its quest changes, and the «Rellenar con datos del juego» button fills them on request; nothing already written is overwritten. A guide's rewards are fields Torre edits (XP, kamas, items, level tiers, other rewards) beside his Squarespace text. Guide bodies are built from rich text, image, video (YouTube only), callout, fight, table and step blocks, picked from a block chooser with thumbnails; a new guide starts with ready step blocks, and the empty ones are dropped on publish. Achievement pages and metalogros fill their empty fields from their DofusDB record the same way, with a note under each field comparing it with DofusDB, and their state (Publicada or En preparación) is Torre's. See [Admin panel](cms/admin-panel.md), [Panel dashboard and editing aids](cms/panel-editing-aids.md), [Writing a quest guide](cms/guide-authoring.md), [Quest guide rewards](data/guide-rewards.md), [Torre corrections to DofusDB data](data/torre-corrections.md), [Achievement data model](achievements/achievement-data.md), [Checklist data and import](checklists/checklist-data.md), [Progression checklist import](data/progression-checklist-import.md), [Redirects and SEO](operations/redirects-and-seo.md), [Dofus guide data model](dofus-guides/dofus-guide-data.md), [Payload CMS configuration](cms/payload-config.md), [Collections and access](cms/collections.md) and [Guide body blocks](cms/blocks.md).
- **Members**: accounts on Better Auth at `/api/auth/*` with their own `member_*` tables, cookie and secret, never mixed with panel users; three modes from `MEMBERS_ENABLED`, `MEMBERS_BETA` and `MEMBERS_BETA_EMAILS` (off answers 404, a closed beta for the emails in the environment or in the panel's «Testers de la beta», or open); email verification, Turnstile, rate limits and a trusted client IP from Cloudflare's edge secret; email through Resend. The header loads an account button only for signed-in members (`/api/me`), and checklist progress kept in the browser syncs with the member's profile through `/api/progress`, with an import dialog offered once per account, imports the member can undo for 30 days from `/cuenta/personaje`, where a Premium member also finds «Importar desde Dofus» (`/cuenta/importar`: screenshots of the game's quest list, read in the browser, mark those quests done; see [Import from Dofus screenshots](members/dofus-import.md)), and a flush before sign-out clears the browser. Premium comes from entitlement rows. Administrators grant beta Premium at `/admin/miembros`. A Ko-fi donation of at least 4 euros gives 30 days, stacking on what is left: the webhook at `/api/apoyos/kofi` (on with `KOFI_WEBHOOK_TOKEN`) recognises the member by the code shown in «Suscripción» or by their verified email, and keeps a donation from someone without an account for 90 days until they sign in or the panel assigns it (see [Premium through Ko-fi donations](members/kofi-support.md)). A billing adapter for Polar or Paddle waits for its webhook. Sign-in, sign-up and password recovery live at `/entrar`; `/cuenta` holds the welcome step and the account tabs, opening on «Resumen» with what waits for the member and the latest of each part of the account, with the profile, its avatar and character, the data export and account deletion. Email sign-ups are capped per day, per IP and per network, each browser gets a few sign-ups a month, and administrators see browsers shared by several accounts at `/admin/dispositivos` and can block a member from opening any session. Members can comment on quest guides: three reports from accounts at least three days old hide a comment, and administrators or accounts allowed to moderate work through the queue at `/admin/comentarios`. Progress hangs from characters: a free account has one character and two signed-in devices by default, Premium up to 99, and characters beyond the first become read-only when Premium ends. Premium adds, on the member's own islands loaded by the account button: the «Encima del juego» overlay from a quest guide's header (going on to the achievement's next quest in the same window, with a search to open another guide), quest by quest from a checklist's progress strip and from a Dofus guide's arrival, and from the Ocre's strip with its souls (the compact view at `/compacto/<slug>` still exists but the guide no longer links it), quests marked done across the whole site, «Seguir donde ibas», «Mi equipo» with the other characters' quests, the Dofus planner at `/planificador` with its shopping list (visitors without Premium see a sample route and the locked cards), the «Encima del juego» window of the Almanax's offering list (the bonus search and the list itself are free), checklist groups of up to eight characters that any account can join through an invitation link at `/grupo/<código>`, personal notes on guide steps, saved guides readable offline with alerts when Torre changes one, and the Premium-only themes. `/premium` presents the plan to everyone as one ISR page, and the account's «Suscripción» tab shows the member's plan and, with donations on, how to get Premium with Ko-fi; there is no checkout. ISR pages never read the session. On the notice board at `/tablero` a Premium member posts that they look for people for a dungeon, a quest or a checklist step, and any member answers in a private conversation; at `/intercambios` a Premium member publishes their spare Ocre souls and any account offers, answers and closes a trade. Both answer 404 unless their switch is on, and both receive their live notices through one server channel, `GET /api/en-vivo`, which `LIVE_DISABLED=1` turns off without turning them off. See also [Notice board](members/notice-board.md), [Soul trades](members/soul-trades.md) and [Live channel and shared conversations](architecture/live-channel.md). See [Member accounts and sign-in](members/accounts-and-auth.md), [Member screens](members/member-screens.md), [Quest guide comments](members/quest-comments.md), [Account progress sync](members/progress-sync.md), [Sign-up limits and account blocks](members/sign-up-limits-and-blocks.md), [Premium entitlements and billing](members/premium-and-billing.md), [Characters and the active character](members/characters.md), [Compact mode and the in-game overlay](frontend/compact-mode-and-overlay.md), [Mi equipo](members/team-progress.md), [Dofus planner](members/dofus-planner.md), [Checklist groups](members/checklist-groups.md), [Step notes](members/step-notes.md) and [Saved guides and offline copies](members/saved-guides-and-offline.md).
- **Data**: one hundred and twenty-one committed migrations; schema push only under `next dev`. See [Database and migrations](data/database.md).
- **Game data**: `pnpm data:refresh` (its old name `pnpm data:quests` still works) reads the newest complete dofusdude release of the game's own data files and copies every quest into `quests`, the whole monster and item catalogs into `monsters` and `items`, so a guide can name any of them, every achievement category and the achievements under Misiones and Eventos, the quest-giving NPCs into `npcs`, and the Almanax days into `almanax-days`. It imports into `media` once the NPC renders, the achievement icons and the images of the items and monsters some page shows, and creates the missing metalogros and achievement pages «En preparación»; idempotently and without deleting anything, and never touching Torre's corrections. Each run leaves a row in the panel's «Refrescos de datos», and only one runs at a time; a weekly Railway cron in production and an administrator's «Traer ahora» button start it too. Monsters also keep their grade levels, boss and archmonster flags and subarea, and dungeons their level, for the souls checklist. It ends with a report of how each dungeon note of the published achievement pages matched; `pnpm data:dungeon-notes` prints only that report. Each quest stores its zone, its achievement and position in it, its rewards for a level-200 character (XP and the XP at the optimal level, kamas, items, emote, spell, title and job IDs, and per level tier for quests whose reward changes with the character's level) and its needs (show objectives kept apart from bring objectives) (items, monsters, whether you walk new maps); each start position also keeps its map's subarea, which picks a guide's zone background. `pnpm zones:backgrounds` fetches the zone background of every subarea a published page uses that still has none. See [Game data refresh](data/dofusdb-refresh.md) and [Torre corrections to DofusDB data](data/torre-corrections.md).
- **Content migration**: Torre's Squarespace pages were imported before the cutover with scripts under `scripts/import/` (guides, achievement pages and their prose, Dofus guides, checklists, standalone, class and dungeon pages, the inventory and delta runs, the lost-letter slug fix) and one-off maintenance scripts. They were retired on 2026-12-25 with their fixtures, commands and golden tests; commit `f861d3e0` is the last one that has them. What stays in `scripts/import/` is the checklist work still in use: `pnpm import:checklist-progresion` writes the level 1 to 200 progression checklist from a Markdown file in `docs/research/`, anchoring each step to its DofusDB quests, stops and «Necesitarás», and `pnpm import:checklist-captures` puts on that checklist's steps the Ocre souls captured in each one, only with `--apply`. `pnpm seed:site-copy` writes the built-in site copy into the three site copy globals. See [Checklist data and import](checklists/checklist-data.md), [Progression checklist import](data/progression-checklist-import.md), [Legacy link reports and URL map](operations/legacy-links.md) and [Quest guide rewards](data/guide-rewards.md).
- **Media**: R2 or disk, chosen by environment. See [Media storage](media/storage.md).
- **Operations**: `GET /api/health` (liveness, answering 503 while a freshly started process warms its cache, never touching the database or loading Payload) and `GET /api/ready` (with the database), both Next routes so they answer even when Payload cannot start (see [Health and readiness endpoints](operations/health-check.md)), the blocked-crawler 403, the media file redirect to the CDN domain, the bare-domain, legacy URL, changed-slug and unknown-address handling in `src/proxy.ts`, a day of browser and CDN caching for media and `public/img`, `/sitemap.xml`, the search index at `GET /api/search/guides`, the panel's `GET /api/dofusdb-values/:source/:id`, the admin-only `POST /api/game-data/refresh`, the panel-only `GET /api/panel-search` and DofusDB item picker endpoints (see [DofusDB item picker in the panel](cms/dofusdb-item-picker.md)), a public dev environment that is never indexed and sleeps without traffic, the panel served on its own host behind Cloudflare Access when `PANEL_URL` is set (see [Panel host](operations/panel-host.md)), the read-only cutover reports `pnpm urls:map` and `pnpm links:legacy` (see [Legacy link reports and URL map](operations/legacy-links.md)), server-side Sentry, cookieless Umami page views, a daily database dump in production kept on its own Railway volume, uploaded to an R2 bucket outside Railway and reported to a Sentry cron monitor, Railway infrastructure as code, and GitHub workflows for CI, dev smoke tests and production releases. See the operations pages.
- **Quality**: unit, integration, E2E (including axe WCAG 2.2 AA on every public page type and on the panel, and a layout review of every public page type at four widths), dev environment and smoke suites; Lighthouse CI performance budgets, split in four shards, on the home page, a seeded guide, a seeded achievement page, `/metalogros`, `/guias-dofus`, `/checklists`, a seeded Dofus guide, a seeded checklist, `/novedades`, `/juegos` and `/almanax`; lint, format, types and dependency audit in CI; git hooks for formatting, linting, AI review and commit messages; and `pnpm review:release`, an AI review of everything entering the next release. See [Test suites](testing/test-suites.md), [Performance budgets](testing/performance-budgets.md) and [Release review](workflows/release-review.md).

## What is planned

AGENTS.md describes the target layout and rules. Not yet in the code:

- The other editorial collections: classes and dungeon guides (`src/collections/`).
- The navigation and announcement bar globals in `src/globals/`, and the dialogue block in `src/blocks/`.
- Magic link sign-in, and the payment webhook and checkout behind the billing adapter.
- Postgres full-text search. Derived checklist data has started in `src/lib/derive/`, computed from stored quests at render time.

AGENTS.md treats a rule that names a path or command that does not exist as out of date, to be fixed in the same PR.

## How the pieces connect

```
Browser ──▶ Railway container (Node 24)
              └─ Next.js
                   ├─ proxy.ts ─ blocked crawlers → 403; bare domain → www; legacy URL
                   │             redirects and 410s; changed slugs → 308; unknown addresses
                   │             → uncached 404; noindex (dev only); blocking CSP
                   ├─ next.config.ts ─ security headers on every response
                   ├─ (frontend) routes ─ server components (ISR) ─ Payload local API
                   ├─ /api/auth, /api/me, /api/progress, /api/cuenta, /api/personajes,
                   │  /api/comentarios, /api/correo, /api/equipo, /api/planificador,
                   │  /api/notas, /api/guardadas, /api/grupos, /api/tablero,
                   │  /api/intercambios, /api/en-vivo ─ Better Auth and members (dynamic)
                   ├─ /api/health, /api/ready ─ liveness and the database check
                   ├─ public/sw.js ─ offline copies of saved guides (Premium, read only)
                   ├─ (payload) routes ─ /admin, REST (GraphQL off), the panel's endpoints
                   └─ instrumentation ─ Sentry
              ├──▶ Railway Postgres 17 (private network; one URL for the app and migrations)
              └──▶ Cloudflare R2 (uploads; public CDN URLs)
```

One build serves both environments. Everything that differs between dev and production is read from environment variables at runtime. See [Request pipeline](architecture/request-pipeline.md) and [Environment configuration](architecture/configuration.md).

## Where the rules live

| File | What |
|---|---|
| `AGENTS.md` | The contract for anyone changing the repo: workflow, language, stack, layout, rules |
| `DESIGN.md` | Visual language and tokens |
| `README.md` | Development, scripts, deploys, hooks, CI |
| `openwiki/` | This generated wiki, the only generated documentation. A daily scheduled task outside the repo refreshes it with the `openwiki` skill in `update` mode and opens a docs PR; feature PRs leave it alone |
| `docs/legacy/` | The hand-written plan, infrastructure and dependency-security docs this wiki replaced, kept for decisions and infrastructure state the code does not show |
| `docs/research/` | Research notes, such as the visual study behind `DESIGN.md` |

## Related pages

- [Quickstart](quickstart.md)
- [Request pipeline](architecture/request-pipeline.md)
- [Deployment and releases](operations/deployment.md)
- [Game data refresh](data/dofusdb-refresh.md)
- [Torre corrections to DofusDB data](data/torre-corrections.md)
- [Standalone pages](pages/standalone-pages.md)
- [Site settings, index texts and navigation](cms/site-copy.md)
- [Class and dungeon pages](pages/class-and-dungeon-pages.md)
- [Public quest guide page](frontend/guide-page.md)
- [Member screens](members/member-screens.md)
- [Quest guide comments](members/quest-comments.md)
- [Characters and the active character](members/characters.md)
- [Import from Dofus screenshots](members/dofus-import.md)
- [Premium entitlements and billing](members/premium-and-billing.md)
- [Saved guides and offline copies](members/saved-guides-and-offline.md)
- [Collections and access](cms/collections.md)
- [Achievement data model](achievements/achievement-data.md)
- [Site header, footer and search](frontend/site-shell-and-search.md)
- [Writing a quest guide](cms/guide-authoring.md)
- [Guide body blocks](cms/blocks.md)
- [Design system components](frontend/design-system-components.md)
- [Performance budgets](testing/performance-budgets.md)
