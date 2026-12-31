---
type: feature
title: Metalogros index
description: The /metalogros page as the game world map with each zone's character beside a list of zones and their achievement pages and guides, how its view is computed and cached, the lazily loaded map, zone, search and level controllers, and the Premium per-character progress.
tags: [achievements, metalogros, frontend, search, caching, islands, world-map]
sources:
  - id: openwiki-source-7382aecd8b46a81ca66efc96
    resource: repo://lighthouserc.cjs
  - id: openwiki-source-d58c76bf2bc4ac48ca2b55f8
    resource: repo://scripts/build-metalogros-art.ts
  - id: openwiki-source-9773b2492baf0cdbff83bf09
    resource: repo://scripts/build-territories.ts
  - id: openwiki-source-93873b18f46661549e12a3c0
    resource: repo://src/app/(frontend)/index-route.ts
  - id: openwiki-source-be63b47a28a2e8db31b2a5e2
    resource: repo://src/app/(frontend)/metalogros/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-9b923b1b94b0a51e3bba4f7f
    resource: repo://src/components/achievement/metalogros-cities.ts
  - id: openwiki-source-809de155f3aabf19c8c4ca72
    resource: repo://src/components/achievement/metalogros-city-progress.ts
  - id: openwiki-source-069bf000036d1732dbab374c
    resource: repo://src/components/achievement/metalogros-class.ts
  - id: openwiki-source-7cf9751cbe5893cfea0a2538
    resource: repo://src/components/achievement/metalogros-find.ts
  - id: openwiki-source-11c1affdba8c173ac79e50b7
    resource: repo://src/components/achievement/metalogros-hide.ts
  - id: openwiki-source-4a7e6e714b8e64d342742363
    resource: repo://src/components/achievement/metalogros-live.ts
  - id: openwiki-source-30ab88efae7d20dee974375c
    resource: repo://src/components/achievement/metalogros-progress.ts
  - id: openwiki-source-cac9211d39e6194d353344a6
    resource: repo://src/components/achievement/metalogros-zones.ts
  - id: openwiki-source-d66feded03d7148d9e33d2e9
    resource: repo://src/components/achievement/MetalogrosCities.tsx
  - id: openwiki-source-3cc478c513a72dc3310dfa44
    resource: repo://src/components/achievement/MetalogrosClasses.tsx
  - id: openwiki-source-b8e52bc64cf2890509532ce9
    resource: repo://src/components/achievement/MetalogrosIndex.tsx
  - id: openwiki-source-0391870516225da61a963c2c
    resource: repo://src/components/achievement/MetalogrosIsland.tsx
  - id: openwiki-source-33ad69e2807a127e73d52945
    resource: repo://src/components/achievement/page/city-memory.ts
  - id: openwiki-source-10b141fabd87c71d7f0b8fd3
    resource: repo://src/components/game/quest-done-island.ts
  - id: openwiki-source-ce2ee886d95f9c8c3cd2d7d4
    resource: repo://src/lib/achievements/cities.ts
  - id: openwiki-source-e36a87822d87ba4b050e192e
    resource: repo://src/lib/achievements/class-quests.ts
  - id: openwiki-source-de1ab728373445a11dfca3ba
    resource: repo://src/lib/achievements/completion.ts
  - id: openwiki-source-2e6b060ddd07656baa6c2221
    resource: repo://src/lib/achievements/map-stops.ts
  - id: openwiki-source-2c17fa8f405d957fd0732bd8
    resource: repo://src/lib/achievements/metalogros-anchor.ts
  - id: openwiki-source-354582cb43f2675b35ef6548
    resource: repo://src/lib/achievements/metalogros-levels.ts
  - id: openwiki-source-f32f17a5240049daa960c565
    resource: repo://src/lib/achievements/metalogros-search.ts
  - id: openwiki-source-5471b2388f699051910e329b
    resource: repo://src/lib/achievements/metalogros.ts
  - id: openwiki-source-e73131df56ebe53f18c77bc5
    resource: repo://src/lib/achievements/queries.ts
  - id: openwiki-source-5adac35ccfda79779c93cc21
    resource: repo://src/lib/achievements/strings.ts
  - id: openwiki-source-f6377e07c852d684a158d250
    resource: repo://src/lib/achievements/zone-areas.ts
  - id: openwiki-source-5cc799f7ddb2a69768629f18
    resource: repo://src/lib/achievements/zone-places.ts
  - id: openwiki-source-74617dd61aed35536e30e4de
    resource: repo://src/lib/search/read-index.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-cf2cbbdb1dcdabf3a2d7fb52
    resource: repo://tests/e2e/metalogros.spec.ts
  - id: openwiki-source-3ca2d64fa24d6a611b39577f
    resource: repo://tests/unit/achievement-completion.test.ts
  - id: openwiki-source-e296622f948b01c525761655
    resource: repo://tests/unit/metalogros-anchor.test.ts
  - id: openwiki-source-17863f3999249d0d7439746c
    resource: repo://tests/unit/metalogros-index.test.ts
  - id: openwiki-source-a1ead0c1e033aef609146559
    resource: repo://tests/unit/metalogros-search.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Metalogros index

