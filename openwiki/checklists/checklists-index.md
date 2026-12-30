---
type: feature
title: Checklists index
description: How /checklists shows every checklist as a window onto its place in the game (the home cast's order and characters, each checklist's size, Dofus road and where the reader is), the «¿Vas por un Dofus en concreto?» finder, the team map, the cached reads it shares with the menu, and the island that loads the progress engine and the poster progress endpoint only when the browser has saved progress.
tags: [checklists, index, windows, dofus-finder, team-map, progress, island, performance]
sources:
  - id: openwiki-source-8ef83526baab66750f3eb1a4
    resource: repo://src/app/(frontend)/checklists/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-93873b18f46661549e12a3c0
    resource: repo://src/app/(frontend)/index-route.ts
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-4e414ad143c55ca67c07d9ae
    resource: repo://src/components/checklists/ChecklistsIndex.tsx
  - id: openwiki-source-8963d9b23bf5f21e86c24c66
    resource: repo://src/components/checklists/ChecklistsIsland.tsx
  - id: openwiki-source-618b7bb06bacd294a3334cff
    resource: repo://src/components/checklists/finder/find.ts
  - id: openwiki-source-dfc43aa6a1f174d5152c58ac
    resource: repo://src/components/checklists/finder/finder-ui.ts
  - id: openwiki-source-5bc65fd2a4e096712052a711
    resource: repo://src/components/checklists/finder/Finder.tsx
  - id: openwiki-source-9753d8db96255afe9e31f888
    resource: repo://src/components/checklists/windows/cast.ts
  - id: openwiki-source-def1c3b8a0bbc09d3bd6b82a
    resource: repo://src/components/checklists/windows/progress-ui.ts
  - id: openwiki-source-7c6618d052e3ba51eae1cf92
    resource: repo://src/components/checklists/windows/Who.tsx
  - id: openwiki-source-10284b903148ea580eccd25a
    resource: repo://src/components/checklists/windows/windows-ui.ts
  - id: openwiki-source-8cb49708131822abaf046c0d
    resource: repo://src/components/checklists/windows/Windows.tsx
  - id: openwiki-source-bdc4c79ad362ac5b976aff35
    resource: repo://src/components/home/lineup/cast.ts
  - id: openwiki-source-1e1f10541d2f60e6ad8364a8
    resource: repo://src/endpoints/checklist-poster-progress.ts
  - id: openwiki-source-0dfc60e4771d54c856d97933
    resource: repo://src/globals/ChecklistsIndex.ts
  - id: openwiki-source-765af2a447d91c2278b95582
    resource: repo://src/lib/checklists/list.ts
  - id: openwiki-source-39813c91618e811eb10dcd1b
    resource: repo://src/lib/checklists/poster-models.ts
  - id: openwiki-source-8a81a132ddb049223658da76
    resource: repo://src/lib/checklists/poster-progress.ts
  - id: openwiki-source-92dc9ef81d8e58ce0ecfcc7f
    resource: repo://src/lib/checklists/progress/follow.ts
  - id: openwiki-source-64cb67184a332f58fce45aeb
    resource: repo://src/lib/checklists/queries.ts
  - id: openwiki-source-82f7e2d5fa988b170f5dea19
    resource: repo://src/lib/dofus-guides/egg-line.ts
  - id: openwiki-source-2237e095c005029df3a25713
    resource: repo://src/lib/dofus-guides/egg.ts
  - id: openwiki-source-a54831cc161cf7a83cafb84d
    resource: repo://src/lib/theme/contrast.ts
  - id: openwiki-source-3bd66ce842612aa5530166a6
    resource: repo://tests/e2e/checklists-index.spec.ts
  - id: openwiki-source-bf0358ac0653930e90e96da5
    resource: repo://tests/unit/checklist-poster-progress-endpoint.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Checklists index

`/checklists` shows every checklist as a tilted window onto its place in the game: one window open, with the checklist's character at full height and where the reader is, and the others peeking in beside it. Under the windows come «¿Vas por un Dofus en concreto?», which finds the checklists that give a chosen Dofus, and the team map. The header search finds every checklist. Each checklist's own page is covered in [Checklist page](checklist-page.md) and [Souls checklist](souls-checklist.md).

## Data

`src/app/(frontend)/checklists/[[...ruta]]/page.tsx` loads four cached reads from `src/app/(frontend)/site-data.ts` in parallel:

- `loadChecklists`, one `unstable_cache` read under the `checklists` tag, shared with the menu, the footer, the search and the home page; `loadChecklistNav` maps the same entries to menu items (`checklistNavItems`, with a 128px egg);
- `loadChecklistRoutes`, where each published checklist goes: its size, the Dofus it passes and the step each falls on, and its steps' names and zones (see [Checklist data](checklist-data.md), «Derived views»);
- `loadChecklistTeaser`, the «???» window from the `checklists-index` global, under the `checklists` tag;
- `loadIndexTexts`, the title, lead, empty message and SEO texts of «Portada e índices».

