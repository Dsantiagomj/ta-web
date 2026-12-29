---
type: feature
title: Souls checklist (Ocre)
description: How a souls checklist such as the Dofus Ocre works - no stored rows, every soul derived from the bring objectives of one quest and its monsters (level, boss or archmonster, dungeon, subarea, region, stage), the server-rendered SoulsView grouped by stage, the Premium-only region view fetched from /api/regiones, the level-aware search, and the island that ticks souls into ta-web:progress.
tags: [checklists, souls, ocre, dofusdb, monsters, progress]
sources:
  - id: openwiki-source-a5251f065f03f989aa14ef87
    resource: repo://src/app/(frontend)/%5Bslug%5D/SoulsView.tsx
  - id: openwiki-source-bbf69cfe0c0c6e7d1bf798c3
    resource: repo://src/app/(frontend)/api/regiones/%5Bslug%5D/route.tsx
  - id: openwiki-source-0b49d10b582c68042070e4cc
    resource: repo://src/components/checklist/settings.ts
  - id: openwiki-source-592fdca49326612b18dabf53
    resource: repo://src/components/checklist/souls-counter.ts
  - id: openwiki-source-d6f80588b0c529412fb9c0ec
    resource: repo://src/components/checklist/souls-ui.ts
  - id: openwiki-source-37f1e9e7d970a1cb4f17ee41
    resource: repo://src/components/checklist/SoulsIsland.tsx
  - id: openwiki-source-ea96e8aa8083836e01ca0041
    resource: repo://src/components/checklist/SoulsParts.tsx
  - id: openwiki-source-fac2a76ac961739c4de141e9
    resource: repo://src/components/trades/TradeSlot.tsx
  - id: openwiki-source-0955f7688eb9b939b9be90b1
    resource: repo://src/lib/checklists/progress/legacy-keys.ts
  - id: openwiki-source-27cd3098f940f0ffe75b972f
    resource: repo://src/lib/checklists/progress/souls-shown.ts
  - id: openwiki-source-64cb67184a332f58fce45aeb
    resource: repo://src/lib/checklists/queries.ts
  - id: openwiki-source-4cdfd3cd69e1c60bec7b50f8
    resource: repo://src/lib/checklists/regions-http.ts
  - id: openwiki-source-fac41510516a5e5583de89ff
    resource: repo://src/lib/checklists/soul-stones.ts
  - id: openwiki-source-7918fa5238f81baeda94f9d6
    resource: repo://src/lib/checklists/souls-nav.ts
  - id: openwiki-source-2279975666139a0cbd601fd8
    resource: repo://src/lib/checklists/souls-search.ts
  - id: openwiki-source-ad98c5becf3bf5a6469d85f8
    resource: repo://src/lib/checklists/souls.ts
  - id: openwiki-source-1addf1a05f8d53fe7dea95d6
    resource: repo://src/lib/dofusdb/map-items-monsters.ts
  - id: openwiki-source-095bfc9d6990e5586b6766a7
    resource: repo://tests/unit/checklist-regions-route.test.tsx
  - id: openwiki-source-cb6a73c80f7def5bcd3ea6cf
    resource: repo://tests/unit/checklist-souls-region.test.tsx
