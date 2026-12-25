---
type: feature
title: Achievement page
description: How the shared /<slug> route renders a published achievement page, what it loads and caches, how the view model builds the header, the side sheet with «Necesitarás en total», the quest list and breadcrumb, and how a guide shows its achievement in its breadcrumb and "Misión N de M".
tags: [achievements, nextjs, routing, caching, breadcrumb, frontend]
sources:
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-c1bfd4657a71baffdcb8b818
    resource: repo://scripts/alignment/quest-numbers.ts
  - id: openwiki-source-bcacbc59a75c894fb379881b
    resource: repo://scripts/fix-alignment-numbers.ts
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
  - id: openwiki-source-10b98fc83fb5e49b777c3566
    resource: repo://src/components/achievement/achievement.css
  - id: openwiki-source-f22b7bdcf1597ce881ef1073
    resource: repo://src/components/achievement/AchievementParts.tsx
  - id: openwiki-source-4d5101e22a43d90e5f3610c9
    resource: repo://src/components/dofus/DofusGuideParts.tsx
  - id: openwiki-source-7ba3e6f5057719fdf70c6941
    resource: repo://src/components/game/game.css
  - id: openwiki-source-2c139f34b50dd107e988159d
    resource: repo://src/components/game/PageEnhancements.tsx
  - id: openwiki-source-10b141fabd87c71d7f0b8fd3
    resource: repo://src/components/game/quest-done-island.ts
  - id: openwiki-source-a19416c9f54c24ae8460b19b
    resource: repo://src/components/game/QuestDone.tsx
  - id: openwiki-source-2a67994ef743619f0decb35a
    resource: repo://src/components/site/Breadcrumb.tsx
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-34975589d0e682c3e93c6920
    resource: repo://src/endpoints/game-data-refresh.ts
  - id: openwiki-source-6c5141b803eb1f150eb8e36d
    resource: repo://src/lib/achievements/page.ts
  - id: openwiki-source-03d26eaf344f070f583d38ec
    resource: repo://src/lib/achievements/published.ts
  - id: openwiki-source-e73131df56ebe53f18c77bc5
    resource: repo://src/lib/achievements/queries.ts
  - id: openwiki-source-5adac35ccfda79779c93cc21
    resource: repo://src/lib/achievements/strings.ts
  - id: openwiki-source-68324a3fa51bb5d9e9de3695
    resource: repo://src/lib/checklists/progress/quest-mark.ts
  - id: openwiki-source-af2465572edd8138ad48c4b8
    resource: repo://src/lib/dofus-guides/page.ts
  - id: openwiki-source-d118161b5d38ff2095848286
    resource: repo://src/lib/game-data/correction.ts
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
  - id: openwiki-source-edbd66d9c855ba77b37d8bcb
    resource: repo://tests/integration/alignment-numbers.test.ts
  - id: openwiki-source-cc77052249edc8dcdc9064fb
    resource: repo://tests/unit/achievement-page.test.ts
  - id: openwiki-source-11e7656b6f45e0df5e5226e7
    resource: repo://tests/unit/alignment-quest-numbers.test.ts
generated: { by: "claude-code", at: "2026-12-25T09:00:32.948Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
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

Before rendering, the route passes the loaded data through `withSiteLinks` (`src/lib/site/site-links.ts`), so Torre's links to his own site become relative where this site serves the path (see [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md)), and then through `withTitleLinks` (`src/lib/site/rich-title-links.ts`) with the published titles from `loadTitleLinks`, so a text of Torre's that names a published page links it; the view model also receives those `titles` for its prerequisites, notes, rewards and cards (see [Published-title links](../frontend/title-links.md)). Each found page also renders `ArticleData`, the page's Article JSON-LD.

`slugMetadata` and `ArticleData` (both in `slug-page.tsx`) follow the same order through `slugSeo` (`src/app/(frontend)/[slug]/seo-data.ts`). For an achievement the title and description come from `achievementPageStrings.seo` with the page name and its number of quests; the canonical URL is `/<slug>` and Open Graph uses type `article` with the site name from «Ajustes del sitio» (`openGraphDefaults`, see [Site settings and index texts](../cms/site-copy.md)). The share image is the page's own card, `/<slug>/og`, drawn with the achievement's name over its zone background, and Twitter gets `summary_large_image` (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)). A preview sets `robots: { index: false, follow: false }`.

