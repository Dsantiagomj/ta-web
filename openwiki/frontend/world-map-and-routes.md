---
type: feature
title: World map, tiles and quest routes
description: How the site draws the game's world maps. DofusDB world tiles cut by pnpm worlds:tiles into R2, the world table and tile levels, the shared fly-to camera, the quest route on guide pages, the achievement page map, the metalogros index map with its zone outlines, the import's night map and the checklists team map.
tags: [frontend, world-map, tiles, routes, dofusdb, media, performance, achievements, checklists]
sources:
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-9773b2492baf0cdbff83bf09
    resource: repo://scripts/build-territories.ts
  - id: openwiki-source-89f6dc54ef4a053fd767b1cd
    resource: repo://scripts/build-world-tiles.ts
  - id: openwiki-source-45791451d3d644d21622b3eb
    resource: repo://scripts/dofusdb-art.ts
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-9b923b1b94b0a51e3bba4f7f
    resource: repo://src/components/achievement/metalogros-cities.ts
  - id: openwiki-source-4a7e6e714b8e64d342742363
    resource: repo://src/components/achievement/metalogros-live.ts
  - id: openwiki-source-d74cb241ed83e9ac1b4fe841
    resource: repo://src/components/achievement/metalogros-map.ts
  - id: openwiki-source-b8e52bc64cf2890509532ce9
    resource: repo://src/components/achievement/MetalogrosIndex.tsx
  - id: openwiki-source-0391870516225da61a963c2c
    resource: repo://src/components/achievement/MetalogrosIsland.tsx
  - id: openwiki-source-ab0e939ef6e1fc2ca6b057eb
    resource: repo://src/components/achievement/page/AchievementMap.tsx
  - id: openwiki-source-e7e05ebf93811151a36fb849
    resource: repo://src/components/checklists/team/team-real.ts
  - id: openwiki-source-48e9c1d666a3c64d200f23cd
    resource: repo://src/components/checklists/team/team-ui.ts
  - id: openwiki-source-847cdd78c78c691bd13cf8ad
    resource: repo://src/components/dofus-import/world/fog.ts
  - id: openwiki-source-ff4286b9c129d870e6d284af
    resource: repo://src/components/dofus-import/world/map-view.ts
  - id: openwiki-source-67bdf833e6dfaf4a28841a77
    resource: repo://src/components/dofus-import/world/WorldMap.tsx
  - id: openwiki-source-d4980b6baeb24c2dffc1e096
    resource: repo://src/components/dofus-import/world/zones.ts
  - id: openwiki-source-5153c7994bf63a4d781f257a
    resource: repo://src/components/game/QuestRoute.tsx
  - id: openwiki-source-bb02df661f7fda247526b241
    resource: repo://src/components/world-map/map-camera.ts
  - id: openwiki-source-cc4cc2d3a6307bfe5c66c6a7
    resource: repo://src/lib/achievements/achievement-map.ts
  - id: openwiki-source-2e6b060ddd07656baa6c2221
    resource: repo://src/lib/achievements/map-stops.ts
  - id: openwiki-source-f6377e07c852d684a158d250
    resource: repo://src/lib/achievements/zone-areas.ts
  - id: openwiki-source-5cc799f7ddb2a69768629f18
    resource: repo://src/lib/achievements/zone-places.ts
  - id: openwiki-source-6e354d3636d58b9ac7f508ab
    resource: repo://src/lib/checklists/step-place.ts
  - id: openwiki-source-9ea1b84d7237e84872d47e03
    resource: repo://src/lib/guides/route-read.ts
  - id: openwiki-source-0f02fc3945a9490a95314120
    resource: repo://src/lib/guides/route-view.ts
  - id: openwiki-source-e60cac435837e1469ff0bade
    resource: repo://src/lib/guides/route.ts
  - id: openwiki-source-39b09ddaf4e447c169743fdb
    resource: repo://src/lib/guides/worlds.ts
  - id: openwiki-source-7b5c191d267f6b1d8e9a9b0a
    resource: repo://src/lib/media/base-url.ts
  - id: openwiki-source-b5f07dd08588a5360e7a2b6c
    resource: repo://src/lib/members/team-checklists.ts
  - id: openwiki-source-fbc26759aad1257166f09dca
    resource: repo://src/lib/world-map/camera.ts
  - id: openwiki-source-4af9177ef2ad1493cff018f5
    resource: repo://tests/e2e/guia-ruta.spec.ts
  - id: openwiki-source-cf2cbbdb1dcdabf3a2d7fb52
    resource: repo://tests/e2e/metalogros.spec.ts
  - id: openwiki-source-9b9aa19981ab4e92bc16c5d6
    resource: repo://tests/integration/guide-route.test.ts
  - id: openwiki-source-ab3863f819d1bb256db0c0d2
    resource: repo://tests/unit/achievement-map-stops.test.ts
  - id: openwiki-source-fc0373d390a5c7f6162936b3
    resource: repo://tests/unit/achievement-map.test.ts
  - id: openwiki-source-5d1b95bb73c3af60e47a10ed
    resource: repo://tests/unit/checklists-team.test.tsx
  - id: openwiki-source-c26aaadaa0710ec6a083c467
    resource: repo://tests/unit/dofus-import-map.test.ts
  - id: openwiki-source-209b066a42154043261ed444
    resource: repo://tests/unit/guide-route-view.test.ts
  - id: openwiki-source-370a28394853aa759ef3e677
    resource: repo://tests/unit/guide-route.test.ts
  - id: openwiki-source-7d1071c837fccdf15b19d716
    resource: repo://tests/unit/guide-worlds.test.ts
  - id: openwiki-source-619976cd92bba3f5fdf8b76f
    resource: repo://tests/unit/metalogros-load.test.tsx
  - id: openwiki-source-79f2d498d0839f503374095e
    resource: repo://tests/unit/world-map-camera.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# World map, tiles and quest routes

