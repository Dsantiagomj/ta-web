---
type: "Reference"
title: "Checklist data and import"
openwiki_generated: true
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
sources:
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-42c16943ea7c1bfccbea3dee
    resource: repo://scripts/import/checklists/catalog.ts
  - id: openwiki-source-a7aaab835f81841c28c0dc10
    resource: repo://scripts/import/checklists/load.ts
  - id: openwiki-source-c8c15d26680eaf2e71aba84d
    resource: repo://scripts/import/checklists/to-checklist.ts
  - id: openwiki-source-e26df9e60d30615aa50a4aa6
    resource: repo://scripts/import/import-checklist-progression.ts
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-82fd380b426498feb2af7f7d
    resource: repo://src/collections/checklist-rules.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-b5ebd1b0d78d15bedec5d16c
    resource: repo://src/collections/content-date.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-14b74cda6fb31c51d7062a0d
    resource: repo://src/collections/locked-once-saved.ts
  - id: openwiki-source-24de97f928cdb5ae90f176b5
    resource: repo://src/collections/published-collection.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-4bdf2d85ae35bafbccae3c66
    resource: repo://src/lib/checklists/lineup.ts
  - id: openwiki-source-6336c71823022d1078c5875d
    resource: repo://src/lib/checklists/routes.ts
  - id: openwiki-source-32333eb2cc7b26611e0b6e10
    resource: repo://src/lib/checklists/step-ids.ts
  - id: openwiki-source-992ddc3026bcb456bd713c77
    resource: repo://src/lib/checklists/step-name.ts
  - id: openwiki-source-6e354d3636d58b9ac7f508ab
    resource: repo://src/lib/checklists/step-place.ts
  - id: openwiki-source-08cbe0247863351418b06e35
    resource: repo://src/lib/checklists/strings.ts
  - id: openwiki-source-6ad448ee95e2dabb3fac795a
    resource: repo://src/lib/checklists/team.ts
  - id: openwiki-source-a331719c7f25e94cf8d965c3
    resource: repo://src/migrations/20261129_164340_checklist_step_sections.ts
  - id: openwiki-source-13720cfcafd8ac08126784c1
    resource: repo://src/migrations/20261203_145814_checklist_segment_guide.ts
  - id: openwiki-source-a84e51252454f3015198eb77
    resource: repo://src/migrations/20261221_140755_necesitaras_grupo_recursos.ts
  - id: openwiki-source-7f3fe92b23a30e3f7b237eae
    resource: repo://src/migrations/20261227_144941_checklist_step_title.ts
  - id: openwiki-source-48464aecb777ee13d40d9c29
    resource: repo://src/migrations/20261227_232952_needs_from_guides.ts
  - id: openwiki-source-7a4e3f6c5cd439edff79c99b
    resource: repo://tests/integration/import-checklists.test.ts
  - id: openwiki-source-1838dfcf9a1e322be50c043a
    resource: repo://tests/unit/checklists-collection.test.ts
  - id: openwiki-source-7b3622645d9508310c14db47
    resource: repo://tests/unit/next-config.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
---


# Checklist data and import

A checklist is Torre's route to one Dofus. There are two kinds (`kind`):

- **Steps** (`steps`, the default): every quest, objective and item in order, with his notes. The Silvestre, the Dofus de los Hielos, the Nebuloso and the «Rush de todos los Dofus» (`checklist-todos-dofus`, a route that gives every Dofus rather than one) are this kind.
- **Souls** (`souls`): the souls one quest asks for, such as the Dofus Ocre. Its rows are not stored; they come from the quest and its monsters (see [Souls checklist](souls-checklist.md)).

Checklists live in the `checklists` collection (`src/collections/Checklists.ts`) and render at `/<slug>` (see [Checklist page](checklist-page.md)). Progress is kept in the browser per step (see [Checklist progress engine](progress.md)), so the one thing a step must never lose is its identifier.

## The collection

`checklists` is built with `publishedCollection` (`src/collections/published-collection.ts`), like the other collections Torre publishes at `/<slug>`, which gives it the panel's «Contenido» group, read access to published documents for visitors, create and update for panel users, drafts (up to 50 versions), the shared slug space and changed-slug redirects, «Actualizado el» and the one-line publish status. On top of that it sets live preview through `/vista-previa`, `defaultSort: 'order'`, its own delete rule and `disableDuplicate`. Its top-level fields:

