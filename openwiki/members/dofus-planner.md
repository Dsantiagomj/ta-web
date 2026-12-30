---
type: feature
title: Dofus planner
description: The Premium /planificador page that turns the Dofus a member picks into a route of the quests their active character still lacks, grouped by zone, with shared dungeons done once, an «Antes de empezar» stop for the dungeons the Dofus guides ask for and a shopping list of the items the route's guides need; its cached planner data, GET /api/planificador, the pure route builder, the planner island and the entry points from the Dofus menu and each Dofus guide.
tags: [members, premium, dofus, planner, progress]
sources:
  - id: openwiki-source-32032127d44a23a304f1a8d0
    resource: repo://src/app/(frontend)/api/planificador/route.ts
  - id: openwiki-source-33692efc00de0e8e5d2d8925
    resource: repo://src/app/(frontend)/planificador/layout.tsx
  - id: openwiki-source-c52df5f823635a204ba6237f
    resource: repo://src/app/(frontend)/planificador/loading.tsx
  - id: openwiki-source-0b11f7aeb08259454875cab7
    resource: repo://src/app/(frontend)/planificador/page.tsx
  - id: openwiki-source-57eb92bce65769053b991b68
    resource: repo://src/components/dofus/DofusArrival.tsx
  - id: openwiki-source-a9a2eed5a0c835fbb0db1deb
    resource: repo://src/components/planner/MemberPlanner.tsx
  - id: openwiki-source-a476ac31f26f5ebf318f57fa
    resource: repo://src/components/planner/planner-island.ts
  - id: openwiki-source-14594b4be3fb6931e6d9fc4f
    resource: repo://src/components/planner/planner.css
  - id: openwiki-source-286a9d83c0f7edd744344f92
    resource: repo://src/components/planner/PlannerCards.tsx
  - id: openwiki-source-de7318ebf8199a5a52c77234
    resource: repo://src/components/planner/SampleRoute.tsx
  - id: openwiki-source-738b01d429ce8e1ea56b00df
    resource: repo://src/components/site/AccountMenu.tsx
  - id: openwiki-source-caaf345cd13c00f9a2532e10
    resource: repo://src/components/site/hand/cards.ts
  - id: openwiki-source-6b6e580c1a038dee5598f21f
    resource: repo://src/components/site/own-pages.ts
  - id: openwiki-source-5a93f606f735d1df6d429aa5
    resource: repo://src/components/ui/copy-text.ts
  - id: openwiki-source-6c5141b803eb1f150eb8e36d
    resource: repo://src/lib/achievements/page.ts
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-ce60fa634bd6d38410d70fce
    resource: repo://src/lib/planner/client/before.ts
  - id: openwiki-source-d26c07487637f157e4c0ec43
    resource: repo://src/lib/planner/client/logic.ts
  - id: openwiki-source-18f85aa96dc8dc2307f22e07
    resource: repo://src/lib/planner/client/saved.ts
  - id: openwiki-source-d76db126ec681522f34f3d4e
    resource: repo://src/lib/planner/client/shopping.ts
  - id: openwiki-source-5e1699c1dccde9e4f7d1d5b4
    resource: repo://src/lib/planner/client/state.ts
  - id: openwiki-source-86e148a2be27fc9dd20b8122
    resource: repo://src/lib/planner/client/sync.ts
  - id: openwiki-source-486b7047fa37c4b86b2b03ee
    resource: repo://src/lib/planner/entries.ts
  - id: openwiki-source-4c4a9b24a69c2619543b49c0
    resource: repo://src/lib/planner/http.ts
  - id: openwiki-source-dc75d15d5eb9ed82ac1d5f2b
    resource: repo://src/lib/planner/queries.ts
  - id: openwiki-source-1f25c254c591abe67a92b4ec
    resource: repo://src/lib/planner/route.ts
  - id: openwiki-source-fad281f1a1b1a9a9d82aeba1
    resource: repo://src/lib/planner/types.ts
  - id: openwiki-source-289975f309a2b4fcdac3cfe3
    resource: repo://src/lib/progress-sync/signout.ts
  - id: openwiki-source-862c88af19a6945b77ca7c56
    resource: repo://src/lib/progress-sync/start.ts
  - id: openwiki-source-b8d4f279e5701176cf6805d4
    resource: repo://src/lib/redirects/known-slugs.ts
  - id: openwiki-source-70a68757393f697687fb55e0
    resource: repo://src/lib/site-copy/metadata.ts
  - id: openwiki-source-17425ab399fd9cea386720ae
    resource: repo://tests/e2e/cuentas-planificador.spec.ts
  - id: openwiki-source-978e127c73376b1f1968f44a
    resource: repo://tests/integration/planner-queries.test.ts
  - id: openwiki-source-79be0c8bccb12992b5208e24
    resource: repo://tests/unit/planner-before.test.ts
  - id: openwiki-source-16ddd8c3a2e6e7304df780cc
    resource: repo://tests/unit/planner-island.test.ts
  - id: openwiki-source-8efad0fdb59885072cce8454
    resource: repo://tests/unit/planner-route.test.ts
  - id: openwiki-source-2e8b43de992f931b8a241a14
    resource: repo://tests/unit/planner-shopping.test.ts
  - id: openwiki-source-97fca34519140d91c84e5046
    resource: repo://tests/unit/planner-sync.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Dofus planner

