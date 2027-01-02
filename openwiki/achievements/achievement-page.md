---
type: feature
title: Achievement page
description: How the shared /<slug> route renders a published achievement page, what it loads and caches, how the view model builds the header, the quest list on the world map, «Necesitarás» and the ending, what the Premium island adds per character, and how a guide shows its achievement in its breadcrumb, chain and "Misión N de M".
tags: [achievements, nextjs, routing, caching, breadcrumb, frontend, premium]
sources:
  - id: openwiki-source-6a9f262dafd7786ce50a74e8
    resource: repo://src/app/(frontend)/%5Bslug%5D/AchievementView.tsx
  - id: openwiki-source-cb49e3c4d1015b8673e71275
    resource: repo://src/app/(frontend)/%5Bslug%5D/page.tsx
  - id: openwiki-source-14ca87abed0f0ffc69067570
    resource: repo://src/app/(frontend)/%5Bslug%5D/redirect-data.ts
  - id: openwiki-source-c7403ffa805d074d48baea6e
    resource: repo://src/app/(frontend)/%5Bslug%5D/seo-data.ts
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-85e62579e26be062b8a8ac5b
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/preview-data.ts
  - id: openwiki-source-2de0435ed289d1d9851c5592
    resource: repo://src/collections/public-change.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-4603488c02dace556f303a45
    resource: repo://src/components/achievement/hide-done.ts
  - id: openwiki-source-afd92ecc667479042cf6a13e
    resource: repo://src/components/achievement/page/achievement-progress.ts
  - id: openwiki-source-33609ec7ab0a180d5beb3400
    resource: repo://src/components/achievement/page/AchievementAside.tsx
  - id: openwiki-source-ab0e939ef6e1fc2ca6b057eb
    resource: repo://src/components/achievement/page/AchievementMap.tsx
  - id: openwiki-source-c17f76b6de89e2413dbf67cf
    resource: repo://src/components/achievement/page/AchievementNeedList.tsx
  - id: openwiki-source-77d01ef3d5e709a9dc244e18
    resource: repo://src/components/achievement/page/AchievementQuestList.tsx
  - id: openwiki-source-c04e7fda07ded258949e0abf
    resource: repo://src/components/achievement/page/AchievementTop.tsx
  - id: openwiki-source-33ad69e2807a127e73d52945
    resource: repo://src/components/achievement/page/city-memory.ts
  - id: openwiki-source-46fbbae5b45e2b0d3537352b
    resource: repo://src/components/achievement/page/quest-rows.ts
  - id: openwiki-source-5c8960a46584940b04a8484a
    resource: repo://src/components/achievement/page/Segments.tsx
  - id: openwiki-source-2c139f34b50dd107e988159d
    resource: repo://src/components/game/PageEnhancements.tsx
  - id: openwiki-source-10b141fabd87c71d7f0b8fd3
    resource: repo://src/components/game/quest-done-island.ts
  - id: openwiki-source-2d3e36cf8ee8b40828b8bacd
    resource: repo://src/components/game/QuestEnd.tsx
  - id: openwiki-source-2a67994ef743619f0decb35a
    resource: repo://src/components/site/Breadcrumb.tsx
  - id: openwiki-source-43bb5e01f8f2a3f137c7ceaa
    resource: repo://src/components/site/premium-start.ts
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-34975589d0e682c3e93c6920
    resource: repo://src/endpoints/game-data-refresh.ts
  - id: openwiki-source-cc4cc2d3a6307bfe5c66c6a7
    resource: repo://src/lib/achievements/achievement-map.ts
  - id: openwiki-source-daa850ca403027d161345dae
    resource: repo://src/lib/achievements/chain-window.ts
  - id: openwiki-source-15d48ed3d16be62163d53b00
    resource: repo://src/lib/achievements/chain.ts
  - id: openwiki-source-ce2ee886d95f9c8c3cd2d7d4
    resource: repo://src/lib/achievements/cities.ts
  - id: openwiki-source-6c5141b803eb1f150eb8e36d
    resource: repo://src/lib/achievements/page.ts
  - id: openwiki-source-03d26eaf344f070f583d38ec
    resource: repo://src/lib/achievements/published.ts
  - id: openwiki-source-e73131df56ebe53f18c77bc5
    resource: repo://src/lib/achievements/queries.ts
  - id: openwiki-source-68324a3fa51bb5d9e9de3695
    resource: repo://src/lib/checklists/progress/quest-mark.ts
  - id: openwiki-source-af2465572edd8138ad48c4b8
    resource: repo://src/lib/dofus-guides/page.ts
  - id: openwiki-source-d06566c773d4472fede95cd8
    resource: repo://src/lib/dofus-guides/path-view.ts
  - id: openwiki-source-d118161b5d38ff2095848286
    resource: repo://src/lib/game-data/correction.ts
  - id: openwiki-source-4b5d5f535aba77bcb5a09fa3
    resource: repo://src/lib/game-data/name-key.ts
  - id: openwiki-source-9e58d800f77e4c8aeaa3ca2e
    resource: repo://src/lib/guides/dungeon-bosses.ts
  - id: openwiki-source-e103be6c7e1a74cdcb0bea91
    resource: repo://src/lib/guides/dungeons.ts
  - id: openwiki-source-78db5ac3e6e2f889c846f969
    resource: repo://src/lib/guides/need-notes.ts
  - id: openwiki-source-dc75d15d5eb9ed82ac1d5f2b
    resource: repo://src/lib/planner/queries.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-01f990e0303471b855257171
    resource: repo://src/lib/site/data-cache.ts
  - id: openwiki-source-0fa0f0f5e78cf27e39bf0e1c
    resource: repo://src/lib/site/doc-tag.ts
  - id: openwiki-source-4ce53faeba840c49a0c7717e
    resource: repo://src/lib/site/read-access.ts
  - id: openwiki-source-251b6789ad4b215dfbf6c52c
    resource: repo://src/lib/site/stored-maps.ts
  - id: openwiki-source-0ea598c55dee67445d1c39bb
    resource: repo://src/lib/zones/background.ts
  - id: openwiki-source-1f65cb688406ef2eb6ebe494
    resource: repo://tests/e2e/logro.spec.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Achievement page

