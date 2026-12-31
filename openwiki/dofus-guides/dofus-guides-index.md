---
type: feature
title: Dofus guides index and menu
description: The /guias-dofus index since the 2026-12-29 redesign - a scene with the chosen Dofus over its place and the path to its egg, the row of eggs, the gallery of tiles, the Dofus still without a guide, the dungeons several Dofus share, search and filters, Premium progress and travel into the guides - plus the header Dofus menu and search.
tags: [dofus-guides, index, gallery, islands, premium, navigation, view-transitions]
sources:
  - id: openwiki-source-954c0f54667cd990822aed35
    resource: repo://src/app/(frontend)/guias-dofus/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-93873b18f46661549e12a3c0
    resource: repo://src/app/(frontend)/index-route.ts
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-9491a82d406f14a4574f8c9d
    resource: repo://src/components/dofus/dofus-index.css
  - id: openwiki-source-9082f56bfbaa6429b25d2661
    resource: repo://src/components/dofus/DofusExplorer.tsx
  - id: openwiki-source-463fe0a8012ca12489f7a2fc
    resource: repo://src/components/dofus/DofusGallery.tsx
  - id: openwiki-source-fdce55e7847bc02f550db2a4
    resource: repo://src/components/dofus/DofusIndex.tsx
  - id: openwiki-source-4dfe1df0e001bdc5a1071505
    resource: repo://src/components/dofus/DofusScene.tsx
  - id: openwiki-source-6651d07fec4817ae225a3b09
    resource: repo://src/components/dofus/DofusShared.tsx
  - id: openwiki-source-95bd38707d8fecbaa0e05072
    resource: repo://src/components/dofus/index-island-strings.ts
  - id: openwiki-source-8d7c8aa2bbcfa416eeaa7622
    resource: repo://src/components/dofus/index-progress.ts
  - id: openwiki-source-09e9e0fdc8e9f39d77e53df0
    resource: repo://src/components/dofus/PlaceImage.tsx
  - id: openwiki-source-a9cce135b8f0737210f5c9e4
    resource: repo://src/components/dofus/start-progress.ts
  - id: openwiki-source-fc9370da12a93b663caed34a
    resource: repo://src/components/planner/planner-cards.css
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-78e23d928a9d3aabf4c3efc3
    resource: repo://src/components/site/scenes/SceneBody.tsx
  - id: openwiki-source-2a4f8db33f6922e975c90112
    resource: repo://src/lib/dofus-guides/cards.ts
  - id: openwiki-source-82f7e2d5fa988b170f5dea19
    resource: repo://src/lib/dofus-guides/egg-line.ts
  - id: openwiki-source-41abc2470d715ccd870d5740
    resource: repo://src/lib/dofus-guides/index-search.ts
  - id: openwiki-source-5204707ed4f763579c428454
    resource: repo://src/lib/dofus-guides/index-view.ts
  - id: openwiki-source-423248a3a9612f01d4a80a72
    resource: repo://src/lib/dofus-guides/nav.ts
  - id: openwiki-source-af2465572edd8138ad48c4b8
    resource: repo://src/lib/dofus-guides/page.ts
  - id: openwiki-source-103e36851b256d561f7bbe2b
    resource: repo://src/lib/dofus-guides/queries.ts
  - id: openwiki-source-811b90631e6a253e11b290ca
    resource: repo://src/lib/site-copy/navigation.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-0541138ab33ba7b069dd2d9c
    resource: repo://tests/e2e/guias-dofus.spec.ts
  - id: openwiki-source-349bba9237ee8f6bb526add4
    resource: repo://tests/unit/dofus-index-island.test.ts
  - id: openwiki-source-dd81ea97933c0bd2749bb729
    resource: repo://tests/unit/dofus-index-view.test.ts
  - id: openwiki-source-b9fc2eac8ee9b162727decdc
    resource: repo://tests/unit/dofus-nav.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Dofus guides index and menu