Several pages draw a piece of the game world: a quest guide shows the route of its steps, an achievement page shows where its quests are, `/metalogros` flies over the Mundo de los Doce to the zone you pick, the progress import lights up zones as it reads screenshots, and the checklists team section places characters on a map. They share one coordinate system (the game's map positions, converted to pixels of each world's drawing) and, for the first three, one set of image tiles cut from DofusDB's world drawings.

```mermaid
flowchart LR
  D[DofusDB world drawings] -->|pnpm worlds:tiles --upload| R[(R2: mundos/world/level/col-row)]
  W[worlds.ts: world table, levels, tilesIn] --> Q[QuestRoute on guide pages]
  W --> A[AchievementMap]
  W --> M[metalogros map camera]
  R --> Q & A & M
  T[build-territories.ts] --> C[public/img/metalogros/contornos.json] --> M
```

## Tiles and worlds

`pnpm worlds:tiles [--upload] [id…]` (`scripts/build-world-tiles.ts`) downloads DofusDB's 250 px source tiles of each world drawing, joins them at the sharpest scale and cuts every level into 500 px tiles under `tmp/mundos/`: AVIF (quality 50) for the sharpest level, which is only seen up close, and WebP (quality 72) for the others. Each level is resized from the sharpest one. A world folder already finished is skipped, and each world is built in a temporary folder renamed at the end, so an interrupted run never leaves half a world. A missing source tile throws. With `--upload` it puts the tiles in the R2 bucket of the `S3_*` variables under the prefix `mundos/`, only the keys that are missing, with a one-year immutable cache (`scripts/dofusdb-art.ts`, which also retries downloads three times, treats a 404 as missing and runs eight at a time). Pages read them at `${MEDIA_BASE_URL}/<file>` (`mediaBaseUrl`, `src/lib/media/base-url.ts`); without `MEDIA_BASE_URL` no tile is ever requested and each map keeps its base drawing.