An achievement page (`achievement-pages`, see [Achievement data model](achievement-data.md)) renders at `/<slug>`, the same route as quest guides, Dofus guides, standalone pages and checklists. Slugs never collide across those collections, so the route tries one after another.

## Route and metadata

`src/app/(frontend)/[slug]/page.tsx` renders `SlugContent` (`slug-page.tsx`) with the published source (`publishedSource` in `slug-source.ts`); `/vista-previa/<slug>` renders the same `SlugContent` with the draft source (see [Request pipeline](../architecture/request-pipeline.md)). `SlugContent` tries, in order:

1. `loadQuestGuide(slug, source)` (the source's `guide`): if a guide exists, render `QuestGuideView` (see [Guide page](../frontend/guide-page.md)).
2. Otherwise `source.achievement(slug)`: if found, render `AchievementView`.
3. Otherwise `source.dofus(slug)`: if found, render the Dofus guide (see [Dofus guide page](../dofus-guides/dofus-guide-page.md)).
4. Otherwise `source.sitePage(slug)`: if found, render the standalone page or redirect to its legacy page (see [Standalone pages](../pages/standalone-pages.md)).
5. Otherwise `source.checklist(slug)`: if found, render the checklist (`SoulsView` for a souls checklist, `ChecklistView` otherwise) or redirect to its legacy page (see [Checklist page](../checklists/checklist-page.md) and [Souls checklist](../checklists/souls-checklist.md)).
6. None of them: the caller's `missing`. On the public route that is `redirectOrNotFound(slug)` (`redirect-data.ts`), which answers a 308 to the page's new address when Torre changed its slug, and otherwise `notFound()` (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)); the preview always answers 404.

Before rendering, the route passes the loaded data through `withSiteLinks` (`src/lib/site/site-links.ts`), so Torre's links to his own site become relative where this site serves the path (see [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md)), and then through `withTitleLinks` (`src/lib/site/rich-title-links.ts`) with the published titles from `loadTitleLinks`, so a text of Torre's that names a published page links it; the view model also receives those `titles` for its prerequisites, notes, rewards and quest rows (see [Published-title links](../frontend/title-links.md)). Each found page also renders `ArticleData`, the page's Article JSON-LD.