`/metalogros` is the index of Torre's metalogros (`achievement-groups`, see [Achievement data model](achievement-data.md)): his game zones and stories in three groups, each with its achievement pages and loose guides. Since the 2.0 redesign it is the game's world map: each zone's character stands on the map, and beside it a list of zones; picking one moves the camera to it and turns the list into its achievements. The route is reserved in `src/lib/guides/slug.ts`, so no guide, achievement page or metalogro can take the slug.

## Route and cache

`src/app/(frontend)/metalogros/[[...ruta]]/page.tsx` is an optional catch-all route only so the build, which has no database, renders nothing: `generateStaticParams` returns no params (`noStaticIndex` in `src/app/(frontend)/index-route.ts`), the first visit generates the page and Next keeps it (ISR, `revalidate = 86400`: regenerated at most once a day, the time Railway's CDN also keeps it, or when a save expires its tags and purges the CDN's HTML; see [Cache revalidation](../architecture/cache-revalidation.md)), and `onlyIndex` answers 404 for any longer address such as `/metalogros/x` (see [Request pipeline](../architecture/request-pipeline.md)). The page builds its metadata with `indexMetadata` (canonical `/metalogros`, Open Graph type `website`): the title and description come from the «Portada e índices» global and the site name and share image from «Ajustes del sitio» (see [Site settings and index texts](../cms/site-copy.md)). It renders `MetalogrosIndex` in the achievements section color, passing the index's title and lead from the same global (without them the component falls back to `indexTextDefaults.metalogros`) and the media base URL for the map tiles (`mediaBaseUrl`, empty locally and in tests, where only the Twelve's drawing shows).

The whole computed view is cached: `loadMetalogros` in `src/app/(frontend)/site-data.ts` wraps `metalogrosIndexView(await readMetalogrosIndex(payload))` in `cachedList` (`src/lib/site/cached-read.ts`, the `unstable_cache` wrapper shared by every list and index) under the `achievement-pages` tag with the shared one-day `revalidate` (`DATA_CACHE_REVALIDATE` in `src/lib/site/data-cache.ts`), and `warnNearCacheLimit` warns before the view nears the 2 MB size where Next stops storing it. The home page's world map reads the same cached view (see [Home page](../frontend/home-page.md)). The hooks that expire that tag (achievement pages, metalogros, quest guides and media) therefore also refresh the index; see [Achievement page](achievement-page.md#revalidation).

## What it reads

`readMetalogrosIndex` (`src/lib/achievements/queries.ts`) reads as a visitor (`draft: false`, `overrideAccess: false`):

- the published metalogros at depth 2, with only the representative's name and image populated (`renderRight` for an NPC, `image` for a monster);
- every published achievement page with a metalogro, sorted by `order` then `name`, including pages in `preparing` (they show dimmed), with the achievement icon, its DofusDB objectives and quest objectives, and each quest's `dofusId`, name, level and positions;
- the intro and outro of the pages with a metalogro and no quest rows, passed through `withCityQuests` (the same as the [achievement page](achievement-page.md)), so an alignment page gets its Bonta and Brakmar quests from Torre's text; each quest also brings its `startCriterion`, which tells a class quest;
- every published quest guide, sorted by title, with its `title`, `slug` and quest (level, repeat, game category and first start subarea). The metalogro read populates each metalogro's `guides` with only their `slug`, and the titles come from this one query: populating them whole brought every block and image of hundreds of guides on each read. The view uses it for each zone's «Otras guías», for placing the guides no achievement holds and for the guides the search finds outside any achievement row;
- the subareas, for the ones that lie in a world other than the main one (`elsewhere`), so their positions are not placed on the world map, and the game area of each (`areas`), so a guide can be placed in its zone.

