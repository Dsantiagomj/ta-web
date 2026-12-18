---
type: feature
title: Dofus planner
description: The Premium /planificador page that turns the Dofus a member picks into a route of the quests their active character still lacks, grouped by zone and with shared dungeons done once; its cached planner data, GET /api/planificador, the pure route builder, the planner island and the entry points from the Dofus menu and each Dofus guide.
tags: [members, premium, dofus, planner, progress]
verified:
  - by: openwiki/0.4.3
    at: 2026-12-18T11:00:27.605Z
sources:
  - id: openwiki-source-32032127d44a23a304f1a8d0
    resource: repo://src/app/(frontend)/api/planificador/route.ts
  - id: openwiki-source-0b11f7aeb08259454875cab7
    resource: repo://src/app/(frontend)/planificador/page.tsx
  - id: openwiki-source-4d5101e22a43d90e5f3610c9
    resource: repo://src/components/dofus/DofusGuideParts.tsx
  - id: openwiki-source-a476ac31f26f5ebf318f57fa
    resource: repo://src/components/planner/planner-island.ts
  - id: openwiki-source-8a79b0a0d60a06f8e7237cae
    resource: repo://src/components/planner/PlannerBoot.tsx
  - id: openwiki-source-286a9d83c0f7edd744344f92
    resource: repo://src/components/planner/PlannerCards.tsx
  - id: openwiki-source-f25b5fdf49e0879a6c35a45e
    resource: repo://src/components/site/SiteHeader.tsx
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-d26c07487637f157e4c0ec43
    resource: repo://src/lib/planner/client/logic.ts
  - id: openwiki-source-4c4a9b24a69c2619543b49c0
    resource: repo://src/lib/planner/http.ts
  - id: openwiki-source-dc75d15d5eb9ed82ac1d5f2b
    resource: repo://src/lib/planner/queries.ts
  - id: openwiki-source-1f25c254c591abe67a92b4ec
    resource: repo://src/lib/planner/route.ts
  - id: openwiki-source-fad281f1a1b1a9a9d82aeba1
    resource: repo://src/lib/planner/types.ts
  - id: openwiki-source-b8d4f279e5701176cf6805d4
    resource: repo://src/lib/redirects/known-slugs.ts
  - id: openwiki-source-978e127c73376b1f1968f44a
    resource: repo://tests/integration/planner-queries.test.ts
  - id: openwiki-source-8efad0fdb59885072cce8454
    resource: repo://tests/unit/planner-route.test.ts
generated: { by: "claude-code", at: "2026-12-18T11:00:27.605Z" }
---

# Dofus planner

`/planificador` (PREM-10) is a Premium page. The member picks Dofus from cards like the ones on the [Dofus guides index](../dofus-guides/dofus-guides-index.md), and the page draws **Tu ruta**: only the quests the active character has not done, in an order where every prerequisite comes first, chained by zone to travel less, and with quests that ask for the same dungeon grouped so each dungeon runs once for all of them.

## Entry points

`PLANNER_HREF` (`/planificador`, in `src/lib/planner/client/strings.ts`) is linked from:

- the header's Dofus panel and the phone sheet, as «Planificador» after «Ver todas las guías de Dofus» (see [Site header, footer and search](../frontend/site-shell-and-search.md));
- each Dofus guide's header, as «Planificar este Dofus» with `?dofus=<slug>` (see [Dofus guide page](../dofus-guides/dofus-guide-page.md)).

The slug `planificador` is reserved for guides and listed among the proxy's known first-level paths (`src/lib/guides/slug.ts`, `src/lib/redirects/known-slugs.ts`).

## The page

`src/app/(frontend)/planificador/page.tsx` is `force-dynamic`, `noindex, nofollow`, and answers 404 when member accounts are off. It reads the viewer:

- The cards come from a cached read of the published Dofus guides (`unstable_cache`, key `planner-cards`, the Dofus guides tag and lifetime) rendered by `PlannerCards`: the index's card markup inside a button with `aria-pressed`, one per published Dofus.
- A member with current Premium also receives the planner data, read on the server, and `PlannerBoot` starts the island on it.
- Everyone else (no session, free or lapsed) sees the same cards inside an `inert` list, a `PremiumLock` line and a ghost route; neither the data nor the island travels in their response.

The page imports `achievement.css`, `game.css` and `members.css` itself, because it reuses the rows, done circles and list titles of the achievement and Dofus guides and does not go through `/[slug]`.

## Planner data