| Field | What it holds |
|---|---|
| `name`, `slug` | The title and the address. The slug shares the root slug space with guides, achievement pages, metalogros, Dofus guides and standalone pages (`rejectSharedSlug('checklists')`, see [Achievement data model](../achievements/achievement-data.md)) |
| `state` | «Publicada» or «En preparación», Torre's own field («Visible en la web»), shared with achievement pages |
| `kind` | «Pasos de una guía» (`steps`, default, so older documents stay steps) or «Almas de una misión» (`souls`), in «Ajustes», picked through `OptionCards` |
| `ambience` | «Ambiente», in «Ajustes» and picked through `OptionCards`: the particles behind the page, `egg` (default: specks in its Dofus color), `snow`, `forest` or `theme` (the site theme's own). It replaced the old choice by checklist ID (see [Styles and layout shell](../frontend/styles-and-shell.md)) |
| `soulsQuest` | Only for a souls checklist: the quest whose souls are ticked («La eterna cosecha») |
| `soulOverrides` | «Almas corregidas», only for a souls checklist: rows naming a `monster` with this list's own `dungeon`, `zone` or `region` text, or `hidden` to leave it out. A soul's name, level and image are corrected on the monster itself, in «Corrección de Torre» (see [Souls checklist](souls-checklist.md)) |
| `legacyHref` | Shown only while `state` is `preparing`, folded in the technical details collapsible of «Ajustes»: the Squarespace checklist that `/<slug>` redirects a visitor to |
| `order` | Position in `/checklists` and the menu; required and locked once set (`lockedOnceSet('order')`) |
| `description` | The sentence of its index card and menu entry, with no step or quest counts |
| `dofusGuide` | The Dofus guide it belongs to, the source of its egg, color and breadcrumb. Optional: the rush has none, and takes its color from its card and its eggs from the Dofus of its steps (see [Checklist page](checklist-page.md)) |
| `card` | «Ventana del índice», its own tab: how the checklist shows in the `/checklists` index, through its window. It holds the background `scene` (the zone seen through the window), the `npc` (its character, full body on a transparent background), a hex `color` with the color picker (the checklist page's color; empty, the Dofus guide's) and `crown` («Huevos»), up to six Dofus guides for a checklist without a Dofus guide, such as the rush, whose first one represents it when progress is imported. Checklists that already have their own drawing in the index ignore `scene` and `npc`. The old poster framing fields `npcHeight`, `npcRight` and `npcTop` stay in the schema as hidden number fields (`unusedNpcFit`) that nothing reads, so stored values are not dropped; the card preview and the NPC sliders are gone (see [Checklists index](checklists-index.md)) |
| `prerequisites` | An intro, groups of rows (each row has a `key` and a text), callouts (`notes`) and a «Necesitarás» list whose rows can name the `prerequisite` key they are spent on |
| `stepOutline` | A UI field, not stored: the outline that reorders steps with buttons and the keyboard (see [Panel dashboard and editing aids](../cms/panel-editing-aids.md)) |
| `steps` | The route itself (below) |
| `completedBy` | «Misiones que se terminan solas»: quests the game completes on its own when all the listed quests are done («Bienvenido a Frigost»); they show as done without ticking |
| `legacy` | Hidden: what the progress migration needs from the old checklist (key prefix, classic keys, guide version, old step numbering, item keys that moved, and `genericQuests`, which maps old generic rows to their first quest) |
| `needsFromGuides` | Hidden: whether the steps' «Necesitarás» comes from the quests' guides. A new checklist gets it on (the default is a function, so a row written without it stays off); migration `20261227_232952_needs_from_guides` set it off on every checklist that already existed, which keep their full stored lists until their rows are cut down to the exceptions |
| `importSnapshot` | Hidden: what the loader last wrote. Only an admin can change it and only panel accounts read it (`importMarkerAccess`) |

The form is arranged for Torre (S4 of the panel writing work): `name` on top and `slug` in the sidebar stay always visible, and every other field sits in four unnamed tabs built by `documentTabs` with `placeInTabs`: «Pasos» (`stepOutline`, `steps`, `completedBy`), «Antes de empezar» (`prerequisites`), «Ventana del índice» (`card`) and «Ajustes» (`description`, `dofusGuide`, `kind`, `ambience`, `soulsQuest`, `soulOverrides`, `order`, and `legacyHref` folded by `foldTechnical`). Above them a `DocContext` field says what a checklist is and where it shows (its page `/<slug>`, the `/checklists` index and the Dofus menu). Tabs and collapsibles have no name, so the stored data is the same as before. The panel strings are `checklistStrings.panel` in `src/lib/checklists/strings.ts`.

Access follows the editorial rules: visitors read published documents, panel users read everything and create and update. Deleting uses `adminOrNotImported('importSnapshot')`: an admin deletes any checklist, an editor only one the loader did not create (see [Admin panel](../cms/admin-panel.md)). The collection sets `disableDuplicate: true`, because a copy would carry the same step identifiers and two checklists would share progress.

The collection mounts `GET /api/checklists/poster-progress`, and expires cached pages through `checklistsRevalidation`: a draft save expires nothing; a published change only to fields its own page shows (the steps, `completedBy`, prerequisites, kind, ambience, the souls fields, `importSnapshot`, `contentUpdatedAt`) expires that checklist's page, the sitemap and the index posters' progress; any other published change, publishing, unpublishing or deleting expires the data of every checklist and Dofus guide (a Dofus guide links its checklist), the posters' progress and the sitemap, plus the checklist lists when a field they read changed (see [Cache revalidation on publish](../architecture/cache-revalidation.md)). A checklist of some 200 steps is larger than Next's default 1 MB Server Action body, so `next.config.ts` raises `experimental.serverActions.bodySizeLimit` to 10 MB for the panel's saves (`/admin` sits behind Cloudflare Access). When a published checklist changes its slug, `trackSlugMove` and `applySlugMove` add a redirect from the old address (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)). A hidden `contentUpdatedAt` date, set by `trackContentDate` when a panel user publishes a content change, gives the checklist's «Actualizado el» date (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).

### Steps

A step's fields sit in five unnamed tabs (`placeInTabs` in `src/collections/field-tabs.ts`; A-18), because an open step used to be over 4,000 px tall. Unnamed tabs only arrange the form; the stored data does not change. `placeInTabs` fails if a step field is left without a tab.

| Tab | Fields |
|---|---|
| «Texto» | `title`, `section`, `zone`, `segments`, `note` |
| «Misiones» | `quests`, `achievements`, `bosses`, `captures`, `dofus` |
| «Necesitarás» | `guideNeeds` (a `ui` field: what the guides of the step's quests ask for, read-only), `needs` |
| «Relación con otros pasos» | a `PanelNote` explaining quests that go on in another step, `closes`, `updates` |
| «Imágenes» | `banner`, `icon`, `figure` |

Above the tabs, «Así se verá» (`StepPreview`, a `ui` field that saves nothing) renders the open step from the unsaved form: its number, zone, text pieces with the quest a stop leaves half done and the step that finishes it, and its quest rows (`src/components/checklist-admin/step-preview.ts` reads the form state without React or network). Below the tabs, a collapsed technical section holds `stepId`. The fields:

- **Text as segments.** `segments` is Torre's text cut into ordered pieces, each with a `kind` (under the select, `SegmentKindHelp` says what the chosen kind does and its former name). Any segment can also link a published quest guide (`guide`, «Guía de misión», added by migration `20261203_145814_checklist_segment_guide`): for a Torre quest that is not in DofusDB, such as «Misión: Hablar con el dios Xelor», the segment's text links that guide, with no quest row or progress of its own; unpublished, the text shows without a link. The kinds:
  - «Texto» (`plain`, formerly «Normal»);
  - «Dejar una misión a medias» (`stop`, formerly «Detente aquí»): leave a quest half done before one objective. A stop names a `quest` and a `stopObjective`, chosen in the panel by the objective's text and stored as its index. It can also set `later` (a later step that carries the quest finishes it, not the one that closes this step), `line` (the stop's text inside the quest, when it differs from the segment) and `resumeLine` (the text when the step resolves itself). `more` lists further stops with the same text. A stop without a quest only warns;
  - «Terminar misiones pendientes» (`resolve`, formerly «Aquí se resuelve»): finish what earlier steps left half done. It lists the stepIds it `closes`; with none, the step resolves its own stops;
  - the guide's callouts: «Nota» (`note`), «Consejo» (`tip`), «Hay que hacerlo» (`must`) and «Incluye» (`includes`).
- **`closes`** («También termina») and **`updates`** («Avanza los pasos»): steps whose quests this step finishes without a resolve segment, or advances without finishing (those steps show «Se retoma en el paso N»).
- **`section`** («Empieza un tramo», 2026-11-29): an optional group with a localized `title` («Nivel 1 a 20 · Incarnam») and an optional `intro`. A step with a title opens a section of the step list, and the following steps stay in it until the next step with a title. The section lives on the step, so it moves with it when Torre reorders steps; an empty title leaves the step in the previous section (see [Checklist page](checklist-page.md)).
- **`title`** («Título del paso», 2026-12-27, migration `20261227_144941_checklist_step_title`): optional, localized. `stepName` (`src/lib/checklists/step-name.ts`) gives the step's name in the list, the board and the panel's «Así se verá» from it; when it is empty, the name comes from the text: the achievement it quotes («Logro "…"» or «Logro «…»») or else its first sentence. Writing a title does not change the text.
- **`zone`**: Torre's grouping in the step list («Anutropía»). It is not always where the step's quests start.
- **`note`**: optional rich text.
- **`achievements`**: achievements the step advances, whole («Completo»), only some of their quests («Solo algunas misiones») or up to one («Hasta una misión»), with the quest positions in `on`.
- **`quests`**: the quests of the step, each «Obligatoria», «Opcional» or «Solo tomarla», with an optional `note`. A row that any of several quests satisfies (the class quest, one per alignment) has a `label` shown instead of the quest's name and the other quests in `alternatives`. An optional quest may name the step that finishes it (`optionalDoneBy`).
- **`needs`** («Necesitarás»): rows that are a game `item` (with the «Buscar un objeto» picker under it, see [Item picker](../cms/dofusdb-item-picker.md)) or, when the thing is not an item (kamas, a spell), a text `label`, with a quantity and:
  - `alternatives` («O también»): other options with their own quantity («Pandaburg o Pandapils»);
  - a `note`, a `category` (`resources`, `consumables`, `equipment`, `souls`, `creatures`, `cosmetics`) and an optional `group` inside it («Misión opcional»). A new row starts in `resources` («Recursos»), in the steps and in the prerequisites alike: a row left without a category shows under «Otros», and Torre's new items kept landing there by accident. Migration `20261221_140755_necesitaras_grupo_recursos` sets the same column default on the four tables (`checklists_steps_needs`, `checklists_pre_needs` and their version tables);
  - `countsInTotal`, and `reusable` («Se conserva»: the totals take the largest quantity instead of the sum);
  - the `quests` that need it.

  In a checklist with `needsFromGuides` on, a step's `needs` rows are only Torre's exceptions: what each quest asks for is read from the quest's published guide when the page is built, and the stored rows are merged on top (see [Step needs from quest guides](needs-from-guides.md)). For that, a step row has no default quantity and may leave it empty (the guides' quantity when its quests appear alone in this checklist, else one), its `quests` override what those quests' guides ask for that item, and a step row adds `hidden` («No mostrar»), which keeps the item out even when a guide asks for it. The prerequisite rows and the «O también» options keep a required quantity that defaults to 1. Above the rows, the `guideNeeds` field (`StepGuideNeeds`) shows what the guides ask for.
  The loader never drops a row: what does not match an item stays as text.
