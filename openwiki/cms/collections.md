---
type: component
title: Collections and access
description: The twenty-two Payload collections and six globals that exist today - Users for panel accounts, Beta testers for the closed-beta list, Media for uploads, the DofusDB game data collections and the Almanax days, and Quest guides, Achievement pages, Metalogros, Dofus guides, Checklists, standalone pages and class and dungeon pages for Torre's editorial content with drafts - with their fields, validation, localization, access rules and the tests that pin them down.
tags: [payload, collections, access-control, media, users, quest-guides, game-data]
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-79bd1fcbc3a1d0c1d9f5aa2d
    resource: repo://scripts/refresh-game-data-task.ts
  - id: openwiki-source-f8bcd3608334f4925339e321
    resource: repo://src/collections/AlmanaxDays.ts
  - id: openwiki-source-af1b36147b93bb86b523cca5
    resource: repo://src/collections/BetaTesters.ts
  - id: openwiki-source-bace80e7330972a9373885ea
    resource: repo://src/collections/bulk-delete.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-97b983a867f232780d665912
    resource: repo://src/collections/ClassPages.ts
  - id: openwiki-source-b5ebd1b0d78d15bedec5d16c
    resource: repo://src/collections/content-date.ts
  - id: openwiki-source-708be0163b21a8d064e79c3c
    resource: repo://src/collections/DofusGuides.ts
  - id: openwiki-source-456fa8d56bb86f8a4a80bff2
    resource: repo://src/collections/DungeonPages.ts
  - id: openwiki-source-6d69d2c11646d2ef6e809c67
    resource: repo://src/collections/Dungeons.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-c78752655126ed640ba9a6d7
    resource: repo://src/collections/game-data-access.ts
  - id: openwiki-source-ac5a4ba3f72880677e2d84f9
    resource: repo://src/collections/GameDataRefreshes.ts
  - id: openwiki-source-30fb9110f08cd9302abaca1a
    resource: repo://src/collections/Items.ts
  - id: openwiki-source-d58a4d3cf178bb2fa2e94831
    resource: repo://src/collections/Media.ts
  - id: openwiki-source-7c84c63987b05696c25fe759
    resource: repo://src/collections/Monsters.ts
  - id: openwiki-source-8a13b77dbed01e200022d669
    resource: repo://src/collections/Npcs.ts
  - id: openwiki-source-85b41a41ce498767de963f3a
    resource: repo://src/collections/Pages.ts
  - id: openwiki-source-24de97f928cdb5ae90f176b5
    resource: repo://src/collections/published-collection.ts
  - id: openwiki-source-f6a77b87c2cce3530ab6695f
    resource: repo://src/collections/quest-guide-autofill.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-633cb155d38055ddc4af30fc
    resource: repo://src/collections/Quests.ts
  - id: openwiki-source-9b463f6e95f19dbe107025a0
    resource: repo://src/collections/Redirects.ts
  - id: openwiki-source-ca3f3b5cc2631860f09b58c0
    resource: repo://src/collections/rest-limits.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-a93f1ff2ed8916a30885274d
    resource: repo://src/collections/root-slug.ts
  - id: openwiki-source-899ad2bd146eda3e8bb742c7
    resource: repo://src/collections/section-pages.ts
  - id: openwiki-source-4563c6781f32461806ff9616
    resource: repo://src/collections/SubAreas.ts
  - id: openwiki-source-c59753480751a9469ce8e192
    resource: repo://src/collections/torre-correction.ts
  - id: openwiki-source-c46dfd6e94656494b7d9df7b
    resource: repo://src/collections/Users.ts
  - id: openwiki-source-49969ab7321802b7685c534f
    resource: repo://src/collections/zone-background-field.ts
  - id: openwiki-source-d7081acbf69d07325e52281b
    resource: repo://src/globals/Ads.ts
  - id: openwiki-source-0dfc60e4771d54c856d97933
    resource: repo://src/globals/ChecklistsIndex.ts
  - id: openwiki-source-b450986b88b66a930e94b109
    resource: repo://src/globals/DofusGuidesIndex.ts
  - id: openwiki-source-21608b24def9c73939548b30
    resource: repo://src/lib/admin/live-preview.ts
  - id: openwiki-source-d7f7bf5d3e0f69a0ae70820b
    resource: repo://src/lib/admin/slug.ts
  - id: openwiki-source-355927ee171fe71b0786ac63
    resource: repo://src/lib/content-date/rule.ts
  - id: openwiki-source-1addf1a05f8d53fe7dea95d6
    resource: repo://src/lib/dofusdb/map-items-monsters.ts
  - id: openwiki-source-cd68f47997acfc55a73997fc
    resource: repo://src/lib/dofusdb/refresh-almanax.ts
  - id: openwiki-source-09d6fe64c97ce6ea0a1d16e8
    resource: repo://src/lib/dofusdb/refresh-game-data.ts
  - id: openwiki-source-4ce5bfd40fc86e2e8680d71f
    resource: repo://src/lib/dofusdb/refresh-quests.ts
  - id: openwiki-source-d11abb61b5a8238b73d35352
    resource: repo://src/lib/dofusdb/refresh-subareas.ts
  - id: openwiki-source-6db3ccd18a59285a1de3186c
    resource: repo://src/lib/dofusdude/fetch-quest-data.ts
  - id: openwiki-source-26f879dfb0558760e684c2f7
    resource: repo://src/lib/game-data/strings.ts
  - id: openwiki-source-4b87b2bd0648fe28c52dc5e5
    resource: repo://src/lib/guides/autofill.ts
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-2f2b90aba3af4142e443ba84
    resource: repo://src/lib/guides/strings.ts
  - id: openwiki-source-89155127340f422ef94e950a
    resource: repo://src/lib/guides/summary.ts
  - id: openwiki-source-47a80445306e82d0ef444872
    resource: repo://src/lib/media/storage.ts
  - id: openwiki-source-2d2abaa0e342ff94984403f3
    resource: repo://src/lib/site-pages/editor.ts
  - id: openwiki-source-3adf5daf916797fac221f9d0
    resource: repo://src/lib/site/panel-host.ts
  - id: openwiki-source-4b2f49d061cc7bd95a39ce1a
    resource: repo://src/migrations/20261103_030359_initial.ts
  - id: openwiki-source-a4ca0c9844f6e5f5c7edac75
    resource: repo://src/migrations/20261104_070541_quests.ts
  - id: openwiki-source-4b8e99ccf872ed7c776196a6
    resource: repo://src/migrations/20261104_124207_quest_guides.ts
  - id: openwiki-source-41c7ddbf5fd75671b00c11c5
    resource: repo://src/migrations/20261104_174941_dofusdb_items_rewards.ts
  - id: openwiki-source-6cfbbfb585d01c423cdcb8ed
    resource: repo://src/migrations/20261207_205104_media_alt_optional.ts
  - id: openwiki-source-ecb8524e9bce8b56d68742fe
    resource: repo://src/migrations/20261229_013004_almanax_days.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-46cbabf1b3d2b7c36423da7e
    resource: repo://tests/integration/game-data-access.test.ts
  - id: openwiki-source-393bf97b0253eba009444ab4
    resource: repo://tests/integration/media-access.test.ts
  - id: openwiki-source-7b27bf36255a812248aa50e8
    resource: repo://tests/integration/quest-guides-access.test.ts
  - id: openwiki-source-cd6b88c691322659e364fdbf
    resource: repo://tests/integration/quest-guides-autofill.test.ts
  - id: openwiki-source-ec89382e83abd458e1b56d69
    resource: repo://tests/integration/quests-access.test.ts
  - id: openwiki-source-ac8a504ed8af703f20417d32
    resource: repo://tests/integration/users-access.test.ts
  - id: openwiki-source-cb15629b981f292fdc846429
    resource: repo://tests/integration/users-lockout.test.ts
  - id: openwiki-source-cd37c5a886e3aa1e214dad74
    resource: repo://tests/unit/game-data-collections.test.ts
  - id: openwiki-source-46725d1a0efabea76f3841c8
    resource: repo://tests/unit/media-collection.test.ts
  - id: openwiki-source-1970468d3fcc651d5071b312
    resource: repo://tests/unit/quest-guides-collection.test.ts
  - id: openwiki-source-6678095e74d244708e64ddd4
    resource: repo://tests/unit/quests-collection.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Collections and access