`/guias-dofus` shows every Dofus of Torre's collection, in his order. Since the 2026-12-29 redesign it opens on a scene: one Dofus over its place of the game, with the path of what it takes to reach its egg, and a row of eggs to pick another. Below come the gallery of tiles of the Dofus with a guide, the Dofus still without one, and the dungeons several Dofus share. The site header's Dofus panel and its search use the same list. All of it comes from the `dofus-guides` collection and the `dofus-guides-index` global (see [Dofus guide data model](dofus-guide-data.md)): a Dofus Torre adds or publishes in the panel appears without a code change. The design lives in `docs/agents/design/achievements-dofus.md` (Dofus guides components).

## The route

`src/app/(frontend)/guias-dofus/[[...ruta]]/page.tsx` is a top-level route, so `guias-dofus` is in `RESERVED_SLUGS` and no `/<slug>` page can take it. It is an optional catch-all route only so the build, which has no database, renders nothing (`noStaticIndex` in `src/app/(frontend)/index-route.ts`): the first visit generates the page and Next and the CDN keep it (ISR, `revalidate = 86400`, regenerated at most once a day or when a panel save expires its tags, which also schedules a purge of the CDN's HTML; see [Cache revalidation](../architecture/cache-revalidation.md)), and `onlyIndex` answers 404 for a longer address such as `/guias-dofus/x` (see [Request pipeline](../architecture/request-pipeline.md)). Its `generateMetadata` uses `indexMetadata` with the SEO title and description of the «Portada e índices» global, the canonical `/guias-dofus` (`DOFUS_INDEX_PATH`), Open Graph type `website` and the share defaults of «Ajustes del sitio» (see [Site settings and index texts](../cms/site-copy.md)).

`readIndex` reads, in parallel and as a visitor: the list of Dofus (`readDofusList`, see [Dofus guide page](dofus-guide-page.md#loading)), each Dofus's quest rows (`readDofusQuestRows`), the path to each egg with the published checklists (`readDofusSteps`), the dungeons several Dofus share (`readSharedDungeons`) and the global's intro. It is wrapped in `cachedList` (`src/lib/site/cached-read.ts`, key `dofus-guides-index-2`), the shared `unstable_cache` wrapper for lists, under the `dofus-guides` tag for a day (`DATA_CACHE_REVALIDATE`), so saving a Dofus guide, the global, an achievement page, a quest guide or a Media file expires it. The planner link is passed only while the planner is open (`plannerOpen`).

## The view

`dofusIndexView` (`src/lib/dofus-guides/index-view.ts`) is pure code. It returns:

- **`dofus`**, the Dofus with a published guide: name, slug, egg, tag and its label, search text, the link `/<slug>`, color, «9 misiones en 1 logro» (`dofusWork`), «Nivel 180», its place art (`dofusPlace`), its path (`dofusSteps`, or a single «Sigue el paso a paso» step) and its quest rows for the Premium share.
- **`soon`**, the Dofus without a published guide: the same entry without link or figures, plus the link to its checklist when one is published.
- **`filters`**: «Todos» plus «Primordiales» and «Evento», only for the tags some Dofus has; none when no Dofus is tagged.
- **`featured`**: the Dofus the scene opens on, the Dofus Vulbis or else the first of Torre's order.
- **`shared`**: the shared dungeons (see [Dofus guide data model](dofus-guide-data.md#views-derived-from-a-guide)).

The search text is the name and the aliases folded to lowercase without accents (`foldText`). `matchesDofus` (`src/lib/dofus-guides/index-search.ts`, dependency-free) requires the filter's tag and every word of the query, in any order, inside it.

## The page

`DofusIndex` (`src/components/dofus/DofusIndex.tsx`) draws a `<main>` with `pageSection('dofus')`, so the header marks the Dofus section as current, and three parts:

- **`DofusExplorer`** (`DofusExplorer.tsx`, the client island), with the eyebrow and title from «Portada e índices» (no count in the title), Torre's intro, the search field and the scene; then «Todos los Dofus» with the filters, the gallery and «En camino», rendered on the server as its children.
  - **Scene** (`DofusScene.tsx`): the chosen Dofus over its place (`PlaceImage`; the only image with `fetchPriority="high"`, the LCP), fading into the page color, with its name, figures, «Ver la guía» and «Abrir su checklist», the egg at 512px on a glow of its color, floating while on screen, and the path to the egg (`Steps`): each stop an achievement with its icon and «4 misiones», or a quest of the one achievement, linking to its place in the guide (`/dofus-plateado#p3`). A dotted line (`trail.ts`) joins the stops and ends at the egg. Phones show the first six stops. The server paints the featured Dofus; a Dofus without a place keeps a gradient of its color.
  - **Row of eggs** (`EggRow`): a `role="toolbar"` with one button per Dofus, one tab stop walked with the arrows, Home and End. The scene changes once the new place and egg are decoded, or after half a second on a slow network (`sceneReady`), and the last pick wins. Only with JavaScript.
  - **Gallery** (`DofusGallery.tsx`): one tile per Dofus with a guide, its place with the egg to the right over a glow of its color, and the name, quests, level and the filled tag («Primordial» in `--color-hue-2`, «Evento» in `--color-hue-6`). The whole tile is the link; images load lazily. Each cell carries `data-search`, `data-tag` and `data-q`.
  - **«En camino»** (`DofusSoon`): the eggs of the Dofus without a guide, with their name and no link, except «Checklist» when theirs is published.
- **`DofusTravel`**: the travel script, so the egg, its place and its name travel from the scene or the pressed tile into the guide, and back (see [Dofus guide page](dofus-guide-page.md#travel-between-the-gallery-the-guide-and-its-quests)).
- **`DofusShared`** («¿Vas por varios a la vez?», its own client island), only when some dungeon is shared: one toggle per Dofus that shares any, all pressed, and the bosses full length (`BOSS_FIGURES`) over their names and the Dofus that ask for them. Only the dungeons two pressed Dofus share stay, and a `role="status"` line counts them. Then the planner link, only while the planner is open. Without JavaScript every dungeon shows and the buttons do not.

The styles are in `dofus-index.css`, imported by `DofusIndex.tsx`. `src/components/dofus/index-island-strings.ts` holds the islands' strings, a subset of `dofusIndexStrings`, so they do not pull in the whole Dofus string module or view model.

## Search and filters

`DofusExplorer` adds the search field and the filter pills; without JavaScript neither exists and every tile is visible. On each change `applyFilter` runs `matchesDofus` on each server-rendered cell and toggles its `hidden` attribute inside `smoothUpdate(…, 'guias-dofus')`, a view transition with that type (see [Styles, tokens and site shell](../frontend/styles-and-shell.md#motion)). A `role="status"` line says how many Dofus remain, or that none matches. The search also takes the scene to the first match, a line under the field says «Intro abre Dofus Ocre», «Jyfus: guía en camino» or that none is called so, and Enter opens that guide.

The filter pills form a segmented control: the chosen pill (`aria-pressed="true"`) sits on the button fill with its text in `--color-btn-ink`. Because the button fill does not reach 3:1 on the track in every theme (Amakna light's lime gives 1.67), it also carries a 1.5px inset ring in `--color-btn-ink`, so the chosen filter never depends on color alone.

## Premium progress

The HTML is the same for everyone. For a Premium member, `premium-start.ts` loads `start-progress.ts`, which imports `index-progress.ts` when the page has a `.dgal__cell[data-q]`. `readDofusQuestRows` (`src/lib/dofus-guides/queries.ts`) gives, for each published Dofus, its quest rows as the progress counts them (`partQuestRows`): each row the DofusDB IDs of its quests, so a row of alternatives counts as done with any of them, while quests an achievement asks for together (`readSharedQuests`) count as one row each, once, even when a single guide explains them all. It passes each achievement page's rows with their names, so a row of Torre's whose guide has no quest of its own counts the quests of the page's row with the same name (see [Dofus guide page](dofus-guide-page.md)). `dofusIndexView` writes them as `data-q` (`questRowsAttr`: rows separated by spaces, alternatives by commas, `"10 11,12"`). The island follows whoever is picked on the guides, one character or the whole team (`teamParty`, `teamProgress`, see [Team progress](../members/team-progress.md)): each tile gets a bar with its percent (or «Completo»), and the scene shows «Lin: 47 %» or «Todo el equipo: 48 %» under the facts while its egg, grey, fills with color from the bottom (`egg-fill.ts`). It repaints when the scene changes. `readDofusQuestRows` is separate from `readDofusList` because the header menu reads the list on every page and only the index needs the rows; it reads without `select`, because Payload returns `hasMany` relationships inside arrays empty when `select` is set.

## Header menu and search

The frontend layout loads `loadDofusNav` (`src/app/(frontend)/site-data.ts`) alongside the guide counts. It runs `readDofusList` and `dofusNavItems` (`src/lib/dofus-guides/nav.ts`) under the `dofus-guides` cache tag. Each item has the Dofus name, the egg at its 128 px size, and a link to `/<slug>` only when the guide's state is `published`.

- The Dofus section of the header links to `/guias-dofus`, and its scene panel shows every Dofus in Torre's order as eggs: published ones are links, the rest are not. The Planificador card of the «Herramientas» scene, shown while the planner is open, carries three eggs chosen by Torre in the «Navegación» global, falling back to Turquesa, Esmeralda and Ocre (`DOFUS_FEATURED`); see [Site settings, index texts and navigation](../cms/site-copy.md).
- The site search index (`readSearchIndex`, `src/lib/search/read-index.ts`) passes the same `dofusNavItems` through `searchIndex` (`src/components/site/nav.ts`), which keeps only the Dofus with a link, so a Dofus in preparation is never found.

The collection cards the index had until 2026-12-29 (the egg-colored border from `eggLine`, the meta parts in unbreakable blocks) now live only in the planner (see [Dofus planner](../members/dofus-planner.md)). See [Site header, footer and search](../frontend/site-shell-and-search.md).

## Tests

- `tests/unit/dofus-index-view.test.ts`: the view (Dofus with a guide and without, figures, place, path, filters only for present tags, the featured Dofus), the planner cards and the folded search with the tag filter.
- `tests/unit/dofus-index-page.test.tsx`: the server render of the scene, gallery and «En camino», and the shared dungeons.
- `tests/unit/dofus-steps.test.ts`, `tests/unit/dofus-shared-dungeons.test.ts`, `tests/unit/dofus-places.test.ts`, `tests/unit/dofus-trail.test.ts` and `tests/unit/dofus-scene-ready.test.ts`: the path to the egg, shared dungeons, places art, the trail geometry and the scene's wait.
- `tests/unit/dofus-index-progress.test.tsx`: the Premium bars and the scene's share.
- `tests/unit/dofus-index-island.test.ts`: the exact import closure of `DofusExplorer` and `DofusShared`, and that the island strings are a subset of the index strings.
- `tests/unit/dofus-egg-line.test.ts` and `tests/unit/dofus-nav.test.ts`: `eggLine` against `theme.css`, and menu items with a link only when the guide can be opened.
- `tests/integration/dofus-guide-queries.test.ts`: quest rows, steps with the checklist, and `readSharedDungeons`.
- `tests/e2e/guias-dofus.spec.ts` (index part): title, Torre's intro, the Dofus with a guide and those on the way; picking an egg shows its quests in order and leads to its guide; the row of eggs walked with the arrows; the search moving the scene and Enter opening the guide; the shared dungeons of the picked Dofus; the filters; the eyebrows in the accent and Lexend; the chosen filter at 3:1 in every theme and mode; without JavaScript the scene and every tile show; no floating egg with reduced motion; axe (WCAG 2.2 AA) in both modes; the header's Dofus menu links the index and each published guide.