`readChecklists` (`src/lib/checklists/queries.ts`) reads as a visitor: every published checklist, «En preparación» included, ordered by `order` then `name`, without steps. In parallel it reads the scene and NPC images of every index window in one Media query, and the color and egg of each checklist's Dofus guide and of each guide in its card's `crown`, also as a visitor: a guide still in draft gives no color or egg until Torre publishes it, which expires this list. The egg is `dofusEgg` (`src/lib/dofus-guides/egg.ts`): the egg Torre uploaded on the guide, or else the Dofus item's image with his correction, or none if he hid the item.

`checklistEntries` (`src/lib/checklists/list.ts`) turns each document into an entry:

- **Link.** A published checklist links to `/<slug>`, one «En preparación» to its `legacyHref` marked as legacy, and one with no link to nothing.
- **Color.** The card's own color wins over the Dofus guide's color.
- **Art.** The card's scene and NPC, when set, and for a card with a `crown` (the rush) the crown guides' eggs with their colors.

## The page

The route is an optional catch-all only so the build, which has no database, renders nothing (`noStaticIndex` in `src/app/(frontend)/index-route.ts`): the first visit generates the page and Next keeps it (ISR, `revalidate = 86400`), a save regenerates it sooner through the cache tags and schedules a purge of the CDN's HTML (see [Cache revalidation](../architecture/cache-revalidation.md)), and `onlyIndex` answers 404 for a longer address such as `/checklists/x` (see [Request pipeline](../architecture/request-pipeline.md)). `generateMetadata` (`indexMetadata`) takes the title and description from «Portada e índices» and the site name and share image from «Ajustes del sitio» (see [Site settings and index texts](../cms/site-copy.md)).

`ChecklistsIndex` (`src/components/checklists/ChecklistsIndex.tsx`, styled in `checklists-index.css`) renders the title, the lead followed by «Sin cuenta, el progreso se guarda en tu navegador.», then the windows, the Dofus finder, the team map and the island. With no checklist it shows the empty message instead. The `<main>` carries `pageSection('checklists')`, so the header marks the Checklists section as current. Nothing in the copy counts checklists.

### The cast

`castOf` (`src/components/checklists/windows/cast.ts`) orders the checklists like the home page's cast (`LINEUP` in `src/components/home/lineup/cast.ts`, from the most visited checklist to the least): each known checklist takes its short name and sentence from the home strings, its game place (a landscape such as Frigost or the Xelorium) and its own character drawn at full height (`/img/checklists/<name>-620.avif` and `-1240.avif`, built by `scripts/build-checklist-figures.ts`), with a framing per checklist (where the eyes and face fall, how tall it stands). A checklist Torre adds later comes after them, in his order, with the name and description from the panel, the card's scene as its place and the card's NPC as its character, framed by `PANEL_FRAMING`.

### The windows

`Windows` (`windows/Windows.tsx`) is a list of windows, the first one open (`is-on`) and loading its landscape and character with high priority, the others lazily. A published checklist's window is a link to its page holding its place, its character (or, without one, its egg alone), the name, the sentence, its size («300 pasos, desde Incarnam», «337 almas, por etapas») and «Empezar». With three or more Dofus eggs on its route it also shows the road of eggs instead of its own egg by the name. A hidden «where you are» block (`data-poster-progress`) and a hidden slot for the team's heads (`data-team-of`) wait for the island. A checklist without a link is a dimmed, `aria-disabled` window with «En preparación»; one «En preparación» with a Squarespace link is a window like any other. The «???» window, when the global has it enabled with text, closes the list: dark, the egg as a silhouette, no link, never opening.

`windows-ui.ts` opens the windows on the server HTML: with a mouse, the window the pointer rests on for 90 ms; with the keyboard, the one that takes focus; with a finger, the first tap opens and the second enters. A modified click (new tab) always enters. Stacked in a column (below 75rem), an opened window that rose out of view is scrolled back under the fixed header. Without JavaScript the first stays open and the others are plain links.

### «¿Vas por un Dofus en concreto?»

`Finder` (`finder/Finder.tsx`) lists, as egg buttons, every Dofus with an egg that the published checklists pass, in the order of the longest road (`finderDofus` in `finder/find.ts`), with the checklists that give each and the step it falls on. The server picks the one most checklists give (`firstPick`) and shows the characters of those checklists in front of a temple, each linking its checklist at `#paso-<n>` and saying the step. `finder-ui.ts` swaps the characters, the links, the picked name and the «Ver su guía» link when another egg is pressed. With a single Dofus, or none given by two checklists, the section is not rendered.

### The team map

`Team` (`team/Team.tsx`) shows how a whole team moves through one checklist on the world map, with three views: «Cada personaje, por su camino», «En grupo con tus amigos» and «Encima del juego». The server paints an example team on the Silvestre route; with Premium and two or more characters the island replaces it with the account's real characters. See [Checklist page](checklist-page.md), «The team map on /checklists», and [Team progress](../members/team-progress.md).