Payload collections live one per file in `src/collections/` and are registered in `src/payload.config.ts`, whose `collections` order is also the panel menu order. Twenty-two exist today:

| Menu group | Collections |
|---|---|
| «Contenido» (editorial, with drafts) | `quest-guides`, `achievement-pages`, `achievement-groups` (metalogros), `dofus-guides`, `checklists`, `pages`, `class-pages` («Clases»), `dungeon-pages` («Mazmorras») |
| «Imágenes» | `media` |
| «Datos del juego» | `quests`, `items`, `monsters`, `dungeons`, `npcs`, `subareas`, `achievement-categories`, `achievements`, `almanax-days` («Días del Almanax»), `game-data-refreshes` |
| «Ajustes» | `redirects`, `users`, `beta-testers` («Testers de la beta») |

The config also registers six globals: `dofus-guides-index`, the intro of the `/guias-dofus` index, `checklists-index`, the «???» teaser poster of `/checklists` (see [Checklists index](../checklists/checklists-index.md)), and `site-settings` («Ajustes del sitio»), `index-texts` («Portada e índices») and `navigation` («Navegación»), the site-wide copy and the menu sections (see [Site settings and index texts](site-copy.md)), and `ads` («Publicidad»), the ad switch and networks, which only admins can read or update because a network script runs on every page (see [Advertising](../operations/advertising.md)). Each collection's list shows a one-line description from `withPanelDescriptions` (see [Panel dashboard and editing aids](panel-editing-aids.md)).

The whole list is also wrapped in `withRestLimits` (`src/collections/rest-limits.ts`), which adds a `beforeOperation` hook to every collection. For a REST or GraphQL read without a panel account (GraphQL itself is disabled in the config, see [Payload config](payload-config.md)) it caps `depth` (1 when absent, never above 2), caps `limit` at the collection's maximum (10 for checklists, 25 for the other editorial collections, 100 for the rest; `0` becomes that maximum) and turns pagination back on. Panel accounts and the local API the pages render with are not capped. The site host already answers 404 to the REST API in production, so this covers the panel host and dev. Separately, `maxDepth: 3` in the config caps every read, local API included.

The nine game data collections are copies of the game's data that only the refresh writes; six of them (quests, items, monsters, dungeons, NPCs and achievements) let a panel account edit a «Corrección de Torre» group on top, and subareas, achievement categories and Almanax days are fully read-only. The four achievement collections are described in [Achievement data model](../achievements/achievement-data.md), the Dofus guides in [Dofus guide data model](../dofus-guides/dofus-guide-data.md) and the checklists in [Checklist data and import](../checklists/checklist-data.md). Roles, delete protection and locked fields, which cut across the editorial collections, are in [Admin panel](admin-panel.md). Standalone pages are in [Standalone pages](../pages/standalone-pages.md), and the class and dungeon pages in [Class and dungeon pages](../pages/class-and-dungeon-pages.md).

## Users: panel accounts

`src/collections/Users.ts` defines `users`, the accounts that sign in to `/admin` (Torre and editors). It enables auth with `maxLoginAttempts: 5` and `lockTime` of ten minutes and uses `email` as the admin title. Besides the columns Payload's auth adds (email, hash, salt, reset tokens, login attempts, lock, plus a `users_sessions` table), it has a `name`, a `role` (`admin` or `editor`, default `editor`, saved to the JWT) and `moderateComments` («Moderar comentarios», a checkbox off by default that only an admin can set; see [Quest guide comments and moderation](../members/quest-comments.md)). The roles, the first-account rule and the last-admin guard are in [Admin panel](admin-panel.md).

Site members are a different population. They will use Better Auth, not this collection; that is still planned.

Access is explicit: an admin reads and updates every account and is the only one who creates, deletes or unlocks accounts; an editor reads and updates only their own account and cannot change their role. Anonymous callers get nothing. `tests/integration/users-access.test.ts` checks the anonymous side through the local API with `overrideAccess: false` and no `user`, which is how an anonymous request is evaluated: it cannot list, read, create, update or delete panel users. On an empty database, `/admin` asks for the first user, who becomes an admin.

The dev panel is public (dev has no basic auth), so an account locks for ten minutes after five failed logins. Those are Payload's defaults, pinned in the collection so they cannot change unnoticed. `tests/integration/users-lockout.test.ts` checks that five wrong passwords lock the account even for the right password, and that four do not.

## Beta testers: the closed-beta list

`beta-testers` (`src/collections/BetaTesters.ts`) is the list of emails allowed into the member accounts' closed beta, kept in the panel so Torre can add a tester without a deploy. Each row has a required, unique, indexed `email`, which a `beforeValidate` hook trims and lowercases the way the server compares it, and an optional `note`. Only panel accounts read or write it; members never see it. Its `afterChange` and `afterDelete` hooks call `invalidateBetaTesters`, so the next sign-in check in this process reads the table again. The server reads the table directly (`SELECT email FROM beta_testers`) and adds `MEMBERS_BETA_EMAILS`; see [Member accounts and sign-in](../members/accounts-and-auth.md#modes).