An achievement page in state `preparing` has no public page: the query filters it out for visitors, so the route returns 404.

## Loading and caching

The public `/<slug>` page is ISR: it is generated on the first visit and regenerated at most once a day (`revalidate = 86400`, the time Railway's CDN also keeps its HTML) or when a save expires its tags, which also schedules a purge of the CDN's HTML (see [Cache revalidation](../architecture/cache-revalidation.md)); it never reads the request (see [Request pipeline](../architecture/request-pipeline.md)).

`loadAchievementPage` (`src/lib/achievements/published.ts`) is wrapped in React `cache`, so the page and its metadata share one read per request. It reads only published pages, through `cachedDoc` (`src/lib/site/cached-read.ts`), the `unstable_cache` wrapper every page read shares, with two tags, the page's own `docTag('achievement-pages', slug)` (`achievement-pages:<slug>`) and `dataTag('achievement-pages')` (`data:achievement-pages`), both from `src/lib/site/doc-tag.ts`, and a one-day `revalidate` (`DATA_CACHE_REVALIDATE` from `src/lib/site/data-cache.ts`). The cache stores JSON, so the read's maps (the quest givers, the items the notes name and the dungeon bosses) are stored as pairs and rebuilt before rendering (`storeMaps` and `restoreMaps` in `src/lib/site/stored-maps.ts`). `cachedDoc` also warns before a read nears the 2 MB limit where Next stops storing it. The collection tag `achievement-pages` no longer marks this read: it marks only the lists every page shows (the menu, the counts, search and the indexes). Regenerating the page only rereads that cache, so Postgres gets no query while nobody publishes. The draft preview calls the same `readAchievement` without the cache, from `src/app/(frontend)/vista-previa/[slug]/preview-data.ts`.

The preview has its own loader in `src/app/(frontend)/vista-previa/[slug]/preview-data.ts`: with a panel session it calls `readAchievement(slug, { preview: { user } })` without the cache, so it gets the latest draft, including pages in `preparing`, and `hydrateAchievement(stored, true)` marks it as a preview. Without a session there is nothing to show and the route answers 404.

`unstable_cache` stores JSON, so the quest givers, the note items and the dungeon bosses travel as arrays of pairs and become `Map`s again after the read. The loader adds `SITE_URL` (`src/lib/site/origin.ts`, from `NEXT_PUBLIC_SITE_URL`) for the absolute URLs of the JSON-LD.

`readAchievementPage` (`src/lib/achievements/queries.ts`) always runs with the viewer's permissions (`overrideAccess: false`):

1. Return null for a reserved or malformed slug (`isGuideSlug`).
2. Find the page by slug at depth 2. A visitor gets `draft: false` and `state: published` only. Its metalogro is populated with only `name` and `slug`: the whole document would bring every loose guide it lists.
3. Load the pages of the same metalogro, sorted by `order` then `name`, with only the achievement icon, quest `levelMin` and their Torre corrections populated.
4. Load the published guides of the page's quests and of their prerequisites, with each guide's "Necesitarás" items, notes and dungeon picks.
5. Load the NPCs that start each quest, keyed by DofusDB ID.
6. Read the game items whose exact name a note uses (`readNoteItems`) and the boss image of each dungeon note (`readDungeonBosses` in `src/lib/guides/dungeon-bosses.ts`), passing Torre's dungeon picks from the guides.
7. Resolve the zone background with `readZoneBackground`: the page's own `background` wins, otherwise the subarea of the first quest in its list (`achievementZoneQuest` in `src/lib/zones/background.ts`). It runs inside the cached read, so a visit costs no extra query (see [Zone background](../frontend/zone-background.md)). A cache entry stored before the field existed has no `zoneBackground` and renders without one.

### Revalidation

Saves expire only what changed for a visitor (see [Cache revalidation on publish](../architecture/cache-revalidation.md)). `achievementPagesRevalidation` in `src/collections/revalidate-guides.ts` compares the published row before and after the save:

- A draft, or a page never published, expires nothing.
- A change only in fields this page alone shows (`intro`, `outro`, `prerequisites`, `rewards`, `background`, `importSnapshot`, `contentUpdatedAt`) expires this page's tag and the sitemap.
- Publishing, unpublishing, deleting or changing any other field expires this page, the achievement pages of the same metalogro and the guides of its quests (`pagesShowingAchievementPage`), plus the data of every Dofus guide and checklist. A change to a field the lists read (`_status`, `name`, `slug`, `state`, `group`, `order`, `quests`, `paths`, `achievement`; the metalogros index splits each achievement's rows by its paths) also expires the `achievement-pages`, `guide-pages` and `dofus-guides` list tags.

A quest guide's shared change expires the achievement pages that show it (its quest's page, the pages whose quests need it, and the pages that link it in their prerequisites), and a metalogro whose name or slug changes expires its achievement pages. Changing or deleting a media file still expires every guide, achievement page, Dofus guide, checklist and standalone page, because no lookup can tell where a file shows.

Outside a Next request (scripts, the import, tests) `revalidateTag` throws a "static generation store missing" invariant; `expire` ignores that one error and rethrows any other. Writes made outside the server show within the one-day data cache, or at the next deploy, which starts with an empty cache. A «Corrección de Torre» saved in the panel and the panel's «Traer ahora» refresh expire the game-data pages, this one included, through `revalidateGameData` (see [Torre corrections](../data/torre-corrections.md)).

## The view model

`achievementPageView` (`src/lib/achievements/page.ts`) is pure code: it turns the loaded documents into what the components render and never invents a missing value.

- **Header meta**: "N misiones" (the stored rows), the level range of all the cards, common and per path when known (a row's level is the lowest `levelMin` of its alternatives), and the points when positive.
- **Facts** (reused from the guide's `QuestFacts` data): Prerrequisitos and Recompensas. They go in the side sheet with «Necesitarás en total», not in the header.
  - Prerequisites: the rows Torre wrote in the page's «Prerrequisitos», each linked to its guide when a visitor can see it; a row with a chosen but unpublished guide has no link, and a row with no guide links the published page its text names (`prerequisiteLink`). With no rows, the quests required by the page's quests that are not part of the achievement, deduplicated, each linked to its published guide when there is one.
  - Rewards: experience, kamas and items from the page's `rewards`; an item row links the published page named like the item (`linkRewardItems`).
- **Necesitarás en total** (`achievementNeeds`, below).
- **Quest cards**: one per quest row, built by the exported `questCards`, with its number, level, title and the NPC render of its giver. The title is the name Torre gave the row, or the quest's name when he left it empty. The card links to a published guide when the row has one quest with a guide, or when every alternative of the row leads to the same guide (Torre writes one guide for all and links it to one of them); alternatives that lead to different guides get no link (`rowGuide`). A card still without a link takes one from the published quest guide whose title matches its own (`linkCardTitles`), never from an achievement or Dofus guide of the same name and never the page itself; the Dofus guide page reuses it. Each card also carries `questIds`, the row's DofusDB quest IDs without repeats (`rowQuestIds`, from each quest's `dofusId`), so a row of alternatives counts as done with any of them. A row that `questRows` marked `all` (the DofusDB achievement lists its quests in different objectives, see [Achievement data model](achievement-data.md)) also carries `allQuests`, and counts as done only when every quest is.
- **Paths** («Vías»): when the page names two or more paths and a row splits (see [Achievement data model](achievement-data.md)), `splitPaths` divides the rows. `quests` then holds only the common rows, and `paths` holds one entry per path with its name, «N misiones - Niveles X a Y», its cards (numbered after the common ones) and its own «Necesitarás en total» (the common rows plus its own). The [Dofus guide page](../dofus-guides/dofus-guide-page.md) reuses `questRows`, `questCards` and `cardLevels` for the quests of each achievement it lists.
- **Metalogro list**: the metalogro's pages in order (`group.items`). The current one is marked; one that is not `published` is disabled, without a link. The page does not render this list; it only feeds previous and next.
- **Previous and next**: the neighbours of the current page in that list. A neighbour that is not published shows dimmed with "En preparación" and no link.
- **Counts for**: the game achievements that require this one, from the DofusDB achievement's `countsFor`.

Every game record the view model reads (quests, the achievement icon, NPC renders, items) goes through `shown`: `corrected` puts Torre's correction (name, level, image) on top, and a record he hid (`hiddenByTorre`) is dropped, so a hidden quest leaves its row and a hidden item leaves «Necesitarás en total», where its note stays as text (see [Torre corrections to DofusDB data](../data/torre-corrections.md)).

### Necesitarás en total

`achievementNeeds` gathers what the published guides of the single-quest rows ask for. Rows with alternatives are skipped, because nobody knows which class quest you will do. The same function feeds the dungeon report of `pnpm data:refresh` (see [Achievement data model](achievement-data.md#dungeon-report)), so the page and the report agree.

`totalNeeds` sorts everything into three groups (`AchievementNeeds`):

| Group | What goes in |
|---|---|
| «Objetos» | the items the guides link; a quantified note that names one of them ("2 x Dragopavo pelirrojo.") counts for it; a note whose text names a game item (with or without a quantity, with or without a trailing parenthesis) becomes that item, with its icon; the parenthesis goes under the name as its detail; a quest item (`QUEST_ITEM_SUPER_TYPE_ID`) shows its icon and quantity but no copy button |
| «Combates y mazmorras» | combat notes and dungeon notes; a dungeon note carries its boss image when one is known |
| «Otros» | every other note, as Torre wrote it; a note that is entirely a published page's title links it, and a note without a quantity links the multi-word titles it names inside the sentence (`linkNeedNotes`) |

`totalNeeds` and `guideItemNeeds` share one counter, `countNeeds`. `guideItemNeeds` returns the «Objetos» rows of a single guide, counted exactly as «Necesitarás en total» counts that guide alone, and adds to each row its Payload item ID and `held` (whether only the largest ask counts, see below). The [Dofus planner](../members/dofus-planner.md) uses it to build its shopping list from the quests of a route.

Notes with a quantity ("1 x Combate (solo).") are summed by their normalised label; notes without one ("Hechizo Captura de almas.") show once even when several guides repeat them, so nothing Torre wrote is lost. A note with and without a quantity are separate rows. Matching uses `needKey` (`src/lib/guides/need-notes.ts`), which ignores case, accents, punctuation and extra spaces, and happens after every guide is read, so the result does not depend on the order of the guides. `readNoteItems` finds the item IDs with `itemIdsByNameKey`, which compares `nameKey` (`src/lib/game-data/name-key.ts`, the same key in SQL) of the DofusDB name and of Torre's corrected name against the notes' keys; the two catalog name indexes answer that query, so a note finds its item in the database the same way (`tests/integration/need-key-sql-parity.test.ts`, `tests/integration/item-name-index.test.ts`).

Notes inside a block never become items (`noteLines`). A note ending in «:» opens a block: with a quantity («1 x Varita ósea (o la receta):») it is a recipe and the block runs to the end, so the ingredients stay with it; without one («Ten preparado esto:») it only introduces a list and the block ends at the first line with a quantity. Block notes stay as text rows, together and in order.

Item quantities are counted per guide first:

- **Same guide, linked and noted.** When one guide links an item and also writes it in a note ("25 x Esquíritu majestuoso." in a guide that links 25), that is the same request: `guideAsks` takes Torre's note, larger or smaller than the linked quantity, never their sum, as the guide header does.
- **Consumed items sum across guides.** Each guide's ask is added up.
- **Items you only hold count once.** `onlyHeld` treats an item as held when DofusDB groups it as equipment (`itemGroup(superTypeId) === 'equipables'`: gear, pets, Dofus, trophies) and no single-quest row of the achievement has a `bring` objective for it. A quest that checks you own a Dofus Turquesa does not keep it, so the total takes the largest single ask instead of summing. A `show` objective («Enséñale») is not a `bring`: the NPC gives the item back, so it counts once too. An item without a DofusDB ID cannot be checked and sums as before. `achievementNeeds` builds the set of brought item IDs from the stored quest objectives.

A dungeon note's boss image comes from `chooseDungeonBosses` (`src/lib/guides/dungeon-bosses.ts`, shared with quest guides and Dofus guides). If Torre picked a dungeon for that note in a quest guide's summary (`needs.dungeons`, «Mazmorras de las notas», see [Guide authoring](../cms/guide-authoring.md)), the pick wins; `dungeonPicks` joins the picks across guides by note key and drops a note whose guides picked different dungeons. Otherwise `dungeonChooser` (`src/lib/guides/dungeons.ts`) asks `dungeonMatches`, which runs up to three passes and stops at the first that finds anything:

1. Each part of the note (outside and inside parentheses) is compared, longest prefix first, with each dungeon's full name, then with its bosses' names, then with the endings of those names ("Mazmorra de Grunob" is the dungeon of Director Grunob). A one-word ending only counts when it is the whole part.
2. The same without filler words, in the note and in the names ("Mazmorra Ben Ripata").
3. Only for parts that say "Mazmorra" in the singular: a name variant (two or more words in order, at most one extra word and one typo, such as "Ring Eskarlata"), or else the given name of a single boss in the whole game.

A part that yields several dungeons is a doubt, and any doubt means the note does not match. The image is that of the boss the note matched by, when it has one, and otherwise the first boss of the dungeon with an image. A row with no dungeon or no boss image shows the generic dungeon icon. The same choice, with how each note matched, feeds the dungeon report of `pnpm data:refresh` and `pnpm data:dungeon-notes`.

## Components

`AchievementView` (`src/app/(frontend)/[slug]/AchievementView.tsx`) renders the breadcrumb, `AchievementHeader` (the achievement icon, title, "3 misiones - Niveles 15 a 25 - 10 puntos" and the «Actualizado el» date from `contentDate(page).modified`), `AchievementSheet`, and a `logro__body` with Torre's `intro`, `AchievementQuests` (the numbered quest list, only when the page has quest rows or paths; two columns read top to bottom from four quests when there are no paths) or `AchievementObjectives`, his `outro`, `AchievementCountsFor` ("Cuenta para") and `AchievementNav` (previous and next, labelled "Logros de <metalogro>"). There is no list of the metalogro's pages. When the page has a zone background, `ZoneBackground` renders first inside the page wrapper, before `<main>`. The `<main>` carries `pageSection('misiones')`, which marks «Misiones» as the current section in the header. The parts live in `src/components/achievement/AchievementParts.tsx` and their styles in `achievement.css`, which the Dofus guide page shares (`logro`, `logro__main`, `logro__prose`, `logro--sheet`). Two parts are exported for the Dofus guide page: `SheetFold`, one foldable part of the sheet (a `<details data-sheet>` whose summary is the part title with a chevron, closed in the HTML), and `NumberedQuests`, the numbered list itself. `NumberedQuests` takes rows of a key, an optional number (without one the diamond stays empty), whether the title link covers the row, what goes in the NPC slot and the text, plus a `columns` flag; `AchievementQuests` passes it the quest cards with `columns` from four quests and no paths, and the Dofus guide always draws one column.

With paths, `AchievementQuests` renders the common quests, then a line with a fork icon («Desde la misión N, las misiones dependen de la vía que elijas.») and one card per path (`lq__path`) with its name, meta and its numbered quests, which continue the numbering and hues of the common list. The page's section color is `--color-sec-logros`.

### An achievement without quests

Some achievements ask for no quest: the «Alineamiento» ones ask for an alignment rank or a level. DofusDB gives them no quest rows, so `pnpm achievements:alineamiento` creates their pages (see [Achievement prose import](../data/achievement-prose-import.md)). For a page with no quest rows, `achievementPageView` returns `objectives`: the achievement's DofusDB `description` and its objective names in order, or null when DofusDB gives none. `AchievementObjectives` renders them in place of the quest list as a plain list with no numbers or links, because the objectives are met together, not in steps. The header meta drops «0 misiones» and says how many objectives there are («2 objetivos»), and the previous and next cards of such a page count objectives instead of quests (`GroupItem.objectives`).

### Alignment quest numbers

On Squarespace, `/metalogro-alineamiento` numbered the 100 alignment quests of each side (Bonta and Brakmar), and players look quests up by that number. That page is now `/metalogros#alineamiento`, which lists only the achievements. Each rank page (`en-guardia` to `servicio-a-la-comunidad`) carries, in Torre's intro or outro, one bullet list per side whose first item is just «Brakmar:» or «Bonta:», followed by its ten quests.

`pnpm alignment:numbers` (`scripts/fix-alignment-numbers.ts`, logic in `scripts/alignment/quest-numbers.ts`) puts those numbers back. `ALIGNMENT_FIRST_NUMBER` maps each rank page's slug to its first number (1, 11, ..., 91, the same on both sides, checked against the 2026-12-01 crawl). `numberAlignmentLists` turns a list that matches exactly (a bullet list of eleven items whose first item is the side label) into the label as a paragraph and a numbered list starting at that number, each item carrying its `value`. Any other list is left alone, and a list already numbered is no longer a bullet list, so a second run changes nothing.

Without `--apply` the script only reports. With it, a page whose latest version is published is saved published; when a draft is pending only the draft changes, so the published page changes when Torre publishes it; a page that was never published is left alone. It uses the same database guards as the other data scripts and, because Railway's Postgres is reachable only on the private network, runs inside the `web` service (`railway ssh`).

The numbered list keeps its start on the site: `GuideRichText` renders a number list with its `start` and sets `--ol-digits` so the indent grows with the longest number (see [Design system components](../frontend/design-system-components.md)).

### Hues

Each list item takes one of the eight theme hues in order through `--v` (`--color-hue-1` to `--color-hue-8`, repeating every eight; the rules sit at the end of `achievement.css`): the quest rows (`.lq__item`), the objectives of an achievement without quests (`.lobj__item`), the «Necesitarás en total» rows, the «Cuenta para» achievements (`.metas`) and the previous and next cards. The Dofus guide's quests use the same `.lq__item` rows through `NumberedQuests`, so they take the hues too. A quest's number sits in a filled diamond of its hue (`.lq__n::before`, rotated 45 degrees) with the number in `--color-on-hue`. The previous and next cards (`.lnav__card`) take a 2px border and an eyebrow in their hue; on hover the eyebrow turns to ink, because a deep light-mode hue drops under 4.5:1 on `--color-raised`. The sheet's part titles take the same hues as the guide header's parts (`game.css`): Prerrequisitos `--color-hue-5`, «Necesitarás en total» `--color-hue-1` and the rewards `--color-hue-2`. Checklists never use hues.

The rules between the sheet's parts, under the header and along the quest list use `var(--zone-rule, var(--color-line))`, so over a zone background they stay at 3:1 against the landscape.

### The sheet

`AchievementSheet` is the page's "ficha" (option C of the compact achievement design in `DESIGN.md`). It holds, in this order:

1. «Prerrequisitos», foldable.
2. «Necesitarás en total», foldable, with its groups. With paths, it starts with one radio button per path (the first checked) and shows only the selected path's total, through CSS and without JavaScript (`PathNeeds`); a path whose quests ask for nothing says «Nada más.».
3. «Recompensas del logro», always visible, last.

An empty part is not rendered; with nothing to show there is no sheet (`hasSheet`, which with paths counts «Necesitarás en total» when any path needs something), and the page stays one column. When the sheet exists, the main element gets `logro--sheet`:

- **From 64rem (desktop)** the sheet is a 20rem column against the right gutter, and the quest column takes the rest and grows with the window, so a wide screen leaves no empty strip on the right. The quests sit right under the title. The CSS shows its parts open, and `PageEnhancements` sets every `details[data-sheet]` open and stops a click on its summary from folding it, so the open state is also what assistive tech reads.
- **Below 64rem (phone and tablet)** the sheet sits between the header and the rest of the page, with Prerrequisitos and «Necesitarás en total» as one collapsed row each that opens on tap. The rewards stay visible at the end.

The folds are `<details>` elements closed in the HTML, so the page works without JavaScript.

Inside «Necesitarás en total», each non-empty group has its title. Items and combats keep an icon slot aligned with the first line of text, a matched dungeon shows its boss, and a quantity renders as a bold "3 ×" before the text. «Otros» has no icons and renders linked notes through `LinkedText`. Item names use `CopyName`, so a click copies the name for the game's search, except quest items, which cannot be searched; an item's detail shows in parentheses under its name.

The intro and outro render through `GuideRichText`, so a «Vídeo» block in Torre's prose shows as the video facade that loads YouTube only on click.

The page's only client island is the guide's `PageEnhancements`, here for the rewards bag, copying names and the sheet's open state; `LivePreviewRefresh` renders only in preview.

### Quest done marks

The quest list takes part in «Misiones hechas en toda la web» (see [Checklist progress](../checklists/progress.md)). `NumberedQuests` writes each row's `questIds` into a `data-q` attribute through `questMarkAttr` in `src/lib/checklists/progress/quest-mark.ts`: space-separated for alternatives, joined with `+` for a row that asks for all of them, and `AchievementQuests` renders one `QuestListLock` under its heading: a line that says what Premium gives with «Ver Premium». The markup is the same for everyone, because the page is ISR; CSS on `html[data-premium]` decides whether the lock shows. The marks themselves come from `quest-done-island.ts`, which `use-account-start.ts`, the part of the account button that starts with a session, imports only for a Premium member and only once the page shows a row with quest IDs. The marks themselves come from the Premium quest-done island, which the header account button loads only for a Premium session and which reads the `data-q` rows, not from the page's own islands.

## Breadcrumb

`Breadcrumb` (`src/components/site/Breadcrumb.tsx`) lists only the parents, because the `h1` below names the page; the current page goes only in the `BreadcrumbList` JSON-LD, with absolute URLs. On phones it shows only the direct parent, as a back link. The JSON-LD inside the `<script>` has `<` escaped so no name can close the tag.

An achievement page's parents are the index (`/metalogros`) and its metalogro, which is a panel of the index (`/metalogros#<slug>`).

### A guide's achievement

The guide loader calls `findGuideAchievement(payload, questId)` alongside its other reads. It finds the first published achievement page (by `order`, then `name`) whose quest rows contain the guide's quest, and returns the page, its metalogro, the row position and the number of rows.

- `guideBreadcrumb` builds "Metalogros / <metalogro> / <achievement page>" for the guide. If the achievement page is in `preparing` it has no public page, so the breadcrumb stops at the metalogro.
- The position and total feed the guide header's "Misión 2 de 3".

## Tests

- `tests/unit/achievement-page.test.ts`: the view model, including the needs groups.
- `tests/unit/achievement-dungeons.test.ts`: dungeon matching and Torre's picks.
- `tests/unit/alignment-quest-numbers.test.ts`: the side lists become a label and a numbered list from the page's first number, other lists stay, a second pass changes nothing, and the 100 quests of each side split ten per rank page.
- `tests/integration/alignment-numbers.test.ts`: the dry run saves nothing, a published page is saved published and a pending draft only in its draft, and a second run changes nothing.
- `tests/unit/achievement-components.test.tsx`: the parts.
- `tests/integration/achievement-page-queries.test.ts`: the queries with real access rules.
- `tests/e2e/logro.spec.ts`: breadcrumb and header with the sheet beside the quests on desktop; on phone and tablet, Prerrequisitos and «Necesitarás en total» collapsed and the rewards last and visible; the sheet without JavaScript; fold animation and reduced motion; the three needs groups with «Otros» on one line; copying a name without layout shift; quest cards linking only published guides; quest numbers in diamonds of their hue, the sheet titles in their part's hue and the previous and next cards with their hue border; no metalogro list, with "Cuenta para" and previous/next in the quest column; Torre's prose with the video facade; a hand-picked dungeon showing its boss; 404 for a `preparing` page; the phone breadcrumb; axe (WCAG 2.2 AA) in both modes. The zone background on achievement pages is covered by `tests/e2e/fondo-zona.spec.ts`.
