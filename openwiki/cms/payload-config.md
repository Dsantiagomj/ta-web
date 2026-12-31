---
type: architecture
title: Payload CMS configuration
description: How Payload CMS 3 is embedded in the Next.js app through src/payload.config.ts, which files Payload generates, and where to extend collections, endpoints and plugins.
tags: [payload, cms, configuration, nextjs]
sources:
  - id: openwiki-source-1364a33be7315005959b4797
    resource: repo://.gga
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-48ee205dc1922f5fc46dd343
    resource: repo://patches/%40payloadcms__ui%403.97.0.patch
  - id: openwiki-source-2ee21185abc5673b03ea1b3c
    resource: repo://patches/payload%403.97.0.patch
  - id: openwiki-source-40275cb92c3610938f16ade3
    resource: repo://pnpm-workspace.yaml
  - id: openwiki-source-f360caa73852aff62a028b6d
    resource: repo://src/app/(frontend)/api/health/route.ts
  - id: openwiki-source-2967c9d4785a7dbba77b5dd1
    resource: repo://src/app/(frontend)/api/ready/route.ts
  - id: openwiki-source-098744f35eb292781a6734eb
    resource: repo://src/app/(payload)/admin/importMap.js
  - id: openwiki-source-54dc13df301cba186b948930
    resource: repo://src/app/(payload)/custom.scss
  - id: openwiki-source-44aeca5f08eb84b9d5189371
    resource: repo://src/collections/achievement-fields.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-0361e66a1062c5e4dd111cb0
    resource: repo://src/components/admin/PanelBrand.tsx
  - id: openwiki-source-5e8f77fd185a0f97b7ae1c42
    resource: repo://src/components/quest-guide-admin/linked-quest.ts
  - id: openwiki-source-96b94ee077b0d0a0987ef203
    resource: repo://src/components/quest-guide-admin/QuestAutofill.tsx
  - id: openwiki-source-0a4faad5eab8d765028627d7
    resource: repo://src/components/quest-guide-admin/SummaryNote.tsx
  - id: openwiki-source-34975589d0e682c3e93c6920
    resource: repo://src/endpoints/game-data-refresh.ts
  - id: openwiki-source-273f067cfdf4642d554d72d2
    resource: repo://src/endpoints/zone-background.ts
  - id: openwiki-source-2ad419cae2f45e97a3ca23d7
    resource: repo://src/lib/db/database-url.ts
  - id: openwiki-source-4b5d5f535aba77bcb5a09fa3
    resource: repo://src/lib/game-data/name-key.ts
  - id: openwiki-source-47a80445306e82d0ef444872
    resource: repo://src/lib/media/storage.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-3adf5daf916797fac221f9d0
    resource: repo://src/lib/site/panel-host.ts
  - id: openwiki-source-7528eac9cc1f3b976f1d49dc
    resource: repo://src/lib/site/panel-theme-hints.ts
  - id: openwiki-source-dfda0f9810a7fbac89e48a40
    resource: repo://src/payload-types.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-db40b679c6b9755b69868403
    resource: repo://tests/unit/payload-form-helpers-patch.test.ts
  - id: openwiki-source-b2dea06d8f69ff5cef208cc9
    resource: repo://tests/unit/payload-ui-getdata-patch.test.ts
  - id: openwiki-source-98d5ddb014a0fd4d678f6f2a
    resource: repo://tsconfig.json
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Payload CMS configuration

Payload 3 runs inside the Next.js process. There is one config, `src/payload.config.ts`, exported through `buildConfig`. Everything else imports it through the `@payload-config` path alias declared in `tsconfig.json`: the generated admin and API routes, the integration tests (`getPayload({ config })`) and the Payload CLI (`pnpm payload`, `pnpm migrate`, `pnpm generate:types`).

## What the config sets

