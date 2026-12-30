---
type: workflow
title: Game data refresh
description: How pnpm data:refresh, the weekly Railway task and the panel's «Traer ahora» refresh every game data collection from the newest complete dofusdude release of the game files in one logged, single-at-a-time run, how the release client retries, how quests, needs, prerequisites, level-200 rewards and level tiers are derived, why a run that would lose stored rows writes nothing, why a rerun changes nothing, how icons come from the same release, and how to run it without touching production by accident.
tags: [dofusdude, dofusdb, game-data, quests, items, monsters, rewards, payload, scripts, concurrency, retries]
sources:
  - id: openwiki-source-5f5b95b3d6a215fa02ceb945
    resource: repo://.env.example
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-2615540ec7553288b52f775d
    resource: repo://docs/legacy/infra.md
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
  - id: openwiki-source-89f6dc54ef4a053fd767b1cd
    resource: repo://scripts/build-world-tiles.ts
  - id: openwiki-source-45791451d3d644d21622b3eb
    resource: repo://scripts/dofusdb-art.ts
  - id: openwiki-source-b086b6b1802f507b0e5a4c8f
    resource: repo://scripts/dungeon-notes.ts
  - id: openwiki-source-33ad486717598ac43a299bf8
    resource: repo://scripts/old-game-images.ts
  - id: openwiki-source-fca54d456ab0ce8df7083ec2
    resource: repo://scripts/payload-script.ts
  - id: openwiki-source-79bd1fcbc3a1d0c1d9f5aa2d
    resource: repo://scripts/refresh-game-data-task.ts
  - id: openwiki-source-13a4a70459b559cdd8e4d8fd
    resource: repo://scripts/refresh-game-data.ts
  - id: openwiki-source-8092c7bdb3b37e9aac9fb6ad
    resource: repo://scripts/stale-pages-notice.ts
  - id: openwiki-source-f6a77b87c2cce3530ab6695f
    resource: repo://src/collections/quest-guide-autofill.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-4563c6781f32461806ff9616
    resource: repo://src/collections/SubAreas.ts
  - id: openwiki-source-c59753480751a9469ce8e192
    resource: repo://src/collections/torre-correction.ts
  - id: openwiki-source-34975589d0e682c3e93c6920
    resource: repo://src/endpoints/game-data-refresh.ts
  - id: openwiki-source-8db870ce022f19bcd8eefdc9
    resource: repo://src/lib/achievements/dungeon-report-lines.ts
  - id: openwiki-source-d44cdac9cd2322900519745e
    resource: repo://src/lib/achievements/dungeon-report.ts
  - id: openwiki-source-cccb36aaa2b11479c43f1674
    resource: repo://src/lib/achievements/ensure-pages.ts
  - id: openwiki-source-e73131df56ebe53f18c77bc5
    resource: repo://src/lib/achievements/queries.ts
  - id: openwiki-source-6fb0b5f4df5054d4e6c27dc0
    resource: repo://src/lib/concurrency.ts
  - id: openwiki-source-2ad419cae2f45e97a3ca23d7
    resource: repo://src/lib/db/database-url.ts
  - id: openwiki-source-c6bca9214a4cf51a8c746bfa
    resource: repo://src/lib/dofusdb/checklist-icons.ts
  - id: openwiki-source-50dfb7dff241d2a5f45927cb
    resource: repo://src/lib/dofusdb/criterion.ts
  - id: openwiki-source-35adf9ddd0461732aa114ae7
    resource: repo://src/lib/dofusdb/game-images.ts
  - id: openwiki-source-849ba98bed9aabb2bf862269
    resource: repo://src/lib/dofusdb/map-achievement.ts
  - id: openwiki-source-1addf1a05f8d53fe7dea95d6
    resource: repo://src/lib/dofusdb/map-items-monsters.ts
  - id: openwiki-source-593d2c966d67e453d0429c23
    resource: repo://src/lib/dofusdb/map-quest.ts
  - id: openwiki-source-ed9a92056975b16479786c60
    resource: repo://src/lib/dofusdb/npc-render.ts
  - id: openwiki-source-f560034e1dcf5e1ba4cf9e19
    resource: repo://src/lib/dofusdb/old-game-images.ts
  - id: openwiki-source-be0176b7862d0ea0cc7e2df7
    resource: repo://src/lib/dofusdb/quest-needs.ts
  - id: openwiki-source-018693ba041711bee3e7aaeb
    resource: repo://src/lib/dofusdb/quest-rewards.ts
  - id: openwiki-source-5d281f2654e7ef8ea1c9efa7
    resource: repo://src/lib/dofusdb/quest-stages.ts
  - id: openwiki-source-cabbbdb69c4af80c58320870
    resource: repo://src/lib/dofusdb/refresh-achievements.ts
  - id: openwiki-source-cd68f47997acfc55a73997fc
    resource: repo://src/lib/dofusdb/refresh-almanax.ts
  - id: openwiki-source-09d6fe64c97ce6ea0a1d16e8
    resource: repo://src/lib/dofusdb/refresh-game-data.ts
  - id: openwiki-source-021869cfa5f88cdea6c24dce
    resource: repo://src/lib/dofusdb/refresh-npcs.ts
  - id: openwiki-source-4ce5bfd40fc86e2e8680d71f
    resource: repo://src/lib/dofusdb/refresh-quests.ts
  - id: openwiki-source-d11abb61b5a8238b73d35352
    resource: repo://src/lib/dofusdb/refresh-subareas.ts
  - id: openwiki-source-0b0988abb0cdae8b8358cdf9
    resource: repo://src/lib/dofusdude/almanax.ts
  - id: openwiki-source-6db3ccd18a59285a1de3186c
    resource: repo://src/lib/dofusdude/fetch-quest-data.ts
  - id: openwiki-source-1af21b3bd4036376988e7d7a
    resource: repo://src/lib/dofusdude/game-rows.ts
  - id: openwiki-source-9f2945b34f3ea18750b440ea
    resource: repo://src/lib/dofusdude/images.ts
  - id: openwiki-source-ccfbd09a2b2824e0a62cd97f
    resource: repo://src/lib/dofusdude/monster-flags.ts
  - id: openwiki-source-da5a3435336e883d38fef416
    resource: repo://src/lib/dofusdude/quest-need.ts
  - id: openwiki-source-afd568aad5a36487f9e5fdbc
    resource: repo://src/lib/dofusdude/release.ts
  - id: openwiki-source-d9d18cd38a41b4aa7eba11eb
    resource: repo://src/lib/game-data/lost-rows.ts
  - id: openwiki-source-163038e86b54f8d7813a51eb
    resource: repo://src/lib/game-data/refresh-run-values.ts
  - id: openwiki-source-cd29d8198da688bc7a189c53
    resource: repo://src/lib/game-data/refresh-runs.ts
  - id: openwiki-source-d5cdfb9f4d8e25639ff82c78
    resource: repo://src/lib/guides/format.ts
  - id: openwiki-source-78db5ac3e6e2f889c846f969
    resource: repo://src/lib/guides/need-notes.ts
  - id: openwiki-source-89155127340f422ef94e950a
    resource: repo://src/lib/guides/summary.ts
  - id: openwiki-source-a0ebbbd32a31e062a5f73c71
    resource: repo://src/lib/monitoring/script-errors.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-f771f456156fbf6bde7862c2
    resource: repo://tests/fixtures/dofusdb/quests.json
  - id: openwiki-source-6e7179b9a85bcdbee371aa04
    resource: repo://tests/integration/game-data-refresh-runs.test.ts
  - id: openwiki-source-99afafbb003674aa11d4d977
    resource: repo://tests/integration/old-game-images.test.ts
  - id: openwiki-source-a1ceebf6ddd8d9e71ec23176
    resource: repo://tests/integration/refresh-achievements.test.ts
  - id: openwiki-source-b0c6329e4b7762dbb849dcce
    resource: repo://tests/integration/refresh-almanax.test.ts
  - id: openwiki-source-683747cab748221f70d87b6a
    resource: repo://tests/integration/refresh-checklist-icons.test.ts
  - id: openwiki-source-6cef77982b159f9bf926dfcc
    resource: repo://tests/integration/refresh-game-data.test.ts
  - id: openwiki-source-1d413a1c9f24b6810283a923
    resource: repo://tests/integration/refresh-game-images.test.ts
  - id: openwiki-source-b851e65e44a5d48a33bfb854
    resource: repo://tests/integration/refresh-npcs.test.ts
  - id: openwiki-source-cbffdb2343060c99a7477cfa
    resource: repo://tests/integration/refresh-quests.test.ts
  - id: openwiki-source-5bc1bf3e63433094c2d46303
    resource: repo://tests/integration/zone-background.test.ts
  - id: openwiki-source-3fc2c02c456e1e51768c4446
    resource: repo://tests/unit/concurrency.test.ts
  - id: openwiki-source-5abe1ccdc91bc1443cbb73d2
    resource: repo://tests/unit/dofusdb-criterion.test.ts
  - id: openwiki-source-1a4d893bc4ddfe68ab2aff11
    resource: repo://tests/unit/dofusdb-map-quest.test.ts
  - id: openwiki-source-5168230ef1521672cbb49873
    resource: repo://tests/unit/dofusdb-quest-needs.test.ts
  - id: openwiki-source-3da4b4a0b727301694dfca60
    resource: repo://tests/unit/dofusdb-quest-rewards.test.ts
  - id: openwiki-source-e73350ef868f2379d51909ed
    resource: repo://tests/unit/dofusdb-write-concurrency.test.ts
  - id: openwiki-source-d92ab80276f61b9cc7256505
    resource: repo://tests/unit/dofusdude-almanax.test.ts
  - id: openwiki-source-44d0dc3d1e7e424e92b0e8a7
    resource: repo://tests/unit/dofusdude-fetch-quest-data.test.ts
  - id: openwiki-source-f03563f36bbb030d80e3b7f1
    resource: repo://tests/unit/dofusdude-game-rows.test.ts
  - id: openwiki-source-00e28b0c59cd1eb5b47d9ed7
    resource: repo://tests/unit/dofusdude-images.test.ts
  - id: openwiki-source-e2bea8dd8eb7fd37d785f910
    resource: repo://tests/unit/dofusdude-quest-need.test.ts
  - id: openwiki-source-f77cb11a8832f15f71885c51
    resource: repo://tests/unit/dofusdude-release.test.ts
  - id: openwiki-source-a0ad549c009cc357e9978812
    resource: repo://tests/unit/game-data-lost-rows.test.ts
  - id: openwiki-source-b0c03f191207160d51c403df
    resource: repo://tests/unit/game-data-revalidate.test.ts
  - id: openwiki-source-90a6758868d3dc51a18e2373
    resource: repo://tests/unit/refresh-game-data-summary.test.ts
  - id: openwiki-source-88f72b375a7085219ea4b361
    resource: repo://tests/unit/refresh-row-failures.test.ts
  - id: openwiki-source-5db8a19b61baf85b34ca8da2
    resource: repo://tests/unit/stale-pages-notice.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Game data refresh