## Media: images and files

`src/collections/Media.ts` defines `media`, the upload collection. Its admin labels are Spanish ("Imagen", "Imágenes"); it sits in the «Imágenes» menu group and can be searched by alt text and file name.

| Field | Type | Notes |
|---|---|---|
| `alt` | text | Optional, localized. Describing every screenshot slowed down uploading a guide, so since the `media_alt_optional` migration it can stay empty; a guide image then uses its caption or the guide title as alt text |
| `credits` | text | Localized |
| `gameAsset` | text | Unique, indexed, read-only in the panel and shown only when set. Set only on art imported from DofusDB (NPC renders, achievement icons, item icons, monster images, dungeon bosses) or from the old checklist; the refresh (and the retired imports) look files up by it so they never upload one twice |
| `originalUrl` | text | «Dirección en Squarespace», only on migrated images, read-only and hidden when empty (`originalUrlAdmin`); validated by `validateOptionalUrl`. The retired Squarespace import looked images up by it so each one was stored once. Only panel accounts read it (`access.read: isPanelUserField`), so the public API neither returns it nor filters by it |

Upload settings are `staticDir: mediaStaticDir()` (`media`, or the folder `MEDIA_STATIC_DIR` names, which the E2E and Lighthouse servers set per database), `mimeTypes` limited to raster images (PNG, JPEG, WebP, GIF and AVIF, so an SVG or HTML file that would run code from the files' domain is refused), `imageSizes: mediaImageSizes` and the narrowest WebP size as the admin thumbnail. `modifyResponseHeaders` sets `Cache-Control` to `MEDIA_CACHE_CONTROL` (`public, max-age=86400, stale-while-revalidate=604800`), so the browser and Railway's CDN keep each file a day. Payload records the original's width and height and generates the AVIF and WebP sizes on upload (panel or import), never on request. See [Media storage](../media/storage.md).

After a change or delete, the collection's hooks expire the cached guide pages, achievement pages, Dofus guides, checklists and standalone pages, because all of them render each image's alt text and dimensions and nobody tracks where a file shows; a new upload shows nowhere yet, so creating one expires nothing. See [Cache revalidation on publish](../architecture/cache-revalidation.md).

`validateOptionalUrl` accepts an empty value (`undefined`, `null`, `''`) and any URL whose protocol is `http:` or `https:`. Anything else returns the Spanish error message Payload shows in the panel. `tests/unit/media-collection.test.ts` covers the field shapes and the validator.

### Access

`access.read` returns `true`, so anyone can read media; the public site needs that to render images. Create and update require a signed-in panel user; delete requires an admin (`isAdmin`). Two `beforeDelete` hooks then refuse to delete game art (`refuseGameAssetDelete`) and any image a guide still uses (`refuseReferencedDelete('media')`); see [Admin panel](admin-panel.md). `tests/integration/media-access.test.ts` proves the anonymous half: an anonymous request can `find` and `findByID`, and gets `Forbidden` on create, update and delete (the record stays unchanged afterwards).

When `MEDIA_BASE_URL` is set, the storage plugin also sets `disablePayloadAccessControl` for `media`, so file URLs point straight at the CDN instead of through `/api/media`. That only affects file delivery, not the collection's document access rules.

## Quests: DofusDB game data

`src/collections/Quests.ts` defines `quests`, a copy of the quest data from DofusDB. It is reference data that guides pick through relationship fields, not editorial content. In the panel it sits under the "Datos del juego" group, uses `name` as the title and shows `name`, `dofusId` and `levelMin` as default columns, plus the «Corregido por Torre» column that `withTorreCorrection` adds.

The form only arranges and explains; it stores the same fields. A `PanelNote` (`dofusDbNote`) at the top says the data comes from DofusDB, «Tu corrección» sits right under it, and the correction's name and level fields carry `DofusDbSays` as their description, which shows what DofusDB brings for that field. «Dónde se usa» (`WhereUsed`) sits in the sidebar. The raw DofusDB detail is folded away: `dofusId`, `categoryId`, `startCriterion`, `startPositions` and `refreshedAt` in a closed «Datos técnicos: datos en bruto de DofusDB» fold (`foldTechnical`), the reward ID lists in a closed «IDs de la recompensa» fold inside the rewards, and each stage's and objective's raw IDs in closed folds inside `stages`. Every DofusDB field is read-only.

| Field | Type | Notes |
|---|---|---|
| `dofusId` | number | Required, unique and indexed; the quest's ID in DofusDB |
| `name` | text | Required, localized |
| `levelMin`, `levelMax` | number | Optional |
| `repeats` | select | Optional; `daily` («Cada día») or `weekly` («Cada semana») for a repeatable quest; the guide header says «Diaria» or «Semanal» |
| `categoryId` | number | Optional; DofusDB category ID |
| `startCriterion` | text | Optional; DofusDB's raw criterion string (such as `Ps=1&Pa=1&PL>29&Qf=55`), stored as is for derived data later |
| `prerequisites` | relationship to `quests`, `hasMany` | Quests to finish first |
| `startPositions` | array of `{ npcId, npcName, mapId, x, y, subAreaId }` | DofusDB can give several, for example one per class; `npcName` is localized, the rest are numbers. `subAreaId` is the subarea of the start map, from DofusDB's map positions; it picks the guide's zone background (see [Zone background](../frontend/zone-background.md)). An environment refreshed before the field existed needs a `pnpm data:refresh`; until then the zone falls back to the first objective's subarea |
| `zone` | text, localized | The area of the start map, such as Astrub |
| `achievement` | group of `dofusId`, `name` (localized), `slug`, `position`, `total` | The quest's achievement and the quest's position in it |
| `rewards` | group | What the quest gives a level-200 character, as in Torre's guides and on dofusdb.fr (see below) |
| `needs` | group | What the quest asks for, labelled "Necesitarás" in the panel (see below) |
| `stages` | array, read-only | DofusDB's stages with their objectives, in the order of the old checklist. Each objective has its `dofusId`, a `kind` (free, talk to an NPC, bring, show an item, fight, discover a map, craft; «show» is kept apart from «bring» because the NPC gives the item back), the raw localized `text` with markers such as `{npc,2646}`, the NPC, monster or item id, a quantity, map, coordinates and `subAreaId`. Checklist progress counts objectives in this order |
| `refreshedAt` | date | Optional; set by the refresh script on each run that creates or changes the quest |

### Rewards and needs

Both groups are computed by the refresh from the quest's steps; the formula and the objective rules are in [DofusDB game data refresh](../data/dofusdb-refresh.md#rewards).

| Group | Field | Type |
|---|---|---|
| `rewards` | `experience`, `kamas` | number |
| `rewards` | `experienceMin` | number: the XP at the optimal level, the start of the XP range the guide shows |
| `rewards` | `items` | array of `{ item, quantity }`: `item` is a required relationship to `items`, `quantity` a required number |
| `rewards` | `emoteIds`, `spellIds`, `titleIds`, `jobIds` | number with `hasMany`: plain DofusDB IDs, validated and typed as `number[]`, with no collection behind them |
| `rewards` | `byLevel` | array of tiers `{ levelMin, levelMax, experience, kamas, items }`, only for quests whose reward changes with the character's level (event quests); the XP and kamas are those of the tier's highest level (see [Quest guide rewards](../data/guide-rewards.md)) |
| `needs` | `items` | array of `{ item, quantity }`, relationship to `items` |
| `needs` | `monsters` | array of `{ monster, quantity }`, relationship to `monsters` |
| `needs` | `walksMaps` | checkbox: some objective asks to discover a map or a sub-area |

The item and monster rows point at Payload IDs, so a guide can show names and icons from our own copy. An ID the refresh cannot resolve to a stored item or monster is left out of the list and counted.

### Access

`Quests` is wrapped in `withTorreCorrection` (`src/collections/torre-correction.ts`), and `questsAccess` is its `correctableAccess`: `read` returns `true` for anyone, because it is public game data; `create` and `delete` always return `false`; `update` requires a panel account. A `beforeChange` hook (`scopeCorrectionWrite`) keeps that update to the «Corrección de Torre» group: for a request with a user, every other field goes back to the saved value, while a script without a user writes DofusDB's fields and never the correction. The wrapper puts the correction group on top of the form, makes every other field read-only, adds the «Corregido por Torre» flag column and searches by both names. Its `afterChange` hook `revalidateGameDataAfterCorrection` expires the Almanax, the guide pages, achievement pages, Dofus guides and checklists when a panel account saves, so a correction shows on the next visit; a script without a user expires nothing per record (the refresh's «Traer ahora» expires once when it ends, see [DofusDB game data refresh](../data/dofusdb-refresh.md)). Items, monsters, dungeons, NPCs and achievements use the same wrapper; achievement categories keep `gameDataAccess` (`src/collections/game-data-access.ts`), where `create`, `update` and `delete` always return `false`; subareas have their own access, where only an admin updates the zone background (see Dungeons and subareas below). See [Torre corrections to DofusDB data](../data/torre-corrections.md).