`/planificador` (PREM-10) is a Premium page. The member picks Dofus from cards like the ones on the [Dofus guides index](../dofus-guides/dofus-guides-index.md), and the page draws **Tu ruta**: only the quests the active character has not done, in an order where every prerequisite comes first, chained by zone to travel less, and with quests that ask for the same dungeon grouped so each dungeon runs once for all of them. A second tab, **Lista de compras**, adds up the items those quests' guides ask for.

## Entry points

`PLANNER_HREF` (`/planificador`, in `src/lib/planner/client/strings.ts`) is linked from:

- the header's «Herramientas» scene and the footer's hand of cards, as the «Planificador» tool card tagged Premium, built by `toolCards` (`src/components/site/hand/cards.ts`) only when `planner` is set, which `plannerOpen` (`src/components/site/own-pages.ts`) allows only with accounts open to everyone (`membersMode` `on`) (see [Site header, footer and search](../frontend/site-shell-and-search.md));
- the account scene, as a «Planificador» place with a lock for a member without Premium;
- the Dofus guides index scene, as a link when `plannerOpen` holds (see [Dofus guides index](../dofus-guides/dofus-guides-index.md));
- each Dofus guide's arrival, as «Planificar este Dofus» with `?dofus=<slug>` (`DofusArrival`, see [Dofus guide page](../dofus-guides/dofus-guide-page.md)).

The slug `planificador` is reserved for guides and listed among the proxy's known first-level paths (`src/lib/guides/slug.ts`, `src/lib/redirects/known-slugs.ts`).

## The page

`src/app/(frontend)/planificador/page.tsx` is `force-dynamic`. Its metadata comes from `placeMetadata` (`src/lib/site-copy/metadata.ts`) with the `planificador` entry of `placeSeo`: the page is indexable only when accounts are open to everyone, and `noindex, nofollow` in beta, where a searcher could not use it. With member accounts off, `layout.tsx` answers 404 before anything is sent: the page checks it too, but it renders inside the `loading.tsx` skeleton (`PlannerSkeleton`, SA-08), whose response has already started with a 200. The page reads the account through `currentAccount` (`src/lib/members/require-member.ts`) and passes the ids of the viewer's characters to the island:

- The cards come from a cached read of the published Dofus guides (`unstable_cache`, key `planner-cards`, the Dofus guides tag and lifetime) rendered by `PlannerCards`: `dofusCards` (`src/lib/dofus-guides/cards.ts`) builds one card per published Dofus, and the component draws each (the egg over its halo in Torre's color, the name and its figures, styles in `planner-cards.css`) inside a button with `aria-pressed`. The page belongs to the «comunidad» section (Herramientas) for its accent.
- A member with current Premium also receives the planner data, read on the server, and `MemberPlanner` lazy-loads `PlannerBoot` with `React.lazy` (so visitors download none of the island's code) to start the island on it.
- Everyone else (no session, free or lapsed) sees the same cards inside an `inert` list, with the `PremiumLock` line in place of the hint and before the cards (UX-15). Above them `SampleRoute` (AU-34) draws a hand-written example route, tagged «Ejemplo» and titled «Así se ve una ruta», as if Dofus de los Hielos and Dofus Ébano were picked: two stops (Llanuras de Cania, then the Morsagüino Real dungeon run once for two quests) with real NPC and boss art from `/img/planificador`, and a footer linking to Premium. It reads no planner data; neither the data nor the island travels in their response, and the route section is not rendered at all.

The page imports `achievement.css`, `game.css` and `members.css` itself, because it reuses the rows, done circles and list titles of the achievement and Dofus guides and does not go through `/[slug]`.

## Planner data

`buildPlannerData` (`src/lib/planner/queries.ts`) reads, as a visitor (published only, with Torre's corrections and hidden records applied), with a fixed number of batched queries and never one per quest:

- the published Dofus guides in the index's order, each with its egg (without the original image, to keep the JSON small) and its quest rows from `readDofusQuestRows`; several quests in one row are alternatives, and quests Torre hid leave their row, which disappears when empty;
- the dungeons each Dofus guide asks for in its own «Necesitarás», from `dungeonNeedEntries` (see [Dofus guide data](../dofus-guides/dofus-guide-data.md)): one entry per dungeon, or one entry with several options when consecutive notes give a dungeon per level range («Nivel 80 al 114: …»), each option keeping the range as Torre wrote it; a note that names no dungeon (a key, «Hacer mazmorras de nivel 200…») is left out;
- every quest in those rows plus its prerequisites to the end of the chain, one query per chain level, including quests outside any Dofus;
- the published quest guide of each quest, for its slug and its «Necesitarás» dungeon notes; a quest whose guide is another quest's (the game asks for them together, `readSharedQuests` with `oneGuide`) links to that guide, and what the guide asks for counts once, in its own quest;
- the dungeon each note names, chosen like the achievement page does (Torre's pick first, then a name or boss match through `dungeonChooser`), with the dungeon's own image or its boss's;
- the start subarea's area name and the giver NPC's right-facing render;
- the items each quest's guide asks for (PREM-11), counted by `guideItemNeeds` like that guide's own «Necesitarás en total» (see [Achievement page](../achievements/achievement-page.md)): the linked items and the notes that name a catalog item, read for every guide at once with `readNoteItems`, Torre's quantity winning over the linked one, with the note's parenthesis as `detail`. An item the quest keeps (a `bring` objective, collected by `broughtItems` from `src/lib/achievements/page.ts`) is spent; any other equipment only has to be held (`held`). Each quest carries `needs` with the item's Payload ID, and the data carries one `items` record per item (name, icon without the original, and `quest` for a quest item, which cannot be bought).

Quests are keyed by their DofusDB ID, the same key as the browser's progress (`ta-web:progress`), and prerequisites are translated to DofusDB IDs. `readPlannerData` caches the result with `cachedList` (key `planner-data`, `src/lib/site/cached-read.ts`) under the Dofus guides, quest guides and achievement pages tags with the Dofus guides lifetime, so publishing a guide expires it; an integration test checks the payload fits well under Next's 2 MB cache limit.

`GET /api/planificador` (`src/lib/planner/http.ts`, through `memberRoute` with `premium: true`) serves the same cached data: 404 with accounts off, 401 without a session, 403 `premium_required` without current Premium, and 200 with the data otherwise, always `private, no-store`; an account deleted during the request answers 401, like the other member routes, and other errors go to Sentry as 500.

## The route builder

`planRoute(data, picked, isDone)` in `src/lib/planner/route.ts` is pure and deterministic (no I/O, clock or randomness; ties break by level, then ID):

1. **Needed quests.** For each picked Dofus, every row with no done quest contributes its first quest; then every not-done prerequisite is added transitively. Quests nobody picked directly are requirements (their `dofus` list is empty).
2. **Shared dungeons.** For each dungeon, the quests that need it are grouped so that no quest in a group is a transitive prerequisite of another: they can all be active at once. Groups of two or more are runs.
3. **Blocks.** Runs that share a quest merge into one block while every quest in it stays independent of the others; a quest belongs to at most one block.
4. **Placement.** Single quests and blocks are placed in dependency order. A ready block goes first. Otherwise the route stays in the current zone while it has ready quests (quests without a fixed place fit anywhere); when it must move, it picks the zone that chains the most quests without leaving, then the one it can finish, then by name. A cycle in the data places the lowest-level unit so the loop never hangs.
5. **Stops.** Consecutive quests of one zone form a zone stop; a block becomes a «Mazmorras juntas» stop with its quests and runs.

The result has the stops, the total of quests and `saved`, the dungeon passes saved: for each run, its quests minus one.

## Antes de empezar

`beforeDungeons(data, picks)` (`src/lib/planner/client/before.ts`, pure) lists the dungeons the picked Dofus guides ask for that no quest of the route already sends the player to. It walks every quest in the rows of all picked Dofus and their prerequisites, done or not, and collects the dungeons they ask for; an entry with any option among them is dropped, because that dungeon is done with its quest (in its zone stop or in «Mazmorras juntas»), only once. The same entry asked by several Dofus becomes one row naming all of them in the order they were picked. Rows are sorted by the lowest level of their options, those without a level last, then by name, and each has a key made of its dungeon IDs sorted and joined with «-». `splitBefore` splits them into pending and done by the keys stored in the planner state.

When some are pending, the route opens with an extra first stop, «Antes de empezar», with one row per entry (a single dungeon, or «Una de estas, según tu nivel» with its options and ranges) and a toggle to mark it done; done ones go to a collapsible «Mazmorras hechas» list with «Desmarcar». This progress is the planner's own (`state.dungeons`), not quest progress. The summary counts these dungeons too.

## Lista de compras

`shoppingList(data, route, owned)` (`src/lib/planner/client/shopping.ts`, pure) builds one row per item from the quests still in the route, in route order, each with the first stop that asks for it. A spent item adds up what each quest asks; a held item takes the largest quantity any quest asks. When no quest says how many, the total is `null` and one is enough. A done quest leaves the route, so its items leave the list. Each row keeps the quests that ask, with their quantity, and the distinct parentheses. What the character already has (`owned`, never above the need) comes from the planner state.

The island shows the list in the «Lista de compras» tab: a summary of what is missing and for how many quests, the rows grouped by stop («Por parada») or alphabetically together («Todo junto»), each with its icon, total, details, the quests asking, a progress bar, a stepper for how many the character has and a «Ya tengo» check. «Copiar lo que falta» copies a title («Lista de compras de <personaje>») and one line per missing item (`N × name`, or the bare name without a quantity). `?vista=compras` opens the tab and the island keeps that parameter in sync when the tab changes. When the page's character is still due, the copy waits up to 4 seconds (`COPY_WAIT_MS`) for it so the text carries its name and what it already has; because Safari only allows clipboard writes inside the click, the island hands the clipboard a `ClipboardItem` built from the promised text, and a second click during the wait does nothing.

## The island

`startPlanner` (`src/components/planner/planner-island.ts`) runs outside React over the server markup, with the pure helpers in `src/lib/planner/client/logic.ts` and the per-character state in `state.ts`:

- **State per character.** The picked Dofus, the dungeon runs marked done, the «Antes de empezar» dungeons done (`dungeons`) and the items the character has (`owned`, positive integers by item ID) are stored under `ta-web:planner:<character id>` (or `ta-web:planner` without characters), so each character has its own plan (see [Characters and the active character](characters.md)); a state saved before `owned` or `dungeons` existed still loads. `?dofus=<slug>` adds that Dofus to the picks when it is a published one, and the island then removes the parameter from the address, keeping `?vista=`.
- **Before the character is known.** The header only learns whose progress this is when `/api/me` answers, so a click can come first. Until then changes go to the loose key and `noteChanges` records each one against its value at the first touch (`VisitChanges`, with `?dofus=` noted as a pick of this visit). When the character arrives and is one of the page's own characters, `applyChanges` moves this visit's changes onto that character's state and the loose key goes back to what it held before the visit; a character from another account, or a later switch, carries nothing over, drops `?dofus=` and hides a pending «Deshacer».
- **Cards.** Clicking a card toggles it; each card shows «Te faltan N de M» or «Completo» (nothing for a Dofus without quest rows). With one character the section names whose progress it is; with two or more that line hides and the island starts the checklists' `startCharacterUi` with the «Tus Dofus» heading block as `host`, so «Progreso de [personaje]» sits next to the title and switching goes through the account menu as on a checklist (UX-16).
- **Route.** It draws a summary (quests, stops and passes saved), each zone stop with its rows (the quest's giver, level, place, the Dofus that ask for it or «Requisito»), and each «Mazmorras juntas» stop with three steps (advance every quest to its dungeon, run each dungeon once, finish and mark them) and a toggle per run. A collapsible list holds the done quests of the picked Dofus, each with «Desmarcar».
- **Marking.** Marking a quest writes the same progress as everywhere else (`markQuest` into `ta-web:progress`) and shows the quest-done toast with «Deshacer»; without reduced motion the row slides out before the route redraws, and redraws go through `smoothUpdate` with the view transition type `planificador`. Rows carry no `data-q`, so the site-wide quest-done island does not add its own buttons to them.
- **Read-only characters.** With a read-only active character (`activeReadOnly`, a free member's extra character) marking and unmarking are disabled.
- **Following changes.** It recomputes on every progress change, when the character list changes (`onCharacterChange`), on `storage` events for its own `ta-web:planner` keys from another tab, and after `PICK_CHARACTER_EVENT`; a character change loads that character's picks.
- **Copying.** «Copiar lo que falta» goes through the site's `copyText` (`src/components/ui/copy-text.ts`), which hands the clipboard a `ClipboardItem` built from the promised text, so the list can still wait up to 4 seconds (`COPY_WAIT_MS`) for the page's character and Safari accepts the write inside the click; a toast says whether it copied.

## In the account

What a character marks in the planner also lives in the member's account, as `member_progress` rows of kind `planner` served by the same `/api/progress` (see [Progress sync](progress-sync.md)). `src/lib/planner/entries.ts`, shared by server and browser, defines the keys (`pick:<slug>`, `run:<ids>`, `dungeon:<ids>` with value `true`, and `owned:<item id>` with `{ n }`) and which copy wins: the latest change, removals as tombstones, and on a tie the mark beats the removal and the larger count beats the smaller (`plannerWins`). The rows live and die like the rest of the progress (cascade, export, 403 `profile_read_only` for a read-only character), and losing Premium hides the page but deletes nothing.

In the browser the planner stays apart from `ta-web:progress` and its queue. Each character's key keeps the four lists older versions read, plus `at` (the time of each change, removals included) and `unsent` (keys the server has not confirmed), in `src/lib/planner/client/saved.ts`; a key saved before this existed counts as unsent with the fixed time `BEFORE_TIMES` (23 December 2026), so any later change wins over it. `createPlannerSync` (`src/lib/planner/client/sync.ts`) always talks in that character's name: the page pulls with `kind=planner` on arrival, on returning to the tab and when the network comes back, and pushes 1.5 seconds after a change (`PUSH_DELAY_MS`, with backoff on failure) and on `pagehide`. `startProgressSync` pushes what stayed unsent for the account's writable characters on any page (`sendPlanners`). `?dofus=` is applied once per visit, so a removal made elsewhere sticks. The bare `ta-web:planner` key belongs to no character and is never uploaded, and the checklists' sync ignores the kind (`isEntry`).

Signing out sends the planner of the account's own characters first (`pushPlanners` in `beforeSignOut`): when a send must be retried nothing is cleared and the member stays signed in; after the exit each `ta-web:planner:<characterId>` with nothing unsent is removed, and one the server could not take stays, because it exists only there. Deleting the account removes them all without sending.

## Tests

- Unit: `planner-route` (needed quests, alternatives, prerequisites, shared dungeon blocks, zone chaining, determinism), `planner-client-logic` (state parsing, `?dofus=` merging, counts and plurals), `planner-before` (dungeons asked by a quest of the rows, a prerequisite or another picked Dofus left out, level entries, one row for several Dofus, order, keys, done and pending), `planner-shopping` (sums in route order, held items, missing quantities, only route quests, owned capped, details, the copied text, old states without `owned`), `planner-island` (the island against a DOM, including the changes made before the character is known and the copy that waits for it) and `planner-entry-points` (the menu and Dofus guide links).
- Unit, account copy: `planner-saved` (merging, tombstones, `BEFORE_TIMES`) and `planner-sync` (pull, push, retries and the character's name).
- Integration: `member-planner` (the `planner` kind through `/api/progress`) and `planner-queries` (the published Dofus in index order with eggs and rows, prerequisites outside the Dofus, corrected titles, guides, levels, places and givers, dungeons from «Necesitarás» by name and by hand and shared, dungeon images, the 2 MB cache limit, and the API's 401, 403, 200 and 404).
- E2E (cuentas project): `cuentas-planificador.spec.ts` (a Premium member arriving with `?dofus=` and the shared dungeons grouped, the shopping list adding up the route's items, the Dofus guide's dungeons before starting, a free member with inert cards, the lock and no data, a visitor with the lock and the API asking for a session, and both entry points: the «Herramientas» scene and the Dofus guide).

## Related pages

- [Dofus guide page](../dofus-guides/dofus-guide-page.md)
- [Dofus guides index](../dofus-guides/dofus-guides-index.md)
- [Characters and the active character](characters.md)
- [Premium and billing](premium-and-billing.md)