## The view model

`metalogrosIndexView` (`src/lib/achievements/metalogros.ts`) is pure code. For each metalogro it builds a zone:

- **Achievements**: each page with its quest count and level range (`levels`, the start levels the level filter uses). A page not in state `published` is `off`: listed, without a link. A page that is not off also carries `rows`, its quest rows as DofusDB quest IDs (see [Per-character progress](#per-character-progress-premium)), `more` when its quests are not enough to know it is complete, and `stops`, the places its quests pass through on the world map (`mapStops` in `src/lib/achievements/map-stops.ts`, each place once and in order, an interior at its door, leaving out the subareas in another world).
- **Guides**: the metalogro's loose guides, plus every published guide that no achievement holds, Torre placed in no zone and no city lists, placed by where its quest starts (`zoneOfQuest` in `src/lib/achievements/zone-areas.ts`, from the game areas and subareas of each zone and, for a season's quests, their game category; a guide the game does not place only shows in the search). Each is linked with its level and repeat («Nivel 100 · Diaria»), sorted by level, those without a level first. A guide already in a city path of the zone is left out.
- **Cities**: an alignment page (one with `cities`, see [Achievement data model](achievement-data.md)) carries one entry per city with its quests (alignment number, title, order, link and progress mark) and a meta («Misiones 1 a 10», or the level range for orders); a page whose cities are grouped by orders is an `order`, where one quest is enough. A zone with such pages is marked `cities`.
- **Class quest**: `classQuests` in `src/lib/achievements/class-quests.ts` finds, among the rows of a zone's published pages, the row where each quest can only be started by a different class (the game's start criterion `PG=<class>`) and returns each class with its quest's guide, so nobody writes it by hand. Astrub has one.
- **Anchor**: the slug without `metalogro-` (`metalogro-astrub` becomes `#astrub`).
- **Aliases**: the other forms of that anchor that open the same zone, from `slugAliases` in `src/lib/redirects/lost-letters.ts`: the Squarespace form that lost its «ñ» (`montaa-de-los-koalaks` for `montana-de-los-koalaks`) or the corrected form while the data is still being fixed (see [Redirects and SEO](../operations/redirects-and-seo.md)).
- **Art**: the representative's image; if none, the icon of the first achievement with one. The component adds a fallback for the zones without a representative yet (`ZONE_FIGURES` in `src/lib/achievements/zone-figures.ts`).
- **Counts**: "N logros · M misiones", where quests are the pages' quest rows, the city quests and the zone's guides. A zone with no achievements shows its quest count instead. A zone also has its level range across its achievements.
- **Preparing**: a metalogro whose `state` is not `published` gets a quiet label, either "En preparación" or "En preparación: X de sus Y logros" when some of its pages are published. It is fully `off`, with no zone to open, only when it is preparing and has no published page and no guide.

Game records go through `shown`, as on the achievement page: Torre's correction (name, level, image) wins, and a quest, representative or achievement he hid is left out (see [Torre corrections to DofusDB data](../data/torre-corrections.md)).

Zones fall into three sections by `section` (default `zones`): `stories` sorted by `order` and then name, `zones` and `seasonal` alphabetically with a Spanish collator.

The view also builds the search data, compact so it can ship inside the page:

| Key | Row |
|---|---|
| `z` | zone name, anchor, counts, `1` when off |
| `a` | achievement name, zone name, href, quest count, `1` when off |
| `q` | quest name, position in its achievement, index of the achievement in `a`. A row gives one entry for the name Torre gave it and one for each quest it groups (with Torre's correction), without repeats, so «Recolección en…» and each quest inside it are found; a city quest gives one with its alignment number |
| `g` | guide title, href, zone name (empty for a guide in no zone): the published guides not already found through the row of a published achievement page |

An achievement is off when its zone is off or the page is not published. An alignment achievement's quest count is one city's quests, or one for orders.

`g` lists first each zone's «Otras guías» with that zone's name, in section order, then the remaining published guides alphabetically. A guide is left out when a quest row of a published (not off) page already has its name, compared without accents or case, and each href appears once. `g` is optional in the type: a page an old browser cache kept may not carry it.

The same `z` and `a` rows also feed the site-wide search of the header and home page. `achievementSearchRows` in `src/lib/search/read-index.ts` builds this view from `readMetalogrosIndex`, drops every row marked off, and keeps achievements as `[name, slug, metalogro, quests]` and metalogros as `[name, anchor, counts]`. The header and home searches therefore list exactly the achievements and metalogros this page opens (see [Site shell and search](../frontend/site-shell-and-search.md)).

## Server HTML

`MetalogrosIndex` (`src/components/achievement/MetalogrosIndex.tsx`) renders a `<main class="wm">` with `pageSection('misiones')`, so the header marks «Misiones» as the current section, in two parts:

- **The map** (`wm__map`, decorative and `aria-hidden`): the world drawing (`worldArt`, an AVIF in two widths loaded with high priority), an empty SVG for the zone outlines, and one `Pin` per live zone placed at its character's feet (`ZONE_FEET` in `src/lib/achievements/zone-places.ts`, in map units), drawn from back to front so the southern one covers the one behind. A pin is a link to its zone with its character (or icon) and its short name (`ZONE_SHORT`); a zone with its own world (`ZONE_WORLDS`) stands on a round portal image (`portalArt`).
- **The panel** (`wm__panel`): the title and lead, the empty `.mt-who` box the Premium island fills, a search field and the level bands (`LevelBands`: «Todos», 1-50, 51-100, 101-150, 151-199 and 200, from `LEVEL_BANDS` in `src/lib/achievements/metalogros-levels.ts`), both marked `data-js-only`; then the three sections as lists of `ZoneRow`s (the zone's character, name, count and levels; an off zone without a link and with «En preparación»; a live one a link to `#<anchor>` carrying its old anchors in `data-aliases`); then every live zone's `Zone` section (its name, counts and levels, its `AchievementList` and its `ZoneGuides`), with a «Todas las zonas» back button; and a hidden copy of the search and levels that the island moves into a zone with many achievements.

Without JavaScript the zone rows and pins link to each zone's section below, and the search and levels do not show, so the page works fully without the island.

- **`AchievementList`**: the achievements as rows: icon, name, and count and levels, the whole row a link, a preparing one without a link and with its label. Each row that is not off carries `data-logro` (its `rows`), `data-mas` with `more`, and `data-stops`, its places on the map.
- **`ZoneGuides`**: the zone's guides in a native `<details>` (`Disclosure`) titled «Otras guías» («Guías» when the zone has no achievements), always open, at the end of the zone; each row carries its level in `data-levels` so the level filter applies.
- **A zone with cities** (`src/components/achievement/MetalogrosCities.tsx`): instead of the counts, a lead; `CityPicker`, two radio buttons for Bonta and Brakmar, each naming its representative in `data-figure`; each alignment achievement as a `CityGoal`, a disclosure (the first one open) with the chosen city's quests; and the order achievements together in `CityOrders`. CSS on the checked city decides what shows, so it works without JavaScript.
- **`ClassQuests`** (`MetalogrosClasses.tsx`): one button per class; CSS shows the chosen class's quest, without JavaScript.

The panel also renders `<link rel="expect" blocking="render">` pointing at the search status line, so the first paint waits for the column: on a phone the title goes above the map but after it in the HTML, and a half-loaded page painted the map alone and then pushed it down.

The search data goes into a `<script type="application/json" id="metalogros-data">`, with `<` escaped so no name can close the tag. `ZoneRow`, `AchievementList` and `ZoneGuides` are exported so the [component catalog](../frontend/component-catalog.md) can render them.

It imports only its own stylesheet, `metalogros.css`. Importing `game.css` and `achievement.css` too made Turbopack split the guide and achievement styles into more chunks and raised the page's LCP by about half a second.

## The island

`MetalogrosIsland` (`src/components/achievement/MetalogrosIsland.tsx`) renders nothing. Its code, `metalogros-live.ts`, does not ship with the page: it loads on the first gesture (pointer, key, scroll or touch), or at once when the URL has a zone or a search field or level is already filled. A zone clicked before the code arrives opens when it does. `startMetalogros` wires four DOM controllers, outside React:

- **`metalogros-map.ts`** (`zoneMap`): the map camera (see [World map, tiles and quest routes](../frontend/world-map-and-routes.md)), the character of each zone, its outline (`public/img/metalogros/contornos.json`, with the names of its subareas) and the stops of its achievements. Opening a zone moves the camera to its view (`ZONE_VIEWS`), centered in the space its character leaves in the corner; a zone with its own world fills the map with that world's drawing. Pointing at an achievement row shows its stops (`parseStops` reads `data-stops`). The character and the outline also open their zone.
- **`metalogros-zones.ts`** (`zones`): which zone is open. The URL hash rules, so back and forward work and the map and list follow it; each anchor and its old forms map to their zone (`zoneForHash` in `src/lib/achievements/metalogros-anchor.ts`), and an old anchor is rewritten to the current one with `history.replaceState`. Entering a zone pushes inward and going back undoes it; coming back from an achievement leaves its row in view and lit for a moment. On a phone the map stays on top while the list scrolls, and it only follows the list once it has been still for a moment.
- **`metalogros-cities.ts`** (`cities`): when a city is chosen, the map flies to it (`CITY_VIEWS` in `zone-places.ts`) with that city's representative, and a choice the person makes is kept for the visit in session storage (`METALOGROS_CITY_KEY`), which the achievement pages read too (see [Achievement page](achievement-page.md)).
- **`metalogros-find.ts`** (`find`): the search and the level filter. Outside a zone the typed text replaces the list with results and a level keeps only the zones with an achievement that starts in that band (`startsIn`, `openBands`); inside a zone with many achievements both filter its achievements. The level is the same inside and outside and is kept in session storage (`METALOGROS_BAND_KEY`). The matching code, `src/lib/achievements/metalogros-search.ts`, loads with `import()` the first time someone types.

### Matching

`searchIndex` folds accents and case one character at a time, so match positions in the folded text line up with the original for highlighting. It requires every word in any order, and drops small words (`de`, `del`, `la`, `las`, `el`, `los`, `y`, `a`, `en`) unless the query has nothing else. It needs at least two characters and returns up to 4 zones, 7 achievements and 7 quests. Each group is sorted by how well the name fits, like the header search: first names that start with the query (ignoring leading signs such as «¡» or «¿»), then names where each word starts a word, then names that only contain the words, keeping index order within a tier. The quest group ranks the `q` rows and the `g` guides together, so an exact title is not cut off by earlier partial matches. A quest result links to its achievement page with «En «<logro>», <zona>» under it; a guide result links to the guide with its zone under it, or «Guía de misión» without a zone. Preparing results show but cannot be chosen. `markMatches` escapes the name and wraps each match in `<mark>`.

## Per-character progress (Premium)

With Premium, each character sees which achievements it has completed. There is no new stored data: an achievement is complete when its quests are done in the usual quest progress (see [Checklist progress engine](../checklists/progress.md)).

- **What the server writes.** `questRows` in `src/lib/achievements/metalogros.ts` turns a page's quest rows into DofusDB quest IDs, drops rows the progress cannot mark, splits them into the page's paths with the same `splitPaths` the achievement page uses, and marks a row that DofusDB asks for whole (`asksAll`). `achievementRowsAttr` in `src/lib/achievements/completion.ts` writes them as one attribute: rows separated by spaces, alternatives by commas, a row that needs every quest joined with `+`, and each path after a `|` (`208|209 211|210 212`). `more` is set unless the DofusDB achievement is known to ask only for quests (`onlyAsksQuests`: as many objectives as quest objectives, which the import writes for each quest) and every row had a markable quest.
- **The rule.** `achievementProgress` counts the done rows: a row of alternatives with any of them, a `+` row only with all. With paths it counts the common rows plus the most advanced path only, because the game completes one path and mixing quests of two does not finish it. `isAchievementDone` is never true for an achievement with `more`: the page shows how many of its quests are done but never that it is complete. `zoneProgress` counts only achievements known from their quests, so «3 de 3» is not «Completo» if the metalogro has others that do not count.
- **Alignment.** A city's alignment achievement is done with all of that city's quests (rows with the same number count with any of their quests, `cityQuestIds`), and an order achievement with any one quest; a city with a quest that has no known DofusDB quest does not count. `metalogros-city-progress.ts` puts a circle on each city quest, says what is missing of each rank in each city and how far the chosen city is.
- **The circle.** Each achievement row gets a circle (`.mt-do`) that marks all its quests at once: `achievementMark` in `completion.ts` returns the common rows plus the most advanced path's.
- **Class.** In a zone with a class quest, `metalogros-class.ts` (`classPick`) picks the class of the character in play, with its face, once per character; after that what the person touches wins.
- **«Ocultar los hechos».** `metalogros-hide.ts` adds the same switch as the achievement page (`hideDone`, its choice kept in `localStorage`): it hides achievements whose circle is on, done alignment quests for the chosen city, finished zones and groups left empty, never something not known to be done, and says when nothing is left.
- **The island.** `quest-done-island.ts` (loaded only for a Premium session, see [Achievement page](achievement-page.md#premium-what-each-character-did)) imports `metalogros-progress.ts` when the page has a `.mt-who` box. The box holds «Juegas con …», the shared «¿Con quién juegas?» picker, and moves into the header of the zone that opens (`metalogros-zones.ts` marks it `data-open`). The island paints who plays and what each carries on the zone list, the map and each achievement, and, when playing with the whole team, reads the other characters through the team island. It repaints on every progress write and on `storage` events from other tabs.

## Art

The map art that the panel does not provide is built once by scripts and committed under `public/img/metalogros`:

- `scripts/build-metalogros-art.ts` draws the map and portal of each zone with its own world, from the world tiles (`scripts/build-world-tiles.ts`), and the characters of the two zones without a representative, from DofusDB's renderer. An image is never rebuilt in place: to redo one, delete it and rename it if it was already published, because `/img` is cached by URL.
- `scripts/build-territories.ts` writes `contornos.json`, each zone's outline on the world map and the names of its subareas, from DofusDB's subarea silhouettes: it marks the subareas in a grid and follows the border, with rounded corners, leaving out holes and islets below a minimum size.

## Budget and tests

Lighthouse CI audits `/metalogros` (see [Performance budgets](../testing/performance-budgets.md)).

- `tests/unit/metalogros-index.test.ts`: the view model, including the aliases of a zone with «ñ», «Otras guías», a row searchable by its own name and each quest's, and the guides not in a published row going to `g`.
- `tests/unit/metalogros-anchor.test.ts`: `zoneForHash` with a current anchor, an old one that asks for a rewrite, an encoded one, an unknown one and a malformed one.
- `tests/unit/metalogros-search.test.ts`: folding, small words, limits, ranking (the exact match is not left out), guides outside achievements leading to their guide, and highlighting.
- `tests/unit/achievement-map-stops.test.ts`: the stops.
- `tests/unit/metalogros-cities.test.ts`, `tests/unit/class-quests.test.ts`, `tests/unit/metalogros-city-progress.test.tsx`, `tests/unit/metalogros-class.test.tsx`, `tests/unit/metalogros-hide.test.tsx` and `tests/unit/achievement-completion.test.ts`: cities, class quests, alignment progress, the class pick, hiding and the completion rule.
- `tests/e2e/cuentas-metalogros.spec.ts`: with Premium, what each character completed, marking an achievement from its zone, and hiding what is done remembered on the achievement page.
- `tests/e2e/metalogros.spec.ts`: a zone opening its achievements with the URL following and the way back to all zones; the anchor opening its zone on arrival with the title in view; the map character and the outline opening their zone; coming back from an achievement leaving its row in view and lit; a metalogro with nothing published shown as «En preparación» without a link; the search finding achievements and quests with preparing items not selectable; the level keeping only zones with achievements starting there and «Todos» bringing them back; on a phone the map staying on top while the list scrolls; without JavaScript the list linking to each zone's achievements below; axe (WCAG 2.2 AA) in both modes with and without an open zone; and, on a phone, a page that arrives in halves (`serveInHalves`) not pushing the map down.