Game data in ta-web (quests, items, monsters, dungeons, quest-giver NPCs, sub-areas, achievements, achievement categories and the Almanax days today; the rest later) comes from the game's own data files, which [dofusdude](https://github.com/dofusdude/dofus3-main/releases) publishes for every Dofus version, and is refreshed by one job, `refreshGameData` (`src/lib/dofusdb/refresh-game-data.ts`). Torre picks it from guides through relationship fields (AGENTS.md). Until 2026-12 the job read the public DofusDB API; the code still lives under `src/lib/dofusdb/` and the stored fields are still called the DofusDB fields, but only the download changed: the new source is read into the same row shapes (`src/lib/dofusdude/`). The refresh is the only writer of the DofusDB fields of the `quests`, `items`, `monsters`, `dungeons`, `npcs`, `subareas`, `achievements` and `achievement-categories` collections, and of the whole `almanax-days` collection, described in [Collections and access](../cms/collections.md#quests-dofusdb-game-data) and [Achievement data model](../achievements/achievement-data.md). In the panel those fields are read-only; on six of the collections Torre can edit only a «Corrección de Torre» group on top, which the refresh never writes because it writes without a user (see [Torre corrections to DofusDB data](torre-corrections.md)). The refresh also creates the metalogros and achievement pages that are missing, and never changes existing ones.

Nothing loads game data from outside at runtime. The refresh copies the data into our Postgres; the site reads only that copy. The art the site shows is imported into `media` once by the refresh and served from there: NPC renders, achievement icons, and the icons of the items and the images of the monsters that some page shows. Each file has a `gameAsset` key, so reruns never upload one twice.

Three things start a refresh, and all of them go through `startGameDataRefresh` (`src/lib/game-data/refresh-runs.ts`), which logs the run in «Refrescos de datos» and lets only one run at a time:

| Trigger | How | Where it runs |
|---|---|---|
| `script` | `pnpm data:refresh` by hand (`pnpm data:quests` is an alias) | wherever the command runs |
| `schedule` | the weekly Railway cron task (Wednesdays at 05:00 UTC, midnight in Colombia, no automatic retry), `pnpm data:refresh --schedule` (see [Deployment](../operations/deployment.md)) | its own `game-data` container, only in production |
| `panel` | «Traer ahora» above the «Refrescos de datos» list, admins only (`POST /api/game-data/refresh`) | the web server process |

## Pipeline

```
pnpm data:refresh [--schedule]        POST /api/game-data/refresh (admin)
  └─ scripts/refresh-game-data.ts     └─ src/endpoints/game-data-refresh.ts
     (refresh-game-data-task.ts)
       DOFUSDB_WRITE_CONCURRENCY,
       triggerFromArgs, exit code
          └──────────── startGameDataRefresh ────────────┘   src/lib/game-data/refresh-runs.ts
                          row in game-data-refreshes (running, unique lock)
                          └─ refreshGameData(payload, { concurrency, log })
                                                       src/lib/dofusdb/refresh-game-data.ts
       ├─ fetchLatestGameData(createDofusdudeClient({ log }))
       │                                                 src/lib/dofusdude/fetch-quest-data.ts
       │    newest complete release → one JSON table at a time: quests with steps,
       │    objectives, rewards and needs; NPCs and maps quests name; every item,
       │    monster, dungeon, sub-area, area, achievement and achievement category;
       │    the Almanax days of MAPPED_ALMANAX (almanaxDays, src/lib/dofusdude/almanax.ts)
       ├─ checkLostRows(payload, data)                   src/lib/game-data/lost-rows.ts
       │    throws, before any write, if the release lacks much of what is stored
       ├─ refreshQuests(payload, data, write)            src/lib/dofusdb/refresh-quests.ts
       │    items, then monsters, then dungeons: create/update by dofusId
       │    mapQuest per quest (questRewards, questNeeds, questStages)
       │    pass 1: create/update quest fields; pass 2: link prerequisites
       │    (each step: mapWithConcurrency; each row: rowGuard)
       ├─ refreshSubAreas(payload, …)                    src/lib/dofusdb/refresh-subareas.ts
       ├─ refreshAchievements(payload, …)                src/lib/dofusdb/refresh-achievements.ts
       │    categories (all), then achievements under Misiones and Eventos
       │    (with their description and every objective name), icons → media
       ├─ refreshNpcs(payload, data.npcs)                src/lib/dofusdb/refresh-npcs.ts
       │    per NPC: renders (right, left) → media, then create/update by dofusId
       ├─ refreshAlmanax(payload, data.almanax, write)    src/lib/dofusdb/refresh-almanax.ts
       │    create/update each day by date, offering linked to the stored item
       ├─ ensureAchievementPages(payload)                src/lib/achievements/ensure-pages.ts
       │    missing metalogros and achievement pages, «En preparación»
       ├─ gameImageTargets → refreshGameImages           src/lib/dofusdb/game-images.ts
       │    item icons and monster images some page shows, every dungeon boss and
       │    every Almanax offering → media
       └─ refreshChecklistIcons                          src/lib/dofusdb/checklist-icons.ts
            checklist step icons still on a DofusDB file → the release's file
       → GameDataSummary: version, per-collection counts, images, new pages, missing
                          references, rows the release lacks
                          row closed as ok, partial or failed, with its report
  (script only) dungeonNoteReport → printed       src/lib/achievements/dungeon-report.ts
```

`src/lib/dofusdb/types.ts` types only the fields the pipeline reads from DofusDB rows (`RawQuest` with its `need` summary and `steps`, `RawQuestStep`, `RawQuestReward`, `RawQuestObjective`, `RawItem`, `RawMonster`, `RawNpc`, `RawMapPosition`, `RawSubArea`, `RawArea`, `RawAchievement`, `RawAchievementCategory`, and `LocalizedText` for the `{ es, fr, en, de, pt }` texts) and the `MappedQuest`, `MappedItem`, `MappedMonster`, `MappedAchievement` and `MappedAchievementCategory` shapes written to the collections. It also holds `QuestData`, the whole download with the release `version` (such as `3.8.4.9`), which both the old DofusDB fetch and the dofusdude reader produce, so the writers did not change with the source.

### Release client

