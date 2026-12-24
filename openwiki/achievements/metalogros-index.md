---
type: feature
title: Metalogros index
description: The /metalogros page that lists Torre's metalogros in three groups with their achievement pages and guides, how its view is computed and cached, and its one client island for the tile panel and the lazily loaded search.
tags: [achievements, metalogros, frontend, search, caching, islands]
sources:
  - id: openwiki-source-7382aecd8b46a81ca66efc96
    resource: repo://lighthouserc.cjs
  - id: openwiki-source-93873b18f46661549e12a3c0
    resource: repo://src/app/(frontend)/index-route.ts
  - id: openwiki-source-be63b47a28a2e8db31b2a5e2
    resource: repo://src/app/(frontend)/metalogros/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-30ab88efae7d20dee974375c
    resource: repo://src/components/achievement/metalogros-progress.ts
  - id: openwiki-source-a1d8b400072b85ec65dece30
    resource: repo://src/components/achievement/metalogros.css
  - id: openwiki-source-b8e52bc64cf2890509532ce9
    resource: repo://src/components/achievement/MetalogrosIndex.tsx
  - id: openwiki-source-0391870516225da61a963c2c
    resource: repo://src/components/achievement/MetalogrosIsland.tsx
  - id: openwiki-source-10b141fabd87c71d7f0b8fd3
    resource: repo://src/components/game/quest-done-island.ts
  - id: openwiki-source-de1ab728373445a11dfca3ba
    resource: repo://src/lib/achievements/completion.ts
  - id: openwiki-source-2c17fa8f405d957fd0732bd8
    resource: repo://src/lib/achievements/metalogros-anchor.ts
  - id: openwiki-source-f32f17a5240049daa960c565
    resource: repo://src/lib/achievements/metalogros-search.ts
  - id: openwiki-source-5471b2388f699051910e329b
    resource: repo://src/lib/achievements/metalogros.ts
  - id: openwiki-source-e73131df56ebe53f18c77bc5
    resource: repo://src/lib/achievements/queries.ts
  - id: openwiki-source-5adac35ccfda79779c93cc21
    resource: repo://src/lib/achievements/strings.ts
  - id: openwiki-source-74617dd61aed35536e30e4de
    resource: repo://src/lib/search/read-index.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-cf2cbbdb1dcdabf3a2d7fb52
    resource: repo://tests/e2e/metalogros.spec.ts
  - id: openwiki-source-e57aa8deceed5152aa47af8a
    resource: repo://tests/integration/achievement-page-queries.test.ts
  - id: openwiki-source-3ca2d64fa24d6a611b39577f
    resource: repo://tests/unit/achievement-completion.test.ts
  - id: openwiki-source-e296622f948b01c525761655
    resource: repo://tests/unit/metalogros-anchor.test.ts
  - id: openwiki-source-17863f3999249d0d7439746c
    resource: repo://tests/unit/metalogros-index.test.ts
  - id: openwiki-source-a1ead0c1e033aef609146559
    resource: repo://tests/unit/metalogros-search.test.ts
