---
type: workflow
title: Writing a quest guide
description: How Torre writes a quest guide in the Payload panel by picking the DofusDB quest first, which empty fields the quest fills (title, slug, SEO and the summary) and in which format, how the live form fill and the save hook share the same pure rules, what the note under each summary field says, and why the copied values do not follow later DofusDB changes.
tags: [quest-guides, payload, admin, dofusdb, autofill, workflow]
sources:
  - id: openwiki-source-3fc9f0484081f9ab441d6219
    resource: repo://scripts/import/load-quest-guides.ts
  - id: openwiki-source-55e66e24d582261478c4f2e5
    resource: repo://src/app/(frontend)/PreviewBar.tsx
  - id: openwiki-source-4bc03cfbb356f5cb5b290aa6
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/page.tsx
  - id: openwiki-source-78958b9431f22ab5b15fe28e
    resource: repo://src/app/(frontend)/vista-previa/route.ts
  - id: openwiki-source-b5ebd1b0d78d15bedec5d16c
    resource: repo://src/collections/content-date.ts
  - id: openwiki-source-f6a77b87c2cce3530ab6695f
    resource: repo://src/collections/quest-guide-autofill.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-a93f1ff2ed8916a30885274d
    resource: repo://src/collections/root-slug.ts
  - id: openwiki-source-a4be7e390668173418ccf0b8
    resource: repo://src/components/admin/DofusDbFillButton.tsx
  - id: openwiki-source-5e8f77fd185a0f97b7ae1c42
    resource: repo://src/components/quest-guide-admin/linked-quest.ts
  - id: openwiki-source-96b94ee077b0d0a0987ef203
    resource: repo://src/components/quest-guide-admin/QuestAutofill.tsx
  - id: openwiki-source-0a4faad5eab8d765028627d7
    resource: repo://src/components/quest-guide-admin/SummaryNote.tsx
  - id: openwiki-source-589bfa7373a4546b25115691
    resource: repo://src/lib/admin/strings.ts
  - id: openwiki-source-355927ee171fe71b0786ac63
    resource: repo://src/lib/content-date/rule.ts
  - id: openwiki-source-50dfb7dff241d2a5f45927cb
    resource: repo://src/lib/dofusdb/criterion.ts
  - id: openwiki-source-4b87b2bd0648fe28c52dc5e5
    resource: repo://src/lib/guides/autofill.ts
  - id: openwiki-source-c2c770807aee2aa0cc927079
    resource: repo://src/lib/guides/display.ts
  - id: openwiki-source-4afd1b9384e1b61783854c50
    resource: repo://src/lib/guides/form-fill.ts
  - id: openwiki-source-d5cdfb9f4d8e25639ff82c78
    resource: repo://src/lib/guides/format.ts
  - id: openwiki-source-78db5ac3e6e2f889c846f969
    resource: repo://src/lib/guides/need-notes.ts
  - id: openwiki-source-cde7522eeadf7a5a854bc2c8
    resource: repo://src/lib/guides/preview.ts
  - id: openwiki-source-88bed8a661be46e60881ae08
    resource: repo://src/lib/guides/step-template.ts
  - id: openwiki-source-2f2b90aba3af4142e443ba84
    resource: repo://src/lib/guides/strings.ts
  - id: openwiki-source-89155127340f422ef94e950a
    resource: repo://src/lib/guides/summary.ts
  - id: openwiki-source-cd6b88c691322659e364fdbf
    resource: repo://tests/integration/quest-guides-autofill.test.ts
  - id: openwiki-source-bb0747d86ef5cecbc4d85241
    resource: repo://tests/unit/guide-autofill.test.ts
  - id: openwiki-source-a245227c3cb5565abdfcd27a
    resource: repo://tests/unit/guide-form-fill.test.ts
  - id: openwiki-source-250fb42cacc6ce02770de93a
    resource: repo://tests/unit/guide-preview.test.ts
  - id: openwiki-source-60b5620a7aca41939ea7e46c
    resource: repo://tests/unit/guide-slug.test.ts
  - id: openwiki-source-85e63acb1252624b63be77af
    resource: repo://tests/unit/guide-summary.test.ts
  - id: openwiki-source-1970468d3fcc651d5071b312
    resource: repo://tests/unit/quest-guides-collection.test.ts