`createDofusdudeClient` (`src/lib/dofusdude/release.ts`) downloads release assets of the GitHub repository `dofusdude/dofus3-main`: one JSON file per game table (`GAME_FILES`: the Spanish texts `es`, quests, quest steps, objectives and step rewards, recipes, map information, NPCs, items, item types, monsters, dungeons, sub-areas, areas, achievements with their objectives, rewards and categories, and `MAPPED_ALMANAX`, dofusdude's ready-made Almanax list) and three `.tar.gz` icon archives (128 px item and monster icons, achievement icons).

- **Which version**: `latestVersion()` reads the repository's `releases.atom` feed rather than the GitHub API, because without an account the API allows 60 requests an hour per IP and Railway's outgoing IP is shared. The feed lists the latest releases, newest first. For each, it checks with a `HEAD` request that every file in `GAME_FILES` is there and returns the first complete one; an incomplete release is logged and skipped (3.8.3.7 was published with 15 of its 127 assets). With none complete it throws «dofusdude no tiene ninguna versión completa entre las últimas».
- **Files**: `file(version, name)` returns the bytes of one table and throws «GitHub respondió 404: falta …» when it is missing. `images(version, kind, ids)` streams the kind's archive through `DecompressionStream` and the small tar reader in `tar-files.ts`, keeping only the requested IDs (files are named `<id>-128.png`), so one download gives every missing icon of a kind.
- **Retries**: network errors, HTTP 429 and any 5xx are retried up to 6 times, waiting 1, 2, 4 … 32 s (about a minute in all), with one Spanish log line per retry. A 404 is not retried and comes back as `null`; any other status throws at once. Each request has a 180 s timeout (the largest table, `monsters.json`, is about 70 MB) and each archive 600 s (the item icons are 168 MB).
- It sends a generic `User-Agent: ta-web/datos-del-juego`, and `fetch`, `sleep`, `retries` and `log` are injectable, so the tests never reach the network or wait for real (`tests/fixtures/dofusdude/client.ts` serves a trimmed real release).

`refreshGameData` creates the client with its run log, so `pnpm data:refresh` prints the version it took, each skipped release and each retry.

### Fetching

The game files are Unity tables: rows sit in `references.RefIds`, each with its class and data, and texts are in `es.json` by ID. `gameRows` (`src/lib/dofusdude/game-rows.ts`) walks the rows one at a time instead of parsing the whole file, because the item and monster tables pass 50 MB; it throws when a table has no rows, a row lacks a requested field, or the file is cut short, since saving half the data would overwrite good rows. `gameTexts` resolves a text ID to its Spanish text.

`fetchDofusdudeData(client, version)` (`src/lib/dofusdude/fetch-quest-data.ts`) reads the files one at a time and keeps only the fields the collections use (together they weigh about 200 MB). It builds each quest with its steps, objectives (`questObjective` writes the objective text the way DofusDB did, such as «Ve a ver a {npc,2351}») and step rewards, and its `need` summary with `questNeed` (see [The need summary](#the-need-summary)). It keeps only the NPCs quests name, in start positions and objectives (`objectiveNpcIds`: the NPC parameter of the objective's class and any `{npc,<id>}` marker in its text, without the 0 that means none), and the map information of the maps they use. It reads every map's `worldMap` once to give each sub-area its `worldId` (the world of its outdoor maps; `-1` marks an interior map and is skipped) and its `positions`, the distinct `posX`/`posY` of its outdoor maps. It takes **every** sub-area and area, because objectives fall in sub-areas that are no start map's (about 570), and every dungeon with its bosses and optimal level, because Torre's notes can name any dungeon. Every achievement comes with its objectives, rewards, description, points, level and order, and its `need.quests` built from the `Qf=<id>` terms of its objectives' criteria, since a quest's achievement can only be found by looking through the achievements' quest lists; every achievement category comes with its parent and order. `fetchLatestGameData(client)` asks for the newest complete version and returns `{ version, ...data }` in the `QuestData` shape.

A table where more than 2 % of the rows have no name (`MAX_NAMELESS_SHARE`) throws «<table>.json: N de M filas no tienen nombre»: in 2026-12 every row has one, so many missing names mean the texts no longer match and the refresh would rename items to «Objeto 123».

Items and monsters are different: the reader keeps the **whole item catalog** and the **whole monster catalog**, not only what quests name in rewards or needs, because Torre may name any item or monster in a guide, and fight blocks match monsters by name. Items are the `ItemData` and `WeaponData` rows of `items.json` (the other classes are their effects), each with its `level`, `typeId`, `iconId` and its type from `item_types.json` (`superTypeId` and Spanish name). Monsters keep their `gfxId`, sub-areas (sorted by ID), the level of each grade, and `isBoss` and `isMiniBoss` read from the bits of their flags (`BOSS_FLAG` and `ARCHMONSTER_FLAG` in `monster-flags.ts`, undocumented, checked against DofusDB on 2026-12-27), which the souls checklist needs. A full run brings about 2,000 quests, 5,000 monsters and 21,500 items (README).

Because items no longer come from quest references, a reward or need item that is missing from the catalog is still dropped and counted as a missing item when quests are written.

There is no index on the item name. Picking an item by name in the panel runs a case-insensitive `like` (`ilike` in Postgres) over the whole table; at about 21,500 rows that full scan took about 2.3 ms locally, so an index was not worth adding.

### Mapping a quest

`mapQuest(raw, lookups)` turns one DofusDB quest into the collection's fields; `indexLookups` builds the NPC, map, sub-area and area lookup maps by ID, plus a map from quest ID to its achievement.

- **Name**: Spanish, falling back to French (DofusDB's original language), and to `Misión <id>` when both are missing, because `name` is required.
- **Levels and category**: `levelMin`, `levelMax` and `categoryId` copied as is, `null` when absent.
- **Start positions**: one entry per DofusDB start position with `npcId`, the NPC's Spanish (or French) name, `mapId`, the map's `posX`/`posY` as `x`/`y`, and the map's `subAreaId` from DofusDB's map positions. A missing NPC or map leaves those values `null`; mapping never fails over a missing lookup. The start map's `subAreaId` is what gives a quest guide its zone background (see [Zone background](../frontend/zone-background.md)); an environment refreshed before it existed keeps `null` there until the next `pnpm data:refresh`, and the zone falls back to the first objective's subarea.
- **Zone**: the Spanish (or French) name of the area of the first start map whose sub-area and area are known, such as Astrub; `null` when none is.
- **Achievement**: the achievement whose `need.quests` lists the quest, with its DofusDB ID, Spanish name, a slug (the source's slug, or the name slugified without accents or signs when it has none, which is always the case with dofusdude), the quest's 1-based `position` in that list and the list's `total`. A quest in several achievements takes the one with the lowest ID, so the result does not depend on DofusDB's order. `null` when no achievement lists it.
- **`startCriterion`**: the raw DofusDB criterion string, stored unchanged (`null` when empty) so later derived data can reread it.
- **`repeats`**: `daily` for the game's `repeatType` 1 and `weekly` for 2; the Almanax offerings (3), quests that never repeat (0) and those that do not say (-1) get `null`. The guide header shows «Diaria» or «Semanal» from it. `storedFields` compares it, so a change in the game updates the quest.
- **`rewards` and `needs`**: computed by `questRewards` and `questNeeds`, described below. They carry DofusDB item and monster IDs; the refresh swaps them for Payload IDs when it writes.
- **`stages`**: computed by `questStages`, described below.

`mapItem` and `mapMonster` (`src/lib/dofusdb/map-items-monsters.ts`) do the same for the catalog rows: Spanish name with French fallback, then `Objeto <id>` or `Monstruo <id>`; an item's `level`, `typeId` and `iconId`, plus `superTypeId` read from `type.superTypeId` and `typeName`, the type's Spanish name such as «Piel» (`null` when no type comes); a monster's `gfxId` stored as `iconId`, plus its grade `levels`, `boss` (`isBoss`), `archmonster` (`isMiniBoss`) and its first `subAreaId`. `mapDungeon` names a dungeon the same way (`Mazmorra <id>` as fallback), keeps `optimalPlayerLevel` as `level`, and swaps its boss DofusDB IDs for Payload monster IDs, counting the bosses missing from `monsters`. The monster and dungeon fields feed the souls checklist (see [Souls checklist](../checklists/souls-checklist.md)).

### Stages and objectives

`questStages` (`src/lib/dofusdb/quest-stages.ts`) keeps each quest's stages with their objectives, in DofusDB's order. Each objective gets a `kind` from its DofusDB class, with the same classes as the old checklist: `free`, `npc` (go to an NPC), `bring` (items or souls to an NPC), `show` (show an item to an NPC, which shares the bring class with `typeId` 2), `fight`, `map` (discover a map or sub-area) and `craft`; an unknown class is `free`. It also keeps the NPC, monster or item the class names in its parameters, the quantity, the map with its coordinates, the `subAreaId`, and the raw Spanish text with markers such as `{npc,2646}` unresolved. A DofusDB value of 0 means none and is stored as `null`.

Checklist progress counts objectives by their position in this flattened order, so it must match the old checklist. `CHECKLIST_OBJECTIVE_ORDER` reorders the two stages where the old checklist did objectives in a different order (quests 1660 and 1661, from the Silvestre); if DofusDB changes such a stage, DofusDB's own order wins. A checklist «Detente aquí» validates its objective index against these stored stages (see [Checklist data and import](../checklists/checklist-data.md)).

### Prerequisite rule

A prerequisite here means a quest you must have **finished** before starting this one. `mapQuest` derives `prerequisiteDofusIds` from `startCriterion` alone. It reads the criterion with `requiredTerms` from `src/lib/dofusdb/criterion.ts`, a small shared parser that returns the conditions the criterion always requires, and keeps the `Qf=` ones:

- The criterion is split into tokens on `(`, `)`, `&` and `|`. Of the required terms, only tokens that are exactly `Qf=<id>` (quest finished) count.
- A level of the expression that contains a `|` is a set of alternatives: it contributes nothing, including what its nested groups would have given. So `(Qf=272|Qf=273|Qf=274)` yields no prerequisites, and a bare `Qf=879&Qa=878|Qf=877` yields none either.
- `Qf=` terms joined by `&`, at the top level or inside groups that are themselves joined by `&` and contain no `|`, all count. `PL>99&Qf=631&(PO=11195|PO=11197|DD>8,11198)&Sc=702` yields `[631]`.
- Other terms are ignored: `Qa=` (quest in progress), `Qf!` (quest not finished), `Qc=` and every non-quest condition.
- The result is deduplicated and never includes the quest itself. Unbalanced parentheses do not throw.

`requiredTerms` itself knows nothing about quests: it returns every term joined by `&` at the top level or inside `&`-only brackets, in order (`Ps=1&Pa=1&PL>29&Qf=55` gives all four), and nothing for a level that has a `|`. A missing or empty criterion gives an empty list. The quest guide summary uses the same parser for its minimum level, so a `PL>` among `|` alternatives gives no "Nivel mínimo" (see [Writing a quest guide](../cms/guide-authoring.md#the-summary)).

DofusDB's own `need.quests` field is not used, because it lists every quest the criterion mentions, whatever the condition: `Qf=` alternatives joined by `|`, `Qa=` (in progress) and `Qc=` terms alike. Reading it as "finish these first" would invent prerequisites. Two quests in the test fixtures show the difference:

| Quest | `startCriterion` | DofusDB `need.quests` | Prerequisites stored |
|---|---|---|---|
| 275 | `Ps=2&Pa=55&PL>129&(Qf=272\|Qf=273\|Qf=274)` | `[272, 273, 274]` | none: finishing any one of the three is enough, so none of them is required |
| 879 | `Qf=871&Qa=878` | `[871, 878]` | `[871]`: 878 only has to be in progress, not finished |

Requiring one of several alternatives cannot be expressed as a plain list of quests to finish, so those conditions stay in the raw `startCriterion` for later derived data.

### Rewards

`questRewards(raw)` (`src/lib/dofusdb/quest-rewards.ts`) computes what a quest gives a **level-200 character**. That is the convention dofusdb.fr displays and the one Torre's guides use, so the stored numbers match both. The formula is the Dofus client's (decompiled), the same one DofusDB and Ganymede use, and the results were checked digit for digit against dofusdb.fr.

Each quest step has one or more `rewards` entries. An entry with both `levelMin` and `levelMax` set (not `-1`) belongs to that level tier; one without is for every level. For a character of level `P`, `rewardsAt` takes the step's untiered entries plus the entry whose tier contains `P`; at level 200, when no tier contains 200, it takes the last tiered entry, the highest. For each entry, with `opt` the step's `optimalLevel`, `duration` its duration and the entry's ratios:

```
fixe(L)  = L × (100 + 2L)² / 20 × duration × experienceRatio

lower    = min(P, opt)
upper    = min(max(P, opt), lower × 1.5)
XP       = 0.3 × fixe(lower) + 0.7 × fixe(upper)

kamas    = (K² + 20 × K − 20) × kamasRatio × duration
           K = min(P, opt) when the entry's kamasScaleWithPlayerLevel is set, else opt
```

- The reward level above the optimum is capped at 1.5 times the lower level and not truncated, so at level 200 a step with optimum 25 counts level 37.5. At the optimum, XP is the fixed XP of that level.
- Kamas use the optimal level, as DofusDB shows them, unless the entry says they scale with the player's level.
- XP and kamas are floored **per step and entry** and then summed, as DofusDB does. Flooring only the total gives a different number: quest 241 (five steps) gives 5,679,336 XP, not 5,679,337.
- A step with no `rewards` entry adds nothing; a quest with no steps gets zeros and empty lists.

`questRewards` also computes `experienceMin`, the XP of a character at each step's optimal level (capped at 200), floored per step and summed. It is the start of the XP range the guide page shows ("9 800 a 16 380" for quest 1976); the level-200 `experience` is already the top of that range. For a step whose optimum is 200, both values match.

Worked example, quest 1977 (*El cazador cazado*): one step, optimum 25, duration 0.5, both ratios 1. `fixe(25) = 14,062.5` and `fixe(37.5) = 28,710.94`, so XP is `0.3 × 14,062.5 + 0.7 × 28,710.94 = 24,316.4`, floored to **24,316**; kamas are `(625 + 500 − 20) × 0.5 = 552.5`, floored to **552**. Torre's guide gives the same figures.

The same entries also give:

- **items**: `itemsReward` pairs `[itemId, quantity]`, summed by item across steps (the same item in two steps becomes one line);
- **emote, spell, title and job IDs**: `emotesReward`, `spellsReward`, `titlesReward` and `jobsReward`, deduplicated in order. They are stored as plain DofusDB IDs; there is no collection behind them yet.

#### Rewards by level

Event quests give different rewards at different levels. `levelRewards` builds `byLevel` for them: it cuts the level range at every tier boundary of every step (up to 200), keeps the segments some tier covers, computes each segment's totals at its highest level, and merges consecutive segments that give the same items and IDs and differ only in XP and kamas (DofusDB gives one tier per level in the Nawidad events). Each tier stores `levelMin`, `levelMax`, the XP and kamas of its highest level, and its items. A quest with fewer than two tiers gets an empty list. Torre's own figures per tier match (1,329,586 XP and 14,041 kamas at level 109 in *La crisis de fe*). Quest guides copy these tiers into their «Por nivel» rewards (see [Quest guide rewards](guide-rewards.md)).

### Needs

`questNeeds(raw)` (`src/lib/dofusdb/quest-needs.ts`) lists what a quest asks for: items, monsters, and whether you have to walk to new maps. It reads the quest's `need` summary, which `questNeed` builds from the game files (below), and the objectives of every step. What each objective's `parameter0…parameter4` mean depends on its `className`:

| Objective `className` | Feeds | Parameters read |
|---|---|---|
| `QuestObjectiveBringItemToNpcData` ("Entrégale a {npc}: N x {item}"; with `typeId` 2 it is "Enséñale", show an item) | `needs.items` | item in `parameter1`, quantity in `parameter2` (1 if missing) |
| `QuestObjectiveFightMonsterData`, `QuestObjectiveMultiFightMonsterData`, `QuestObjectiveFightMonstersOnMapData` | `needs.monsters` | monster in `parameter0`, quantity in `parameter1` (1 if missing) |
| `QuestObjectiveBringSoulToNpcData` (bring N souls of a monster to an NPC) | `needs.monsters` | NPC first: monster in `parameter1`, quantity in `parameter2` |
| `QuestObjectiveDiscoverMapData`, `QuestObjectiveDiscoverSubAreaData` | `needs.walksMaps = true` | none |
| `QuestObjectiveFreeFormData`, `QuestObjectiveGoToNpcData`, `QuestObjectiveCraftItemData` and any other class | nothing | ignored |

Monsters are summed by monster across all objectives and steps.

**Items take the larger quantity, not the sum.** `need.items` (with `need.quantities` in the same order) is the summary of the items a quest asks for, and it already includes the items you deliver. So `questNeeds` starts from `need.items` and, for each delivered item, keeps the larger of the two quantities instead of adding them. Quest 245 lists 2 × item 8993 in `need.items` and delivers 1 × 8993 in an objective: it needs 2, not 3. Deliveries of the same item in several objectives are summed among themselves first. A delivered item missing from `need.items` is appended.

**Showing is not spending.** A "show" objective (`showsItem`: the bring class with `typeId` 2) hands the item back. DofusDB added it to `need.items` as if it were spent, so `questNeeds` subtracts that generated part (`need.generated` of the objective) from `need.items`; the dofusdude objectives carry no `need.generated` and `questNeed` never counts shows, so nothing is subtracted now. Either way the item needs the larger of what is given and the largest single show, without summing them: an item shown and later given is the same item.

#### The need summary

DofusDB served each quest's `need.items` ready made; the game files do not have it, so `questNeed(steps, startCriterion, recipes, superTypeOf)` (`src/lib/dofusdude/quest-need.ts`) builds it:

- a "bring" objective adds its item and quantity;
- a "craft" objective adds the ingredients of the item's recipe (from `recipes.json`) times the quantity, skipping an ingredient the same quest also has you craft;
- a quest item (supertype 14) that is brought or shown and has a recipe adds its ingredients too, because it cannot be bought, unless an objective already crafts it;
- each `PO=<id>` term of the start criterion (holding an item to start) adds that item once, unless it is already listed or is one of the game's internal markers (supertype 26, «[!] Quête … objet …»).

The result is `{ items, quantities }`; shown items are left to `questNeeds`, as above.

#### What the refreshed data means for a guide

A quest guide copies its summary from the linked quest when the guide's fields are empty (see [Writing a quest guide](../cms/guide-authoring.md)). The prerequisites come from `prerequisites` and the `PL>` level that `startCriterion` always requires, the rewards from `rewards`, the start point from the first `startPositions` entry, and the guide's "Necesitarás" item list from `needs.items`. Quest items are left out of that list: they carry their own item types (`typeId` 129, 133 and 155 in the fixtures), all under supertype 14, and the game hands them out during the quest, so the guide filters them by `superTypeId === 14`. About 3,900 of the catalog's items are quest items. Needed monsters and `walksMaps` do not fit an item list and are not copied.

Torre's "Necesitarás" lines are partly editorial (which fights to expect, what to prepare), and that part goes to the guide's own `summary.needs.notes`, which the fill never touches. Because values are copied, a later refresh does not change existing guides; the note under each summary field shows when the guide and the game data differ.

### Rows the release lacks

The refresh only creates and updates, so a row that stops coming stays as it was. But when a release lacks much of what is stored, the data is half published or the IDs changed, and saving it would fill the collections with duplicate or empty rows. So before any write `checkLostRows(payload, data)` (`src/lib/game-data/lost-rows.ts`) counts, for quests, items, monsters, dungeons, sub-areas, achievement categories, achievements and NPCs, the stored rows whose `dofusId` the new data does not bring. It throws «Los datos nuevos no traen parte de lo guardado (…). No se guardó nada.» when one collection loses more than 2 % of its rows or more than 5, whichever is larger (Ankama removed 3 items and 1 NPC between 3.7 and 3.8). Rows that were already missing at the last refresh that ended (`summary.lost` of its run row) do not count again, so what Ankama retires does not pile up until every refresh stops. The counts go into the summary as `lost` for the next run.

### Writing: items and monsters first, then two passes over quests

`refreshQuests(payload, data, { now, log, concurrency })` is the only code that writes the DofusDB fields of quests, items, monsters and dungeons. It uses the local API with `overrideAccess: true` and no user, which the collections' `scopeCorrectionWrite` hook reads as a script: it writes DofusDB's fields and keeps the stored Torre correction.

Every row write goes through `rowGuard(label, log)`: a row that throws is counted as `failed`, the first five failures per collection are logged with their DofusDB ID and error, and the refresh goes on. More than `MAX_ROW_FAILURES` (20) failures in one collection stop the refresh, since that points at a real problem rather than one bad row.

1. **Items, then monsters, then dungeons.** `refreshCatalog` maps the rows, keeps one per DofusDB ID, loads the existing rows in one query, creates the missing ones and updates an existing one only when its stored fields differ under a deep comparison. It returns the counts and a map from DofusDB ID to Payload ID that also covers rows from earlier runs that the game data no longer has. This comes first because quest rewards and needs point at item and monster Payload IDs, and dungeons point at their boss monsters. Progress is logged every 2,000 rows (`Objetos guardados: <n> de <total>`), which matters for the item catalog of more than 20,000 rows.
2. It maps every quest, keeping one entry per DofusDB ID in case a quest repeats across pages, and loads all existing quests in one query. `linkRows` swaps each reward and need item or monster for its Payload ID; an ID with no stored row is dropped from the list and counted as a missing item or monster.
3. **Pass 1** walks the mapped quests by `dofusId`. A missing quest is created. An existing one is updated only when its stored fields (name, levels, category, criterion, start positions, zone, achievement, rewards, needs and stages) differ from the mapped ones under a deep comparison; otherwise it is left alone. Progress is logged every 250 quests.
4. **Pass 2** resolves each quest's prerequisite DofusDB IDs to Payload IDs, now that every quest exists. A prerequisite that is not in the collection is skipped and counted. The relationship is written only when the resolved list differs from the stored one; a quest unchanged in pass 1 then counts as updated.
5. It returns `{ created, updated, unchanged, failed }` for each of `quests`, `items`, `monsters` and `dungeons`, plus `missingPrerequisites`, `missingItems`, `missingMonsters` and `missingBosses`. Every write returns its own status and missing counts, and the totals are summed from those results afterwards, so no shared counter is updated by concurrent writes. The only shared counter left is the progress count behind the every-250 log line.

Consequences:

- **Idempotent**: a rerun with the same game data writes nothing and reports every quest, item and monster as unchanged.
- **`refreshedAt`** is set to the run's time only on rows that were created or changed (fields or prerequisites), so it records when the game data last changed that row for us, not when the script last ran.
- **Nothing is deleted.** A quest, item or monster that disappears from the game data stays in its collection, so relationships pointing at it keep working.
- A prerequisite that appears in a later run gets linked then: its quest is created in pass 1 and the dependent quest's relationship is filled in pass 2.

### Sub-areas

After the quests, `refreshSubAreas` (`src/lib/dofusdb/refresh-subareas.ts`) writes every sub-area by `dofusId` with its Spanish name, its area's `areaDofusId` and Spanish `areaName`, its `worldId` and its `positions` (joined by `positionsText` from `src/lib/guides/route.ts`, such as `4,-19 5,-19`, `null` when it has none), only when they change. The world and positions place each stop of a guide's route on the world map (see [World map and routes](../frontend/world-map-and-routes.md)). It never deletes one, and a sub-area without a Spanish name is saved with its ID. A quest objective stores only `subAreaId`; the checklist details endpoint resolves it to a name through this collection. A subarea also holds Torre's zone background (`background` and `backgroundMapId`), which the refresh never writes: it sends only its own fields (`dofusId`, `name`, `areaDofusId`, `areaName`, `worldId`, `positions`, `refreshedAt`), and `tests/integration/zone-background.test.ts` checks that a refresh leaves a saved background alone.

### NPCs and their renders

After the achievements, `refreshGameData` runs `refreshNpcs(payload, data.npcs)`, the only writer of the DofusDB fields of `npcs`. The NPCs include those that give a quest and those a quest objective names. It loads every stored NPC once and processes the DofusDB NPCs four at a time (each one downloads, trims and uploads two images).

For each NPC with a look, and for each direction (right and left), it resolves a `media` document:

1. `npcRenderKey(npcId, direction, look)` builds the key `dofusdb-npc-render:<id>:<direction>:<hash>`, where the hash is the first 12 hex characters of the look's SHA-1. A new look is a new key.
2. If the NPC already links a render with that key, it keeps it. Otherwise it looks up `media` by `gameAsset`; a match (for example from a run cut short before the NPC was saved) is reused without downloading.
3. Otherwise it downloads `npcRenderUrl(look, direction)` from `renderer.dofusdb.fr` (the look hex-encoded, full body, direction 1 for right and 3 for left), with a 30 s timeout and only accepting an image. sharp trims the transparent margin and caps the height at 720 px, and the PNG is uploaded to `media` with the NPC's name as `alt` and the key as `gameAsset`.
4. If the download fails, it logs one line, counts a failure and keeps the render the NPC already had, so an old look's render beats none; the next refresh tries again.

An NPC without a look is saved without renders and nothing is requested. The NPC row (`dofusId`, Spanish name with `PNJ <id>` as fallback, `look`, `renderRight`, `renderLeft`) is created, or updated only when it differs, with `refreshedAt`. Renders from an earlier look stay in `media`: an editor may have picked one in a guide, and deleting it would break that image. The summary counts NPCs and adds their renders to the image counts (imported, reused from `media` or missing).

### Almanax days

`almanaxDays` (`src/lib/dofusdude/almanax.ts`) reads `MAPPED_ALMANAX.json`, which is not a Unity table but a list dofusdude builds from the game's tables: each entry has the dates it falls on about a year ahead, the offering item and quantity, the kamas it gives and the Spanish bonus name and text. It returns one day per date, sorted, with the game's link markers (`{{monsterRace,46::tofus}}` reads «tofus») and HTML tags removed and one known typo of the game fixed. An entry without dates does not fall this year and is skipped. It throws when the file is not a list, has no day, or a day lacks its item, quantity, kamas or texts or has a malformed date, because saving half the data would overwrite good days.

After the NPCs, `refreshAlmanax` (`src/lib/dofusdb/refresh-almanax.ts`) writes them into `almanax-days`. It reads the stored items of every offering and the stored days of every date in two queries, then creates or updates each day by `date` (concurrently, with the same `rowGuard`) only when its date, item, quantity, kamas or texts changed, setting `refreshedAt` on what it writes. A day whose offering item is not in the catalog is skipped and added to the missing items count, and days that stop coming, past days included, are never deleted. Its counts form the «Días del Almanax» line of the report. See [Almanax](../pages/almanax.md).

### Achievements

After the quests, `refreshAchievements(payload, { achievements, categories })` writes the DofusDB achievement data (see [Achievement data model](../achievements/achievement-data.md#what-the-refresh-writes)). It upserts every achievement category by `dofusId`, then links each to its parent in a second pass. It upserts only the achievements whose category is under Misiones (8) or Eventos (9) at any depth (`QUEST_ROOT_CATEGORIES`), so a new zone or achievement there arrives with the next refresh.

`mapAchievement` (`src/lib/dofusdb/map-achievement.ts`) reads each objective's quests from its criterion (`Qf=` terms; several separated by `|` are alternatives, the class quest), computes the rewards for a level 200 character with the formula of Torre's pages, and lists the game achievements that require it, directly or through another (`countsFor`). The refresh imports achievement icons into `media` once, links quests and items already stored, and skips and counts the ones DofusDB names but the database lacks. It writes a row only when it changed and never deletes.

After the NPCs, `ensureAchievementPages` creates a metalogro for each category under those roots that has none, and an achievement page for each achievement with quests that has none, both in state `preparing`. It never changes or deletes an existing one: what is in them is Torre's. One that fails to save is counted in `newPages.failed` and logged through the same `rowGuard` as the refresh rows, and the others are still created; the summary line «Nuevos en el panel» then adds how many could not be created, and `rowFailures` counts them, so the run ends `partial`.

### Game images

Then `gameImageTargets(payload)` collects the items and monsters some page shows: items in quest rewards (level tiers included) and needs, in achievement rewards, in achievement page rewards, in guide needs lists and in a guide's reward items and level tiers; monsters in quest needs, in guide fight blocks (also inside steps), a metalogro's representative when it is a monster, and every dungeon boss (about 140), so a dungeon note shows its boss whichever guide names it. Every Almanax day's offering item is also a target, so the Almanax page shows each offering's icon. It also walks every document, drafts included, of the collections Torre links game data in by hand and no hook imports (`HAND_LINKED`: Dofus guides, checklists, standalone pages, class pages and dungeon pages): `collectGameLinks` takes any `item` (Necesitarás rows), any `monster` (fight blocks, also inside steps, and souls) and any checklist step's `bosses`, at any depth, skipping `importSnapshot`, plus a Dofus guide's own Dofus item. So what Torre links by hand has its image before he publishes. Drafts count. It also imports the icons of items a note only names, which the pages draw with their icon although nothing links them: the item names in a quest guide's «Necesitarás» notes (`noteItemNames`, with or without a detail in brackets), in its «Otras recompensas» and rewards text (`rewardNoteNames`), and in a Dofus guide's rewards text (`dofusRewardNames`), resolved to stored items by `readNoteItems`, which looks the names up through the name-key indexes of `items_locales` (see [Achievement page](../achievements/achievement-page.md)). The whole catalog is tens of thousands of items, so only these are imported. It reads every collection page by page (`allDocs`, 100 documents a page sorted by id, `pageSize` overridable in tests) rather than in one unpaginated query, because the guides carry their whole body and together take a lot of memory. Last, it adds every item and monster that still links an image with an old DofusDB key, even if no page shows it any more, so each moves to the release's file and the old one can be cleaned up.

`refreshGameImages` (`src/lib/dofusdb/game-images.ts`) then imports their art into `media`, four at a time:

1. An item or monster without `iconId` has no image.
2. If it already links a file with the right key (`dofusdude-<kind>-image:<id>`), it is unchanged.
3. Otherwise `gameImageImporter` looks the keys up in `media` in one query; a match is reused without downloading.
4. The rest are fetched together, one archive download per kind (`releaseImages(client, version)` reads the same release as the data), and each is uploaded with the name as `alt`. The key is per image, so items sharing an icon share the file. If the upload fails because another request uploaded the same key at the same moment (two clicks in the panel's item picker), it reuses that file instead of counting the image as missing.
5. If an image cannot be brought, it is counted as failed and the row keeps the file it had under the old DofusDB key (`dofusdb-<kind>-image:<id>`), or none; the page leaves the slot empty and the next refresh tries again.

Achievement icons go through the same importer with the `achievement` kind. The panel's item picker, which brings one item at a time, uses `itemIcons`, which downloads single icons from the dofusdude API (`https://api.dofusdu.de/dofus3/v1/img/item/<id>-128.png`); the API has no monster or achievement images.

Last, `refreshChecklistIcons` (`src/lib/dofusdb/checklist-icons.ts`) moves checklist steps whose icon is still a file with an old DofusDB key to the release's file, in the checklists and in their saved versions, so publishing an old draft does not bring the old icon back. A step whose icon cannot be brought stays as it was.

The old DofusDB files are not deleted by the refresh. `pnpm media:old-icons` (`scripts/old-game-images.ts`, `src/lib/dofusdb/old-game-images.ts`) lists the ones nothing uses any more: no foreign key to `media` in any table and no image node or video poster in any JSON column, old versions included. Each waits until its replacement has been in `media` for 30 days. Without `--apply` it only counts; with it, it deletes them and their stored files, keeping any that Media refuses because a page started using it. It cannot be undone, so it needs a backup of the database and the storage first, refuses a remote database without `--remote` (and production without `--production`), and refuses S3 settings with a local database.

### Dungeon report

After the refresh, `scripts/refresh-game-data-task.ts` prints `dungeonNoteReport` (`src/lib/achievements/dungeon-report.ts`), which classifies the dungeon rows of published pages: «Necesitarás en total» on achievement pages, Necesitarás on Dofus guides and the quest guide header. It runs the same functions as each page, page by page, so it reports exactly what a visitor sees: a boss without an image in `media` counts as the generic icon. Each row carries how its note matched (`NoteMatch`): picked by hand, by name, by boss, or not at all, with the candidates when the matcher had a doubt.

`dungeonReportLines` (`src/lib/achievements/dungeon-report-lines.ts`) turns it into text: one count line (rows with their boss, rows with the generic icon, and how many were picked by hand in the panel), then each note once, with all its pages, grouped as «Por nombre», «Por jefe», «A mano en el panel» and «Sin mazmorra, icono genérico». A matched row names its dungeon, the boss it matched by and «nombre parecido» for an approximate match, and says when the boss has no image; an unmatched row lists the dungeons it hesitated between. Torre fixes a row by writing the dungeon or boss name in the note, or by picking the dungeon in the guide (see [Guide authoring](../cms/guide-authoring.md)). The matching rules are in [Achievement page](../achievements/achievement-page.md).

`pnpm data:dungeon-notes` (`scripts/dungeon-notes.ts`) prints only this report: no download and no writes. Run against dev with `railway run --service web --environment dev pnpm data:dungeon-notes` to check how each note matches before or after a matcher change. It goes through `runPayloadScript` (`scripts/payload-script.ts`), which starts Payload, runs the task, shuts Payload down and exits with 1 when any of the three fails, because `payload run` exits 0 whenever a script returns. Its optional `report` callback is awaited on each failure before exiting; a failing report is only logged.

### Art for the R2 bucket, outside the refresh

Some art is prepared once by hand and uploaded to the R2 bucket rather than imported into `media`: the games' images (`pnpm games:images`, `scripts/build-game-images.ts`) and the world map tiles (`pnpm worlds:tiles`, `scripts/build-world-tiles.ts`, see [World map and routes](../frontend/world-map-and-routes.md)). Both share `scripts/dofusdb-art.ts`: `original` downloads one file from `api.dofusdb.fr` with a 60-second timeout and three attempts (returning `null` on a 404), `each` runs a task over a list eight at a time, and `uploadFolder(folder, prefix)` lists what the bucket of the `S3_*` variables already holds under `<prefix>/` and uploads only the missing `.avif`, `.webp` or `.png` files with `Cache-Control: public, max-age=31536000, immutable`. The site never asks DofusDB for these files.

### Write concurrency

Each Payload write is several round trips to the database. Written one at a time, a run against Neon, the database until 2026-12-04, took about half an hour (comment on `refreshQuests`). So within each step (items, monsters, dungeons, quest pass 1, quest pass 2) the refresh writes several rows at a time with `mapWithConcurrency(items, limit, fn)` from `src/lib/concurrency.ts`:

- It returns the results in input order, whatever order the writes finish in.
- At most `limit` calls run at once.
- After the first error it starts nothing new, waits for the calls already running to settle, and then rejects with that first error, so no write is left running with an unhandled rejection.
- A `limit` that is not an integer of at least 1 throws a `RangeError`.

The steps stay in the same order as before: items and monsters finish before any quest is written, and pass 2 starts only once pass 1 has saved every quest. Concurrency only changes how rows inside one step overlap, so a run with 1 write at a time and a run with 8 store the same rows and return the same counts; the integration test checks exactly that.

The limit comes from `options.concurrency`, which defaults to `DEFAULT_WRITE_CONCURRENCY` (8). `pnpm data:refresh` sets it from `DOFUSDB_WRITE_CONCURRENCY` through `writeConcurrencyFromEnv`: empty or unset gives 8, and anything that is not an integer of at least 1 throws before Payload starts. See [Environment configuration](../architecture/configuration.md#dofusdb-write-concurrency).

Each concurrent write holds one connection from the Postgres pool. `src/payload.config.ts` sets the pool's `max` to 10, pg's default written out; 8 leaves room for the reads the refresh also makes, and `.env.example` advises not going above 9.

Measured locally, the write phase took 8.3 s with 1 write at a time and 4.5 s with 8. Local writes are CPU-bound, so the gain there is modest. Against a deployed database each write waits on network round trips, so the gain should be larger, but it has not been measured on Railway's Postgres yet.

## Running it

```sh
pnpm data:refresh             # by hand: trigger «script»
pnpm data:refresh --schedule  # what the weekly Railway task runs: trigger «schedule»
```

`package.json` runs `payload run scripts/refresh-game-data.ts --`, which loads `.env` and transpiles TypeScript; `pnpm data:quests` is kept as an alias. The entry script only sets up the error report and the stale pages notice, then loads the task, `scripts/refresh-game-data-task.ts`, inside `runPayloadScript`, so a failure while loading the config or reading the options also reaches the report. The task reads `DOFUSDB_WRITE_CONCURRENCY` and its arguments when it loads, before Payload starts (`triggerFromArgs` accepts only `--schedule` and throws on any other option), so a bad value fails at once. Then `refreshTask` calls `startGameDataRefresh` with the real `refreshGameData`, logging to the console.

- **A run cut short**: when `startGameDataRefresh` reports `cut` (it just closed a run stuck as «running», whose process died without reporting), the task sends «El refresco anterior se cortó sin acabar» to the report, so in production the next run tells Sentry about the one that could not.

- **Already running**: if another refresh holds the lock, the script prints when that one started and exits 0 without starting a second.
- **Output**: progress lines from each step (the version taken, downloads, catalog progress every 2,000 rows, quests every 250, retries), the total time, the run's report (`Datos de la versión <version> del juego.`, then one line per collection with created, updated, unchanged and failed rows, then images imported, reused and missing, metalogros and achievement pages created «en preparación», and skipped references), then the dungeon report.
- **Stale pages notice**: before starting Payload the script calls `noticeStalePagesOnExit()` (`scripts/stale-pages-notice.ts`). When the process exits, even after a failure, it prints a notice only if something visible on the site was saved: pages the server already cached keep the old content until the web service restarts or the one-day expiry, because a script cannot expire them. The «Traer ahora» button does not need this, since its endpoint revalidates after the run.
- **Exit code**: 1 when the refresh failed or finished with failed rows (`partial`), through `runPayloadScript`, because `payload run` exits 0 whenever a script returns. The script passes `scriptErrorReporter('data:refresh')` (`src/lib/monitoring/script-errors.ts`) as the report, so in production that failure also reaches Sentry, tagged with the script name: `payload run` scripts skip `src/instrumentation.ts`, so the reporter starts the SDK itself with the web's server options and waits up to 5 seconds for the send. Locally, in CI or without `SENTRY_DSN` it reports nothing.

A full run downloads about 200 MB of game tables, one at a time, plus the icon archives of the kinds that miss an image (the item one is 168 MB), and takes from them about 2,000 quests, the whole monster catalog of about 5,000 and the whole item catalog of about 21,500 items. Writing takes seconds locally, and a rerun that changes nothing writes nothing and downloads no archive.

- **Write concurrency**: `DOFUSDB_WRITE_CONCURRENCY=4 pnpm data:refresh` (or the same line in `.env`) changes how many rows are written at once; empty means 8. See [Write concurrency](#write-concurrency).
- **Target database**: whatever `DATABASE_URL` points to, or the `ta_web` database of `pnpm db:dev` when it is empty. See [Database and migrations](database.md).
- **Schema first**: the tables must exist. Schema push only happens under `next dev`, so on a fresh database run `pnpm migrate` (or `pnpm dev` once) before the refresh.
- **When**: every Wednesday at 05:00 UTC (midnight in Colombia) in production through the Railway task (dev has no task: it reads the production bucket with a read-only token and cannot create media), after Ankama's usual Tuesday patch; on demand with the panel button or the command.

### The run log and the lock

`game-data-refreshes` («Refrescos de datos», in «Datos del juego») keeps one row per run: `trigger`, `requestedBy` (the panel account, for the button), `startedAt`, `finishedAt`, `status` and, when it ends, the text `report` and the JSON `summary`, or the `error`. Panel accounts read it; nobody writes it through the API (see [Collections and access](../cms/collections.md#game-data-refreshes)).

`startGameDataRefresh` first closes any run that has been «running» for more than `STALE_AFTER_MS` (two hours) as failed, because its process died without recording the end (a deploy, a restart). Then it creates the new row as `running` with `lock: 'running'`. `lock` is unique in the database, so a second refresh cannot start while another holds it, even from another process: the weekly task runs in its own container and the button in the web's. If the create fails because the lock is taken, it returns `busy` with the running row. Both answers carry `cut`, true when that first step closed a stuck run. Otherwise it returns `started` at once with a `done` promise that runs the refresh and closes the row, clearing `lock`: `ok`, `partial` when `rowFailures(summary)` counts failed rows (a missing image does not count), or `failed` with the error. `done` never rejects; if even closing the row fails, the row stays «running» and is closed as stale later.

### The panel button

Above the «Refrescos de datos» list, `GameDataRefresh` shows how the last refresh ended (`refreshStatusLine`) with its error when it failed. An admin also sees «Traer ahora» (`GameDataRefreshButton`), which posts to `POST /api/game-data/refresh` and does not wait. The endpoint (`src/endpoints/game-data-refresh.ts`) answers 401 without a session, 403 for an editor, 409 with the running row's start time when a refresh is already running, and 202 with the new row's ID otherwise, and always sends `Cache-Control: no-store`. The refresh then runs in the web server's process and its row says how it ended. See [Panel dashboard and editing aids](../cms/panel-editing-aids.md).

The pages that show game data (quest guides, achievement pages, Dofus guides and checklists) read it through a data cache that lasts a day (`src/lib/site/data-cache.ts`). The refresh writes without a user, so no collection hook expires anything per record: a run writes thousands of rows. Instead, the endpoint hands Next's `after()` a task that waits for `done` and then calls `revalidateGameData` once, so a «Traer ahora» run shows on the next visit after it ends. It goes in `after()` because Next applies a `revalidateTag` only inside the request or its `after`. With another run already going (409), nothing is queued. A run from the weekly task or `pnpm data:refresh` happens in another process, which cannot expire the web's cache, so its changes show within a day or at the next deploy. A «Corrección de Torre» saved in the panel expires the same pages through `revalidateGameDataAfterCorrection` (see [Torre corrections to DofusDB data](torre-corrections.md)). `tests/unit/game-data-revalidate.test.ts` checks both paths.

### Never against production without the owner's yes

The script writes to whatever database `DATABASE_URL` names, with no confirmation prompt. The infrastructure access rules (docs/legacy/infra.md, section 8) give agents full access to dev and read access to prod: prod writes, database changes included, go through `release.yml` or need Daniel's explicit yes for that one action. Do not point `DATABASE_URL` at the Neon `main` branch and run `pnpm data:refresh` without that yes. Run it locally, or against the Neon `dev` branch. The weekly `game-data` task exists only in production, because dev reads the production bucket read-only and cannot create media; production got it on 2026-11-18 with a one-time yes, and each release deploys it with the web (see [Deployment](../operations/deployment.md)).

## Tests

| Test | What it pins |
|---|---|
| `tests/unit/dofusdude-release.test.ts` | The newest release, skipping one published half-way (3.8.3.7) with a log line, failing with none complete or when GitHub fails while checking a file, files read from their version, a 503 and a network cut retried with growing waits, no retry on 404, and giving up after the retries |
| `tests/unit/dofusdude-game-rows.test.ts` | Each row with its class, braces, brackets, quotes and backslashes inside texts, spaced files, filtering by class, and failures on a missing field, no rows, a non-table or a cut file; Spanish texts by ID |
| `tests/unit/dofusdude-fetch-quest-data.test.ts` | Quests with name, levels, criterion and stages with rewards, objective texts with their markers in game order, crafting and quest-item recipes in the needs, held items from the criterion, only the NPCs and maps quests name, item types with supertype, boss and archmonster bits, achievements with objectives, rewards and `Qf=` quests, and the failure when many names are missing |
| `tests/unit/dofusdude-quest-need.test.ts` | No ingredients for a piece the quest crafts, a held item that is also delivered counted once, and no internal markers |
| `tests/unit/dofusdude-images.test.ts` | Only the requested icons from one archive download, a missing one absent, a cut tar failing, a cut download repeated, a missing archive named, and the API URL for single item icons |
| `tests/unit/dofusdude-almanax.test.ts` | One day per date in order with its offering and bonus, entries without dates skipped, the texts as the game reads them, and failures without days or when the file is not a list |
| `tests/integration/refresh-almanax.test.ts` | Each day created with its offering linked and readable by anyone, a rerun writing nothing, only the changed day updated and none deleted, a day whose item is missing skipped and counted, the offerings among the icon targets, and no writes through the API |
| `tests/unit/game-data-lost-rows.test.ts` | A few lost rows pass, more than 2 % stop with the count and the collection, up to 5 in a small collection, and rows already missing before do not count |
| `tests/unit/dofusdb-map-quest.test.ts` | Spanish name with French fallback, every start position with NPC names and coordinates, `null`s for missing lookups, rewards and needs taken from the steps, the zone (the area of the start map's sub-area, `null` when unknown), the achievement (position in DofusDB order, the lowest ID when several, a slug from the name when DofusDB has none, `null` without one), and the prerequisite rule: `Qf=` joined by `&`, alternatives, `Qa=`, nested groups, unbalanced parentheses, duplicates and self-references |
| `tests/unit/dofusdb-criterion.test.ts` | `requiredTerms`: terms joined by `&` in order, a level with `\|` giving nothing (`PL>189\|Qf=123` gives none, `(PL>50\|PL>60)&Qf=1` gives `Qf=1`), `&`-only brackets entered while `\|` groups are skipped, and no terms for a `null` or empty criterion |
| `tests/unit/dofusdb-quest-rewards.test.ts` | Torre's and dofusdb.fr's figures for quests 1977 (24,316 XP, 552 kamas) and 1976, the 1.5 × optimum cap (332), the level-200 case (1433), the XP range of 1976 (9,800 to 16,380) and a minimum equal to the maximum for 1433, per-step flooring (241), items summed across steps, the last reward entry at level 200 (880), emote and title IDs, empty steps, and the level tiers: *La crisis de fe* (2056) with Torre's figures, the top tier equal to the level-200 figures, untiered rewards in every tier (2060), quantities per tier (1566), merged tiers (848) and no tiers when nothing differs (880) |
| `tests/unit/dofusdb-quest-needs.test.ts` | Delivered items, `need.items` without deliveries, the larger-quantity rule (245), deliveries summed across objectives, shown items not summed, every fight objective and souls, `walksMaps` for map and sub-area discovery, and the ignored objectives |
| `tests/unit/refresh-row-failures.test.ts` | A failed row is counted and logged while the others are saved, only the first failures are logged, and more than `MAX_ROW_FAILURES` stop the refresh |
| `tests/unit/refresh-game-data-summary.test.ts` | `summaryLines`, `rowFailures` (a missing image is not a failure; a metalogro or achievement page that could not be created is), the «no se pudieron crear» line and `triggerFromArgs` |
| `tests/unit/game-data-refresh-endpoint.test.ts` | The endpoint's 401, 403, 409 and 202 answers |
| `tests/integration/refresh-game-data.test.ts` | `refreshGameData` saves every game data collection with its counts, a rerun changes nothing, a change in the game data never touches Torre's correction or what Torre wrote, a release that lacks most stored rows saves nothing, rows already missing at the last refresh do not count again, and the summary names the dofusdude version |
| `tests/integration/game-data-refresh-runs.test.ts` | The run row while running and when done, no second run while one runs, a failure recorded with its error and the lock released, `partial` with failed rows, a stale run closed, `lastGameDataRefresh`, and that panel accounts read the log but nobody writes it |
| `tests/unit/dofusdb-quest-stages.test.ts` | Stages and objectives in DofusDB order, the objective kinds and the parameters each names, 0 as none, the reordered Silvestre stages, and the NPCs objectives name |
| `tests/integration/refresh-subareas.test.ts` | Sub-areas saved with their area name, an idempotent rerun, and changes applied |
| `tests/integration/dungeon-report.test.ts` | The dungeon rows of published pages classified as each page shows them: with their boss, picked by hand, or generic |
| `tests/unit/dofusdb-map-achievement.test.ts` | Objective quests and alternatives, no quests from other objectives, the description and every objective name (an «Alineamiento» achievement keeps «Rango 3», «Nivel 130»), the experience figures of Torre's pages, rewards for level 200 only, one row per quest objective in game order, alternatives counted as one quest, `countsFor` through another achievement, and category mapping |
| `tests/integration/refresh-achievements.test.ts` | Every category and the achievements under Misiones and Eventos are saved; quests, category, items, icon and `countsFor` are linked; a missing quest is skipped and counted; a rerun changes and downloads nothing; DofusDB changes are applied |
| `tests/unit/dofusdb-game-images.test.ts` | One key per image, shared by items with the same icon, and the old DofusDB key unchanged |
| `tests/integration/refresh-game-images.test.ts` | Each icon is imported once with its key and the name as `alt`, and linked; a rerun downloads nothing; a file already in `media` is reused; a failed download links nothing and is retried; the items named in a quest guide's needs or rewards notes and in a Dofus guide's rewards text get their icon; `gameImageTargets` collects quest, achievement and achievement page items, a metalogro's monster, and what Torre links by hand in a Dofus guide (its Dofus, Necesitarás and fights) and a checklist (Necesitarás and step bosses); reading with one document a page finds what sits on the last page and gives the same targets as the default page size |
| `tests/integration/refresh-checklist-icons.test.ts` | Steps on a DofusDB icon move to the release's file in the checklist and its versions, others are untouched, steps stay when the icon cannot be brought, and a second run changes nothing |
| `tests/integration/old-game-images.test.ts` | Only files nothing uses (no row, no text, no old version) can be deleted, each waits 30 days after its replacement, a failure other than «in use» stops the run, and one a page starts using in the meantime stays |
| `tests/unit/dofusdb-npc-render.test.ts` | `npcRenderUrl` hex-encodes the look and asks for the full body facing right (1) or left (3), and gives no URL without a look; `npcRenderKey` changes with the look or the direction |
| `tests/integration/refresh-npcs.test.ts` | Saves an NPC and imports its trimmed renders with the name as `alt`; a rerun downloads and uploads nothing; a render already in `media` but not linked is reused, not duplicated; a new look uploads new renders and keeps the old ones; no look means no renders and no request; a failing renderer saves the NPC without a render and retries next time |
| `tests/unit/concurrency.test.ts` | `mapWithConcurrency` keeps input order when tasks finish out of order, never has more than `limit` tasks running, runs tasks one after another with `limit` 1, rejects with the first error once running tasks settle without starting more, returns an empty list without calling the function, and rejects a `limit` below 1 or not an integer |
| `tests/unit/dofusdb-write-concurrency.test.ts` | `DOFUSDB_WRITE_CONCURRENCY`: unset or empty gives the default, which stays below pg's pool of 10; a positive integer (also with spaces) is read; `0`, `-2`, `1.5` and `ocho` throw |
| `tests/integration/refresh-quests.test.ts` | Against real Payload and Postgres: the first run creates the quests and skips missing prerequisites; a second run changes nothing and keeps `refreshedAt`; a third run updates only the renamed quest and the one whose missing prerequisite now exists, and creates the new quest. A second block creates items and monsters and links rewards and needs by Payload ID, changes nothing on a rerun, and on a third run updates only the renamed item and the changed quest and skips an item DofusDB did not return. A third block runs the refresh over both fixtures with concurrency 1 and then, after deleting the rows, with concurrency 8, and expects equal counts and equal stored data, with relationships compared by DofusDB ID. A fourth block adds catalog items no quest names (a sword and two quest items): the refresh creates them all with `superTypeId`, and a second run with the same catalog writes no item and keeps `refreshedAt` |

The dofusdude tests read a trimmed real release, 3.8.4.9 with six quests and two achievements and everything they name, through `tests/fixtures/dofusdude/client.ts`. The older unit and integration tests share real DofusDB rows saved in `tests/fixtures/dofusdb/`: `quests.json`, `npcs.json` and `map-positions.json` for the base quest fields, and `quests-steps.json` (nine quests with their steps), `items.json` and `monsters.json` for rewards and needs, and `items-unreferenced.json` with three items no fixture quest names, for the full-catalog cases. The integration test deletes its fixture rows before and after it runs. See [Test suites](../testing/test-suites.md).

## Related pages

- [Collections and access](../cms/collections.md)
- [Item picker](../cms/dofusdb-item-picker.md)
- [Torre corrections to DofusDB data](torre-corrections.md)
- [Zone background](../frontend/zone-background.md)
- [Achievement data model](../achievements/achievement-data.md)
- [Writing a quest guide](../cms/guide-authoring.md)
- [Database and migrations](database.md)
- [Test suites](../testing/test-suites.md)
- [Local development](../workflows/local-development.md)