`src/lib/guides/worlds.ts` is the world table: id, name, size, origin and cell size of each drawn world (ids 1 to 22 and 24 to 43; world 1 is the Mundo de los Doce, 10000 × 9664). `worldById` returns nothing for a world without a drawing, and `worldPoint` converts a game position to the drawing's pixels, returning nothing outside it, so callers drop such points instead of drawing them at an edge. Tile levels start at scale 0.8 for world 1 (its positions sit closest together) and 0.5 for the others, and each further level is half, until the whole world fits in about two tiles (`tileLevels`). `levelFor` picks the level that looks sharp at a given scale, `tileFile` names a tile (`mundos/{world}/{level}/{col}-{row}`, AVIF only at level 0) and `tilesIn` lists the tiles that cover a rectangle.

## The camera

`src/lib/world-map/camera.ts` is pure: a view is `[x, y, visible width]`, `flight` interpolates between two views with the Van Wijk–Nuij zoom-and-pan path (it zooms out, travels and zooms in), `flightMs` keeps a flight between 480 and 1100 ms, and `GLIDE_CSS` and `glide` share one bezier so a CSS transition and a scripted flight move alike.

`src/components/world-map/map-camera.ts` drives the DOM for the Mundo de los Doce on `/metalogros`, without React. It moves the drawing to a view, and only after the view has rested 60 ms, and only when zoomed in past 80 percent of the whole world, it adds the tiles that cover it at `levelFor` the current scale (device pixel ratio capped at 2), over the whole drawing, which stays underneath while they arrive. `fly` jumps at once under reduced motion and calls its `arrive` callback at 80 percent of the flight, so what shows on arrival starts appearing as the camera settles. A `ResizeObserver` re-places the camera when the box changes size. It has no gestures of its own: the metalogros island decides when to fly.

## Quest routes on guide pages