`buildPlannerData` (`src/lib/planner/queries.ts`) reads, as a visitor (published only, with Torre's corrections and hidden records applied), with a fixed number of batched queries and never one per quest:

- the published Dofus guides in the index's order, each with its egg (without the original image, to keep the JSON small) and its quest rows from `readDofusQuestRows`; several quests in one row are alternatives, and quests Torre hid leave their row, which disappears when empty;
- every quest in those rows plus its prerequisites to the end of the chain, one query per chain level, including quests outside any Dofus;
- the published quest guide of each quest, for its slug and its «Necesitarás» dungeon notes;
- the dungeon each note names, chosen like the achievement page does (Torre's pick first, then a name or boss match through `dungeonChooser`), with the dungeon's own image or its boss's;
- the start subarea's area name and the giver NPC's right-facing render.

Quests are keyed by their DofusDB ID, the same key as the browser's progress (`ta-web:progress`), and prerequisites are translated to DofusDB IDs. `readPlannerData` caches the result with `unstable_cache` (key `planner-data`) under the Dofus guides, quest guides and achievement pages tags with the Dofus guides lifetime, so publishing a guide expires it; an integration test checks the payload fits well under Next's 2 MB cache limit.

`GET /api/planificador` (`src/lib/planner/http.ts`) serves the same cached data: 404 with accounts off, 401 without a session, 403 `premium_required` without current Premium, and 200 with the data otherwise, always `private, no-store`; errors go to Sentry as 500.

## The route builder

`planRoute(data, picked, isDone)` in `src/lib/planner/route.ts` is pure and deterministic (no I/O, clock or randomness; ties break by level, then ID):

1. **Needed quests.** For each picked Dofus, every row with no done quest contributes its first quest; then every not-done prerequisite is added transitively. Quests nobody picked directly are requirements (their `dofus` list is empty).
2. **Shared dungeons.** For each dungeon, the quests that need it are grouped so that no quest in a group is a transitive prerequisite of another: they can all be active at once. Groups of two or more are runs.
3. **Blocks.** Runs that share a quest merge into one block while every quest in it stays independent of the others; a quest belongs to at most one block.
4. **Placement.** Single quests and blocks are placed in dependency order. A ready block goes first. Otherwise the route stays in the current zone while it has ready quests (quests without a fixed place fit anywhere); when it must move, it picks the zone that chains the most quests without leaving, then the one it can finish, then by name. A cycle in the data places the lowest-level unit so the loop never hangs.
5. **Stops.** Consecutive quests of one zone form a zone stop; a block becomes a «Mazmorras juntas» stop with its quests and runs.

The result has the stops, the total of quests and `saved`, the dungeon passes saved: for each run, its quests minus one.

## The island

`startPlanner` (`src/components/planner/planner-island.ts`) runs outside React over the server markup, with the pure helpers in `src/lib/planner/client/logic.ts`:

- **State per character.** The picked Dofus and the dungeon runs marked done are stored under `ta-web:planner:<character id>` (or `ta-web:planner` without characters), so each character has its own plan (see [Characters and the active character](characters.md)). `?dofus=<slug>` adds that Dofus to the picks when it is a published one, and the island then removes the parameter from the address.
- **Cards.** Clicking a card toggles it; each card shows «Te faltan N de M» or «Completo» (nothing for a Dofus without quest rows), and the section names whose progress it is.
- **Route.** It draws a summary (quests, stops and passes saved), each zone stop with its rows (the quest's giver, level, place, the Dofus that ask for it or «Requisito»), and each «Mazmorras juntas» stop with three steps (advance every quest to its dungeon, run each dungeon once, finish and mark them) and a toggle per run. A collapsible list holds the done quests of the picked Dofus, each with «Desmarcar».
- **Marking.** Marking a quest writes the same progress as everywhere else (`markQuest` into `ta-web:progress`) and shows the quest-done toast with «Deshacer»; without reduced motion the row slides out before the route redraws, and redraws go through `smoothUpdate` with the view transition type `planificador`. Rows carry no `data-q`, so the site-wide quest-done island does not add its own buttons to them.
- **Read-only characters.** With a read-only active character (`activeReadOnly`, a free member's extra character) marking and unmarking are disabled.
- **Following changes.** It recomputes on every progress write, on `storage` events for the progress, the character list or its own keys, and after `PICK_CHARACTER_EVENT`; a character change loads that character's picks.

## Tests

- Unit: `planner-route` (needed quests, alternatives, prerequisites, shared dungeon blocks, zone chaining, determinism), `planner-client-logic` (state parsing, `?dofus=` merging, counts and plurals), `planner-island` (the island against a DOM) and `planner-entry-points` (the menu and Dofus guide links).
- Integration: `planner-queries` (the published Dofus in index order with eggs and rows, prerequisites outside the Dofus, corrected titles, guides, levels, places and givers, dungeons from «Necesitarás» by name and by hand and shared, dungeon images, the 2 MB cache limit, and the API's 401, 403, 200 and 404).
- E2E (cuentas project): `cuentas-planificador.spec.ts` (a Premium member arriving with `?dofus=` and the shared dungeons grouped, a free member with inert cards, the lock and no data, a visitor with the lock and the API asking for a session, and both entry points).

## Related pages

- [Dofus guide page](../dofus-guides/dofus-guide-page.md)
- [Dofus guides index](../dofus-guides/dofus-guides-index.md)
- [Characters and the active character](characters.md)
- [Premium and billing](premium-and-billing.md)