- **`captures`** («Almas para el Ocre»): the bosses whose soul is captured in this step for the Dofus Ocre, set by hand rather than deduced from `bosses`, because many steps name a dungeon that is cleared in another one. The step shows the soul stone it needs (`src/lib/checklists/soul-stones.ts`) and a box that also ticks the soul in the Ocre checklist; a monster the Ocre does not ask for is not shown. It has no migration of its own: Payload stores it in `checklists_rels.monsters_id`, which `bosses` already uses, told apart by its path. `pnpm import:checklist-captures` fills it on the progression checklist (see [Progression checklist import](../data/progression-checklist-import.md)).
- **`dofus`** («Dofus que da»): the Dofus guides of the Dofus the step gives. Together they are the checklist's Dofus road (the rush gives 26; one of its steps gives two).
- **Art**: a `figure` (an NPC or an image, with an optional `name` that falls back to the NPC's name or the image's alt text, and a role), `bosses`, an `icon` and a `banner`.
- **`legacyNumber`**: hidden, the step's number in the old checklist, for the progress migration.
- **`stepId`**: read-only, with a copy button (`CopyValueDescription`). It is born with the row (`defaultValue` is a new UUID), so a step added in the panel can be picked right away in «Pasos que termina».

The step pickers (`closes`, `updates`, `optionalDoneBy`) use `StepRefField`, which lists steps by name, and `stopObjective` uses `StopObjectiveField`, which lists the quest's objectives by text (A-19, see [Panel dashboard and editing aids](../cms/panel-editing-aids.md)).

