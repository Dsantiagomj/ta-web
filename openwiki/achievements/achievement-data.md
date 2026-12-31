---
type: data model
title: Achievement data model
description: The four achievement collections (DofusDB achievements and categories, Torre's achievement pages and metalogros), the root slug space they share with the other page collections, how empty fields fill from the game data on create, link change or the fill button, the panel notes, how the game data refresh creates missing pages, and the dungeon report.
tags: [achievements, payload, collections, dofusdb, autofill, slugs]
sources:
  - id: openwiki-source-b086b6b1802f507b0e5a4c8f
    resource: repo://scripts/dungeon-notes.ts
  - id: openwiki-source-79bd1fcbc3a1d0c1d9f5aa2d
    resource: repo://scripts/refresh-game-data-task.ts
  - id: openwiki-source-33faba74e5e6f56a08fcb35f
    resource: repo://src/collections/achievement-autofill.ts
  - id: openwiki-source-44aeca5f08eb84b9d5189371
    resource: repo://src/collections/achievement-fields.ts
  - id: openwiki-source-10dfd40929164c9d6b77bb04
    resource: repo://src/collections/AchievementCategories.ts
  - id: openwiki-source-05f379ec302676e4aba3f51c
    resource: repo://src/collections/AchievementGroups.ts
  - id: openwiki-source-931b952fdbc6f599d8c88e75
    resource: repo://src/collections/AchievementPages.ts
  - id: openwiki-source-d501a03fabe41a0218c5f842
    resource: repo://src/collections/Achievements.ts
  - id: openwiki-source-b5ebd1b0d78d15bedec5d16c
    resource: repo://src/collections/content-date.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-2de0435ed289d1d9851c5592
    resource: repo://src/collections/public-change.ts
  - id: openwiki-source-24de97f928cdb5ae90f176b5
    resource: repo://src/collections/published-collection.ts
  - id: openwiki-source-a93f1ff2ed8916a30885274d
    resource: repo://src/collections/root-slug.ts
  - id: openwiki-source-c59753480751a9469ce8e192
    resource: repo://src/collections/torre-correction.ts
  - id: openwiki-source-49969ab7321802b7685c534f
    resource: repo://src/collections/zone-background-field.ts
  - id: openwiki-source-a034fdee8bbd1156be43f216
    resource: repo://src/components/achievement-admin/DofusDbFill.tsx
  - id: openwiki-source-b7b0466148f94919b1a388b5
    resource: repo://src/components/admin/achievement-route/HiddenField.tsx
  - id: openwiki-source-460b69b2f9ee6843ebf6bf6e
    resource: repo://src/components/admin/achievement-route/QuestRoute.tsx
  - id: openwiki-source-42439cb31e62a96cfee4efb6
    resource: repo://src/components/metalogro-admin/preview-model.ts
  - id: openwiki-source-2d2a5acdd3240297c5f42f27
    resource: repo://src/endpoints/dofusdb-values.ts
  - id: openwiki-source-ce2ee886d95f9c8c3cd2d7d4
    resource: repo://src/lib/achievements/cities.ts
  - id: openwiki-source-ad5f614f83919569e05c45bd
    resource: repo://src/lib/achievements/dofusdb-values.ts
  - id: openwiki-source-d44cdac9cd2322900519745e
    resource: repo://src/lib/achievements/dungeon-report.ts
  - id: openwiki-source-cccb36aaa2b11479c43f1674
    resource: repo://src/lib/achievements/ensure-pages.ts
  - id: openwiki-source-6c5141b803eb1f150eb8e36d
    resource: repo://src/lib/achievements/page.ts
  - id: openwiki-source-539da5d9d5f90ca52989ef09
    resource: repo://src/lib/achievements/paths.ts
  - id: openwiki-source-e73131df56ebe53f18c77bc5
    resource: repo://src/lib/achievements/queries.ts
  - id: openwiki-source-cea3d2d1cc486b9216bd2d26
    resource: repo://src/lib/achievements/route-model.ts
  - id: openwiki-source-5adac35ccfda79779c93cc21
    resource: repo://src/lib/achievements/strings.ts
  - id: openwiki-source-589bfa7373a4546b25115691
    resource: repo://src/lib/admin/strings.ts
  - id: openwiki-source-849ba98bed9aabb2bf862269
    resource: repo://src/lib/dofusdb/map-achievement.ts
  - id: openwiki-source-cabbbdb69c4af80c58320870
    resource: repo://src/lib/dofusdb/refresh-achievements.ts
  - id: openwiki-source-09d6fe64c97ce6ea0a1d16e8
    resource: repo://src/lib/dofusdb/refresh-game-data.ts
  - id: openwiki-source-4ce5bfd40fc86e2e8680d71f
    resource: repo://src/lib/dofusdb/refresh-quests.ts
  - id: openwiki-source-4b87b2bd0648fe28c52dc5e5
    resource: repo://src/lib/guides/autofill.ts
  - id: openwiki-source-f739f9787bd4d60736bef041
    resource: repo://src/lib/zones/read.ts
  - id: openwiki-source-4d4ac9e1e628bf6a685e4bf2
    resource: repo://tests/integration/achievement-pages.test.ts
  - id: openwiki-source-1abfd2c4434a55eb5477aebf
    resource: repo://tests/integration/legacy-slugs.test.ts
  - id: openwiki-source-af04d6dd2bdf9fdf9c68bf97
    resource: repo://tests/integration/panel-roles.test.ts
  - id: openwiki-source-69a5fa7edb72294e823509c1
    resource: repo://tests/unit/achievement-dofusdb-values.test.ts
  - id: openwiki-source-708b869c6870099fa6d5fe52
    resource: repo://tests/unit/achievement-paths.test.ts
  - id: openwiki-source-db5e9c8c0506c3d720ba1080
    resource: repo://tests/unit/achievement-route-model.test.ts
  - id: openwiki-source-cbf5c4f18a579bd2ca1d824f
    resource: repo://tests/unit/dofusdb-map-achievement.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Achievement data model

Achievements come in two layers, the same split the quest guides use with their DofusDB quest:

| Layer | Collections | Owner | Editable in the panel |
|---|---|---|---|
| Game data | `achievements`, `achievement-categories` | Game data (dofusdude releases, DofusDB IDs), written by `pnpm data:refresh` | Achievements: only the «Corrección de Torre» group. Categories: no. Menu group «Datos del juego» |
| Editorial | `achievement-pages` ("Logros"), `achievement-groups` ("Metalogros") | Torre | Yes, with drafts, menu group «Contenido» |

Each editorial document links one game record and copies what its page shows. An empty field fills from DofusDB when the document is created, when its DofusDB link changes, or when Torre presses «Rellenar con datos del juego»; a field Torre wrote is never overwritten, not by a later save and not by a refresh.

## Game data collections

`achievement-categories` (`src/collections/AchievementCategories.ts`) holds every DofusDB achievement category with its name, order and parent category. `achievements` (`src/collections/Achievements.ts`) holds the achievements of the categories under DofusDB's Misiones (8) and Eventos (9) roots:

- `quests`: one row per objective, in order. A row with several quests is a set of alternatives (the class quest: you do the one for your class), unless the linked DofusDB achievement lists those quests in different objectives: then `asksAll` in `src/lib/achievements/page.ts` marks the row `all` and it is done only when every quest is (Torre may join two objectives in one row, as in «El safari de almas»). If DofusDB lacks one of the quests, the row stays a set of alternatives.
- `description` and `objectives` (2026-11-18): the achievement's in-game description and every objective name in order, including the ones that are not quests («Alineamiento 10», «Nivel 30»). An achievement page with no quest rows shows them instead of quest cards (see [Achievement page](achievement-page.md)).
- `rewards`: experience, kamas and items, computed for a level 200 character, as on Torre's pages.
- `countsFor`: the game achievements that require this one, directly or through another.
- `icon`: an upload to Media.

`achievements` is wrapped in `withTorreCorrection` (`src/collections/torre-correction.ts`), like quests, items, monsters, dungeons and NPCs: the DofusDB fields are read-only in the panel, and a «Corrección de Torre» group on top holds Torre's name, level, image and hidden flag, which the refresh never writes. See [Torre corrections to DofusDB data](../data/torre-corrections.md). Categories stay read-only (see [Collections](../cms/collections.md)).

### Reward figures

`src/lib/dofusdb/map-achievement.ts` turns a raw DofusDB achievement into the collection's shape. Experience is 30% of the fixed experience of the achievement's level plus 70% of that of its cap (1.5 times the level, at most 200), the client's formula, then multiplied by 1.05. That 5% bonus is how Torre's pages compute it: with it, 208 of his 223 pages with experience match. Kamas follow `(level² + 20·level − 20) · ratio`. Only reward rows whose level range covers level 200 count.

## Editorial collections

`achievement-pages` (`src/collections/AchievementPages.ts`) is one page per achievement, rendered at `/<slug>` (see [Achievement page](achievement-page.md)). It links one DofusDB achievement (`achievement`, optional and unique) and carries `name`, `slug` (labelled «Dirección en la web»), `state`, `group` (its metalogro), `order` in that metalogro, `quests`, `paths` («Vías»), `prerequisites`, `points`, `rewards`, optional `intro` and `outro` rich text, and an optional `background` («Fondo de la página», an upload in the sidebar, shared with quest guides through `pageBackgroundField` in `src/collections/zone-background-field.ts`) that replaces the zone landscape behind the page (see [Zone background](../frontend/zone-background.md)). It has live preview and preview URLs through the same `/vista-previa` route as guides. A hidden `contentUpdatedAt` date, set by the `trackContentDate` hook when a panel user publishes a content change, feeds the page's «Actualizado el» line and its JSON-LD (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).

The list view shows a «Misiones con guía» column (`guideCoverage`, a `ui` field that stores nothing, see [Admin panel](../cms/admin-panel.md)).

The link is optional because DofusDB lacks some achievements Torre documents (the Krosmoz metalogro): such a page is written by hand with its name. Two pages cannot link the same achievement, but several can link none.

`prerequisites` is a list of rows with a text and an optional quest guide to link. When it has rows, the page shows them instead of the prerequisites it computes from the quests (`ownPrerequisites` in `src/lib/achievements/page.ts`). A row whose guide is chosen but unpublished waits for that guide and shows no link; a row with no guide links the published page its text names, whole or inside the text (see [Published-title links](../frontend/title-links.md)).

`paths` («Vías», 2026-12-02, migration `20261202_222113_achievement_page_paths`) names the routes of an achievement that splits, such as El monárquico (Traidor and No traidor). It holds at most four rows, each a localized `name`. `validatePaths` (`src/lib/achievements/paths.ts`) accepts no paths or at least two, all named: one path splits nothing and a blank name voids the split. Nothing new is stored per quest: `splitPaths` in `src/lib/achievements/page.ts` reads the existing `quests` rows. The first row with as many quests as there are paths starts the split, and its first quest goes to the first path, the second to the second, and so on. Rows before it are common to every path, and later rows that do not split (a single quest, the class quest) appear in every path. With fewer than two named paths, or no row that splits, the page has no paths. How the page shows them is on [Achievement page](achievement-page.md).

Alignment achievements (Bonta and Brakmar) store no quest rows: the game asks for «Alineamiento 10», not quests. Torre writes each city's quests as a list in the intro or outro, under a «Bonta:» or «Brakmar:» paragraph (numbered, one alignment step per item) or as a list that starts with the city and groups quests by order. `cityQuests` in `src/lib/achievements/cities.ts` extracts those lists from the rich text without changing the original, returns the remaining text, and gives up (keeping Torre's text) unless both cities have at least one linked guide. A list grouped by orders sets `choice`: one quest per city is enough. `pageSplit` in `src/lib/achievements/page.ts` then uses one path per city instead of `splitPaths`.