generated: { by: "claude-code", at: "2026-12-29T09:00:17.992Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-29T09:00:17.992Z
---

# Souls checklist (Ocre)

A souls checklist is the second kind of checklist (`kind: 'souls'`, see [Checklist data and import](checklist-data.md)). The Dofus Ocre is one: its quest, «La eterna cosecha», asks for the souls of hundreds of monsters, and the visitor ticks the ones they have. Unlike a steps checklist, it stores no rows. Its document names the quest (`soulsQuest`), and every soul is derived from that quest's stored objectives and the monsters they name. Nothing is written by hand, which replaces what `build_cosecha.py` and `souls.js` did in the old `silvestre-checklist`.

It renders at `/<slug>` like any checklist; the route renders `SoulsView` instead of `ChecklistView` (see [Checklist page](checklist-page.md)).

## Where the data comes from

`pnpm data:refresh` keeps the game data the page needs (see [DofusDB refresh](../data/dofusdb-refresh.md)):

- **Quest objectives.** A soul is a `bring` objective whose `monsterId` is set.
- **Monsters.** `mapMonster` (`src/lib/dofusdb/map-items-monsters.ts`) stores each monster's grade `levels`, `boss` (DofusDB `isBoss`), `archmonster` (`isMiniBoss`) and its first `subAreaId`.
- **Dungeons.** Each dungeon stores its bosses and its `level` (DofusDB's optimal player level).
- **Subareas.** Each subarea carries its name and its area's name, which is the soul's region.

`readSouls` (`src/lib/checklists/queries.ts`) reads, as a visitor, the quest's stages, the monsters of its `bring` objectives, their subareas, and the dungeons whose bosses include them. A souls checklist skips every steps query.

## The view model

`soulsView` (`src/lib/checklists/souls.ts`) is pure code. It walks the quest's stages in order and turns each `bring` objective with a monster into a soul:

- A monster asked for twice is one soul, in its first stage.
- A monster missing from the database is left out and listed in `missing`. The import reports it too.
- **Torre's corrections.** A monster Torre hid in its «Corrección de Torre», or hid for this list in the checklist's «Almas corregidas» (`soulOverrides`), is not a soul. Otherwise the monster goes through `corrected`, so his name, level and image win (see [Torre corrections to DofusDB data](../data/torre-corrections.md)), and a `soulOverrides` row's `dungeon`, `zone` or `region` text replaces the one derived from DofusDB for this list only. A row whose monster arrives unpopulated is ignored.
- **Dungeon.** A boss's dungeon is the one dungeon that has it; with two or more, none is chosen.
- **Type.** A soul is `boss` when it has a dungeon or is a DofusDB boss, else `archi` when it is an archmonster, else `other`.
- **Level.** `soulLevel` picks the highest grade that fits the dungeon's level, because DofusDB gives some bosses level 200 grades in level 60 dungeons. Without a dungeon it picks the highest grade; if no grade fits, the last.
- **Where.** The zone is the monster's subarea and the region its area.
- **Search text.** The name, dungeon, zone and region, folded (no accents, lower case).

The souls are then grouped two ways:

- **By stage**, in quest order. A stage is labelled «Etapa N · Jefes» when all its souls are bosses, otherwise «Archis».
- **By region**, from the region with the most souls to the one with the fewest, ties by name. Inside a region, `subgroupsOf` splits the souls by where they are fought, as Torre's own tool does: bosses by dungeon, then archmonsters by subarea, each part A to Z, and «Sin zona» last.

The view also counts bosses and archmonsters, takes Torre's intro and callouts from the checklist's prerequisites, and builds the breadcrumb to `/guias-dofus` and the Dofus guide (only when that guide is published). The island receives only the checklist id, slug, version, `legacy` and the list of soul ids.

## The page

`SoulsView` (`src/app/(frontend)/[slug]/SoulsView.tsx`) builds its view model with `soulsPageView`, which `/api/regiones` also uses, and renders on the server:

- the breadcrumb and the shared `ChecklistHeader` with the egg;
- the ambience particles (`Ambience` with the checklist's `ambience`), inside the page so they take the egg color;
- `SoulsIntro`, Torre's callouts as he wrote them;
- a window with `SoulsStrip` (percentage, bar and souls owned), `SoulsTools` (group by stage or region, the type filter, the search, «hide the ones I have» and the «⋯» menu with backup and reset) and `SoulsList`;
- the progress dialogs, with a reset that removes only the souls.

The `<main>` (`ck sl`) carries `pageSection('checklists')`, so the header marks the Checklists section as current. In preview, the draft notice comes from the layout's `PreviewBar` above the header, as on every page, and the view adds only `LivePreviewRefresh`. Each render of the island writes `data-ck-state` on the `<main>` (`paintProgressState`), so the header egg lights up only when every soul is owned, as on a steps checklist (see [Checklist progress engine](progress.md)).

`SoulsList` renders the stage view whole, and the region view only in the panel's preview (`regions`, also marked `data-sl-regions` on the window); the public ISR page does not carry it, because the region view is Premium (see [The region view is Premium](#the-region-view-is-premium)). CSS shows the view the island names in `data-sl-shown` on the window. Each view (`View`) is a list of its stages or regions, each with the souls owned and a bar, and one panel per group (`Panel`): a stage with its big number, the souls owned, a ring and its cards; a region with its cards split by dungeon and subarea. The island shows one panel at a time, with «Anterior» and «Siguiente» at the end. The list is a column beside the panel from 1024px and a scrolling row above it on narrow screens. Without JavaScript every stage shows in a row, with no list, no ticks and no controls, since they would do nothing.

The progress strip holds two empty slots the header account button fills: `.ck-encima[data-overlay-souls]` for the «Encima del juego» Ocre window, filled only with Premium (see [Compact mode and overlay](../frontend/compact-mode-and-overlay.md)), and `.it-mount[data-trades]` for «Cambiar almas».

Each soul card (`Soul`), modelled on Torre's tool, has the large image, the name and «dungeon or zone · Nv. N» under it, a copy-name button in one corner and the tick in the other. Tapping the card ticks it; copying does not. All cards are the same size: the name and the line below wrap to two lines and are cut after that, while the checkbox's `aria-label` says everything. Cards carry no boss or archi tag: the type filter and the group already say it.

## The island and search

`SoulsIsland` loads `souls-ui.ts` with `import()`, because the `/<slug>` route ships its islands to quest, achievement and Dofus guide pages too, which are close to their JavaScript budget. It restarts only when the checklist version changes. Without it, every soul shows by stage with no ticks.

`startSouls` (`souls-ui.ts`) reads and writes the `souls` map of `ta-web:progress` (see [Checklist progress engine](progress.md)) and paints on the server HTML:

- the ticks, the percentage and each group's count;
- the chosen view, stage or region and type filter, kept in attributes on `.sl-win` that React does not render, so a live preview refresh keeps them, and in the URL hash (`#etapa=3&tipo=jefes`, `#region=Amakna`), written with `history.replaceState` so it survives a reload and works as a link; a hash that is not the island's own (`#contenido`) says nothing (`soulsHash` and `readSoulsHash` in `src/lib/checklists/souls-nav.ts`);
- the group list: each group's tally counts only the souls of the chosen type, groups with none of that type are hidden, a requested group that is hidden falls back to the first shown one, and «Anterior» and «Siguiente» move between the shown groups, the panel sliding in from that side (a fade for another view or type);
- while searching, the search runs over every soul, with a count of matches above the panels, and screen readers hear how many souls are shown only when that changes, not on each tick;
- the search, «hide owned», backup and reset; «Ocultar las que tengo» is remembered in the browser with the checklist reader settings (the `ocre` value, see [Checklist page](checklist-page.md)), so it is still on at the next visit;
- an animation when a soul is ticked and a celebration when a stage, or the whole list, is complete, none of it under reduced motion.

React owns every node; the UI never moves one. It reads and writes souls through a progress view (`followProgress`, see [Checklist progress engine](progress.md#reading-and-writing-through-a-view)), so what another tab, island or the sync saves repaints the list without a reload, and on every render it hands the souls it shows to `showSouls` (`src/lib/checklists/progress/souls-shown.ts`), which «Cambiar almas» reads instead of loading the progress code again (see [Soul trades](../members/soul-trades.md)); the progress strip ends with the empty `.it-mount[data-trades]` slot the header account button fills for a member. On first run it brings over the old Ocre's `cosecha:done` once (`migrateSouls`); like the steps checklists, it skips that while the active character is read-only or a member session holds old progress for another character (`legacyHeld`, see [Checklist progress](progress.md)). With a member session it also starts the character picker in the header, as the steps checklists do (see [Checklist page](checklist-page.md#whose-progress)).

### The soul counter

Premium members can count how many of each soul they have (PREM-6). `souls-counter.ts`, part of the lazily loaded `souls-ui` chunk, paints on the same ISR HTML every visitor gets, and `counterMode` picks what each owned card shows:

- `edit`: «−», the number and «+», when `<html>` has `data-premium` and the active character is not read-only. «+» stops at 999 (`SOUL_COUNT_MAX`, with `aria-disabled`), and going below one returns the card to its plain tick;
- `show`: the counted numbers (2 or more) without buttons, for a visitor without Premium who has counters stored, for example after Premium ended;
- `lock`: one line with a lock and what Premium gives, for a signed-in free account with nothing counted;
- `none`: nothing new, for a visitor without an account.

`createCounters` keeps a single lock line after `.sl-tools`. When «Por región» was clicked without Premium and no free-account line is showing, it says instead that the region view is Premium, and clicking «Por región» again makes the line blink (`flash`, not under reduced motion). The counter takes its cards from a function, so cards of a region view that arrives later get counters too.

The counter only paints; `souls-ui` saves the number through `setSoulCount` in the same `ta-web:progress` store (see [Checklist progress engine](progress.md#souls-progress)). `data-premium` arrives from `/api/me`, sometimes after the island starts, so a `MutationObserver` on `<html>` repaints when it changes.

### The region view is Premium

«Por región» shows a lock and, for screen readers, «, de Premium», both visible only without Premium (CSS). The public page has no region view in its HTML; the island asks for it:

- `GET /api/regiones/<slug>` (`src/app/(frontend)/api/regiones/[slug]/route.tsx`) goes through `memberRoute` with `premium: true` (`handleRegionsGet` in `src/lib/checklists/regions-http.ts`): 404 when accounts are off, 401 without a session, 403 without current Premium. With Premium it loads the published checklist, answers 404 when it is not a souls checklist or is not a page (for example «En preparación»), and returns `SoulsRegionView` rendered with `renderToStaticMarkup`, as `text/html` with `no-store` and `X-Robots-Tag: noindex`.
- With Premium, clicking «Por región» fetches it once (two clicks wait for the same request, a failure lets the next click try again), puts the region view right after the stage view inside `.sl-groups`, enables its controls, repaints and calls `soulCardsAdded`, so «Cambiar almas» marks the new cards too. Only the latest request opens the view: choosing a stage, a type or another view while it loads cancels the switch.
- Without Premium the island stays by stage and shows the lock line. A link with `#region=…` or a stored region choice also opens by stage; when `data-premium` arrives later from `/api/me`, the `MutationObserver` on `<html>` then fetches and opens the region view.
- A 401 or 403 (Premium ended with the page open) shows a toast saying the region view is Premium; any other failure keeps the stage view and says it could not load.

The search (`soulQuery` and `soulMatches` in `src/lib/checklists/souls-search.ts`) matches the name, dungeon, zone, region or level:

- a lone number is a level or a piece of text («55»);
- with «nv.» or «nivel» before it, it is only a level;
- two numbers are a range («100-150», «100 a 150»);
- a number with a trailing dash, while typing, means «from» («100-»);
- anything else is folded and searched in the soul's text.

## Souls captured in the steps

A steps checklist can say where each Ocre soul is captured: a step's «Almas para el Ocre» field (`captures`, see [Checklist data and import](checklist-data.md)) lists the bosses whose soul is taken there. `readChecklist` then reads them through `readCaptures` (`src/lib/checklists/queries.ts`): the first souls checklist by order, read as a visitor, run through `readSouls` limited to those monsters and through `soulsView`, so a captured soul has the same name, level and image as in the Ocre list and a monster the Ocre does not ask for, or that Torre hid there, is left out. With no capture in any step, or no souls checklist, nothing is read. The step shows each soul with the smallest soul stone that captures its level (`soulStone` in `src/lib/checklists/soul-stones.ts`, from the five stones' «capture up to level N» effect in DofusDB; without a level, the gigantic one) and a box that is the same soul as in this checklist, so ticking it in either place ticks it in both (see [Checklist progress engine](progress.md)). It counts neither for the step nor for the percentage. The link to the Ocre checklist appears only when that checklist is published.

## Tests

- `tests/unit/checklist-souls.test.ts`: `soulsView` and `soulLevel`.
- `tests/unit/checklist-souls-search.test.ts`: the search.
- `tests/unit/checklist-souls-ui.test.tsx`: the parts and the island.
- `tests/unit/checklist-souls-nav.test.ts`: tallies by type, shown groups, neighbours and the hash.
- `tests/unit/checklist-souls-progress.test.ts`: souls progress, counters and the migration.
- `tests/unit/checklist-souls-counter.test.tsx`: `counterMode` and the painted counter.
- `tests/unit/checklist-souls-region.test.tsx`: the region view left out of the public HTML, the lock line without Premium, fetching and opening it with Premium, links waiting for Premium and the failure toasts.
- `tests/unit/checklist-regions-route.test.tsx`: `GET /api/regiones/<slug>` renders the region view without caching and answers 404 for a missing, non-souls or preparing checklist.
- `tests/unit/dofusdb-monsters-souls.test.ts`: the monster and dungeon fields the page needs.
- `tests/e2e/checklist-ocre.spec.ts`: the preparing entry still redirecting to Squarespace, souls by stage with level and place, ticking and saving, region view, type, search (including ranges) and hiding, the stage panel on desktop and phone, equal card sizes, animations and reduced motion, the `cosecha:done` migration, reset, and axe in both modes.
- `tests/e2e/cuentas-almas.spec.ts`: with Premium, counting up and down, the count surviving a reload and one returning to the tick; with a free account, the lock line and the plain tick.