`slugMetadata` and `ArticleData` (both in `slug-page.tsx`) follow the same order through `slugSeo` (`src/app/(frontend)/[slug]/seo-data.ts`). For an achievement the title and description come from `achievementPageStrings.seo` with the page name and its number of quests; the canonical URL is `/<slug>` and Open Graph uses type `article` with the site name from «Ajustes del sitio» (`openGraphDefaults`, see [Site settings and index texts](../cms/site-copy.md)). The share image is the page's own card, `/<slug>/og`, drawn with the achievement's name over its zone background, and Twitter gets `summary_large_image` (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)). A preview sets `robots: { index: false, follow: false }`.

An achievement page in state `preparing` has no public page: the query filters it out for visitors, so the route returns 404.

## Loading and caching

The public `/<slug>` page is ISR: it is generated on the first visit and regenerated at most once a day (`revalidate = 86400`, the time Railway's CDN also keeps its HTML) or when a save expires its tags, which also schedules a purge of the CDN's HTML (see [Cache revalidation](../architecture/cache-revalidation.md)); it never reads the request (see [Request pipeline](../architecture/request-pipeline.md)).

`loadAchievementPage` (`src/lib/achievements/published.ts`) is wrapped in React `cache`, so the page and its metadata share one read per request. It reads only published pages, through `cachedDoc` (`src/lib/site/cached-read.ts`), the `unstable_cache` wrapper every page read shares, with two tags, the page's own `docTag('achievement-pages', slug)` (`achievement-pages:<slug>`) and `dataTag('achievement-pages')` (`data:achievement-pages`), both from `src/lib/site/doc-tag.ts`, and a one-day `revalidate` (`DATA_CACHE_REVALIDATE` from `src/lib/site/data-cache.ts`). The cache stores JSON, so the read's maps (the quest givers, the items the notes name and the dungeon bosses) are stored as pairs and rebuilt before rendering (`storeMaps` and `restoreMaps` in `src/lib/site/stored-maps.ts`, through `hydrateAchievement`). `cachedDoc` also warns before a read nears the 2 MB limit where Next stops storing it. The collection tag `achievement-pages` no longer marks this read: it marks only the lists every page shows (the menu, the counts, search and the indexes). Regenerating the page only rereads that cache, so Postgres gets no query while nobody publishes.

The preview has its own loader in `src/app/(frontend)/vista-previa/[slug]/preview-data.ts`: with a panel session it calls `readAchievement(slug, { preview: { user } })` without the cache, so it gets the latest draft, including pages in `preparing`, and `hydrateAchievement(stored, true)` marks it as a preview. Without a session there is nothing to show and the route answers 404. The loader adds `SITE_URL` (`src/lib/site/origin.ts`, from `NEXT_PUBLIC_SITE_URL`) for the absolute URLs of the JSON-LD.

`readAchievementPage` (`src/lib/achievements/queries.ts`) always runs with the viewer's permissions (`overrideAccess: false`):

1. Return null for a reserved or malformed slug (`isGuideSlug`).
2. Find the page by slug at depth 2. A visitor gets `draft: false` and `state: published` only. Its metalogro is populated with only `name` and `slug`: the whole document would bring every loose guide it lists. `withCityQuests` then gives an alignment page without quest rows its Bonta and Brakmar quests (`cityQuests`, see [Achievement data model](achievement-data.md)): it finds each listed guide by the slug Torre linked or, for an old address without the «ñ», by the slug of its name, keeps only published guides as links, and returns the page with `cities` and with those lists taken out of its intro and outro. From here on the quests come from the city rows instead of `quests`.
3. Load the pages of the same metalogro, sorted by `order` then `name`, with only the achievement icon, quest `levelMin` and their Torre corrections populated.
4. Load the published guides of the page's quests and of their prerequisites, with each guide's "Necesitarás" items, notes and dungeon picks.
5. Load the NPCs that start each quest, keyed by DofusDB ID.
6. Read the game items whose exact name a note uses (`readNoteItems`) and the boss image of each dungeon note (`readDungeonBosses` in `src/lib/guides/dungeon-bosses.ts`), passing Torre's dungeon picks from the guides.
7. Resolve the zone background with `readZoneBackground`: the page's own `background` wins, otherwise the subarea of the first quest in its list (`achievementZoneQuest` in `src/lib/zones/background.ts`). It runs inside the cached read, so a visit costs no extra query (see [Zone background](../frontend/zone-background.md)). A cache entry stored before the field existed has no `zoneBackground` and renders without one.
8. In parallel, read the subareas every quest passes through (`readMapSubAreas`: name, `worldId` and landscape, for the map) and, for a published page with a metalogro, the achievement that follows it in that metalogro (`findNextAchievement`, with its levels, starting zone, landscape and first giver, for the end of the page).

### Revalidation

Saves expire only what changed for a visitor (see [Cache revalidation on publish](../architecture/cache-revalidation.md)). `achievementPagesRevalidation` in `src/collections/revalidate-guides.ts` compares the published row before and after the save:

- A draft, or a page never published, expires nothing.
- A change only in fields this page alone shows (`intro`, `outro`, `prerequisites`, `rewards`, `importSnapshot`, `contentUpdatedAt`) expires this page's tag and the sitemap. `background` is no longer one of them: the guide that closes the previous achievement shows this page's landscape in its «El siguiente» card.
- Publishing, unpublishing, deleting or changing any other field expires this page, the achievement pages of the same metalogro and the guides that show it (`pagesShowingAchievementPage`: the guides of its quests and the ones that close the previous achievement), plus the data of every Dofus guide and checklist. A change to a field the lists read (`_status`, `name`, `slug`, `state`, `group`, `order`, `quests`, `paths`, `achievement`; the metalogros index splits each achievement's rows by its paths) also expires the `achievement-pages`, `guide-pages` and `dofus-guides` list tags.

A quest guide's shared change expires the achievement pages that show it (its quest's page, the pages whose quests need it, and the pages that link it in their prerequisites), and a metalogro whose name or slug changes expires its achievement pages. Changing or deleting a media file still expires every guide, achievement page, Dofus guide, checklist and standalone page, because no lookup can tell where a file shows.

Outside a Next request (scripts, tests) `revalidateTag` throws a "static generation store missing" invariant; `expire` ignores that one error and rethrows any other. Writes made outside the server show within the one-day data cache, or at the next deploy, which starts with an empty cache. A «Corrección de Torre» saved in the panel and the panel's «Traer ahora» refresh expire the game-data pages, this one included, through `revalidateGameData`, which now also expires the Almanax (see [Torre corrections](../data/torre-corrections.md)).

## The view model

`achievementPageView` (`src/lib/achievements/page.ts`) is pure code: it turns the loaded documents into what the components render and never invents a missing value.

- **Header meta**: "N misiones" (the stored rows), the level range of all the quests, common and per path when known (a row's level is the lowest `levelMin` of its alternatives), and the points when positive.
- **Start**: who gives the first quest and where («Empieza con Hupe Esse [7,-19]»), or «Todas te las da» when one person gives every quest (`map.sole`); null when the first row is a choice.
- **Facts** (reused from the guide's `QuestFacts` data): Prerrequisitos and Recompensas.
  - Prerequisites: the rows Torre wrote in the page's «Prerrequisitos», each linked to its guide when a visitor can see it; a row with a chosen but unpublished guide has no link, and a row with no guide links the published page its text names (`prerequisiteLink`). With no rows, the quests required by the page's quests that are not part of the achievement, deduplicated, each linked to its published guide when there is one.
  - Rewards: experience, kamas and items from the page's `rewards`; an item row links the published page named like the item (`linkRewardItems`).
- **Necesitarás** (below), for the whole achievement and, on each quest, what its guide alone asks for.
- **Quests**: one `PageQuest` per row, built by the exported `questCards` and extended by `placeQuests`, with its number, its place in the whole list (`index`), its path, level, title, who gives it and its coordinates. The title is the name Torre gave the row, or the quest's name when he left it empty. The row links to a published guide when it has one quest with a guide, or when every alternative of the row leads to the same guide (Torre writes one guide for all and links it to one of them); alternatives that lead to different guides get no link (`rowGuide`). A row still without a link takes one from the published quest guide whose title matches its own (`linkCardTitles`), never from an achievement or Dofus guide of the same name and never the page itself. Each quest also carries `questIds`, the row's DofusDB quest IDs without repeats (`rowQuestIds`, from each quest's `dofusId`), so a row of alternatives counts as done with any of them. A row that `questRows` marked `all` (the DofusDB achievement lists its quests in different objectives, see [Achievement data model](achievement-data.md)) also carries `allQuests`, and counts as done only when every quest is. With one giver for every quest, `who` names the quest's dungeon boss or subarea instead, and the coordinates are those of its first objective.
- **Map** (`achievementMap` in `src/lib/achievements/achievement-map.ts`): the quests on the game's world map, with who waits at each place and the route from one to the next; null when no quest has a known place (see [World map, tiles and quest routes](../frontend/world-map-and-routes.md)).
- **Paths** («Vías»): when the page names two or more paths and a row splits (see [Achievement data model](achievement-data.md)), `splitPaths` divides the rows; an alignment page with `cities` gets one path per city instead (`pageSplit`), with no common rows. `quests` then holds only the common rows, and `paths` holds one entry per path with its name, «N misiones - Niveles X a Y», its quests (numbered after the common ones) and its own «Necesitarás» (the common rows plus its own). Without common rows, each path also carries its own start line. A city row keeps its alignment number, which can repeat: three or more rows with one number are the first quest and its alternative endings, and any ending counts for the row (`cityQuestIds`). In a city path grouped by orders (`choice`), one quest is enough, so the path has no start, its needs are only the common ones, and the meta counts it as one quest; the achievement's DofusDB description becomes the `asks` sentence above the list. The [Dofus guide page](../dofus-guides/dofus-guide-page.md) reuses `questCards` and `cardLevels`.
- **Chain**: the metalogro's published achievement pages around this one, at most five (`chainWindow`, the same window as a guide's chain), the current one without a link; null when fewer than two are open.
- **Counts for**: the game achievements that require this one, from the DofusDB achievement's `countsFor`.
- **Breadcrumb**: the index and the metalogro (below).

Every game record the view model reads (quests, the achievement icon, NPC renders, items) goes through `shown`: `corrected` puts Torre's correction (name, level, image) on top, and a record he hid (`hiddenByTorre`) is dropped, so a hidden quest leaves its row and a hidden item leaves «Necesitarás», where its note stays as text (see [Torre corrections to DofusDB data](../data/torre-corrections.md)).

### Necesitarás

`achievementNeeds` (and, per row set, `rowsNeeds`) gathers what the published guides of the single-quest rows ask for. Rows with alternatives are skipped, because nobody knows which class quest you will do. The same function feeds the dungeon report of `pnpm data:refresh` (see [Achievement data model](achievement-data.md#dungeon-report)), so the page and the report agree. On the page each entry also says which quests ask for it and how much (`by`), so it can be shown quest by quest and so the Premium island can say what is still missing.

`totalNeeds` sorts everything into three groups (`AchievementNeeds`), and `withKamas` pulls the notes that are only an amount of kamas («10 000 kamas») out of «Otros» and sums them as `kamas`:

| Group | What goes in |
|---|---|
| «Objetos» | the items the guides link; a quantified note that names one of them ("2 x Dragopavo pelirrojo.") counts for it; a note whose text names a game item (with or without a quantity, with or without a trailing parenthesis) becomes that item, with its icon; the parenthesis goes under the name as its detail; a quest item (`QUEST_ITEM_SUPER_TYPE_ID`) shows its icon and quantity but no copy button |
| «Combates y mazmorras» | combat notes and dungeon notes; a dungeon note carries its boss image when one is known |
| «Otros» | every other note, as Torre wrote it; a note that is entirely a published page's title links it, and a note without a quantity links the multi-word titles it names inside the sentence (`linkNeedNotes`) |

`totalNeeds` and `guideItemNeeds` share one counter, `countNeeds`. `guideItemNeeds` returns the «Objetos» rows of a single guide, counted exactly as «Necesitarás» counts that guide alone, and adds to each row its Payload item ID and `held` (whether only the largest ask counts, see below). The [Dofus planner](../members/dofus-planner.md) uses it to build its shopping list from the quests of a route, and the checklist step needs use it too (see [Step needs from quest guides](../checklists/needs-from-guides.md)).

Notes with a quantity ("1 x Combate (solo).") are summed by their normalised label; notes without one ("Hechizo Captura de almas.") show once even when several guides repeat them, so nothing Torre wrote is lost. A note with and without a quantity are separate rows. Matching uses `needKey` (`src/lib/guides/need-notes.ts`), which ignores case, accents, punctuation and extra spaces, and happens after every guide is read, so the result does not depend on the order of the guides. `readNoteItems` finds the item IDs with `itemIdsByNameKey` (exported from `src/lib/game-data/name-key.ts`), which compares `nameKey` (`src/lib/game-data/name-key.ts`, the same key in SQL) of the DofusDB name and of Torre's corrected name against the notes' keys; the two catalog name indexes answer that query, so a note finds its item in the database the same way (`tests/integration/need-key-sql-parity.test.ts`, `tests/integration/item-name-index.test.ts`).

Notes inside a block never become items (`noteLines`). A note ending in «:» opens a block: with a quantity («1 x Varita ósea (o la receta):») it is a recipe and the block runs to the end, so the ingredients stay with it; without one («Ten preparado esto:») it only introduces a list and the block ends at the first line with a quantity. Block notes stay as text rows, together and in order.

Item quantities are counted per guide first:

- **Same guide, linked and noted.** When one guide links an item and also writes it in a note ("25 x Esquíritu majestuoso." in a guide that links 25), that is the same request: `guideAsks` takes Torre's note, larger or smaller than the linked quantity, never their sum, as the guide header does.
- **Consumed items sum across guides.** Each guide's ask is added up.
- **Items you only hold count once.** `onlyHeld` treats an item as held when DofusDB groups it as equipment (`itemGroup(superTypeId) === 'equipables'`: gear, pets, Dofus, trophies) or it is in `KEPT_ITEMS` (the climbing rope, 9935, which is not gear but is not used up either), and no single-quest row of the achievement has a `bring` objective for it. A quest that checks you own a Dofus Turquesa does not keep it, so the total takes the largest single ask instead of summing. A `show` objective («Enséñale») is not a `bring`: the NPC gives the item back, so it counts once too. An item without a DofusDB ID cannot be checked and sums as before. `rowsNeeds` builds the set of brought item IDs from the stored quest objectives through the exported `broughtItems`, which the planner also uses; `shownItems` returns the `show` items no `bring` objective keeps, which the checklist step needs use.

A dungeon note's boss image comes from `chooseDungeonBosses` (`src/lib/guides/dungeon-bosses.ts`, shared with quest guides and Dofus guides). If Torre picked a dungeon for that note in a quest guide's summary (`needs.dungeons`, «Mazmorras de las notas», see [Guide authoring](../cms/guide-authoring.md)), the pick wins; `dungeonPicks` joins the picks across guides by note key and drops a note whose guides picked different dungeons. Otherwise `dungeonChooser` (`src/lib/guides/dungeons.ts`) asks `dungeonMatches`, which runs up to three passes and stops at the first that finds anything:

1. Each part of the note (outside and inside parentheses) is compared, longest prefix first, with each dungeon's full name, then with its bosses' names, then with the endings of those names ("Mazmorra de Grunob" is the dungeon of Director Grunob). A one-word ending only counts when it is the whole part.
2. The same without filler words, in the note and in the names ("Mazmorra Ben Ripata").
3. Only for parts that say "Mazmorra" in the singular: a name variant (two or more words in order, at most one extra word and one typo, such as "Ring Eskarlata"), or else the given name of a single boss in the whole game.

A part that yields several dungeons is a doubt, and any doubt means the note does not match. The image is that of the boss the note matched by, when it has one, and otherwise the first boss of the dungeon with an image. The result now also names the dungeon and its boss, so the map can show the boss of a quest whose guide asks for a single dungeon (`questBoss`). A row with no dungeon or no boss image shows the generic dungeon icon. The same choice, with how each note matched, feeds the dungeon report of `pnpm data:refresh` and `pnpm data:dungeon-notes`.

## Components

`AchievementView` (`src/app/(frontend)/[slug]/AchievementView.tsx`) renders, inside a wrapper with the section color `--color-sec-logros`:

1. `PageStyle`, the page's own stylesheet (`achievement-page.pcss`) inlined in the HTML through `inlineCss`, because the `/<slug>` route already joins the CSS of all its pages into one file (see [Styles and shell](../frontend/styles-and-shell.md)).
2. A `<main class="quest lo">` with `pageSection('misiones')`, which marks «Misiones» as the current section in the header, holding one `<article>`:
   - A header (`lo__top`) with `AchievementTop` and, beside it, `AchievementMap`.
   - A body (`lo__body`) with `AchievementNotes` (Torre's intro and outro: the video first, then his notes, beside the quests), `AchievementQuestList`, `AchievementGoals` for an achievement without quests, an aside with `AchievementRewards` and `AchievementCounts` («Cuenta para»), and `AchievementNeedList`.
   - `QuestEnd`, the same ending as a quest guide.
3. `PageEnhancements` (the guide island, for copying names and the video facade) and, only in preview, `LivePreviewRefresh`.

The parts live in `src/components/achievement/page/`.

**`AchievementTop`** holds the breadcrumb, the title, the meta with the «Actualizado el» date (`contentDate(page).modified`), the `QuestDoneTag` the Premium island fills, the start line, a prerequisites sentence («Antes tienes que hacer A, B y C.», each linked, each with its quest ID in `data-q` so the island can mark the ones already done) and two buttons: «Empezar», to the first quest with a published guide (with no common quests, one per path, carrying `data-path` so CSS shows the chosen path's, and none for a path where one quest is enough), and a link down to «Necesitarás» with up to three icons of what has to be gathered.

**`AchievementMap`** draws the quests on the world map: who waits at each place with the numbers of their quests, and the route between them. The framing is CSS computed from the same numbers as the pure model, so the map shows without JavaScript; it is decorative, because everything it says is in the quest list. Pointing at a row lights its place and a place's number leads to its row, through CSS rules generated for the achievement's number of quests. With no map, the zone landscape shows instead; in the corner sits the egg of the Dofus the achievement rewards, when there is one with its guide. Opening a guide from its row makes the giver travel from the map to the guide's header (`quest-end.pcss`). Details are in [World map, tiles and quest routes](../frontend/world-map-and-routes.md).

**`AchievementQuestList`** is the numbered `<ol>` of quests: each `li.lo-quest` has its number, its title (linking the guide), its level, who gives it and its coordinates, plus `data-i` (its index), `data-path` and `data-q`. With paths it renders the common quests, then `Segments`, a fieldset of native radio buttons («Desde la misión N, ...», one per path, the first checked), then one list per path that continues the numbering. CSS on the checked radio (`:has` with `data-seg`) shows only the chosen path's quests, map stops and needs, without JavaScript, and a path's quests only fade in when it is chosen. On an alignment page the heading names each city's quests, the `asks` sentence follows it, the radio buttons carry the city's shield and colour (`data-cities`), each list item keeps its alignment number through `value`, and a path where one quest is enough carries `data-choice`. Bonta is checked in the HTML; `PageEnhancements` loads `city-memory.ts` only on these pages, and `rememberCity` checks the city last chosen in Metalogros or another achievement and stores each new choice in `sessionStorage` (`METALOGROS_CITY_KEY`).

**`AchievementNeedList`** («Necesitarás», anchored so the header button lands on it) shows, when anything is asked, the three groups and the kamas all together; with more than one asking quest, a second `Segments` switches between «Todo junto» and «Misión por misión», the second listing what each quest's guide alone asks for under its name. With paths, «Todo junto» shows the chosen path's total. Item names use `CopyName`, so a click copies the name for the game's search, except quest items, which cannot be searched; an item's detail shows under its name. Each row records which quests ask for it, which the Premium island uses to say what is still missing.

**`AchievementGoals`**: see below. **`AchievementRewards`** shows every reward item at once, without copy buttons. **`AchievementCounts`** lists the achievements this one counts for.

The intro and outro render through `GuideRichText`, so a «Vídeo» block in Torre's prose shows as the video facade that loads YouTube only on click, and a numbered list keeps its `start` (see [Design system components](../frontend/design-system-components.md)).

### An achievement without quests

Some achievements ask for no quest: the «Alineamiento» ones ask for an alignment rank or a level. DofusDB gives them no quest rows, so their pages have none. When Torre's text lists each city's quests, the page shows them as city paths (above). For a page with no quest rows and no city lists, `achievementPageView` returns `objectives`: the achievement's DofusDB `description` and its objective names in order, or null when DofusDB gives none. `AchievementGoals` renders them in place of the quest list as a plain list with no numbers or links, because the objectives are met together, not in steps. The header meta drops «0 misiones» and says how many objectives there are («2 objetivos»).

### The end of the page

`QuestEnd` (see [Guide page](../frontend/guide-page.md)) closes the page as it closes a guide: the done button marks every shown quest at once (the common ones and the first path's, joined with `joinQuestMarks`), except where one quest per city is enough, which has no such button, the next achievement of the metalogro shows as a scene with its landscape and first giver (`achievementEnding`, from `following`), and the chain lists the metalogro's achievements around this one. Visitors without Premium see `OverlayPromo` there instead of the button.

### Premium: what each character did

The markup is the same for everyone, because the page is ISR. For a Premium session, `use-account-start.ts` loads `premium-start.ts`, which loads `quest-done-island.ts` once the page has rows with quest IDs; that island loads the page's own chunk, `src/components/achievement/page/achievement-progress.ts`, when it finds `.lo__body`. Outside React, on the server markup, it:

- puts a mark button on each quest row and, when playing with the whole team, the faces of the characters still missing it, which open a menu;
- marks the done quests on the map and shows who waits at each place, which is where each character has to go on;
- turns the chosen path's «Empezar» into «Seguir con la misión N» and, with every quest done, into the next achievement;
- says in «Necesitarás» what is still missing;
- with two or more quests, adds the «Ocultar las hechas» switch (`hideDone` in `src/components/achievement/hide-done.ts`, the same switch and the same choice, kept in `localStorage`, as in Metalogros), which hides done rows with a smooth transition, keeps a row asked for by its anchor visible, and says when the shown list is empty.

Where one quest per city is enough (`isChoice` in `quest-rows.ts`), there is no «mark all» circle, no next quest and no faces on the map.

The other characters' progress comes from `team-island.ts` (`wholeTeam`); the ending button, the mark beside the title and «¿Con quién juegas?» are a guide's (`quest-done-island.ts`, `guide-who.ts`). `quest-rows.ts` gives both islands the rows that count now: the common ones and the chosen path's. See [Team progress](../members/team-progress.md) and [Checklist progress](../checklists/progress.md).

## Breadcrumb

`Breadcrumb` (`src/components/site/Breadcrumb.tsx`), rendered by `AchievementTop`, lists only the parents, because the `h1` below names the page; the current page goes only in the `BreadcrumbList` JSON-LD, with absolute URLs. On phones it shows only the direct parent, as a back link. The JSON-LD inside the `<script>` has `<` escaped so no name can close the tag.

An achievement page's parents are the index (`/metalogros`) and its metalogro, which is a panel of the index (`/metalogros#<slug>`).

### A guide's achievement

The guide loader calls `findGuideAchievement(payload, questId, own)` alongside its other reads. It finds the first published achievement page (by `order`, then `name`) whose quest rows contain the guide's quest, and returns the page, its metalogro, the row position, the number of rows, the quest chain around the quest (`chainRows`, `chainWindow` and `questChain` in `src/lib/achievements/chain.ts`, from the achievement DofusDB puts the quest in when it is another) and, after the last quest of that achievement, the next achievement of its metalogro (`findNextAchievement`).

- `guideBreadcrumb` builds "Metalogros / <metalogro> / <achievement page>" for the guide. If the achievement page is in `preparing` it has no public page, so the breadcrumb stops at the metalogro.
- The position and total feed the guide header's "Misión 2 de 3"; the chain and the next achievement feed the guide's ending.

## Tests

- `tests/unit/achievement-page.test.ts`: the view model, including the needs groups, kamas and per-quest needs.
- `tests/unit/achievement-map.test.ts` and `tests/unit/achievement-map-stops.test.ts`: the map model.
- `tests/unit/achievement-chain.test.ts`: the quest chain and its window.
- `tests/unit/achievement-dungeons.test.ts`: dungeon matching and Torre's picks.
- `tests/unit/achievement-components.test.tsx`: the parts.
- `tests/unit/achievement-progress.test.tsx`: the Premium island.
- `tests/unit/achievement-cities.test.ts` and `tests/unit/achievement-cities-view.test.ts`: the city lists and their paths; `tests/unit/city-memory.test.tsx`: remembering the city.
- `tests/e2e/cuentas-metalogros.spec.ts`: hiding what is done, from Metalogros to the achievement page.
- `tests/integration/achievement-page-queries.test.ts`: the queries with real access rules.
- `tests/e2e/logro.spec.ts`: the header (breadcrumb, title, prerequisites and the two buttons); the giver, title and map travelling to a guide; Torre's notes and the rewards beside the quests on desktop and the video first on phone; «Necesitarás» together by groups or quest by quest, also without JavaScript; copying a name without layout shift; quests linking only published guides; «Cuenta para» and the metalogro's chain at the end; the video facade; a hand-picked dungeon showing its boss; 404 for a `preparing` page; the phone breadcrumb; the common quests and the chosen path's, switching without JavaScript and fading in only when chosen; pointing at a quest lighting its place on the map; axe (WCAG 2.2 AA) in both modes. The zone background on achievement pages is covered by `tests/e2e/fondo-zona.spec.ts`.