generated: { by: "claude-code", at: "2026-12-18T11:00:27.605Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-18T11:00:27.605Z
---

# Writing a quest guide

A quest guide starts from its DofusDB quest. `quest`, labelled "Misión de DofusDB", is the first data field of the guide form, in the main area under the card that says in which step and path of its achievement the quest goes (`QuestContext`), and above the title, the slug and the form's three tabs: «Contenido» (the body blocks), «Resumen» (the summary) and «SEO». The «Buscar la misión» button after the field (`QuestPickButton`) opens a quest picker that shows each quest's level, zone and achievement (see [Panel dashboard and editing aids](panel-editing-aids.md)). The tabs have no name, so they only arrange the form and the stored data keeps its paths. It is an optional single relationship to `quests`: a guide links one quest or none. Once Torre picks a quest, every empty field the quest can answer is filled: the title, the slug, the two SEO fields and the summary (prerequisites, the "Necesitarás" item list, the rewards, start NPC and coordinates). What is left to write is the guide itself: the body blocks, the "Necesitarás" notes, and anything DofusDB does not give.

The fill uses one rule set in three places: live in the form when Torre picks another quest, on request with the «Rellenar desde DofusDB» button under the quest field, and on the server when a guide is created or its quest changes. All three fill only **empty** fields. A value that is already there, typed by Torre or brought by the Squarespace import, is never overwritten, and a field Torre empties later stays empty until he asks for the fill again (only the required title and slug come back on their own).

The collection schema itself (field types, validators, access) is in [Collections and access](collections.md#quest-guides-editorial-guides-with-drafts).

## The flow in the panel

1. Create a guide under «Contenido» and pick the quest in "Misión de DofusDB". The description under the field reads "Elige primero la misión de DofusDB de la guía, solo una: al elegirla se rellenan el título, la dirección, el SEO y el resumen que estén vacíos. Lo que vacíes después se queda vacío; «Rellenar desde DofusDB» vuelve a copiar lo vacío cuando quieras. Cuando ya tiene una, solo un administrador puede cambiarla: otra misión mezclaría sus datos con los de esta." Once saved, the quest is locked for editors (`lockedOnceSet('quest')`, see [Admin panel](admin-panel.md)).
2. The form fills the empty title, slug, SEO and summary fields right away, without saving, and marks the form as modified.
3. Under each summary field, a note says where its value comes from (see [The notes under the summary](#the-notes-under-the-summary)). Torre edits whatever reads wrong; nothing typed is replaced later.
4. Write the "Necesitarás" notes and, if a dungeon note shows the generic dungeon icon on the achievement page, pick its dungeon under «Mazmorras de las notas» (below). Then write the body. A new guide's body already holds 15 empty «Paso» blocks, each with one text block and two image blocks (`questStepTemplate` in `src/lib/guides/step-template.ts`), so Torre pastes the text and screenshots he prepared in advance; on publish the slots he left empty and the steps they leave with nothing are removed (`dropEmptyStepsOnPublish`), while a draft save keeps them for later. The body holds an introduction, the walkthrough as "Paso" blocks (each with optional X and Y and its own text, images, videos, callouts, fights and tables; a step has no title, so a heading goes in bold at the start of its text), "Combate" blocks for fights (monsters from DofusDB with their quantities, introduced by the text before them), "Tabla" blocks for tables (pasted from a spreadsheet with «Pegar desde una hoja de cálculo») and a closing. See [Guide body blocks](blocks.md).
5. Check the draft with the panel's live preview (desktop or the 390 px "Móvil" breakpoint) or the preview button. Both open `/vista-previa?slug=…` (`guidePreviewUrl` in `src/lib/guides/preview.ts`), which checks the panel session and redirects to `/vista-previa/<slug>` (`previewPagePath`): the same page as `/<slug>`, rendered on every request from the latest draft, with a bar under the header whose button leaves for the public page. The public `/<slug>` never shows a draft. See [Public quest guide page](../frontend/guide-page.md#draft-preview).
6. Save a draft or publish. On a guide's first save the hook fills anything still empty; later saves fill only an empty title or slug, so a field Torre cleared on purpose stays cleared. A save that changes the published guide expires its page and the pages that show it, so a published change shows on the next visit; a draft save expires nothing (see [Cache revalidation on publish](../architecture/cache-revalidation.md)). Publishing a content change also moves the guide's «Actualizado el» date (the hidden `contentUpdatedAt`); a save by a script or an import does not (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).
7. To tell members who saved the guide what changed, write a short note in «Qué cambió» (`changeNote`, sidebar, at most 200 characters) before publishing the update. Members see it beside the "updated" alert of their saved guide (see [Saved guides and offline copies](../members/saved-guides-and-offline.md)). Writing the note alone does not count as a content change, so it does not move the date. The note clears itself: when a later publish moves the content date and the note arrives unchanged, `changeNoteOnSave` (`src/lib/content-date/rule.ts`) decides it belonged to the earlier update and `trackContentDate` empties it; a note Torre rewrites in the same publish stays.

A guide links a single quest, and that quest feeds the fill and the notes. One quest per guide fits the existing content: of Torre's 1,272 Squarespace guides, 1,234 match exactly one DofusDB quest, 29 match none and 9 are ambiguous, and none matches more than one. The [Squarespace import](../data/squarespace-import.md#loading-into-payload) leaves a guide that names several quest IDs unlinked for Torre to choose.

A guide with neither a title nor a quest cannot be saved, not even as a draft. The panel shows "Escribe un título o elige una misión de DofusDB para sacarlo de ella."

## What the quest fills

All rules are pure functions in `src/lib/guides/`, without Payload, so the server hook, the panel components and the importer share them:

| Module | Role |
|---|---|
| `strings.ts` | Every Spanish text: summary line formats, SEO templates, panel descriptions and notes. A second language would mean translating this module |
| `format.ts` | Torre's summary format: rewards, prerequisites, the needed items. It re-exports `formatThousands` |
| `display.ts` | Figures as guide pages print them, with no dependencies: `formatThousands` lives here so the guide page island can import it without pulling in `format.ts`; also `formatAmount` and `chainWindow` (see [Design system components](../frontend/design-system-components.md)) |
| `summary.ts` | `summaryFromQuest`, `summaryToFill`, `applySummaryFill` and `summaryNote` |
| `autofill.ts` | Title, slug and SEO: `autofillFromQuest`, `slugFromName`, `availableSlug`, `seoFromQuest`, `linkedQuestId` (the quest's ID, whether the field holds an ID or a populated document) |
| `form-fill.ts` | The live form fill: `plannedFormFill` and `stillEmpty`, read through a field-path reader so they run without React |

### Title, slug and SEO

| Field | Filled with |
|---|---|
| `title` | The quest name |
| `slug` | `slugFromName(name)`: accents stripped (NFD), lowercase, every run of other characters turned into one hyphen, edge hyphens removed. "Intoxicación profunda" gives `intoxicacion-profunda`, "¡M.O. Pardy!" gives `m-o-pardy`. A name with no letter or digit gives `guia` |
| `seo.metaTitle` | `<name>: guía de la misión de Dofus` |
| `seo.metaDescription` | `Guía paso a paso de la misión <name> de Dofus, de nivel <levelMin>: requisitos, recompensas (<XP> XP) y cómo completarla.` The level and XP parts are dropped when missing. Cut at a word boundary with `…` so it never exceeds 160 characters |

If the slug is taken by another guide, an achievement page, a metalogro, a Dofus guide, a checklist or a standalone page (they all live at `/<slug>`, drafts included), or is one of the reserved top-level routes (`admin`, `api`, `sistema`, `vista-previa`, `metalogros`), `availableSlug` tries `-2`, `-3`… until one is free. The guide being edited does not count as a collision. See [Achievement data model](../achievements/achievement-data.md#one-slug-space-at-the-root). A quest with an empty name fills nothing.

Guides migrated from Squarespace already have a slug, so they keep their old URL.

### The summary

`summaryFromQuest` reads the quest as loaded at `depth: 1`, so item and prerequisite names are populated. The text format follows Torre's guides: one fact per line, each line ending in a full stop unless it already ends in `.`, `!`, `?` or `…`, and thousands separated by a plain space (`24 316`).

| Field | From DofusDB | Example |
|---|---|---|
| `prerequisites` | "Nivel mínimo N." when the start criterion always requires `PL>M` (N = M + 1), then the name of each prerequisite quest. "Always requires" means the `PL>` term is joined with `&` at the top level or inside `&`-only brackets, as read by the shared criterion parser `requiredTerms` (see [DofusDB game data refresh](../data/dofusdb-refresh.md#prerequisite-rule)): `PL>189&Qf=123` gives level 190, but `PL>189\|Qf=123` and `(PL>50\|PL>60)&Qf=1` give no level. The `prerequisites` relation holds only the mandatory quests (see [DofusDB game data refresh](../data/dofusdb-refresh.md#prerequisite-rule)) | `Nivel mínimo 190.`<br>`Toma de conciencia.` |
| `rewardExperience`, `rewardKamas` | The quest's XP and kamas; a DofusDB `0` gives nothing to copy | `24316`, `552` |
| `rewardExperienceMin` | DofusDB's XP at the optimal level, the start of the XP range; filled only together with DofusDB's own XP, never beside a figure Torre wrote | `20 000` |
| `rewardItems` | The reward items in the **reverse** of DofusDB's order, as Torre lists them, as rows `{ item, quantity }` | rows |
| `rewardLevels` | The level tiers of a quest whose reward changes with the level (event quests), lowest first, each with its XP, kamas and items; empty for a fixed reward | rows |
| `rewards` | «Recompensas en texto»: experience, kamas, then `N x Item` lines, as above. Zero amounts are skipped. The guide header shows it only when the structured fields are empty (see [Quest guide rewards](../data/guide-rewards.md)) | `24 316 XP.`<br>`552 kamas.`<br>`2 x Cuero de miserata strubiense.`<br>`2 x Colmillos de ratas.` |
| `needs.items` | The quest's needed items with their quantities, in DofusDB's order, **without quest items** (`superTypeId === 14`): the game hands those out during the quest. Monsters and map walking do not fit an item list and are left out | rows `{ item, quantity }` |
| `startNpc`, `startX`, `startY` | The first start position. DofusDB can give one per class | `Kerubim Crepin`, `3`, `-17` |

A relation that is not populated has no name and is skipped rather than shown as an ID. A field DofusDB gives nothing for stays empty.

"Empty" means `null`, `undefined`, or text with only spaces. `0` is a valid coordinate and counts as written. A list (`needs.items`, `rewardItems`, `rewardLevels`) counts as empty only when it has no rows; a list with any row is left alone. `rewardNotes` («Otras recompensas») is never filled. `needs.notes` is never filled: it holds what an item list cannot express, such as "1 x Combate (solo)" or "Literalmente nada".

The output matches Torre's own pages. For El cazador cazado (1977) and Seis pies bajo tierra (1976), `rewardsText` gives exactly the rewards the Squarespace import read from Torre's guides, and the 1977 prerequisites and the 1433 minimum level match too. The unit tests compare against those parsed pages.

## Two places, one rule set

### Live in the form: `QuestAutofill`

`src/components/quest-guide-admin/QuestAutofill.tsx` is the `Description` component of the `quest` field. It watches the selected quest ID and renders the field description plus, once a quest is selected, the shared «Rellenar desde DofusDB» button (`src/components/admin/DofusDbFillButton.tsx`). When the ID changes, or when Torre presses the button, `fillEmpty`:

1. It loads the quest from the REST API, `GET <serverURL><api>/quests/<id>?depth=1` with the session cookie, through `fetchLinkedQuest` in `linked-quest.ts`. Requests are cached per URL while the page is open; a failed one is dropped from the cache so the next attempt retries.
2. It plans the fill with `plannedFormFill(read, quest)`, where `read` is the form's `getDataByPath`. The plan runs `autofillFromQuest` and `summaryToFill` on the current form values and returns the field paths to fill with their values (blank values dropped) plus the rows for each empty list: "Necesitarás" (`summary.needs.items`, `NEEDS_PATH`), the reward items (`REWARD_ITEMS_PATH`) and the level tiers (`REWARD_LEVELS_PATH`).
3. For the planned slug it calls `availableSlug` with `slugTaken`, which queries `quest-guides` by slug and ignores the guide's own ID. If that query fails it answers "not taken" and lets the server reject a duplicate. It does not look at achievement pages or metalogros: if the form fills a slug one of them uses, saving fails with `rejectSharedSlug`'s message on the slug field, and Torre changes it or empties it so the save hook picks a free one.
4. It re-reads the form with `stillEmpty(planned, read)`: only planned fields that are still blank are kept, and each list's rows only when that list still has no rows. Torre can type while the slug check is in flight, and whatever was typed in that window stays.
5. It dispatches an `UPDATE` for each remaining value, adds one row per needed item and per reward item with its item and quantity, and one row per level tier with its figures and then its own item rows, then marks the form modified if it filled anything. It returns `filled`, `nothing` or `error`, which the button announces in a `role="status"` line («Listo: se copió lo que estaba vacío. Guarda para conservarlo.», «No hay nada vacío que DofusDB pueda rellenar.» or a load error).

The quest the guide was opened with fills nothing on its own: only a change Torre makes in the form or the button triggers it. If Torre picks another quest while a request is in flight, the stale result is discarded.

`plannedFormFill` and `stillEmpty` use the same "blank" rule as the rest of the fill: `null`, `undefined` or whitespace-only text is blank, and a number (such as a `0` coordinate) is written. A needs list that Payload reports as a row count instead of an array is read as that many empty rows.

### On save: `fillFromQuest`

`src/collections/quest-guide-autofill.ts` is the collection's `beforeValidate` hook. It runs on every create and update through any API, the importer included. It builds the current values from `data`, falling back to the saved document for fields `data` does not carry (an update may send only what changed; an explicit `null` in `data` wins). `fillsFromDofusDb(operation, sent, saved)` (`src/lib/guides/autofill.ts`) decides how far it goes: a full fill on create or when the request sends a different quest; otherwise only an empty title or slug. With a fill to do, it loads the linked quest with `payload.findByID` at `depth: 1`, fills the empty title and slug (and, on a full fill, the SEO fields), checks the slug with `isRootSlugTaken` (`src/collections/root-slug.ts`: the whole root slug space, stored or in the latest draft, the redirect table and reserved routes), and on a full fill merges the summary fill, rewards included, into the saved and sent summary, keeping the needs notes.

The hook is the backstop: it covers guides created outside the panel and a form where the client fill never ran. After the fill, if the title is still empty it throws a `ValidationError` on `title`, because Payload saves drafts without field validation.

## The notes under the summary

`src/components/quest-guide-admin/SummaryNote.tsx` is the `Description` of each fillable summary field, of the reward figures and lists and of the `needs.items` list. It loads the linked quest with `useLinkedQuest` (same cached request) and renders `summaryNote(state, field, value)`, keeping line breaks so multi-line rewards stay readable:

| Situation | Note |
|---|---|
| No quest picked | Sin misión de DofusDB: escribe tú este dato. |
| Quest loading / failed | Cargando los datos de DofusDB… / No se pudieron cargar los datos de DofusDB. |
| Value equals DofusDB's | Viene de DofusDB. Puedes cambiarlo. |
| Value differs | Cambiado. DofusDB da: `<DofusDB's value>` |
| Field empty, DofusDB has a value | Vacío. DofusDB da: `<value>`. «Rellenar desde DofusDB» lo copia aquí. |
| DofusDB gives nothing, field empty | DofusDB no da nada aquí; escríbelo tú. |
| DofusDB gives nothing, field written | Escrito por ti: DofusDB no da nada aquí. |

Text compares after trimming and reward figures show with thousands separated. An item list (`needs.items`, `rewardItems`) compares as a set of item and quantity pairs: row order does not matter, and a populated item counts as its ID; the DofusDB value shown is one `N x Item.` line per item. Level tiers compare row by row, in order, with their items as a set.

## Picking the dungeon of a note

An achievement page's «Necesitarás en total» shows the boss of the dungeon a guide note names («1 x Mazmorra Kumijo.»), matching it by name (see [Achievement page](../achievements/achievement-page.md)). When the name alone does not identify one dungeon («Mazmorra Ben Ripata»), Torre adds a row to `summary.needs.dungeons`, «Mazmorras de las notas»: the note copied as written in Notes and the dungeon. The pick wins over the match by name.

- `validatePickedDungeonNote` accepts only a dungeon note that appears in the guide's Notes, ignoring the quantity, case and accents (`isDungeonNoteIn` in `src/lib/guides/need-notes.ts`).
- `withoutDeletedDungeons`, a `beforeValidate` field hook, drops rows whose dungeon was deleted (the foreign key left it null), so the guide still saves; a row Torre just emptied stays so the panel asks for it.
- The Squarespace import keeps Torre's picks when it rewrites Notes, except a pick whose note is no longer there (`livePicks`), which it removes and reports as an oddity.
- `pnpm data:refresh` ends with a report of the dungeon rows that still show the generic icon and counts the rows a pick resolved (see [DofusDB refresh](../data/dofusdb-refresh.md)).

## Trade-off: values are copied

The fill copies values into the guide. Later changes to the quest in DofusDB, brought in by `pnpm data:refresh`, do not update existing guides on their own. That keeps Torre's edits safe and the guide stable, at the cost of drift: when DofusDB changes, the note under the affected field turns into "Cambiado. DofusDB da: …" and shows the new value, and Torre decides whether to take it. Emptying a field and pressing «Rellenar desde DofusDB» takes DofusDB's current value again. Maintenance scripts fill or correct rewards in bulk (see [Quest guide rewards](../data/guide-rewards.md)).

## Importer

The Squarespace importer runs the same `summaryToFill` and `applySummaryFill` before comparing a converted guide with the stored one, so the stored guide and the converted one compare equal and a rerun saves no new version. It records what it wrote in the hidden `importSnapshot` and leaves alone any field Torre changed since. Squarespace's "Necesitarás" text lands in `needs.notes`, and the dungeon picks whose notes are still there are kept. See [Squarespace import](../data/squarespace-import.md#loading-into-payload).

## Tests

- `tests/unit/guide-summary.test.ts` builds linked quests from the real DofusDB fixtures through `mapQuest` and checks `formatThousands`, `rewardsText` and `prerequisitesText` against Torre's parsed Squarespace pages (1977, 1976, 1433), `requiredLevel` (including that a `PL>` among `|` alternatives gives no level), `neededItems` (quest items dropped by supertype 14 whatever their type, DofusDB order for quest 2420's six Primordial Dofus), `summaryToFill` (never touching written fields, `0` as a coordinate, a filled or empty needs list), `applySummaryFill` keeping the notes, and every `summaryNote` state for text fields and the list.
- `tests/unit/guide-form-fill.test.ts` checks that `plannedFormFill` plans every empty field from quest 1977's data and nothing for fields already written, and that `stillEmpty` drops a title, a rewards text and a needs list Torre typed during the slug check while still filling the slug and the start NPC, treating whitespace-only text and a list with no rows as empty.
- `tests/unit/guide-autofill.test.ts` covers `slugFromName` on Torre's slugs and odd names, `availableSlug` suffixes, `seoFromQuest` with and without level and XP and the 160-character cut, `autofillFromQuest` never touching written fields, and `linkedQuestId` reading an ID or a populated document and returning `null` without a quest.
- `tests/unit/guide-slug.test.ts` checks that reserved slugs are rejected with their own message and count as taken, so `sistema` becomes `sistema-2`.
- `tests/integration/quest-guides-autofill.test.ts` saves guides through the local API as a panel user: a guide with only the quest gets title, slug, SEO and the full summary (the quest item left out of the needs list, notes empty); a second one gets `-2`; written title, slug, SEO, summary fields and needs lists stay; a guide without title and quest is rejected with the Spanish message; editing an imported guide keeps its Squarespace slug and SEO title; creating a guide copies DofusDB's rewards and level tiers in Torre's order, while Torre's own XP never gets DofusDB's minimum beside it; a reward, a summary field or the only «Necesitarás» row emptied on update stays empty; an emptied title comes back from the quest; and changing the quest fills only what is empty from the new one.

## Related pages

- [Collections and access](collections.md)
- [Guide body blocks](blocks.md)
- [Public quest guide page](../frontend/guide-page.md)
- [Payload CMS configuration](payload-config.md)
- [DofusDB game data refresh](../data/dofusdb-refresh.md)
- [Squarespace import](../data/squarespace-import.md)
- [Test suites](../testing/test-suites.md)