### How quests are filled

Apart from Torre's correction, the only writer is the game data refresh, `pnpm data:refresh` (`scripts/refresh-game-data.ts`, which loads its task from `scripts/refresh-game-data-task.ts`, with `pnpm data:quests` kept as an alias). It reads the newest complete dofusdude release of the game's data files (`fetchLatestGameData` in `src/lib/dofusdude/fetch-quest-data.ts`): every quest with its start NPCs, maps, sub-areas, areas and achievements, and the whole item and monster catalogs. The IDs are the game's own, the same DofusDB used, so `dofusId` keeps its name. It upserts each quest by `dofusId` with `refreshQuests` from `src/lib/dofusdb/refresh-quests.ts`. Items and monsters are written first, because rewards and needs point at their Payload IDs. A first pass over the quests creates or updates the quest fields; a second pass links `prerequisites` once every quest has a Payload ID. A rerun with the same data writes nothing, a row that fails to save is counted and skipped, and the refresh never deletes a quest. The pipeline, the prerequisite rule and how to run it safely are in [Game data refresh](../data/dofusdb-refresh.md).

`tests/unit/quests-collection.test.ts` pins the slug, the field shapes (the `rewards` and `needs` groups included) and the access functions. `tests/integration/quests-access.test.ts` checks the rules at runtime: an anonymous request can `find` and `findByID`; a panel user gets `Forbidden` on create and delete; a create with `overrideAccess: true` stores prerequisites, start positions and `refreshedAt`. `tests/integration/torre-corrections.test.ts` checks that a panel update changes only the correction and a refresh never touches it.

## Items and monsters: game catalog data

`src/collections/Items.ts` defines `items` and `src/collections/Monsters.ts` defines `monsters`. `items` holds the whole item catalog of the game files (about 21,500 items; only `ItemData` and `WeaponData` rows of `items.json`), not only the ones quests name, so a guide can point at any item and the panel's item picker searches it (see [Item picker](dofusdb-item-picker.md)). `monsters` also holds the whole monster catalog: the ones quests name and the ones a guide's fight blocks name. Both sit under "Datos del juego", use `name` as the title, are wrapped in `withTorreCorrection` (the panel edits only the correction, with name, level, image and «hidden» for both) and are otherwise written only by the refresh.

| Field | `items` | `monsters` | Notes |
|---|---|---|---|
| `dofusId` | yes | yes | Required, unique and indexed number |
| `name` | yes | yes | Required, localized; the refresh falls back to French, then to `Objeto <id>` or `Monstruo <id>` |
| `level` | yes | no | Optional number |
| `typeId` | yes | no | Optional game item type ID. Quest items have their own types (in the fixtures, 129, 133 and 155) |
| `typeName` | yes | no | Optional localized type name («Piel», «Sombrero»), from the game's item types; the item picker shows it to tell apart items with the same name (migration `20261227_203638_items_type_name`) |
| `superTypeId` | yes | no | Optional game item supertype ID, read from the item's type in the game's item types table. Supertype 14 is quest items, the whole family those types belong to; the guide fill leaves them out of a guide's needs list |
| `iconId` | yes | yes | Optional number. For items it is the game's `iconId`; for monsters, its `gfxId` |
| `image` | yes | yes | Upload to `media` ("Icono" for items, "Imagen" for monsters), imported once by the refresh |
| `levels` | no | yes | The level of each grade, in the game's order (`hasMany` number) |
| `boss`, `archmonster` | no | yes | Checkboxes from the monster's boss and archmonster flags (`m_flags`, `src/lib/dofusdude/monster-flags.ts`) |
| `subAreaId` | no | yes | The first subarea the monster lives in; its name and area come from `subareas` |
| `refreshedAt` | yes | yes | Optional date, set by the refresh |

The four monster fields after `image` feed the souls checklist (see [Souls checklist](../checklists/souls-checklist.md)).