A quest guide shows the route of its steps on the world map (see [Quest guide page](guide-page.md#route-map)).

- **Model** (`src/lib/guides/route.ts`, pure). A `RouteStop` holds a position, its step, world, place name, subarea, NPC, image and scene. `routeSteps` takes one position per step; when that gives fewer than two distinct places it takes every coordinate written in the steps' text, plus the quest's start if the text does not say it. NPCs are matched by name in the step text, and `placeOf` picks the world and subarea of each stop. `guideRoute` merges consecutive identical stops and returns null without two places, so a guide with nothing to travel shows no map.
- **Read** (`src/lib/guides/route-read.ts`). `readGuideRoute` takes the guide's populated quest and makes two Payload queries, the `npcs` and the `subareas` it names, dropping NPCs Torre hid; it never calls DofusDB at request time. It runs inside the guide's cached read, so data the refresh scripts write shows within the day (see [Cache revalidation](../architecture/cache-revalidation.md)).
- **View** (`src/lib/guides/route-view.ts`, pure). `routeView` drops stops in an unknown world or outside the drawing and returns null with fewer than two. When one step has several places it marks the route `still`: no cameras. Otherwise it builds one camera per consecutive visit to a world, each a CSS scroll-driven animation (`animation-timeline`) used only under `@supports`, from 80rem and without reduced motion, so the map follows the step being read. Far tiles use the level for scale 0.2 and near tiles level 0 only around the stops; whole-map tiles are at least level 1, never the AVIF level. Labels are placed so they do not collide.
- **Render** (`src/components/game/QuestRoute.tsx`). A server component with no client JavaScript: tiles and images are `loading="lazy"`, each pin links to its step's anchor, and «Ver toda la ruta» is a checkbox with its label that shows the whole route. Its CSS, `quest-route.pcss`, is imported `?raw`, compressed by `inlineCss` and rendered as a `<style>`, so it adds no stylesheet to the page (see [Styles and shell](styles-and-shell.md#inline-sheets-pcss)). Below 80rem the map goes after the first step; the camera elements are hidden until the supported layout turns them on, and the map is not printed. The guide page renders it unless it is in compact mode, and the `/sistema` catalog shows a sample.

## The achievement page map

`achievementMap` (`src/lib/achievements/achievement-map.ts`) builds the map of an achievement page: it picks the world where most of its quests are, turns the quest stops (`mapStops` in `map-stops.ts`: one per distinct position, skipping subareas of other worlds, points outside the drawing and, on world 1, a 300-unit edge) into pins (NPC, boss, quest giver, place or dot) and legs between them, and returns null with no pins. Overlapping pins are resolved per viewport frame on the server. When the achievement's quests split into paths that share no quest (every quest has a path, there are at least two, and one giver does not hand them all), each path gets its own frame (`views`): a giver with quests on two paths gets a pin on each, the first path's frame is the default, and choosing another path in the quest list (`[data-seg='via']`) switches the CSS frame to its view through generated `:has()` rules (`viewSheet`), so the map moves to where that path happens. Near tiles are added only where the public base drawing is not sharp enough. `AchievementMap.tsx` renders it with no JavaScript, `aria-hidden` (the quest list carries the same information), with its sheet inlined like the route's; hovering a quest in the list highlights its pin through generated `:has()` rules. On world 1 the base image is the repository's world art, which can be the page's LCP. Without a map the page shows the zone's landscape, and with neither, nothing. See [Achievement page](../achievements/achievement-page.md).

## The metalogros map

`/metalogros` renders on the server the base drawing of the Mundo de los Doce, an SVG layer and the character pins of each zone (`MetalogrosIndex.tsx`); each achievement's stops are computed with the same `mapStops`. `zone-places.ts` holds where each zone's character stands (`ZONE_FEET`), the camera view of each zone (`ZONE_VIEWS`), the views of Bonta and Brakmar for the alignment zone's city picker (`CITY_VIEWS`) and the zones that have a world of their own (`ZONE_WORLDS`). On phones the title and search sit above the map but come after it in the HTML, so the page renders `<link rel="expect" href="#metalogros-st" blocking="render">`: the first paint waits until the list column's status line has arrived, and a half-loaded page never shows the map alone and then drops it down.

The map code is not in the page's initial JavaScript: `MetalogrosIsland.tsx` imports `metalogros-live.ts` on the first gesture, or at once when the URL has a hash or the search field is filled, and a failed import is tried again on the next gesture. Then:

- `metalogros-zones.ts` keeps the open zone in the URL hash and handles clicks, Escape, hover, focus and back navigation.
- `metalogros-map.ts` fetches the zone outlines (`public/img/metalogros/contornos.json`, about 18 KB) at low priority after load, and an error leaves no outlines rather than breaking the map. The outlines draw the hover glow, a veil that darkens everything outside the open zone and the subzone names, placed without overlap. Opening a zone flies the camera there (`viewOf`: for the zone with the city picker, the chosen city's `CITY_VIEWS` entry; else the zone's `ZONE_VIEWS` entry, else its portal, else the box around its stops); on arrival come its stops, names and, for a zone with its own world, its image. On phones the map follows the zone list as it scrolls.
- `metalogros-cities.ts` wires the alignment zone's Bonta and Brakmar picker: the list switches with CSS, and each change tells the map, which flies to that city and shows the city's representative instead of the zone's portrait. The pick the reader makes is kept for the visit in session storage (`ta-web:metalogros-ciudad`) and restored on load, and achievement pages with the same picker restore it too (`city-memory.ts`, loaded by `PageEnhancements`).
- The zone opening and closing runs inside a view transition of type `zona-entra` or `zona-vuelve`, and the search's filtering inside `zona-filtra` (see [Styles and shell](styles-and-shell.md#inside-a-page)).

`node scripts/build-territories.ts` builds the outlines from DofusDB's `subareas`: each zone's subareas come from `src/lib/achievements/zone-areas.ts` (`ZONE_AREAS`, the game areas of each zone, and `ZONE_SUBAREAS`, the subareas Torre moves from one zone to another), which the metalogros index also uses to place guides that belong to no achievement; zones with a map of their own (Dimensiones Divinas, Incarnam, La Fuente) are left out, and their cells are merged into one rounded SVG path per zone, with the subzone names and their positions; it throws on a DofusDB error or a zone without subareas or view. `scripts/build-metalogros-art.ts` crops the published tiles into the art of the zones that have their own world. See [Metalogros index](../achievements/metalogros-index.md).

## The import's night map

The progress import (`src/components/dofus-import/world/`) shows a night map whose zones light up as screenshots are read. It is not tiled: it uses the home page's world image (`/img/inicio/mundo-*.avif`) and its own 1000 × 967 space with outlines stored by hand per quest group (`zones.ts`). `map-view.ts` decides each zone's state and light, places a screenshot in the zone most of its quests belong to, and moves its camera with marks that do not overlap; `fog.ts` draws the night veil on a canvas, and without 2D canvas the map shows without it. `Importer.tsx` renders it, and `/cuenta/importar` shows it dormant without Premium. See [Dofus import](../members/dofus-import.md).

## The checklists team map

The checklists index's «¿Con quién juegas?» section (`src/components/checklists/team/`) draws a team on a map of regions. `stepPlace` (`src/lib/checklists/step-place.ts`) gives a region point for a step from its zone, then its name, with Astrub as the default; it is region-level only. `map-spot.ts` crops the frame, keeps figures from colliding and draws them smaller with more than four. The server renders a sample team with lazy images and the map `aria-hidden`. For Premium, `team-ui.ts` imports `team-real.ts`, which draws the member's real characters at the step after their progress (`at: stepPlace(step)` from `src/lib/members/team-checklists.ts`) and puts the sample back without Premium or with fewer than two characters; a load error is only logged. See [Team progress](../members/team-progress.md).

## Tests

- `tests/unit/guide-worlds.test.ts` (positions, levels, tile formats) and `tests/unit/world-map-camera.test.ts` (flights and their duration).
- `tests/unit/guide-route.test.ts` (`routeSteps`, `guideRoute`), `tests/unit/guide-route-view.test.ts` and `tests/unit/quest-route.test.tsx`; `tests/integration/guide-route.test.ts` reads a route from Payload with `readGuideRoute`.
- `tests/unit/achievement-map.test.ts` (including one frame per path when the paths share no quest, a giver on two paths shown on each, and one frame when they share quests or one giver hands them all), and `tests/unit/achievement-map-stops.test.ts`, which also checks that the outline file's zones are exactly the `ZONE_VIEWS` ones.
- `tests/unit/metalogros-island.test.tsx` and `tests/unit/metalogros-load.test.tsx` (the map code arriving only on the first gesture).
- `tests/unit/dofus-import-map.test.ts` and `tests/unit/checklists-team.test.tsx` (`stepPlace`, `mapSpots`, the real team).
- `tests/e2e/guia-ruta.spec.ts`: the camera following the step, the whole route, the phone order, reduced motion and the route without JavaScript. `tests/e2e/metalogros.spec.ts`: opening a zone, clicking its outline, phones (including no layout shift when the page arrives in halves), no JavaScript and axe. `tests/e2e/logro.spec.ts`: the achievement pins and the map `aria-hidden`. `tests/e2e/movimiento.spec.ts`: the map flying to a zone and back.
- The tile and outline scripts have no tests.

## Related pages

- [Quest guide page](guide-page.md)
- [Zone background](zone-background.md)
- [Achievement page](../achievements/achievement-page.md)
- [Metalogros index](../achievements/metalogros-index.md)
- [Dofus import](../members/dofus-import.md)
- [Media storage](../media/storage.md)