### The route editor

The «Misiones» and «Vías» fields are edited by one client component, `QuestRoute` (`src/components/admin/achievement-route/QuestRoute.tsx`), mounted as the `quests` array's `Field`. The `paths` field renders nothing (`HiddenField`) but stays a collection field with its validation. `QuestRoute` reads and writes the same `quests` and `paths` form rows, so drafts, autosave and unsaved changes behave as before. Its logic lives in the pure model `src/lib/achievements/route-model.ts`:

- `viewRoute` numbers steps from 1 across common and split rows and lays split rows out as one lane per path, the same way `splitPaths` reads them.
- Actions add a quest row, a «Misiones a elegir» (alternatives) row or a split step, add a quest to a row, fill a path slot, move, swap (with two paths ⇄ swaps the step's quests; with three or four it rotates) and remove rows; `addPath`, `removePath`, `renamePath` and `togglePaths` edit the paths (2 to 4, `MIN_PATHS`/`MAX_PATHS`; turning the switch off empties them and turning it back on restores the names, or proposes «Vía 1» and «Vía 2»).
- A split step filled halfway keeps its empty slots only in the editor (`slots`); what is saved is the row with the quests it has (`storedRows`), and `withSlots` restores the slots while they still match what was saved.
- `planRowChanges` and `planPathChanges` turn the new state into Payload form operations that keep each row's `id`.

The editor picks quests through `QuestPicker` (`src/components/admin/quest-picker/`, see [Panel dashboard and editing aids](../cms/panel-editing-aids.md)) and shows each quest's name, level and whether it has a published or draft guide (`useQuestInfo`, `useGuideInfo` in `route-data.ts`). The «Vías» switch and path names are `PathsEditor.tsx`.

The page form arranges its fields in three unnamed tabs (A-22): «Misiones» (metalogro, order, the route editor and prerequisites), «Texto» (intro and outro) and «Recompensas» (points and rewards; each reward item row has the «Buscar un objeto» picker, see [Item picker](../cms/dofusdb-item-picker.md)). Unnamed tabs only order the form; the data is stored exactly as before. The quest rows start collapsed and show the quest's name as their label, and the form shows the one-line publish status like every editorial collection (see [Panel dashboard and editing aids](../cms/panel-editing-aids.md)).

`intro` and `outro` use the shared prose editor (`src/collections/prose-editor.ts`), which adds a YouTube «Vídeo» block (`ProseVideoBlock`) to the rich text toolbar; the page renders it as the video facade. A hidden `importSnapshot` JSON field (`importSnapshotField` in `src/collections/published-collection.ts`) is left from the retired Squarespace prose import, which recorded there what it last wrote into those two fields; nothing writes it any more. Only an admin can change `importSnapshot` and only panel accounts read it (`importMarkerAccess` in `src/collections/editorial-access.ts`), so the public API neither returns it nor filters by it.

`achievement-groups` (`src/collections/AchievementGroups.ts`) is a metalogro: a game zone or story that groups achievements, shown on the [Metalogros index](metalogros-index.md). It links one DofusDB category (`category`, unique, optional) and carries `name`, `slug`, `state`, `section` (`stories`, `zones` or `seasonal`), `order`, `representative`, `intro` and `guides`. A metalogro without a category (temple quests) is written by hand; `guides` lists quest guides that belong to no achievement, so a metalogro can hold only guides.

`representative` («Personaje» in the panel, formerly «Personaje de la tarjeta») is a polymorphic relationship to `npcs` or `monsters`: who represents the metalogro on `/metalogros`, in the list, on the world map and large when it is opened. By default it is the NPC who gives the first quest of the category's first achievement with quests; empty, the index shows the first achievement's icon.

The metalogro form is laid out for Torre rather than in storage order (all of it is `ui` fields and collapsibles, so the stored data did not change). From the top: `DocContext` says what a metalogro is and where it shows (it has no page of its own: on `/metalogros` it is picked on the map or in the list and opens its achievements); one `PanelNote` banner says once that the name and section come from the game data and that what Torre corrects or empties stays so, replacing the per-field DofusDB notes; then the `category` link; a collapsible «Lo que lee la gente» with `name`, `intro` and `guides`; a collapsible «Cómo sale en /metalogros» with `section` (picked through `OptionCards`, one card per section with how that section orders), `representative` and the `TilePreview` («Así se verá en /metalogros»); and `order` folded in the technical details collapsible (`foldTechnical`), with a placeholder saying it only counts in «Misiones e historias». `slug` and `state` stay in the sidebar. The strings are `achievementStrings.groupPanel` in `src/lib/achievements/strings.ts`; the shared pieces are described in [Panel dashboard and editing aids](../cms/panel-editing-aids.md). The tile preview picks the image with `src/components/metalogro-admin/preview-model.ts`, the same rule as the public index: an NPC's right render or a monster's image, with Torre's correction applied and nothing when Torre hid the character.

Achievement pages are built with `publishedCollection` (`src/collections/published-collection.ts`), the helper every collection Torre publishes at `/<slug>` shares: it sets the read rules, drafts, the shared slug check, the slug redirects, the «Actualizado el» date and the cache hooks, and each collection adds its own fields and delete rule. Metalogros are not built with it, because their slug is an anchor of `/metalogros`, but they declare the same rules by hand. Both share their read rules with quest guides through `src/collections/editorial-access.ts`: panel users read everything including drafts; everyone else reads documents whose `_status` is `published`. Any panel account creates and updates, but only an `admin` deletes (`isAdmin`), because the refresh creates these documents (see [Admin panel](../cms/admin-panel.md) for the roles). A `beforeDelete` hook (`refuseReferencedDelete` from `src/collections/delete-guard.ts`) also refuses to delete an achievement page or metalogro that a guide still points at, naming the guides. Both keep up to 50 versions per document.

The panel's «Duplicar» button saves the copy as a draft. A copy starts without the DofusDB link (`clearOnDuplicate` on `achievement` and `category`), because two documents may not link the same record, and without `importSnapshot`; its slug is the original's with `-copia`, then `-copia-2` and so on (`copySlugOnDuplicate` in `src/collections/root-slug.ts`), instead of Payload's « - Copy», which is not a valid address.

### Locked fields

The DofusDB link (`achievement` on a page, `category` on a metalogro) and `order` take `access: lockedOnceSet(name)`: anyone fills them while empty, but once saved only an admin can change them, and Payload keeps the saved value when an editor sends another. Changing the link would swap the source of every autofilled field, and `order` moves the page in its metalogro. The help text under each field says so (`panelStrings.locks`).

### State

`state` (`stateField` in `src/collections/achievement-fields.ts`, labelled «Visible en la web» in the panel) is `published` or `preparing` ("Publicada" or "En preparación"), default `preparing`. It is Torre's alone: the refresh creates pages as `preparing` and never changes the field. It is separate from Payload's `_status`: the pages the refresh creates are `_status: published` so they can be listed, while `state` says whether the page shows its full content.

## Filling from DofusDB

`fillAchievementPage` and `fillAchievementGroup` (`src/collections/achievement-autofill.ts`) run as `beforeValidate` hooks:

1. Decide how much to fill with `fillsFromDofusDb` (`src/lib/guides/autofill.ts`): a full fill on create or when the request sends a different link; otherwise only the name, and only if it is blank.
2. Read the linked record's values through `achievementValues` or `groupValues` (`src/lib/achievements/dofusdb-source.ts`).
3. Pass them with the document's current values to `fillFromValues` (`src/lib/achievements/dofusdb-values.ts`), which returns only the fields that are empty in the document and non-empty in DofusDB. An empty value is null, blank text or a list with no rows; `0` is a value.
4. Write those fields (`keepFillable` drops all but the name when the fill is not full). Reward fields go into the `rewards` group.
5. Require a name, then fill an empty slug.

So a field Torre empties on a later save stays empty; only the required name comes back from DofusDB. A value present in the request wins over the saved document, and a value absent from the request comes from the saved document. The page's state is never filled.

The fields an achievement page fills are name, metalogro (the one linked to the achievement's category), order, points, experience, kamas, items and quests. A metalogro fills name, order, section and representative.

`groupSection` decides a category's section: anything under Eventos, at any depth, is `seasonal`; among the direct children of Misiones, those with order 10 or less are `stories` and the rest `zones`; anything under one of those is a zone.

The name and slug validators (`linkedNameValidator`, `linkedSlugValidator`) accept an empty value while a DofusDB record is linked, because the hook fills it on save.

### «Rellenar con datos del juego»

The DofusDB link field's description is `DofusDbFill` (`src/components/achievement-admin/DofusDbFill.tsx`, mounted through `dofusDbFill` in `src/collections/achievement-fields.ts`). Its button reads the linked record's values and copies them into the form as it stands, without saving: `formFill` in `src/lib/achievements/dofusdb-values.ts` maps each value to its form path (rewards under `rewards.*`) and fills only empty fields, list fields (quests and reward items) row by row. The shared button is `src/components/admin/DofusDbFillButton.tsx`, also used by quest guides (see [Writing a quest guide](../cms/guide-authoring.md)).

## The panel notes

On an achievement page each copied field shows a note under it (`dofusDbNote` in `src/collections/achievement-fields.ts` mounts `src/components/achievement-admin/DofusDbNote.tsx` as the field's description); a metalogro shows the single banner described above instead. The note says whether the value is DofusDB's, whether Torre changed it (and what DofusDB gives), or that it is empty and what «Rellenar con datos del juego» would copy. The comparison is in `dofusDbNote` in `src/lib/achievements/dofusdb-values.ts`: relations compare by ID, reward items as a set, quest rows in order with their alternatives as a set.

The client component reads the values through `GET /api/dofusdb-values/:source/:id` (`src/endpoints/dofusdb-values.ts`), where `source` is `achievement` or `group`. The endpoint returns 401 without a panel session, 400 for an unknown source or a non-numeric ID, 404 when the record does not exist, and always sends `Cache-Control: no-store`. It loads through the same `dofusdb-source.ts` functions as the hooks, so the note and the save never disagree.

## One slug space at the root

Quest guides, achievement pages, metalogros, Dofus guides, checklists, standalone pages, class pages and dungeon pages all live, or will live, at `/<slug>` (metalogros keep Torre's `metalogro-…` slugs, Dofus guides the slugs of Torre's site, such as `dofus-abisal`, checklists slugs such as `checklist-nebuloso`, pages slugs such as `aviso-legal`, and class and dungeon pages Torre's slugs such as `feca-1` and `mazmorra-crunchidor`, although they have no public page yet), so `src/collections/root-slug.ts` treats them as one slug space (`ROOT_SLUG_COLLECTIONS`):

- Each collection keeps its own `slug` unique in the database.
- `rejectSharedSlug(collection)`, a `beforeValidate` hook on all eight, rejects a slug another of the eight already uses, naming which kind of page owns it. See [Dofus guide data model](../dofus-guides/dofus-guide-data.md), [Checklist data](../checklists/checklist-data.md), [Standalone pages](../pages/standalone-pages.md) and [Class and dungeon pages](../pages/class-and-dungeon-pages.md) for the others.
- The same hook rejects a slug that is a source in the legacy redirect table, because `src/proxy.ts` would answer that URL before the page (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)). Metalogros are exempt: their slug is the anchor of their panel on `/metalogros`, not a page.
- A slug counts as used when a stored document has it or when the latest draft does, so publishing a renamed draft cannot collide later.
- `isRootSlugTaken` also treats reserved route segments (`/sistema`, `/metalogros`, `/guias-dofus`, `/checklists` and the others in `src/lib/guides/slug.ts`) and, except for metalogros, redirect table sources as taken, so slug autofill skips them.

When the hook fills a slug, it takes the first free candidate: for an achievement page the slugified name, then `logro-<name>`, then the name with `-2`, `-3` and so on; for a metalogro `metalogro-<name>` and then numbered suffixes.

When a published achievement page changes its slug, `trackSlugMove` (`beforeChange`) and `applySlugMove` (`afterChange`) from `src/collections/slug-redirects.ts` add a redirect from the old address to the new one (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)).

Both collections expire cached pages through `achievementPagesRevalidation` and `achievementGroupsRevalidation` (`beforeChange`, `afterChange` and `afterDelete`): saving a draft expires nothing, a change only the page itself shows expires that page, and publishing, unpublishing, deleting or changing a field other pages read expires the pages that show it (see [Cache revalidation on publish](../architecture/cache-revalidation.md)).

## What the refresh writes

`pnpm data:refresh` (`scripts/refresh-game-data.ts` running `refreshGameData` in `src/lib/dofusdb/refresh-game-data.ts`, see [Game data refresh](../data/dofusdb-refresh.md)) writes achievements after quests, items and subareas:

1. `refreshAchievements` (`src/lib/dofusdb/refresh-achievements.ts`) upserts every category, then sets parents in a second pass because they need every Payload ID. It upserts the achievements of the categories under Misiones and Eventos (`QUEST_ROOT_CATEGORIES = [8, 9]`), so a new zone or achievement there arrives with the next refresh. It imports the achievement icons it lacks to Media in one batch from the same dofusdude release as the data (`fetchImages`), links quests and items already stored, counts the ones DofusDB names but the database lacks, writes only what changed, and never deletes. Each row's write goes through `rowGuard`: a row that fails to save is logged and counted as `failed`, and the refresh goes on unless more than 20 rows of the collection fail (a category that failed skips its parent pass).
2. After NPCs, `ensureAchievementPages` (`src/lib/achievements/ensure-pages.ts`) creates a metalogro for each category under those roots with none, and an achievement page for each achievement with at least one quest and no page. It creates them as `state: preparing` and lets the fill hooks copy the rest. It never changes or deletes an existing one. A metalogro or page that fails to save is counted in `failed` and logged, and the rest are still created, through the same `rowGuard` as the refresh rows (more than 20 failures in one collection still stops the run). The refresh summary reports how many could not be created. It runs after NPCs because the default representative is an NPC.

Torre's existing pages and states were copied from his old Squarespace site by a one-off import that has since been removed from the repo; today he edits them in the panel.

## Dungeon report

`dungeonNoteReport` (`src/lib/achievements/dungeon-report.ts`) lists the dungeon rows of published pages: «Necesitarás en total» on achievement pages, Necesitarás on Dofus guides and the quest guide header. It splits them into rows that show their dungeon's boss and rows that fall back to the generic icon, with how each note matched. It classifies through the same functions the pages use, so it reports what readers see. `pnpm data:refresh` prints it after the refresh (`scripts/refresh-game-data-task.ts`), and `pnpm data:dungeon-notes` prints it alone.

## Tests

- `tests/unit/achievement-dofusdb-values.test.ts`: `groupSection`, `fillFromValues` and the note text.
- `tests/unit/dofusdb-map-achievement.test.ts`: quest objectives, the description and every objective name, rewards and `countsFor`.
- `tests/unit/dofusdb-values-endpoint.test.ts`: the endpoint's status codes.
- `tests/unit/achievement-paths.test.ts`: `validatePaths` (none, two or more, one, a blank name).
- `tests/unit/achievement-route-model.test.ts`: the route editor model (layout like `splitPaths`, step numbering, row and path actions, pending slots).
- `tests/unit/achievement-editorial-collections.test.ts` and `tests/unit/achievement-game-collections.test.ts`: collection config.
- `tests/integration/achievement-pages.test.ts`: values from the database, sections at any depth, `ensureAchievementPages` (including idempotence), Torre's edits surviving, a cleared field staying empty, a cleared name coming back, a new link filling, and the shared slug rules.
- `tests/integration/legacy-slugs.test.ts`: slugs in the redirect table are rejected and skipped by autofill.
- `tests/integration/panel-roles.test.ts`, `tests/integration/delete-references.test.ts` and `tests/integration/field-locks.test.ts`: admin-only deletes, the delete guard and the locked fields.
- `tests/integration/refresh-achievements.test.ts`: the refresh against fixtures in `tests/fixtures/dofusdb/`.
- `tests/integration/dungeon-report.test.ts` and `tests/unit/dungeon-report-lines.test.ts`: the dungeon report.