The refresh imports into Media, once, the icons of the items and the images of the monsters that a quest, an achievement or a guide shows, from the same dofusdude release, keyed by `media.gameAsset`; `iconId` keeps the game image ID it came from. Nothing is loaded from dofusdude, DofusDB or Ankama when the site serves a page (AGENTS.md). See [Game data refresh](../data/dofusdb-refresh.md).

`tests/unit/game-data-collections.test.ts` pins both collections' slugs, titles, group, field shapes and the access object. `tests/integration/game-data-access.test.ts` checks the rules at runtime: an anonymous request can `find` and `findByID`, and a panel user cannot create or delete.

## Dungeons and subareas

Two more game data collections, written by the same refresh:

- `dungeons` (`src/collections/Dungeons.ts`): DofusDB dungeons with a unique `dofusId`, a localized `name`, their `bosses` (relationships to `monsters`), a `level` (DofusDB's `optimalPlayerLevel`) and `refreshedAt`, wrapped in `withTorreCorrection`. «Necesitarás en total» on an achievement page shows the boss of the dungeon a guide note names, and a quest guide's summary can pick a dungeon by hand (see [Achievement page](../achievements/achievement-page.md)).
- `subareas` (`src/collections/SubAreas.ts`): DofusDB subareas («Caminos rocosos») with a unique `dofusId`, a localized `name`, `areaDofusId`, the localized `areaName` («Llanuras de Cania»), `worldId` (the world map it lies on, 1 for the World of Twelve, empty when the whole subarea is indoors) and `positions` (the coordinates of its outdoor maps, such as `4,-19`, which place each stop on a guide's route, see [World map and routes](../frontend/world-map-and-routes.md)), read-only in the panel. A quest objective stores only its `subAreaId`; its name and area come from here by `dofusId`. A subarea also holds Torre's zone background: `background` («Fondo de la zona», an upload to `media`) and `backgroundMapId` («Mapa del fondo», the DofusDB map whose render it is, with the «Traer fondo de DofusDB» button under it). Anyone reads subareas; nobody creates or deletes them through the API; only an admin updates one, and `scopeSubAreaWrite` (a `beforeChange` hook) puts every field but those two back to its saved value when the request has a user, so a panel save never changes DofusDB data. A script without a user (the refresh, which sends only its own fields, and the zone background fill) writes what it sends. Every DofusDB field is `readOnly` in the form. Saving a subarea expires the lists and data of every quest guide and achievement page (`revalidateGuidePages`, `revalidateAchievementPages`), and the collection mounts `POST /api/subareas/:id/zone-background`. See [Zone background](../frontend/zone-background.md).

## NPCs: quest givers and their renders

`src/collections/Npcs.ts` defines `npcs`, the DofusDB NPCs that give quests or that a quest objective names. It sits under "Datos del juego", uses `name` as the title, is wrapped in `withTorreCorrection` (a correction of name, image and «hidden»; NPCs have no level) and is otherwise written only by the refresh, after the quests.

| Field | Type | Notes |
|---|---|---|
| `dofusId` | number | Required, unique and indexed |
| `name` | text | Required, localized |
| `look` | text | The NPC's DofusDB look string, from which the render is made |
| `renderRight`, `renderLeft` | upload to `media` | The NPC render facing right (next to the guide title on desktop) and facing left (right of the title on mobile) |
| `refreshedAt` | date | Set by the refresh |

The renders are imported into `media` once, keyed by `gameAsset`; nothing is loaded from DofusDB when a page is served. A new look imports new renders and keeps the old ones. See [Game data refresh](../data/dofusdb-refresh.md).

## Editorial collections share one config

Every collection Torre edits and publishes at `/<slug>` is built by `publishedCollection` (`src/collections/published-collection.ts`): quest guides, achievement pages, Dofus guides, checklists, standalone pages, and class and dungeon pages through `sectionPageCollection`. Metalogros are not, because their address is an anchor on `/metalogros`. It fixes what they share:

- the panel group «Contenido» with the API URL hidden;
- `read: readPublishedOrAll`, `create` and `update` for panel users, and `delete` from the `canDelete` rule each collection must pass (every collection writes its own, see [Admin panel](admin-panel.md#roles));
- `versions: { drafts: true, maxPerDoc: 50 }`;
- `beforeValidate`: the collection's `beforeSlugCheck` hooks (what fills the slug), then `rejectSharedSlug(slug)`, then its `afterSlugCheck` hooks;
- `beforeChange`: `trackSlugMove`, `trackContentDate` for the collections with «Actualizado el», and the collection's revalidation hook; `afterChange`: the revalidation and `applySlugMove`; `afterDelete`: the revalidation; plus an optional `beforeOperation` and `beforeDelete`;
- the hidden `contentUpdatedAt` field appended for those collections, and the publish status the panel shows (`withPublishStatus`).

`importSnapshotField()` is the hidden `importSnapshot` JSON every imported collection adds: `importMarkerAccess`, `clearOnDuplicate`. Each collection keeps only its fields, labels, admin columns, delete rule, endpoints and its own hooks.

## Quest guides: editorial guides with drafts

`src/collections/QuestGuides.ts` defines `quest-guides`, Torre's quest guides. It is the first editorial collection: people write it in the panel, unlike `quests`, which only the refresh writes. In the panel it sits under the «Contenido» group, uses `title` as the title, shows `title`, «Logro» (`achievementPlace`, a `ui` column that stores nothing, see [Admin panel](admin-panel.md#list-columns)), `_status` and `updatedAt` as default columns and searches by title and slug.

The fields. `quest`, `title` and `slug` sit above three unnamed tabs: «Contenido» (`body`), «Resumen» (`summary`) and «SEO» (`seo`). Unnamed tabs only arrange the form; the data paths stay the same. The publish status line sits at the top of the sidebar:

| Field | Type | Notes |
|---|---|---|
| `questContext` | `ui` | Stores nothing: the card at the top (`QuestContext`) that says in which step and path of its achievement the guide's quest goes (see [Panel dashboard and editing aids](panel-editing-aids.md)) |
| `quest` | relationship to `quests` (single) | Optional; the one game quest the guide covers, labelled "Misión del juego". In the main area (not the sidebar), right under the context card and above the tabs, with the `QuestAutofill` component as its description and the «Buscar la misión» button (`QuestPickButton`) after its input. Locked once set (`lockedOnceSet('quest')`): only an admin changes it |
| `title` | text | Required, localized; validated by `validateGuideTitle` |
| `slug` | text | «Dirección en la web». Required, unique and indexed, not localized (the URL is the same in every language); validated by `validateGuideSlug`; in the sidebar with the full address shown live (`slugAdmin`) |
| `summary` | group | `prerequisites` (localized textarea), `needs` (group, below), the rewards (below), `startNpc` (localized text), `startX`, `startY` (numbers), and `zone` (localized text) and `level` (number), which override DofusDB's in the guide's subtitle, search and quest card when set |
| `body` | blocks | Rich text, image, video, callout, fight, table and step blocks; see [Guide body blocks](blocks.md) |
| `seo` | group | `metaTitle` (localized text) and `metaDescription` (localized textarea, at most 160 characters) |
| `originalUrl` | text | The guide's Squarespace URL, set by the retired Squarespace import; read-only and hidden when empty; validated by `validateOptionalUrl`, the same validator `media` uses; in the sidebar. Only an admin can change it and only a panel account can read it (`importMarkerAccess`), so the public API never shows it to a visitor. A duplicate drops it (`clearOnDuplicate`) |
| `changeNote` | textarea, optional | «Qué cambió», localized, at most 200 characters, in the sidebar. Members who saved the guide see it next to the notice that the guide changed (see [Saved guides and offline copies](../members/saved-guides-and-offline.md)). The `trackContentDate` hook clears it on the next content update that leaves it untouched (`changeNoteOnSave` in `src/lib/content-date/rule.ts`), so an old note never describes a newer change. A duplicate drops it |
| `background` | upload to `media`, optional | «Fondo de la página», in the sidebar (`pageBackgroundField` in `src/collections/zone-background-field.ts`, shared with achievement pages). It replaces the zone background of the guide's subarea |
| `importSnapshot` | json, hidden | What the retired `pnpm import:guides` last wrote, field by field; nothing writes it now. Only an admin can change it and only a panel account can read it (`importMarkerAccess`). A duplicate drops it |
| `contentUpdatedAt` | date, hidden | When a panel user last published a content change (`contentDateField` and the `trackContentDate` hook in `src/collections/content-date.ts`); the page's «Actualizado el» date and the JSON-LD `dateModified`. Scripts and imports never move it, and a duplicate starts without it. Achievement pages, Dofus guides, checklists and standalone pages carry the same field; see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md) |

### The summary and its needs list

The `summary` group is the guide's own copy of the quest summary: prerequisites, what you need, rewards and start point. "Necesitarás" (`summary.needs`) is a group of two fields:

| Field | Type | Notes |
|---|---|---|
| `needs.items` | array of `{ item, quantity }` | `item` is a required relationship to the searchable `items` catalog; `quantity` a required number, at least 1, default 1. Labelled "Objetos" |
| `needs.notes` | textarea, localized | What the item list cannot hold, such as "1 x Combate (solo)". Never filled automatically |
| `needs.dungeons` | array of `{ note, dungeon }` | «Mazmorras de las notas»: Torre picks the dungeon a dungeon note means when the name alone does not match one. `note` must be a dungeon note of `needs.notes`, with or without its quantity (`validatePickedDungeonNote`); `dungeon` is a required relationship to `dungeons`. `withoutDeletedDungeons` drops rows whose dungeon was deleted. The pick wins over the match by name in «Necesitarás en total» |

The item list is not localized: an item relationship is the same in every language. The textual summary fields are.

The rewards sit in a collapsible «Recompensas» inside the summary: `rewardExperience`, `rewardExperienceMin` and `rewardKamas` (numbers, at least 0), `rewardItems` (array of `{ item, quantity }`), `rewardLevels` («Por nivel», tiers of `{ levelMin, levelMax, experience, kamas, items }` for event quests), `rewardNotes` («Otras recompensas», localized text for what is not XP, kamas or an item) and `rewards` («Recompensas en texto», the Squarespace text as it was). What Torre writes wins over DofusDB in the guide header; the text shows only when nothing above it is filled. See [Quest guide rewards](../data/guide-rewards.md).

Each fillable summary field (`prerequisites`, `rewards`, `startNpc`, `startX`, `startY`), the reward numbers, `rewardItems`, `rewardLevels` and the `needs.items` array get a `SummaryNote` description component with the field name as `clientProps.summaryField`; the fillable text fields also get a placeholder. The note compares the field's value with what DofusDB gives, so Torre sees whether it came from DofusDB or was changed.

### Filled from the linked quest

The collection's `beforeValidate` hook is `fillFromQuest` (`src/collections/quest-guide-autofill.ts`). When the guide has a linked quest, it loads it at `depth: 1` and fills **empty** fields from it. `title` (the quest name) and `slug` (the slugified name, with `-2`, `-3`… when it is taken anywhere in the root slug space: another guide, an achievement page, a metalogro, a Dofus guide, a checklist or a standalone page, drafts included, or a reserved route) fill whenever they are empty, because they are required. `seo.metaTitle`, `seo.metaDescription` and the summary fields, including an empty `needs.items` list and the rewards, fill only when the guide is created or its quest changes (`fillsFromDofusDb`), so a field Torre empties later stays empty; the «Rellenar desde DofusDB» button fills it on request. A field that already has a value is never overwritten, which is why guides imported from Squarespace keep their slug. On an update `data` may hold only the changed fields, so the hook reads the rest from the saved document. The rules, formats and notes are in [Writing a quest guide](guide-authoring.md).

The title and slug validators follow from that. `validateGuideTitle` accepts an empty title when the guide has a quest, and `validateGuideSlug` accepts an empty slug in the same case and otherwise defers to `validateSlug`. With neither a title nor a quest, the title validator returns the Spanish message "Escribe un título o elige una misión de DofusDB para sacarlo de ella." Payload skips field validation when saving a draft, so the hook also throws a `ValidationError` with that message on the `title` path when the title is still empty after the fill; a draft without title and quest is rejected too.

### Left by the Squarespace import

Torre's guides came from his Squarespace site through `pnpm import:guides`, removed with the other one-off importers in commit `95a95917c`. What it left stays in the data: `originalUrl` holds the Squarespace address of a migrated guide (and of its migrated images), and `importSnapshot` what the import last wrote. Nothing writes either field now; they keep their meaning for the delete rule below, which lets an editor delete only a guide without a Squarespace URL.

`validateSlug` accepts only plain ASCII: lowercase letters and digits in runs joined by single hyphens, with no hyphen at either end (`aprendizaje-escudero`, `dofus-ocre-2`). Accents, `ñ`, capitals, spaces, doubled or edge hyphens and empty values return a Spanish error, so a guide's URL never needs percent-encoding. It also rejects the reserved slugs in `src/lib/guides/slug.ts` (`admin`, `api`, `sistema`, `vista-previa`, `metalogros`, `guias-dofus`, `checklists`, `buscar`, the member pages `entrar`, `cuenta`, `premium` and `compacto`, `guardadas`, `sin-conexion`, `planificador`, `grupo`, `og`, `slug-conocido`): those top-level routes win over `/[slug]`, so a guide with one of them would never be reachable. Each new top-level route is added to that list.

Guides share `/<slug>` with achievement pages, metalogros, Dofus guides, checklists and standalone pages. After `fillFromQuest`, a second `beforeValidate` hook, `rejectSharedSlug('quest-guides')` (`src/collections/root-slug.ts`), rejects a slug one of those collections already uses, stored or in its latest draft. When a published guide changes its slug, `trackSlugMove` (`beforeChange`) and `applySlugMove` (`afterChange`) add a redirect from the old address (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)). See [Achievement data model](../achievements/achievement-data.md#one-slug-space-at-the-root).

### Drafts and versions

`versions: { drafts: true, maxPerDoc: 50 }` gives each guide a `_status` of `draft` or `published` (new documents start as drafts) and keeps up to 50 saved versions per guide. Payload stores versions in a parallel set of `_quest_guides_v*` tables. Publishing is an update that sets `_status: 'published'`; the integration test creates a draft, publishes it, and finds a published entry in `findVersions`.

### Preview and revalidation

The admin config spreads `pagePreview` (`src/lib/admin/live-preview.ts`), shared by the editorial collections that have their own page (quest guides, achievement pages, Dofus guides, checklists and standalone pages): `livePreview` with three breakpoints (390 × 844 «Móvil», 1024 × 768 «Tableta» and 1440 × 900 «Escritorio») and `preview`, both through `guidePreviewUrl`, which points at `/vista-previa?slug=…` so editors see the public page with the current draft. The origin comes from `panelPreviewOrigin` (`src/lib/site/panel-host.ts`): the panel's own origin when `PANEL_URL` is set, because `/vista-previa` needs the panel session (see [Panel host](../operations/panel-host.md)), otherwise `previewOrigin` as before. `questGuidesRevalidation` (`publicRevalidation` in `src/collections/revalidate-guides.ts`) runs in `beforeChange`, `afterChange` and `afterDelete` and expires only what a visitor would see differently: nothing for a draft save, the guide's own page and the sitemap when only fields its own page shows changed, and for anything else (publishing, unpublishing, a new title) also the pages that show the guide (the previous guide's «Siguiente misión», the guides of quests that require it, the achievement pages that list its quest or link it, and the alignment achievement pages whose city paths name the guide) plus the data of every Dofus guide and checklist. See [Cache revalidation on publish](../architecture/cache-revalidation.md) and [Public quest guide page](../frontend/guide-page.md).

### Access

The access comes from `publishedCollection` and the shared functions in `src/collections/editorial-access.ts`, which metalogros use too. It splits by whether there is a Payload session:

- `read` returns `true` for a signed-in panel user, who sees drafts too, and the query `{ _status: { equals: 'published' } }` for anyone else, so anonymous reads only ever see published guides.
- `create` and `update` require a signed-in panel user.
- `delete` is the `canDelete` the guide passes, `adminOrNotImported('originalUrl')`: an admin deletes any guide, an editor only a guide without a Squarespace URL (one made by hand). A `beforeDelete` hook also refuses to delete a guide that a Dofus guide or a metalogro still lists.

Payload sessions belong only to panel accounts (`users`); site members will use Better Auth, so a member never counts as a panel user here.

`tests/unit/quest-guides-collection.test.ts` pins the slug, admin settings, versions, the hook, every field's shape (`quest` first, single and in the main area, the needs group, the note components), `validateGuideTitle`, `validateGuideSlug`, `validateSlug` and the access functions. `tests/integration/quest-guides-access.test.ts` checks access at runtime: an anonymous request lists and reads the published guide but gets `NotFound` for the draft, and gets `Forbidden` on create, update and delete with the data unchanged; a panel user reads both, creates a draft, publishes it and gets a version; and a guide with its quest, summary, the basic block types, SEO and `originalUrl` saves and reads back anonymously at `depth: 1`. `tests/integration/quest-guides-autofill.test.ts` checks the fill on save (see [Writing a quest guide](guide-authoring.md#tests)).

## Dofus guides: editorial guides with drafts

`dofus-guides` (`src/collections/DofusGuides.ts`) holds one guide per Dofus, rendered at `/<slug>` and listed on `/guias-dofus`. It follows the same editorial rules as quest guides: drafts with up to 50 versions, `readPublishedOrAll` read access, create and update for panel users, delete through `adminOrNotImported('importSnapshot')` and the delete guard (a checklist may point at it), live preview through `/vista-previa`, `rejectSharedSlug('dofus-guides')` in `beforeValidate`, the slug move hooks that redirect an old address, and the `dofusGuidesRevalidation` hooks: a change only its own page shows expires that page and the sitemap, and any other published change expires the data of every Dofus guide and checklist (a checklist takes its egg and color from its Dofus guide), plus the Dofus guide lists every page's menu reads when a list field changed (see [Cache revalidation on publish](../architecture/cache-revalidation.md)). Its fields (the Dofus item, order, state, level, tag, color, Necesitarás groups, the parts with achievements and quests, the step-by-step body, video and checklist) are described in [Dofus guide data model](../dofus-guides/dofus-guide-data.md).

The `dofus-guides-index` global (`src/globals/DofusGuidesIndex.ts`) has one localized rich-text `intro`, readable by anyone and editable by panel users; saving it expires the Dofus guide lists and data (`revalidateDofusGuides`).

## Checklists: editorial routes with drafts

`checklists` (`src/collections/Checklists.ts`) holds Torre's step-by-step checklist for each Dofus, rendered at `/<slug>` and listed on `/checklists`. It shares the editorial read rules, drafts with up to 50 versions and live preview; delete uses `adminOrNotImported('importSnapshot')`, and the collection cannot be duplicated because a copy would share its step identifiers. It mounts two endpoints, `GET /api/checklists/poster-progress` for the progress shown on the index windows and `GET /api/checklists/guide-needs` for the panel's «Lo que piden las guías» (see [Step needs from quest guides](../checklists/needs-from-guides.md)); a checklist's steps and Objetos load through the site's own routes (see [Checklist page](../checklists/checklist-page.md)). A checklist is either a steps or a souls checklist (`kind`). Its steps, validation rules and import are in [Checklist data and import](../checklists/checklist-data.md).

## Standalone pages

`pages` (`src/collections/Pages.ts`) holds Torre's loose pages (emotes, how to reach a place, the legal texts) at `/<slug>`. It follows the editorial rules: drafts with up to 50 versions, `readPublishedOrAll`, create and update for panel users, delete through `adminOrNotImported('importSnapshot')`, live preview, `rejectSharedSlug('pages')`, the slug move hooks, a delete guard (a page that other pages sit inside cannot be deleted, not even by an admin, unless they are all deleted together in one bulk operation: `planPagesDelete` and `refuseReferencedDelete('pages')`, see [Admin panel](admin-panel.md)) and the `pagesRevalidation` hooks, which expire the page at the old and new slug (or only its own page for an own-only change), the sitemap, and the page lists when a list field changed. Its fields are a title, slug, `state` with a `legacyHref`, an optional `parent` page, the same body blocks as quest guides, SEO, a hidden `importSnapshot` and the hidden `contentUpdatedAt`. The form starts with the `DocContext` card and arranges the fields with `pageEditorTabs` (`src/lib/site-pages/editor.ts`) into three unnamed tabs: «Contenido» (title and body), «Dónde va» (`parent` and the `WherePreview` of where the page shows, with `legacyHref` folded in «Datos técnicos: enlace antiguo») and «En Google» (`seo` and the `SearchPreview` of the search result). The slug and the state stay in the sidebar. See [Standalone pages](../pages/standalone-pages.md).

## Class and dungeon pages

`class-pages` (`src/collections/ClassPages.ts`) and `dungeon-pages` (`src/collections/DungeonPages.ts`) hold Torre's class and dungeon pages. Both come from `sectionPageCollection` in `src/collections/section-pages.ts`, itself built on `publishedCollection`, so they share the editorial rules of `pages`: drafts with up to 50 versions, `readPublishedOrAll`, create and update for panel users, delete through `adminOrNotImported('importSnapshot')`, `rejectSharedSlug`, the slug move hooks, and the `sectionPagesRevalidation` hooks, which expire the `section-pages` menu tag only when a published page changes (a draft save expires nothing). Their fields are a title, slug, `state` with a `legacyHref`, «Sale en el menú» (`inMenu`) and «Nombre en el menú» (`menuName`), the quest guide body blocks, SEO and a hidden `importSnapshot`. Class pages add PVM and PVP build rows (an image and an optional link each) in a «Builds» tab placed before the others; dungeon pages add an optional link to the DofusDB dungeon in the sidebar. The form uses the same `DocContext` card and `pageEditorTabs` as `pages`, with «Sale en el menú» and «Nombre en el menú» in the «Dónde va» tab and a `WherePreview` that shows the menu. Neither has a public page yet, so `state` refuses «Publicada» and they have no live preview. See [Class and dungeon pages](../pages/class-and-dungeon-pages.md).

## Almanax days

`almanax-days` (`src/collections/AlmanaxDays.ts`, «Días del Almanax», in «Datos del juego») holds the Almanax about a year ahead, one document per day: a required unique indexed `date` (`YYYY-MM-DD`, the day starting at midnight in Paris), a localized `bonusType` and `bonus` text, the offering `item` (a relationship to `items`, empty if that item was deleted by hand), its `quantity`, the `kamas` the offering gives and `refreshedAt`. The list is sorted by date and shows date, bonus, item and quantity. It uses `gameDataAccess`: anyone reads it, nobody creates, updates or deletes through the API or the panel. The migration `20261229_013004_almanax_days` creates `almanax_days` and `almanax_days_locales`, and deleting an item sets the day's item to null.

The game data refresh reads the release's `MAPPED_ALMANAX` file and writes the days with `refreshAlmanax` (`src/lib/dofusdb/refresh-almanax.ts`) after the items: it upserts each day by `date` only when something changed, links the offering to the stored item by `dofusId`, skips and counts a day whose item is missing, and never deletes past days. The page that reads them is in [Almanax](../pages/almanax.md).

## Game data refreshes

`game-data-refreshes` (`src/collections/GameDataRefreshes.ts`, «Refrescos de datos») is the log of every game data refresh: `startedAt`, `finishedAt`, `status`, `trigger` (who started it), `requestedBy`, a text `report`, an `error` and a hidden JSON `summary`, all read-only. Panel accounts read it; nobody creates, updates or deletes it through the API, because only the refresh writes its rows. A running row also works as the lock that stops two refreshes at once. See [DofusDB game data refresh](../data/dofusdb-refresh.md).

## Redirects

`redirects` (`src/collections/Redirects.ts`, «Redirecciones», in «Ajustes») holds old addresses that lead to new ones: a unique `from`, a `to` and a read-only `auto` flag for the rows the site created itself when a published page changed its slug. Anyone reads it, because the page reads it as a visitor; panel accounts create, update and delete rows. A `beforeValidate` hook validates each row and an `afterChange` hook collapses chains. See [Redirects, sitemap and robots](../operations/redirects-and-seo.md).

## Localization in the schema

Spanish is the only locale. Translatable fields carry `localized: true` so adding a second language later becomes a translation job rather than a schema rewrite. In Postgres, localized fields live in a sibling `<collection>_locales` table keyed by `_locale`; the initial migration creates `media_locales` with `alt` and `credits`, and a `_locales` enum containing only `es`. The quests migration adds `quests_locales` (`name`) and `quests_start_positions_locales` (`npc_name`); the DofusDB items migration adds `items_locales` and `monsters_locales` (`name`). The quest guides migration adds `quest_guides_locales` (title, the localized summary fields and SEO) plus a `_locales` table for each block type; the step block and quest NPC migrations add `quest_guides_blocks_step_locales` (dropped again when the step title was removed), `quests` zone and achievement name columns and `npcs_locales`; the needs list migration renames its `summary_needs` column to `summary_needs_notes`. The achievement migrations add the localized names of achievements, categories, achievement pages and metalogros and their rich text.

## Adding or changing a collection

1. Add or edit the file in `src/collections/` and register it in `src/payload.config.ts`. A collection Torre publishes at `/<slug>` starts from `publishedCollection` and passes its own `canDelete`.
2. Write the access test first (integration, through the local API with `overrideAccess: false`).
3. Run `pnpm migrate:create <name>` and `pnpm generate:types`; commit both. CI fails when `src/payload-types.ts` is stale.

See [Database and migrations](../data/database.md) and [Test suites](../testing/test-suites.md).

## Related pages

- [Writing a quest guide](guide-authoring.md)
- [Guide body blocks](blocks.md)
- [Achievement data model](../achievements/achievement-data.md)
- [Game data refresh](../data/dofusdb-refresh.md)
- [Almanax](../pages/almanax.md)
- [Database and migrations](../data/database.md)
- [Test suites](../testing/test-suites.md)