There is no effort field and no stored weight; the percentage weights are computed from quest data (see [Checklist progress engine](progress.md)).

### Stable step identifiers

`keepStepIds`, a `beforeValidate` hook, runs `assignStepIds` (`src/lib/checklists/step-ids.ts`) before validation so that resolve segments and optional quests can point at steps saved in the same request. Each step keeps, in order of preference:

1. the stepId of its saved row (Payload's row `id` survives reordering and editing), even if the request sends it empty or changed;
2. the stepId it brings, if no other step has it (a loader write that already knows it, or the default of a new row);
3. the stepId of the saved step with the same `legacyNumber` (a reload without row ids);
4. a new UUID.

An identifier is never repeated, so a row duplicated in the panel gets a new one.

### Validation rules

`src/collections/checklist-rules.ts` returns `true` or a Spanish message for the panel:

| Rule | Check |
|---|---|
| `validateSegmentQuest` | A stop in «Más paradas» needs its quest. A «Dejar una misión a medias» segment itself may go without one: then it only warns |
| `validateStopObjective` | When a stop has a quest, its objective is a non-negative integer smaller than the number of objectives in the quest's stored stages, flattened stage by stage (the order of `src/lib/dofusdb/quest-stages.ts`, the same as the old checklist). A quest with no stored objectives is rejected |
| `validateClosedSteps` | A «Terminar misiones pendientes» segment closes only steps of this checklist; an empty list means the step resolves itself |
| `validateStepRefs`, `validateStepRef` | A step's `closes` and `updates`, and an optional quest's finishing step, name only steps of this checklist |
| `validateNeedPrerequisite` | A prerequisite «Necesitarás» row names an existing prerequisite key |
| `validateNeedItem` | A «Necesitarás» row has an item or a non-blank label |

### Locked prerequisite keys

A prerequisite row's `key` holds each member's tick for that row, so it never changes once saved, for anyone. `keepSavedValue` (`src/collections/locked-once-saved.ts`) restores the saved key by row id, searching every group, and the panel shows it with `LockedOnceSavedText`. `rememberRowsWithoutId('prerequisites.groups.rows')`, a `beforeOperation` hook, notes the rows that arrive without an id, so such a row cannot take a saved row's place with a new key. See [Admin panel](../cms/admin-panel.md).

## Derived views of published checklists

Three pure views read a checklist's published page data (`readPublishedChecklist`) and run it through the same `checklistView` or `soulsView` as its page, so whatever Torre changes in a step or a Dofus reaches them too:

- **Routes** (`src/lib/checklists/routes.ts`). `checklistRoute` gives each checklist its ID (the one its progress marks carry), its kind, its size (steps, or souls for a souls checklist), the Dofus it passes with the step each falls on, and, for a steps checklist, each step's name and zone. A checklist's own Dofus (from its `dofusGuide`) falls on the last step when no step says it gives it; a souls checklist lists only its own Dofus, with no step. `readRoutes` skips checklists that are not published. `loadChecklistRoutes` in `src/app/(frontend)/site-data.ts` caches the routes of every published checklist under the `checklists`, `checklist-poster` and checklists data tags for the `/checklists` index and its team map (see [Checklists index](checklists-index.md)).
- **Lineup** (`src/lib/checklists/lineup.ts`). `lineupSheet` is what the home page shows for each checklist of its cast: the road of Dofus eggs when there are at least four, otherwise the first six steps with their zones, or, for a souls checklist, up to twelve souls of its first stage that have an image. `loadHomeLineup` caches it under the same tags for the slugs in `LINEUP_SLUGS` (`src/components/home/lineup/cast.ts`; see [Home page](../frontend/home-page.md)).
- **Step places** (`src/lib/checklists/step-place.ts`). `stepPlace` maps a step's zone, then its name, to a point on the world map picture by the first matching region (Frigost, Pandala, Sufokia, Moon, Wabbit, Valonia, Otomai, Sidimote, Cania, Amakna, Incarnam, the alignment zone) and falls back to Astrub. The team map of `/checklists` uses it for each character's first unticked step; `src/lib/checklists/team.ts` holds that map's shared shapes (`TeamRow`, `TeamMember`), its endpoint `GET /api/equipo/checklists` and `TEAM_SHOWN`, the eight characters shown at once (see [Team progress](../members/team-progress.md)).

## Migrations

The schema arrived in several migrations: `20261113_151549_checklists` (the collection), `20261113_160051_checklist_needs` (label rows, group and totals), `20261113_175047_checklist_step_zone` (the step `zone`), `20261114_000512_checklist_owned_moves` (`legacy.ownedMoves`), `20261114_022136_checklist_silvestre` (what the Silvestre needs: callout segments, the «Hasta una misión» achievement mode, stop options and «Más paradas», «Necesitarás» alternatives and reusable rows, prerequisite callouts and needs), `20261114_022458_checklist_hielos` (generic rows and `completedBy`), `20261114_122659_checklist_ocre` (the souls kind and monster game data), `20261114_142119_checklist_cards` (the index card and the `checklists-index` global), `20261115_163339_checklist_step_dofus` (the step `dofus` road), `20261115_174248_checklist_figure_name` (the figure `name`) and `20261115_191357_editable_missing_fields` (among others, `ambience`, `soulOverrides` and the card `crown`) `20261129_164340_checklist_step_sections` (the step `section` title and intro, localized) and `20261221_140755_necesitaras_grupo_recursos` (the «Recursos» default of a «Necesitarás» row's category), `20261227_144941_checklist_step_title` (the step `title`) and `20261227_232952_needs_from_guides` (the step row's `hidden`, no default quantity, and `needsFromGuides`, set to false on every existing checklist and version). See [Database](../data/database.md).

## The checklist loader

Torre's checklists came over from the old `silvestre-checklist` repo through `pnpm import:checklists`. That command, its DofusDB lookup of generic rows (`generic.ts`) and its art upload (`art.ts`) were removed with the rest of the one-off importers (commit `95a95917c`); the pieces below stay, because the progression import writes through the loader and the tests convert the saved old checklists to compare progress with them.

**The catalog.** `CHECKLIST_CATALOG` (`scripts/import/checklists/catalog.ts`) lists every checklist in the order of the old hub, with its slug, name, order, Dofus guide, Squarespace link and card art. All five entries are `ported`:

- the Silvestre, the Dofus de los Hielos, the Nebuloso and the «Rush de todos los Dofus» (`todos`) have their steps (`hasLegacySteps`). The rush has no `dofusGuide`; its card carries a gold `color` and a `crown` of six Dofus. Each step's `dofus` comes from the old checklist's `DOFUS_ROAD` asset, matched by the Dofus item's name to its guide; a road entry on a step that does not exist throws;
- the Ocre is a souls checklist (`kind: 'souls'`, `soulsQuest` is the DofusDB quest ID): the loader writes only its card fields, kind, quest and `legacy.prefix` (`cosecha:`), because its souls come from the quest.

**Conversion.** `readLegacyChecklist` (`legacy.ts`) reads the old `src/dofus/<id>/` folder of a checklist with steps. `toChecklistDraft` (`to-checklist.ts`) converts it without touching the database. Torre's texts, notes and prerequisites are copied as is and in order. Each step's text is cut into segments around its highlights; it throws if a highlight is missing or the segments do not join back into the original text, so no word is lost or changed. Callout highlights become `note`, `tip`, `must` or `includes` segments. `stepStops` (`stops.ts`) places each «Detente aquí» on the same objective index the old checklist used: first the stops written by hand in `config.js` (with their `later`, `line` and `resumeLine` options), otherwise the one deduced from the text. The quests that finish on their own come from the old `COMPLETED_BY`. A step with one green mark gives it every step it closes; with several, `greenCloses` gives each closed step to the green that says it finishes that step's quest («terminar la misión del inciso 143»), and throws when a closed step has no such green or two. Generic rows of the old checklist (`clase` for the class quest, `alt:<achievement>:<objective>`) take their quests from the `alternatives` the caller passes: the row is stored with the first quest, a `label` and the rest as `alternatives`, and `legacy.genericQuests` keeps the mapping; a generic row without quests is left out and reported.

**Loading.** `loadChecklists` (`load.ts`) resolves every reference against Payload (quests, achievements, items, NPCs, bosses, the Dofus guide and the art, through the `artFor` the caller gives) and writes only with `apply`; without it, it reports what did not match, the stops with no quest, the «Necesitarás» rows kept as text and what it would fetch or upload. For a souls checklist, `resolveSouls` finds the quest, counts the distinct monsters of its `bring` objectives and reports the monsters missing from the database and those without the level or subarea the page needs. A new ported checklist is created as a draft in «En preparación», so Torre reviews it before it shows. The loader still handles entries that are not ported (none left in the catalog): they are created published, «En preparación» and without steps, as entries that link to Squarespace, and when such an entry is ported later the ported content goes to a draft.

**Reruns keep Torre's edits.** Each write stores what the loader wrote per field in `importSnapshot`. On a rerun a field is rewritten only when its stored value still equals the snapshot; a field Torre changed is left alone and reported. The fields depend on the entry: a ported checklist with steps writes name, description, order, Dofus guide, Squarespace link, prerequisites, steps, `completedBy` and `legacy`; a souls checklist the entry fields plus kind, quest and `legacy`; a link entry only the entry fields. Step zones are tracked separately per stepId, so a new zone reaches a step even when Torre edited other fields of the steps, while a zone he changed stays. Steps are compared and rewritten without their `captures`: a rewritten step keeps the souls it already had (`keepCaptures`). A rerun with no changes writes nothing. The catalog's `ambience` (`forest` for the Silvestre, `snow` for the Hielos) is written only when the checklist is created; after that the field is Torre's. If Torre has a draft in progress, the change goes to his draft and is not published. A step keeps its stepId through reloads via its `legacyNumber`, and the resolve segments, step references and optional quests are written with those stepIds.

`loadChecklists` also writes the level 1 to 200 progression checklist, which does not come from silvestre-checklist: its draft is a `NewChecklistDraft` without `legacy`, so no `legacy` field is written, and its steps carry the `section` the draft gives them (see [Progression checklist import](../data/progression-checklist-import.md)). `pnpm import:checklist-captures` fills the progression checklist's «Almas para el Ocre» the same way.

## Tests

- `tests/unit/checklists-collection.test.ts`: the collection config, including the step tabs.
- `tests/unit/checklist-admin-collection.test.ts`, `checklist-admin-components.test.tsx` and `checklist-admin-helpers.test.ts`: the document tabs, the segment guide link, the step preview and the segment kind help.
- `tests/unit/checklist-step-ids.test.ts`: `assignStepIds`.
- `tests/unit/checklist-segment-rules.test.ts`: the validation rules.
- `tests/unit/import-checklist-map.test.ts`, `import-checklist-silvestre.test.ts`, `import-checklist-hielos.test.ts` and `import-checklist-todos.test.ts`: the conversion of the fixtures in `tests/fixtures/silvestre-checklist/` and `tests/fixtures/legacy-checklist/`.
- `tests/integration/checklists.test.ts`: the collection against Postgres.
- `tests/integration/import-checklists.test.ts`: `loadChecklists` dry run, creation, idempotent reruns, stepIds surviving changed text, Torre's edits and zones surviving, what the Silvestre and the Hielos bring, the Ocre as a souls checklist, and the entries that are not ported.
- `tests/integration/field-locks.test.ts`: the prerequisite key lock.
- `tests/unit/checklist-routes.test.ts`, `checklist-lineup.test.ts` and `checklists-team.test.tsx`: the routes, the lineup sheets and the team map with its step places.