## The island

`ChecklistsIsland` is a client component that renders nothing. It starts the windows (`startWindows`), the finder (`startFinder`) and the team map (`startTeam`) on the server HTML, and loads `windows/progress-ui.ts` with `import()` only when `localStorage` holds the `ta-web:progress` key, so a visitor who never ticked anything downloads neither the engine nor the models. If progress appears later (this page's progress event, another tab, or the page coming back from the back-forward cache), the `PROGRESS_EVENT`, `storage` and `pageshow` listeners start it then.

`progress-ui.ts` fetches `GET /api/checklists/poster-progress` once and, with the same engine as the checklist page (`posterProgress` in `src/lib/checklists/poster-progress.ts`), fills each started window's block: the step the reader is on with its name (or the souls held), the percentage with its bar, and where the link leads («Seguir en el paso N»); a finished checklist says so and offers to go again. A window at 0 percent stays as it was. Before painting, `lastWindow` opens the window of the checklist last ticked (`lastTouched`), unless the reader already opened another. Without Premium each checklist counts only its own progress (`sharedUntil` and `apartView`; see [Checklist page](checklist-page.md), «Each checklist on its own without Premium»), and a `MutationObserver` on `data-premium` repaints when `/api/me` answers late. It repaints whenever `onProgressChange` reports a change, here, in another tab or after the back-forward cache.

## Poster progress models

`GET /api/checklists/poster-progress` (`src/endpoints/checklist-poster-progress.ts`, mounted on the `checklists` collection) returns one model per published checklist, in order:

- a steps checklist (`stepsPosterModel`): its steps with their quests and kinds, the weights, objective counts, prerequisites between its quests, generic rows and the quests that finish on their own, cut down from what its page's island receives, plus each step's name for the «where you are» line;
- a souls checklist (`soulsPosterModel`): its souls.

Each model also carries the `name` the menu shows for that checklist and its `egg` (its Dofus guide's egg, or the first crown egg for the rush), added by `withCardData` from the same `checklistEntries`, because the first-sign-in import dialog lists checklists without the windows (see [Progress sync](../members/progress-sync.md)). A model with no menu entry stays as is, and one without an egg gets no `egg` field.

`readPublishedModels` builds them from `readPosterModels` (`src/lib/checklists/poster-models.ts`), which uses `readPublishedChecklist`, the same cached read as the checklist page, so it repeats no work; the team map and the account Resumen reuse it. The cache key is `checklist-poster-models-3`, changed when each step's name was added. The endpoint caches under the `checklists`, `checklist-poster` and checklists data tags, sends the JSON plain for Next to compress, and lets the browser keep it for five minutes, with an hour of `stale-while-revalidate`. `posterPct` computes the percentage with `checklistModel` and `progressPct` for steps and `soulsPct` for souls (see [Checklist progress engine](progress.md)).

## The `checklists-index` global

`src/globals/ChecklistsIndex.ts` holds the «???» window: the next checklist Torre is preparing, with its label, text, scene and egg. `checklistTeaser` returns it only when it is enabled and has text. The global sits in the panel's «Contenido» group; anyone can read it, panel users update it, and saving it expires the `checklists` tag. It also keeps a hidden `importSnapshot` left from the retired card import (`pnpm import:checklist-cards`, removed with the other one-off importers): it uses `importMarkerAccess`, so only an admin can change it and only panel accounts can read it.

The old poster row, its ink color (`posterInk`), its tilt and progress ring and the NPC framing sliders are gone; the framing numbers stay hidden on each checklist so nothing stored is lost (see [Checklist data](checklist-data.md)). The contrast helper `contrastedColor` now lives in `src/lib/theme/contrast.ts`, where the Dofus guides index uses it for its egg line.

## Tests

- `tests/unit/checklist-list.test.ts` and `checklists-index.test.tsx`: the entries and the index markup.
- `tests/unit/checklist-routes.test.ts`, `checklist-poster-progress.test.ts` and `checklist-poster-progress-endpoint.test.ts`: the routes, the percentages and the endpoint.
- `tests/unit/checklists-team.test.tsx` and `team-island.test.tsx`: the team map.
- `tests/unit/checklists-index-global.test.ts`: the global.
- `tests/integration/checklist-list-queries.test.ts`: the queries with real access rules.
- `tests/e2e/checklists-index.spec.ts`: one window per published checklist in the cast's order and then Torre's, with the «???» last; each window's character and place loading; links, the preparing window with and without an old link; the open window loading with priority; opening by mouse, focus and tap without moving the page or overflowing; the Dofus finder linking each checklist's step; the page without JavaScript; the window of the last ticked checklist opening with where the reader is; axe in both modes; the home scene, the footer and the phone menu leading to the index; and the models carrying each checklist's name for the import dialog.