| Key | Value | Why |
|---|---|---|
| `admin.user` | `users` | Panel accounts; see [Collections and access](collections.md) |
| `admin.avatar` | `'default'` | No Gravatar: Payload would otherwise ask gravatar.com for each account's avatar by the hash of its email |
| `admin.importMap.baseDir` | `src/` | Where `generate:importmap` resolves admin components |
| `admin.dateFormat`, `admin.meta` | Spanish date format, title suffix and the site's icons | The panel carries Torrente Arcano's name and icons, not Payload's |
| `admin.components` | `graphics.Logo`, `graphics.Icon` and `beforeLogin` from `PanelBrand`; `views.dashboard` (`Dashboard`) and `views.panelGuide` (`PanelGuide` at `/guia`) and `views.members` (`MembersView` at `/miembros`, «Cuentas de la web», admins only; see [Premium entitlements and billing](../members/premium-and-billing.md)) and `views.comments` (`CommentsView` at `/comentarios`, the comment moderation queue for admins and accounts with «Moderar comentarios»; see [Quest comments](../members/quest-comments.md)) and `views.devices` (`DevicesView` at `/dispositivos`, «Cuentas por dispositivo», admins only; see [Sign-up limits and blocks](../members/sign-up-limits-and-blocks.md)); `Nav` (`PanelNav`, the menu by task with the panel search, which replaces Payload's side menu and links the panel guide in its footer); `providers` (`PanelA11y`) | The emblem and a login welcome instead of Payload's logo, the «Pendiente» dashboard instead of the collection grid, the panel guide linked after the menu, and accessible names for Payload's controls. See [Admin panel](admin-panel.md) and [Panel dashboard and editing aids](panel-editing-aids.md) |
| `collections` | `withRestLimits(withPanelDescriptions([QuestGuides, AchievementPages, AchievementGroups, DofusGuides, Checklists, Pages, ClassPages, DungeonPages, Media, Quests, Items, Monsters, Dungeons, Npcs, SubAreas, AchievementCategories, Achievements, AlmanaxDays, GameDataRefreshes, Redirects, Users, BetaTesters]))` | One file per collection in `src/collections/`; `withPanelDescriptions` adds each collection's one-line description above its list, and `withRestLimits` caps the depth and page size of REST reads without a panel account (GraphQL is disabled, see `graphQL` below). The order is the panel menu's: Torre's content first, then images, the game data (the Almanax days included) with its refresh log, the redirects, the panel accounts and the closed-beta tester list; each collection names its menu group in `admin.group`. See [Collections and access](collections.md) |
| `maxDepth` | `3` | The deepest read the server makes (the site copy queries); it caps every read, local API included, below Payload's default of 10 |
| `globals` | `[DofusGuidesIndex, ChecklistsIndex, SiteSettings, IndexTexts, Navigation, Ads]` | One file per global in `src/globals/`: the intro of the `/guias-dofus` index, the «???» teaser poster of `/checklists`, «Ajustes del sitio» (footer, social links, share defaults) «Portada e índices» (home and index titles, leads and SEO) «Navegación» (the menu sections and the featured Dofus) and «Publicidad» (the ad networks, admins only; see [Advertising](../operations/advertising.md)). See [Dofus guides index and menu](../dofus-guides/dofus-guides-index.md), [Checklists index](../checklists/checklists-index.md) and [Site settings and index texts](site-copy.md) |
| `editor` | `lexicalEditor()` with the panel's Spanish placeholder | Default rich text editor; the guide body blocks use it (see [Guide body blocks](blocks.md)). Achievement page prose uses `proseEditor`, the same editor plus a YouTube block |
| `endpoints` | `[searchIndexEndpoint, dofusDbValuesEndpoint, gameItemSearchEndpoint, gameItemPickEndpoint, gameDataRefreshEndpoint, panelSearchEndpoint]` | Custom endpoints, mounted under `/api`: `/api/search/guides`, `/api/dofusdb-values/:source/:id`, `GET /api/game-items/search?q=` and `POST /api/game-items/pick` (the panel's item picker over the stored game catalog, panel accounts only, see [Item picker](dofusdb-item-picker.md)), `POST /api/game-data/refresh` (the admin-only «Traer ahora»: 202 once the run is recorded, 409 while another runs, and after the run ends it expires the pages that show game data through Next's `after()`; see [Game data refresh](../data/dofusdb-refresh.md)) and `GET /api/panel-search?q=` (the panel menu's search, panel accounts only, see [Admin panel](admin-panel.md#the-panel-search)). The two checklist endpoints (poster progress and `GET /api/checklists/guide-needs`, what the guides of a step's quests ask for) and the subareas' `POST /api/subareas/:id/zone-background` (the admin-only «Traer fondo del juego», see [Zone background](../frontend/zone-background.md)) are mounted by their collections instead. `/api/health` and `/api/ready` are not Payload endpoints: they are the site's own routes under `src/app/(frontend)/api/`, because Payload does not start while the database is down and both must still answer then (see [Health check](../operations/health-check.md)) |
| `i18n` | Spanish only, fallback `es`, with `panelStrings.translations` | The panel UI is in Spanish; some of Payload's own words are overridden so the header status only speaks of publishing |
| `localization` | One locale, `es`, default and fallback | Content is Spanish; localized fields keep a second language possible |
| `secret` | `PAYLOAD_SECRET` | Signs panel sessions |
| `graphQL` | `{ disable: true }` | Nothing uses GraphQL (the panel works through REST and Server Actions), so its routes answer 404 |
| `serverURL`, `csrf` | From `panelAuth` (`src/lib/site/panel-host.ts`), only when `PANEL_URL` is set | Panel emails and API links use the panel host, and the session cookie only counts for requests from it. See [Panel host](../operations/panel-host.md) |
| `typescript.outputFile` | `src/payload-types.ts` | Generated types, committed |
| `db` | `postgresAdapter` | See below |
| `onInit` | Pool error listener | See below |
| `sharp` | `sharp` | Reads image dimensions and generates the image sizes on upload. A pnpm patch (`patches/payload@3.97.0.patch`, listed under `patchedDependencies` in `pnpm-workspace.yaml`; see [Patches to Payload](#patches-to-payload)) makes Payload skip the AVIF sizes of an animated GIF, WebP or TIFF; see [Media storage](../media/storage.md) |
| `plugins` | `[mediaStorage()]` | The S3/R2 storage adapter for `media` |

### Database adapter

The Postgres adapter takes its migration directory (`src/migrations`), whether to push the schema, and pool options from two resolver functions:

- `push: shouldPushSchema(process.env)` is true only when `NODE_ENV` is `development`, which means only under `next dev`. Payload would otherwise push by default whenever `NODE_ENV` is not `production`, including when it is unset.
- `afterSchemaInit: [withMemberTables, withCatalogIndexes]` adds the member tables of `src/lib/members/schema.ts` (accounts, sessions, profiles, progress, entitlements, avatars, comments with their reports and blocks, the shared rate-limit counter, the browsers each account used (`member_device`), blocked accounts (`member_block`), the hashed tokens of sessions closed by the free-account session limit (`member_closed_session`), per-account step notes (`member_note`), saved guides (`member_saved_guide`) checklist groups with their members (`member_group`, `member_group_member`), the once-per-account import offer answer (`member_import_offer`) and the undoable progress import batches with their rows (`member_progress_import`, `member_progress_import_row`), the notice board's posts with their people, messages and reports and each member's board blocks (`member_post`, `member_post_person`, `member_post_message`, `member_post_report`, `member_mute`; see [Notice board](../members/notice-board.md)), and the soul trades' offering characters, held-back souls, trades with their items per round, events, reports and undoable counter changes (`member_trade_list`, `member_trade_hold`, `member_trade`, `member_trade_item`, `member_trade_event`, `member_trade_report`, `member_trade_change`; see [Soul trades](../members/soul-trades.md)), each member's daily challenge rounds (`member_game`; see [Games and monthly ladder](../members/games-and-ladder.md)), and the Ko-fi donations with each member's support code (`member_support_payment`, `member_support_link`; see [Ko-fi support](../members/kofi-support.md))), which are not Payload collections, to the Drizzle schema so the dev push and the migrations know them (see [Member accounts and sign-in](../members/accounts-and-auth.md)). `withCatalogIndexes` (`src/lib/game-data/name-key.ts`) adds the catalog indexes Payload does not declare: the two name-key indexes of `items_locales` (game name and Torre's corrected name) that the lookup of items by name uses, and one on `monsters_numbers.parent_id`.
- `pool.connectionString: resolveDatabaseUrl(process.env)`, with `max: 10` (pg's default, written out because during a deploy two webs share the database with `game-data` and the backup) and `connectionTimeoutMillis: 5000` so acquiring a connection never waits forever on a stuck database.
- `pool.onConnect` attaches an `error` listener to every new client. While Drizzle has a client checked out, `pg` removes the pool's own listener from it, so without this one a connection lost mid-transaction would crash the process. The listener only logs (`Conexión de Postgres prestada perdida`); the code that owns the transaction gets the failure, nothing retries the transaction, and `pg` discards the dead client when it is released.

`onInit` attaches an `error` listener to the `pg` pool. An idle connection can drop (a database restart or a network cut); without the listener, an error on an idle client would crash the Node process. With it, the error is logged (`Conexión de Postgres perdida en el pool`) and the pool replaces the client.

Details are in [Database and migrations](../data/database.md).

### Patches to Payload

Two pnpm patches, registered under `patchedDependencies` in `pnpm-workspace.yaml`, change Payload 3.97.0. `pnpm install` fails when a patch no longer applies after an upgrade; redo it with `pnpm patch <package>@<version>`, or drop it if Payload fixed the problem.

- `patches/payload@3.97.0.patch` makes `createImageSizes` skip the AVIF sizes of an animated upload (see [Media storage](../media/storage.md)). It also makes `getSiblingData` and `getDataByPath` index the form keys once per form state (`formFieldKeys`) instead of scanning every key on each call, and adds `rowLabelData` to `payload/shared`, which returns the same object while none of a row's fields changed.
- `patches/@payloadcms__ui@3.97.0.patch` caches the form's `getData()` per form state, makes each array row label (`RowLabelProvider`) read only its own row through `useFormFields` and `rowLabelData`, and makes `ArrayRow` mount a collapsed row's fields only after the row was opened once. The client bundle is minified, so each hunk there is one long line.

Payload's form reducer returns a new state object on every change and never mutates the old one, so the state object works as the cache key. Together with the project's `perFormState` selectors (see [Panel editing aids](panel-editing-aids.md)), this took a 200-step checklist (about 18,000 form fields) from minutes to open a step to about a second. Client-side validation now runs only for rows that were opened; the server still validates everything on save. `tests/unit/payload-form-helpers-patch.test.ts` compares the patched helpers with a copy of the original code, and `tests/unit/payload-ui-getdata-patch.test.ts` fails if an upgrade drops the ui patch.

### Storage plugin

`mediaStorage()` wraps `@payloadcms/storage-s3`. It is always registered but only enabled when the S3 variables are complete, and it always inserts its fields so the schema is the same with or without R2. See [Media storage](../media/storage.md).

## Generated files

Payload writes several files that are committed and must not be edited by hand:

| File | Regenerate with | Notes |
|---|---|---|
| `src/app/(payload)/**` (layout, admin page, API routes) | Payload's Next template | Each file starts with "THIS FILE WAS GENERATED AUTOMATICALLY BY PAYLOAD" |
| `src/app/(payload)/admin/importMap.js` | `pnpm generate:importmap` | Maps admin component paths to imports; today it holds the quest guide components (`QuestAutofill`, `SummaryNote`), the achievement panel components (`DofusDbNote` and `DofusDbFill`), the panel components of `src/components/admin/` (`SlugDescription`, the row labels, `LockedOnceSavedText`, `CopyValueDescription`, `PanelBrand`, `Dashboard`, `PanelGuide`, `PanelNav`, `PublishStatus`, `StepOutline`, `StepRefField`, `StopObjectiveField`, `ColorField` and `ColorSwatch`, the validated text fields `VideoUrlField`, `OptionalVideoUrlField`, `LinkUrlField`, `AdScriptField` and `AdDashboardField`, the «Publicidad» global's `AdDashboardLink`, `GameDataRefresh`, `PanelA11y`, `ZoneBackgroundButton`, the button under a subarea's «Mapa del fondo», `TablePaste`, the table block's paste box, the list cells `GuideCoverageCell` and `GuidePlaceCell`, the achievement route editor's `QuestRoute` and `HiddenField`, `ItemPickButton`, the «Buscar un objeto» item picker, and the `MembersView`, `CommentsView` and `DevicesView` panel views), the quest guide's `QuestContext` and `QuestPickButton`, the writing kit (`DocContext`, `PanelNote`, `OptionCards`), the checklist editor's `StepPreview`, `StepGuideNeeds`, `SegmentKindHelp`, the Dofus guide's `DofusCardPreview`, the metalogro's `TilePreview`, the page editor's `WherePreview` and `SearchPreview`, the site copy's `CopyDefaultDescription`, the quest form's `DofusDbSays` and `WhereUsed` (see [Panel dashboard and editing aids](panel-editing-aids.md)), the Lexical rich text components (field, cell, diff, the client feature toolbar entries and `BlocksFeatureClient` for the prose video block), `CollectionCards` and the S3 client upload handler |
| `src/payload-types.ts` | `pnpm generate:types` | CI regenerates it and fails on any diff |
| `src/migrations/*` | `pnpm migrate:create <name>` | Schema history; see the database page |

`src/app/(payload)/custom.scss` holds the admin style overrides: the brand colors (the panel does not load the site's styles), the multi-line field notes, the full address under the slug field, and hiding the locale switch while there is one locale. It pulls in one partial per part of the panel with `@use`: `_panel-nav`, `_panel-route`, `_panel-guide`, `_panel-look`, and for the writing kit and its previews `_panel-writing`, `_panel-dofus`, `_panel-metalogro`, `_panel-pages`, `_panel-game-data` and `_panel-checklist`.

## Custom admin components

The project's own panel components live in `src/components/quest-guide-admin/`, `src/components/achievement-admin/` and `src/components/admin/` (shared panel components; see [Admin panel](admin-panel.md)), next to the site's own components in `src/components/`. A collection references them by a path string relative to `src/` (the import map base directory) with a `#ExportName` suffix, not by import; Payload resolves that string through the import map:

| Path | Used by | What it does |
|---|---|---|
| `/components/quest-guide-admin/QuestAutofill#QuestAutofill` | `Description` of the quest guide `quest` field | Fills the empty title, slug, SEO and summary in the form when a quest is picked |
| `/components/quest-guide-admin/SummaryNote#SummaryNote` | `Description` of each fillable summary field, of the reward figures and lists and of `summary.needs.items`, with `clientProps: { summaryField }` | Shows whether the value comes from DofusDB or was changed |
| `/components/achievement-admin/DofusDbNote#DofusDbNote` | `Description` of each field an achievement page or metalogro copies from DofusDB, with `clientProps: { source, field }` and an optional `help` (the reason a locked field only an admin can change) | The same note for achievement pages and metalogros, reading `GET /api/dofusdb-values/:source/:id` |
| `/components/admin/…` | Slug fields, array rows, checklist step ids and prerequisite keys, the panel graphics | See [Admin panel](admin-panel.md) |

The quest guide components are client components (`'use client'`) that read the form through `@payloadcms/ui` hooks and load the linked quest from the REST API with the session cookie (`linked-quest.ts`). Their logic lives in the pure modules of `src/lib/guides/`, shared with the server hook. See [Writing a quest guide](guide-authoring.md).

`.gga` excludes `payload-types.ts`, `importMap.js` and `src/migrations/*` from the AI review in the pre-commit hook, together with the other generated files (the lockfile, Next types, minified files, third-party skills, the vendored tesseract.js reader in `public/lector/` and `docs/research/url-map.md`, which `pnpm urls:map` writes).

## Next.js integration

`next.config.ts` wraps the Next config with `withPayload(nextConfig, { devBundleServerPackages: false })`, passes that through `panelThemeHints` (`src/lib/site/panel-theme-hints.ts`) and then wraps it with Sentry's `withSentryConfig`. `withPayload` asks every route for the `Sec-CH-Prefers-Color-Scheme` client hint with `Critical-CH`, which makes Chrome drop the first response and request the page again; `panelThemeHints` moves those hint headers to `/admin/:path*` only, because the site picks its mode with a script and the extra round trip cost about 570 ms on the budget's slow 4G. It also sets a webpack `extensionAlias` so `.js` imports resolve to `.ts`/`.tsx` sources, pins the Turbopack root to the repo directory, and adds a Turbopack rule that loads `*.pcss?raw` imports as text, the style sheets inlined in the HTML (`src/lib/site/inline-css.ts`). `experimental.serverActions.bodySizeLimit` is `10mb`: the panel saves each document with a Server Action, and a long checklist goes past Next's 1 MB default. `experimental.turbopackMinifyBeforeChunking` is `false`: Next 16.5 minifies each module before joining them into chunks, which added about 600 bytes gzip to every page, and pages sit close to their budgets (see [Performance budgets](../testing/performance-budgets.md)). It points `cacheHandler` at `src/lib/site/compressed-cache.ts` with a 192 MB `cacheMaxMemorySize` and turns off `experimental.isrFlushToDisk`, so saved pages and cached data live compressed in memory rather than in `.next` (see [Cache revalidation](../architecture/cache-revalidation.md)). It turns on `experimental.globalNotFound`, so a path no route owns gets the site's Spanish 404 (`src/app/global-not-found.tsx`) rather than Next's English one, a risk with two root layouts. On Railway and GitHub Actions (`RAILWAY_ENVIRONMENT_NAME` or `GITHUB_ACTIONS` set) it sets `typescript.ignoreBuildErrors`, because CI's required Tipos job already checked the types and repeating it added about 80 seconds to each deploy. It also reads `distDir` from `NEXT_DIST_DIR` and adds the `Cache-Control` headers of `/img/*`, the screenshot reader under `/lector/` (`readerHeaders`) and `/buscar` (see [Request pipeline](../architecture/request-pipeline.md#build-level-settings-that-affect-requests)).

## Extending the CMS

- **New collection**: add a file under `src/collections/`, add it to `collections`, then create a migration and regenerate types. See [Collections and access](collections.md).
- **New custom endpoint**: add it under `src/endpoints/` and to `endpoints`. It is served under `/api/<path>` by the generated catch-all route.
- **New admin component**: put it under `src/components/`, reference it by path from a collection or the config, then run `pnpm generate:importmap` and commit `importMap.js`.
- **New guide body block**: add it under `src/blocks/` and to the collection's `blocks` field. See [Guide body blocks](blocks.md).
- **New global**: add a file under `src/globals/`, add it to `globals`, then create a migration and regenerate types. `src/globals/` holds `DofusGuidesIndex`, `ChecklistsIndex`, `SiteSettings`, `IndexTexts`, `Navigation` and `Ads` today.

## Related pages

- [Collections and access](collections.md)
- [Guide body blocks](blocks.md)
- [Writing a quest guide](guide-authoring.md)
- [Database and migrations](../data/database.md)
- [Media storage](../media/storage.md)
- [Request pipeline](../architecture/request-pipeline.md)