generated: { by: "claude-code", at: "2026-12-24T11:00:20.272Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-24T11:00:20.272Z
---

# Metalogros index

`/metalogros` is the index of Torre's metalogros (`achievement-groups`, see [Achievement data model](achievement-data.md)): his game zones and stories in three groups, each with its achievement pages and loose guides. The route is reserved in `src/lib/guides/slug.ts`, so no guide, achievement page or metalogro can take the slug.

## Route and cache

`src/app/(frontend)/metalogros/[[...ruta]]/page.tsx` is an optional catch-all route only so the build, which has no database, renders nothing: `generateStaticParams` returns no params (`noStaticIndex` in `src/app/(frontend)/index-route.ts`), the first visit generates the page and Next keeps it (ISR, `revalidate = 86400`: regenerated at most once a day, the time Railway's CDN also keeps it, or when a save expires its tags and purges the CDN's HTML; see [Cache revalidation](../architecture/cache-revalidation.md)), and `onlyIndex` answers 404 for any longer address such as `/metalogros/x` (see [Request pipeline](../architecture/request-pipeline.md)). The page builds its metadata with `indexMetadata` (canonical `/metalogros`, Open Graph type `website`): the title and description come from the «Portada e índices» global and the site name and share image from «Ajustes del sitio» (see [Site settings and index texts](../cms/site-copy.md)). It renders `MetalogrosIndex` in the achievements section color, passing the index's title and lead from the same global; without them the component falls back to `indexTextDefaults.metalogros`.

The whole computed view is cached: `cachedList` (`src/lib/site/cached-read.ts`, the `unstable_cache` wrapper shared by every list and index) wraps `metalogrosIndexView(await readMetalogrosIndex(payload))` under the `achievement-pages` tag with the shared one-day `revalidate` (`DATA_CACHE_REVALIDATE` in `src/lib/site/data-cache.ts`), and `warnNearCacheLimit` warns before the view nears the 2 MB size where Next stops storing it. The hooks that expire that tag (achievement pages, metalogros, quest guides and media) therefore also refresh the index; see [Achievement page](achievement-page.md#revalidation).

## What it reads

`readMetalogrosIndex` (`src/lib/achievements/queries.ts`) reads as a visitor (`draft: false`, `overrideAccess: false`):

- the published metalogros at depth 2, with only the representative's name and image populated (`renderRight` for an NPC, `image` for a monster);
- every published achievement page with a metalogro, sorted by `order` then `name`, including pages in `preparing` (they show dimmed), with the achievement icon, its DofusDB objectives and quest objectives, and each quest's `dofusId`, name and level;
- every published quest guide, sorted by title, with only its `title` and `slug`. The metalogro read populates each metalogro's `guides` with only their `slug`, and the titles come from this one query: populating them whole brought every block and image of hundreds of guides on each read. The view uses it both for each zone's «Otras guías» and for the guides the search finds outside any achievement row.

## The view model

`metalogrosIndexView` (`src/lib/achievements/metalogros.ts`) is pure code. For each metalogro it builds a zone:

- **Achievements**: each page with its quest count and level range. A page not in state `published` is `off`: listed, without a link. A page that is not off also carries `rows`, its quest rows as DofusDB quest IDs (see [Per-character progress](#per-character-progress-premium)), and `more` when its quests are not enough to know it is complete.
- **Guides**: the metalogro's loose guides, linked. `guidesFolded` is true when there are more than `GUIDES_FOLD_AFTER` (12) of them, so the panel starts with them folded (Alineamiento has 235).
- **Anchor**: the slug without `metalogro-` (`metalogro-astrub` becomes `#astrub`).
- **Aliases**: the other forms of that anchor that open the same panel, from `slugAliases` in `src/lib/redirects/lost-letters.ts`: the Squarespace form that lost its «ñ» (`montaa-de-los-koalaks` for `montana-de-los-koalaks`) or the corrected form while the data is still being fixed (see [Redirects and SEO](../operations/redirects-and-seo.md)).
- **Art**: the representative's image; if none, the icon of the first achievement with one.

Game records go through `shown`, as on the achievement page: Torre's correction (name, level, image) wins, and a quest, representative or achievement he hid is left out (see [Torre corrections to DofusDB data](../data/torre-corrections.md)).
- **Counts**: "N logros · M misiones", where quests are the pages' quest rows plus the loose guides. A zone with no achievements shows its quest count instead.
- **Preparing**: a metalogro whose `state` is not `published` gets a quiet label, either "En preparación" or "En preparación: X de sus Y logros" when some of its pages are published. It is fully `off`, with no panel, only when it is preparing and has no published page and no guide.

Zones fall into three sections by `section` (default `zones`): `stories` sorted by `order` and then name, `zones` and `seasonal` alphabetically with a Spanish collator. The header line totals zones, achievements and quests.

The view also builds the search data, compact so it can ship inside the page:

| Key | Row |
|---|---|
| `z` | zone name, anchor, counts, `1` when off |
| `a` | achievement name, zone name, href, quest count, `1` when off |
| `q` | quest name, position in its achievement, index of the achievement in `a`. A row gives one entry for the name Torre gave it and one for each quest it groups (with Torre's correction), without repeats, so «Recolección en…» and each quest inside it are found |
| `g` | guide title, href, zone name (empty for a guide in no zone): the published guides not already found through the row of a published achievement page |

An achievement is off when its zone is off or the page is not published.

`g` lists first each zone's «Otras guías» with that zone's name, in section order, then the remaining published guides alphabetically. A guide is left out when a quest row of a published (not off) page already has its name, compared without accents or case, and each href appears once. `g` is optional in the type: a page an old browser cache kept may not carry it.

The same `z` and `a` rows also feed the site-wide search of the header and home page. `achievementSearchRows` in `src/lib/search/read-index.ts` builds this view from `readMetalogrosIndex`, drops every row marked off, and keeps achievements as `[name, slug, metalogro, quests]` and metalogros as `[name, anchor, counts]`. The header and home searches therefore list exactly the achievements and metalogros this page opens (see [Site shell and search](../frontend/site-shell-and-search.md)).

## Server HTML

`MetalogrosIndex` (`src/components/achievement/MetalogrosIndex.tsx`) renders the search field, the three sections of tiles and, under them, the list of each zone. Without JavaScript each tile is a link to its zone's list below, so the page works fully without the island. A tile that opens carries its aliases in `data-aliases`.

A zone's list (the panel's content once the island runs) has two parts:

- **`AchievementList`**: the achievements as rows, not cards: no box, a line under each, the whole row a link, and a preparing one without a link and with its label. The list is one column, and two columns from a 40rem `zone` container width; the two columns read top to bottom (`grid-auto-flow: column` over `--rows`, half the achievements rounded up), like «Las misiones, en orden» on the achievement page. Torre asked for rows so the panel would not look like a second grid of tiles (2026-11-29).
- **`ZoneGuides`**: the loose guides in a native `<details>` titled «Otras guías» («Guías» when the zone has no achievements), folded when `guidesFolded`, open otherwise. Where the browser supports `::details-content` and `interpolate-size` it opens and closes by sliding its height; elsewhere it snaps. The search data goes into a `<script type="application/json" id="metalogros-data">`, with `<` escaped so no name can close the tag.

Each achievement row also carries `data-logro` (its `rows`) and, with `more`, `data-mas`. Under the header the page renders `CharacterLock`, a lock line with «Ver Premium», and an empty `.mt-who` box; the HTML is the same for everyone and CSS on `html[data-premium]` decides which one shows.

The `<main>` carries `pageSection('misiones')`, so the header marks «Misiones» as the current section. `Tile`, `AchievementList` and `ZoneGuides` are exported so the [component catalog](../frontend/component-catalog.md) can render them.

### Tiles and hues

The tile grid fits as many 10.5rem tiles as it can, with two fixed breakpoints: two per row under 40rem, five between 64rem and 90rem (with the 110 percent root, 10.5rem gave only four at 1024px), and from 90rem as many as fit (six at 1440px). Each tile is flat: `--color-surface`, an 8px radius and a 2px border in its hue. The hue is one of the eight theme hues, in order, through `--v` (`--color-hue-1` to `--color-hue-8`, at the end of `metalogros.css`). The tiles count only `.vd-cell` elements (`:nth-child(8n + k of .vd-cell)`), so the panel the island inserts into the grid does not shift the hues of the tiles after it. The same `--v` frames the icon well (`--dia`); the achievement rows of the panel take the same sequence of hues for their icon frame only. A tile with only an achievement icon puts it in a 5.5rem diamond well at 2.75rem, so the whole icon fits inside the diamond. The three group titles take their own hues (stories `--color-hue-5`, zones `--color-hue-2`, seasonal `--color-hue-8`). An off tile has a dashed `--color-line` border, a transparent background and a dimmed, mostly grey image. The open panel is flat too: a 2px accent border and an 8px radius.

A tile that opens its zone carries `data-tilt` and a `.vd-tile__foil` layer: it tilts toward the mouse like the Dofus index cards, and the foil, a radial glow in the tile's hue (`screen` in dark mode, a softer `multiply` in light mode), follows the pointer through `--fx` and `--fy` while the tile has `is-tilted`. The representative moves forward (`translateZ`) as it tilts. An off tile has neither, so it never tilts. See [Design system components](../frontend/design-system-components.md) for `startTilt`.

It imports only its own stylesheet, `metalogros.css`. Importing `game.css` and `achievement.css` too made Turbopack split the guide and achievement styles into more chunks and raised the page's LCP by about half a second.

## The island

`MetalogrosIsland` (`src/components/achievement/MetalogrosIsland.tsx`) renders nothing; it adds behavior to the server HTML:

- **Tilt**: after turning the links into buttons (a button keeps the link's `data-tilt`), it calls `startTilt` on the page with the reduced-motion query, and stops it on unmount.
- **Tile panel**: tiles become buttons that open the zone's list in a panel spanning their row, right below. The URL hash follows the open panel, back and forward work, a hash on arrival opens its zone, and Esc or "Cerrar" closes the panel and returns focus to the tile.
- **Old anchors**: the island maps each anchor and each of its `data-aliases` to its zone, and `zoneForHash` (`src/lib/achievements/metalogros-anchor.ts`) resolves the hash, decoding it and returning null for a malformed or unknown one. An old Squarespace anchor such as `#montaa-de-los-koalaks` opens the same panel, and the island rewrites the URL to the current anchor with `history.replaceState`, so no extra history entry is added.
- **Search**: a WAI-ARIA combobox with a listbox. It parses the embedded JSON, and the first time it is used it loads `src/lib/achievements/metalogros-search.ts` with `import()`, so the search code is not in the page's initial JavaScript. Arrow keys move `aria-activedescendant` and skip off results; Enter opens; Esc closes and then clears. A zone result opens its panel; the others go to their page.

### Matching

`searchIndex` folds accents and case one character at a time, so match positions in the folded text line up with the original for highlighting. It requires every word in any order, and drops small words (`de`, `del`, `la`, `las`, `el`, `los`, `y`, `a`, `en`) unless the query has nothing else. It needs at least two characters and returns up to 4 zones, 7 achievements and 7 quests. Each group is sorted by how well the name fits, like the header search: first names that start with the query (ignoring leading signs such as «¡» or «¿»), then names where each word starts a word, then names that only contain the words, keeping index order within a tier. The quest group ranks the `q` rows and the `g` guides together, so an exact title is not cut off by earlier partial matches. A quest result links to its achievement page («→ misión N de <logro> · <zona>»); a guide result links to the guide («→ guía de <zona>», or «→ guía de misión» without a zone). `markMatches` escapes the name and wraps each match in `<mark>`.

## Per-character progress (Premium)

With Premium, each character sees which achievements it has completed. There is no new stored data: an achievement is complete when its quests are done in the usual quest progress (see [Checklist progress engine](../checklists/progress.md)).

- **What the server writes.** `questRows` in `src/lib/achievements/metalogros.ts` turns a page's quest rows into DofusDB quest IDs, drops rows the progress cannot mark, splits them into the page's paths with the same `splitPaths` the achievement page uses, and marks a row that DofusDB asks for whole (`asksAll`). `achievementRowsAttr` in `src/lib/achievements/completion.ts` writes them as one attribute: rows separated by spaces, alternatives by commas, a row that needs every quest joined with `+`, and each path after a `|` (`208|209 211|210 212`). `more` is set unless the DofusDB achievement is known to ask only for quests (`onlyAsksQuests`: as many objectives as quest objectives, which the import writes for each quest) and every row had a markable quest.
- **The rule.** `achievementProgress` counts the done rows: a row of alternatives with any of them, a `+` row only with all. With paths it counts the common rows plus the most advanced path only, because the game completes one path and mixing quests of two does not finish it. `isAchievementDone` is never true for an achievement with `more`: the page shows how many of its quests are done but never that it is complete. `zoneProgress` counts only achievements known from their quests, so «3 de 3» is not «Completo» if the metalogro has others that do not count.
- **The island.** `quest-done-island.ts` (loaded only for a Premium session) imports `metalogros-progress.ts` when the page has a `.mt-who` box. It fills four places: `.mt-who` (whose progress it is, through the shared character picker, and how many achievements it has), the tiles, each zone's header and its rows. Since `MetalogrosIsland` opens a panel by copying the zone's list, the island marks the list and repaints the open panel separately. It repaints on every progress write and on `storage` events from other tabs. The lock icon is drawn in stroke, and the search box does not move down when the progress arrives.

## Budget and tests

Lighthouse CI audits `/metalogros` (see [Performance budgets](../testing/performance-budgets.md)).

- `tests/unit/metalogros-index.test.ts`: the view model, including the aliases of a zone with «ñ», «Otras guías» folding after 12 guides, a row searchable by its own name and each quest's, and the guides not in a published row going to `g`.
- `tests/unit/metalogros-anchor.test.ts`: `zoneForHash` with a current anchor, an old one that asks for a rewrite, an encoded one, an unknown one and a malformed one.
- `tests/unit/metalogros-search.test.ts`: folding, small words, limits, ranking (the exact match is not left out), guides outside achievements leading to their guide, and highlighting.
- `tests/e2e/metalogros.spec.ts`: a tile opening its panel with the hash following it; the flat open panel (2px border, 8px radius); the panel's achievements as a list, one column or two top-to-bottom columns depending on the width; five tiles per row at 1024px and six at 1440px; an icon-only tile's icon inside its diamond; with a mouse, a tile tilting with its foil and returning, still opening on click, while an off tile and every tile under reduced motion stay still; each tile's hue border and the off tile's dashed one; a metalogro with nothing published dimmed, without a link or panel; search results with preparing items not selectable; the hash opening its zone on arrival; tiles linking to the lists without JavaScript; axe (WCAG 2.2 AA) in both modes with a panel open.
