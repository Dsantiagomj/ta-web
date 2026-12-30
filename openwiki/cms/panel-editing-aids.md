---
type: subsystem
title: Panel dashboard and editing aids
description: The panel features that help Torre work - the «Pendiente» dashboard that replaces Payload's collection grid, the panel guide at /admin/guia and a line per collection, the one-line «En la web» publish status, three live preview sizes, tabs on long forms, labelled rows, the checklist step outline and step and objective pickers, the color picker, and the accessibility names added to Payload's controls.
tags: [payload, admin, panel, dashboard, accessibility, checklists]
sources:
  - id: openwiki-source-54dc13df301cba186b948930
    resource: repo://src/app/(payload)/custom.scss
  - id: openwiki-source-438bb70bf26a27989fd9c6f6
    resource: repo://src/blocks/TableBlock.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-708be0163b21a8d064e79c3c
    resource: repo://src/collections/DofusGuides.ts
  - id: openwiki-source-233b23210c0976422cfcb8f0
    resource: repo://src/collections/field-tabs.ts
  - id: openwiki-source-b8ba80851b51332e590ccfed
    resource: repo://src/components/admin/ColorField.tsx
  - id: openwiki-source-9c29df45aa57f79a56b28bed
    resource: repo://src/components/admin/DocContext.tsx
  - id: openwiki-source-be972822e2b129fa8f05470c
    resource: repo://src/components/admin/GameDataRefresh.tsx
  - id: openwiki-source-d85e5f8f80a6046555c0b450
    resource: repo://src/components/admin/GameDataRefreshButton.tsx
  - id: openwiki-source-31e54893ff7bbbb49a9ad595
    resource: repo://src/components/admin/OptionCards.tsx
  - id: openwiki-source-297fac5ff26d4e592262a3c5
    resource: repo://src/components/admin/PanelA11y.tsx
  - id: openwiki-source-e61fca19fd9274a2b22965b7
    resource: repo://src/components/admin/PanelGuide.tsx
  - id: openwiki-source-ae94d93f6d25a1bfb52dac16
    resource: repo://src/components/admin/PanelNote.tsx
  - id: openwiki-source-990f1cd4ee63709cb8ffc39c
    resource: repo://src/components/admin/PublishStatus.tsx
  - id: openwiki-source-67e10fe0487bb86520b814bc
    resource: repo://src/components/admin/quest-picker/quest-search.ts
  - id: openwiki-source-c97f726bad7d136b08768d08
    resource: repo://src/components/admin/quest-picker/QuestPicker.tsx
  - id: openwiki-source-40d43c16ac9634b348a445ee
    resource: repo://src/components/admin/RowLabels.tsx
  - id: openwiki-source-c37365279b9dd8320b557c91
    resource: repo://src/components/admin/StepOutline.tsx
  - id: openwiki-source-1bbc3e6f58549d5e0e7eeecd
    resource: repo://src/components/admin/StepRefField.tsx
  - id: openwiki-source-e16e139fd5e136b007485681
    resource: repo://src/components/admin/StopObjectiveField.tsx
  - id: openwiki-source-43d9550e500e16501c705dc5
    resource: repo://src/components/admin/TablePaste.tsx
  - id: openwiki-source-adf44973ef388bebd9654b5b
    resource: repo://src/components/admin/ValidatedTextField.tsx
  - id: openwiki-source-018b45f50f5d8eb3d86afff7
    resource: repo://src/components/checklist-admin/step-preview.ts
  - id: openwiki-source-fa2970af669e5576e268495b
    resource: repo://src/components/checklist-admin/step-quests.ts
  - id: openwiki-source-1bf3dc9e1a17428d234830e2
    resource: repo://src/components/checklist-admin/StepGuideNeeds.tsx
  - id: openwiki-source-09a4807b4193d3c90f45bac6
    resource: repo://src/components/checklist-admin/StepPreview.tsx
  - id: openwiki-source-03c3a5f04c11ef281ccd09b3
    resource: repo://src/components/dofus-admin/DofusCardPreview.tsx
  - id: openwiki-source-d05afb9dde0cfad0f4a83a72
    resource: repo://src/components/game-data-admin/DofusDbSays.tsx
  - id: openwiki-source-c347d806210f224ec6a5190f
    resource: repo://src/components/game-data-admin/WhereUsed.tsx
  - id: openwiki-source-677095b92435a5eb2c7e3b19
    resource: repo://src/components/page-admin/CopyDefaultDescription.tsx
  - id: openwiki-source-7402c60cee9aec66df7d9b1b
    resource: repo://src/components/page-admin/SearchPreview.tsx
  - id: openwiki-source-06dc84e94aa610e128dd8948
    resource: repo://src/components/page-admin/WherePreview.tsx
  - id: openwiki-source-2448d9891a9bacc2d14ade40
    resource: repo://src/components/quest-guide-admin/QuestContext.tsx
  - id: openwiki-source-6ebe092711119dc730739ca5
    resource: repo://src/components/quest-guide-admin/QuestPickButton.tsx
  - id: openwiki-source-d7081acbf69d07325e52281b
    resource: repo://src/globals/Ads.ts
  - id: openwiki-source-67b6d2da80f2712a983f21b4
    resource: repo://src/globals/site-copy-fields.ts
  - id: openwiki-source-a7371ddcaee8097eeffe6662
    resource: repo://src/lib/admin/a11y-fixes.ts
  - id: openwiki-source-337e6f640b09837764c23c06
    resource: repo://src/lib/admin/checklist-pickers.ts
  - id: openwiki-source-e43c332bc061e0267b6104f4
    resource: repo://src/lib/admin/dashboard.ts
  - id: openwiki-source-046503d67406948de431c56c
    resource: repo://src/lib/admin/doc-context.ts
  - id: openwiki-source-21608b24def9c73939548b30
    resource: repo://src/lib/admin/live-preview.ts
  - id: openwiki-source-a70d61852b4fc9e65288e597
    resource: repo://src/lib/admin/panel-guide.ts
  - id: openwiki-source-6b33d11fdc2becb5f6020cc2
    resource: repo://src/lib/admin/per-form-state.ts
  - id: openwiki-source-213086ebe5f3f73403a7bc21
    resource: repo://src/lib/admin/publish-status.ts
  - id: openwiki-source-a4c5e7d3ddb81b5d954d0a18
    resource: repo://src/lib/admin/row-labels.ts
  - id: openwiki-source-a15ada278555c9db5f9be92c
    resource: repo://src/lib/admin/step-outline.ts
  - id: openwiki-source-589bfa7373a4546b25115691
    resource: repo://src/lib/admin/strings.ts
  - id: openwiki-source-ba136e9d1f1b3620a72f9cd8
    resource: repo://src/lib/game-data/quest-admin.ts
  - id: openwiki-source-26f879dfb0558760e684c2f7
    resource: repo://src/lib/game-data/strings.ts
  - id: openwiki-source-597002e2a7fd35c193289d17
    resource: repo://src/lib/site-pages/preview.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-555fe60f70722da3d8252927
    resource: repo://tests/e2e/panel-ola2.spec.ts
  - id: openwiki-source-993f89ea470e9a6cd87d8250
    resource: repo://tests/e2e/panel-refrescos.spec.ts
  - id: openwiki-source-14a9103e71d3b75d45043a60
    resource: repo://tests/unit/admin-a11y-fixes.test.ts
  - id: openwiki-source-0163fd2129e243b29e46b99b
    resource: repo://tests/unit/admin-form-state-selectors.test.ts
  - id: openwiki-source-8e6a224ded4d1ff53019cb40
    resource: repo://tests/unit/admin-row-labels.test.ts
  - id: openwiki-source-13da69c9d02eeca5519249d5
    resource: repo://tests/unit/admin-step-outline.test.ts
  - id: openwiki-source-c37468b2cd395ca6f92ba8f6
    resource: repo://tests/unit/panel-writing-kit.test.tsx
  - id: openwiki-source-3bd92e4ffccd6212c8c9c7df
    resource: repo://tests/unit/step-guide-needs.test.tsx
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Panel dashboard and editing aids

Beyond roles, delete protection and locked fields (see [Admin panel](admin-panel.md)), the panel has a set of aids for Torre, each tied to a backlog item in `docs/research/backlog.md`. The components live in `src/components/admin/`; their strings and pure logic live in `src/lib/admin/`, so the logic is unit-tested without React. Adding a component requires `pnpm generate:importmap`.

## «Pendiente», the dashboard (A-13)

`src/payload.config.ts` replaces Payload's dashboard view with `Dashboard` (`src/components/admin/Dashboard.tsx`). Instead of the grid of collections, which the menu already has, it answers what to work on today. `readDashboard` (`src/lib/admin/dashboard.ts`) reads everything as the signed-in account (`overrideAccess: false`), so it shows what that account would see in the lists. It covers the eight editorial collections (`EDITORIAL_COLLECTIONS`, standalone, class and dungeon pages included) and returns four parts, each capped (`DASHBOARD_LIMITS`):

| Part | What it lists |
|---|---|
| «Borradores sin publicar» (8) | The latest drafts across the collections, newest first, marked «Nunca publicada» or «Cambios sin publicar» |
| «En preparación» (5 per collection) | Published documents whose `state` is `preparing`, per collection, with a link to the filtered list. Achievement pages and metalogros can number in the hundreds, so they are counted and only the latest are shown; Dofus guides, checklists, standalone pages, class pages and dungeon pages are few and read whole |
| «Guías de Dofus sin checklist» (12) | Dofus guides whose page has no checklist card, with a hint when a published checklist already points at that Dofus |
| «Cambios recientes» (8) | The latest saved versions across the collections |

It also has shortcuts to create a quest guide, a Dofus guide, an achievement page, a checklist or upload an image, and a link to the panel guide.

## The panel guide (A-14)

`PanelGuide` is a custom admin view at `/admin/guia` (`PANEL_GUIDE_PATH`), linked from the footer of the panel menu (`PanelNav`, see [Admin panel](admin-panel.md#the-menu-by-task)). A custom view gets neither the panel template nor a session check on its own, so it adds both: without a user it redirects to the login. It says which role the account has and explains drafts, publishing, «Visible en la web» and «En preparación» (with how each collection shows a preparing document, from `preparingOnSite`), game data that arrives on its own («Datos del juego: llegan solos»), images, versions as the undo button, the web address, and what is in each part of the panel. That last section lists only the collections this account can see, each with its description.

The same descriptions sit above each collection's list: `withPanelDescriptions` (`src/lib/admin/panel-guide.ts`) wraps the `collections` array in the Payload config and sets `admin.description` from `panelStrings.collections`.

## «En la web», the publish status (A-16)

For a page to show on the site it needs two things: «Visible en la web» set to Publicada and «Publicar cambios». The `PublishStatus` field says the result in one line at the top of the sidebar of every editorial document. `withPublishStatus` (`src/lib/admin/live-preview.ts`) inserts it as the first sidebar field; it is a UI field and stores nothing.

The client component fetches the published version from the REST API, because that is what a visitor sees; a later draft only adds a note. `publishStatus` (`src/lib/admin/publish-status.ts`) picks the tone and text:

| Tone | When |
|---|---|
| `hidden` | in the trash, not saved yet, never published (a draft), or the check failed |
| `loading` | the published version is still on its way |
| `preparing` | the published version is «En preparación»; the text depends on the collection (an achievement page shows dimmed without a page, a checklist or a standalone page links to its Squarespace page or not, and a class or dungeon page says whether the menu takes visitors to Torre's old site) |
| `pending` | visible, with drafts saved after the published version |
| `live` | visible, nothing pending |

Unsaved form changes add «Lo que acabas de cambiar aún no está guardado».

## Live preview sizes (A-20)

`pagePreview` (`src/lib/admin/live-preview.ts`) is shared by the collections that have a page at `/<slug>` (quest guides, achievement pages, Dofus guides and checklists). It opens `/vista-previa?slug=…`, which leads to `/vista-previa/<slug>` with the latest draft (see [Guide authoring](guide-authoring.md)), live and in a separate tab, on the panel's origin when `PANEL_URL` is set (`panelPreviewOrigin`, because the preview needs the panel session; see [Panel host](../operations/panel-host.md)), with three sizes (`livePreviewBreakpoints`): «Móvil» 390 × 844, «Tableta» 1024 × 768 and «Escritorio» 1440 × 900, the widths of the `DESIGN.md` screenshots.

## The writing kit

Three shared components explain a form without changing what it stores. Each goes in as a `ui` field or a field component, so none of them adds a column.

- `DocContext` (`src/components/admin/DocContext.tsx`) is the card at the top of a form: what the document is («Checklist», «Metalogro», «Página suelta»), an optional sentence on where it shows, and links to the public pages that show it, which open in a new tab. `contextShows` (`src/lib/admin/doc-context.ts`) resolves `{slug}` in each link path from the form's slug field and drops the links that need a slug while the document has none, so a new document never links to `/`. Checklists, metalogros, Dofus guides and the standalone, class and dungeon pages start with it.
- `PanelNote` (`src/components/admin/PanelNote.tsx`) is a single `role="note"` line that says once what holds for a whole part of the form, such as «Todo esto viene del juego y se actualiza solo.» on the quest form, instead of repeating it on every field.
- `OptionCards` (`src/components/admin/OptionCards.tsx`) draws a select, radio or checkbox as a group of buttons with `aria-pressed`, each with a title, one line of help and, while Torre learns renamed options, the old name. It saves the same value as Payload's field. Checklist kind and ambience, the metalogro section and the Dofus guide's `pageQuests` checkbox use it.

`foldTechnical` (`src/collections/field-tabs.ts`) puts what Torre rarely touches (order, address, old links, raw game data) in a closed collapsible at the end, labelled «Datos técnicos» or «Datos técnicos: <detail>». A collapsible only arranges the form.

## Previews per collection

Each preview reads the unsaved form and stores nothing.

- Checklists: `StepPreview` («Así se verá», the open step as on the site, headed by the step title the site shows, `stepName`, with «Paso N» and the zone under it); `SegmentKindHelp` explains the chosen segment kind and its old name. See [Checklist data and import](../checklists/checklist-data.md).
- Dofus guides: `DofusCardPreview`, the `/guias-dofus` card with the egg glow in the guide's color, its name, level and label, as `DofusGallery` lays them out. It has no egg and no place: the egg comes from the Dofus item or the uploaded image, and the place is in code (`places.ts`).
- Metalogros: `TilePreview`, the `/metalogros` tile (see [Achievement data model](../achievements/achievement-data.md)).
- Standalone, class and dungeon pages: `WherePreview` («Dónde va», the breadcrumbs and full address, where a parent page shows only when it is published, plus the menu for class and dungeon pages) and `SearchPreview` («En Google», the search result built by `searchResult` from the slug, the SEO title or the title, and the SEO description).
- Site copy: `CopyDefaultDescription` says under a text whether the site shows the default or Torre's text (see [Site settings and index texts](site-copy.md)).
- Quests: `DofusDbSays` sits under the correction's name and level and shows what the stored game data says («El juego dice: 98»); `WhereUsed` («Dónde se usa», in the sidebar) asks the REST API, drafts included, for the checklists, quest guides and achievement pages that name the quest, shows up to five of each with a link to their form and counts the rest.

## Tabs on long forms (A-18, A-22)

Long forms are split into unnamed tabs. An unnamed tab only arranges the form; the stored data and its paths do not change, so no migration is needed.

- quest guides: «Contenido», «Resumen», «SEO»;
- achievement pages: «Misiones», «Texto», «Recompensas»;
- Dofus guides: «Contenido», «Ficha y tarjeta», «Necesitarás», «Ajustes» (see [Dofus guide data model](../dofus-guides/dofus-guide-data.md));
- checklists: «Pasos», «Antes de empezar», «Ventana del índice», «Ajustes»;
- a checklist step: «Texto», «Misiones y logros», «Necesitarás», «Relación con otros pasos», «Imágenes»;
- standalone, class and dungeon pages: «Contenido», «Dónde va», «En Google» (`pageEditorTabs`), with «Builds» first on class pages.

The checklist forms and the page editor use `placeInTabs` (`src/collections/field-tabs.ts`), which throws if a named field is missing from every tab, appears in two, or does not exist, and can give each tab a help line under its name. A field left out would silently drop from the schema, and the next migration would delete its column.

## Labelled rows

`RowLabels.tsx` labels array rows by their content instead of Payload's «Paso 01» (`src/lib/admin/row-labels.ts`):

- a checklist step by its «Título del paso», else the text of its first segment, else its zone;
- a segment by its text and, when it is not plain, its kind;
- a Dofus guide «Necesitarás» group by its group («Grupo 3: Consumibles»);
- a table row by its first cells with text, joined by a middle dot («Fila 3: Tofu · 12 · Astrub»), so Torre finds a row among a hundred without opening it (`tableRowLabel`);
- other rows by a text or relationship field, such as a quest, an item, a table column's header or a cell's text.

Long arrays (achievement quests, «Necesitarás» rows, steps, segments, table rows) start collapsed.

## Pasting a table

The «Tabla» block carries a «Pegar desde una hoja de cálculo» box (`TablePaste`, `src/components/admin/TablePaste.tsx`), a `ui` field that is never stored. Torre pastes what he copied from Google Sheets or Excel and the button replaces the block's columns and rows in the unsaved form, through `parseSpreadsheet`; nothing is saved until he saves the document. See [Guide body blocks](blocks.md#table).

## Checklist step tools (A-18, A-19)

- **Step outline.** `StepOutline` is a UI field above the steps: one line per step with buttons to move it up or down, and Alt with the arrow keys (or Home and End) when it has focus. It moves the form rows like the drag handle does, so each step keeps its stepId and nothing changes until saving. After a move the step keeps the focus at its new place, set in an effect once the list shows the new order, so it can be moved again with the keyboard. It reads the steps from Payload's form state (`src/lib/admin/step-outline.ts`) and re-renders only when what it shows changes. Each line names the step as its row does (`stepRowLabel`), so a step with a «Título del paso» shows that title. A step that opens a section of the step list shows the section title in bold above its name, and the line's accessible name starts with it, so Torre sees where each section starts while reordering (see [Checklist data](../checklists/checklist-data.md)).
- **Step pickers.** `StepRefField` replaces copying a stepId in «Pasos que termina», «También termina», «Avanza los pasos» and «La termina el paso»: steps are picked by name, every step but the field's own. It still stores stepIds. A new step can be picked before saving, because its stepId is born with the row. A chosen id that is no longer a step stays listed so it can be removed.
- **Stop objective picker.** `StopObjectiveField` lists the objectives of the stop's quest by text, numbered from 1, stage after stage, loaded from the API. It stores the same index from 0. The saved value always shows and can be cleared, also while loading or when it is no longer in the quest, and the field says when the quest has no objectives yet or loading failed.

The pickers' logic (`ownStepIndex`, `refOptions`, `objectiveOptions`, `objectivePickerOptions`) is in `src/lib/admin/checklist-pickers.ts`.

- **What the guides ask for.** `StepGuideNeeds` («Lo que piden las guías», a `ui` field on top of the step's «Necesitarás» tab) lists, per quest the step does, the items the page takes on its own from that quest's published guide, so Torre knows what not to type. It reads the step's quests from the form (`doneQuestIds` in `step-quests.ts`: quests only accepted and rows that stand for several quests are left out, as on the page), asks `GET /api/checklists/guide-needs?quests=…` again whenever they change, says whether the checklist takes them on its own (`needsFromGuides`) or still needs one row per item, and offers «Reintentar» when the request fails. It stores nothing; see [Needs from guides](../checklists/needs-from-guides.md).

These tools read the form through `useFormFields` selectors, which run in every mounted component on every change. A 200-step checklist has about 18,000 form fields, so walking them in each selector froze the panel. `stepsSignature`, `outlineSignature` and the step preview's `readSteps` are wrapped in `perFormState` (`src/lib/admin/per-form-state.ts`), which keeps the result in a `WeakMap` keyed by the form state object: Payload's reducer returns a new object on every change and never mutates the old one, so the same object always gives the same result and each state is walked once.

## Messages under the field

Payload does not validate in the browser on save, and when the form-state round trip ends before the click, a server rejection shows only the banner «El siguiente campo es inválido: …» with no message under the field. `validatedTextField(validate)` (`src/components/admin/ValidatedTextField.tsx`) builds a text field from Payload's own `TextInput` (label, help, before and after components, styles) that runs the same validator as the server on the current value and shows its message under the field once Torre leaves it or after a save. The server still decides. Its instances:

- `ColorTextField`, for hex colors;
- `VideoUrlField`, the required YouTube link of the video blocks (see [Guide body blocks](blocks.md));
- `OptionalVideoUrlField`, the optional video of a Dofus guide;
- `LinkUrlField`, a social link in «Ajustes del sitio» (see [Site settings and index texts](site-copy.md));
- `NoticeUrlField`, the optional link of the home notice in «Ajustes del sitio»: empty, a site path or a full address;
- `AdScriptField`, a network's script in the «Publicidad» global: an https address or its `<script src>` tag (`validateAdScript`);
- `AdDashboardField`, a network's optional dashboard link in «Publicidad»: empty or an https address (`validateAdDashboard`, see [Advertising](../operations/advertising.md)).

## Picking a quest

`QuestPicker` (`src/components/admin/quest-picker/QuestPicker.tsx`) is the quest picker shared by the achievement route editor (see [Achievement data model](../achievements/achievement-data.md#the-route-editor)) and the quest guide form. It searches by name, the game's and Torre's corrected one, without accents or case, and shows each quest's level, zone, achievement and whether it has a guide, so two quests with the same name are not confused. Its pure query and row logic is `quest-search.ts`: `like` on the server ignores case but not accents, so `searchPattern` turns every vowel and `ñ` into a single-character wildcard and `matchesQuery` then keeps only names that hold every word, in any order; `buildQuestsQuery` asks `/api/quests` for 40 results with only the list fields, and `buildGuidesQuery` the guides of those quests with their latest draft. With reduced motion it closes without animation.

On a quest guide:

- `QuestPickButton` («Buscar la misión», the quest field's `afterInput`) opens the picker. When the guide is created from an achievement page's «Crear guía», which opens the create view with `?quest=<id>`, it picks that quest on its own, and `QuestAutofill` fills the rest as if Torre had picked it. Once the quest is set (locked for editors) the button does not show.
- `QuestContext` (the `questContext` `ui` field, at the top of the form) shows the quest's game id, level and zone, and asks the REST API for the achievement pages whose quests include it, with each page's latest draft, to say in which step and path of which achievement it goes, linked to that page's form; it says so when no achievement holds it or when the request fails.

## «Rellenar con datos del juego»

`DofusDbFillButton` (`src/components/admin/DofusDbFillButton.tsx`) sits under the game data link of a quest guide, an achievement page and a metalogro. It copies into the form, without saving, what the stored game data gives for the fields that are empty, and announces the outcome in a `role="status"` line: copied, nothing empty to fill, or the game data failed to load. It clears that line first so a screen reader announces every press. The fill rules are in [Writing a quest guide](guide-authoring.md) and [Achievement data model](../achievements/achievement-data.md).

## «Traer ahora», the game data refresh

Above the «Refrescos de datos» list, `GameDataRefresh` (`src/components/admin/GameDataRefresh.tsx`, the collection's `beforeList`) shows how the last game data refresh ended (`refreshStatusLine`) with its error if it failed, and, for an admin, `GameDataRefreshButton`, which posts to `/api/game-data/refresh` and does not wait for the refresh to end. See [Game data refresh](../data/dofusdb-refresh.md).

## Color picker (A-22)

`ColorField` is `ColorTextField`, the validated text field above, for a Dofus guide's color and a checklist window's color, so a wrong color shows its message under the field before saving. `ColorSwatch`, mounted as `beforeInput`, is a native color picker that writes into the same field, so it still stores `#2a5aaa`. While dragging it leaves the form alone and writes once on release.

## Accessibility (A-21)

Payload renders some controls without an accessible name, and its config cannot reach them. `PanelA11y`, mounted as a panel provider, watches the DOM and runs `src/lib/admin/a11y-fixes.ts`, which names those controls when a name is missing. Every name it writes is marked (`data-ta-<attribute>`), so a name Payload set is never overwritten. Fixed names are set once; names that depend on content (a row's checkbox, the lock, «Versiones») are recomputed on each pass. Payload also renders a form field's checkbox with an empty `aria-label`, like a list row's; outside a table row it takes its field's label instead of «Elegir esta fila». Changes inside a text editor do not trigger a pass. If Payload changes that HTML, the panel's axe tests catch it.

## Tests

- `tests/unit/admin-dashboard.test.ts` and `tests/integration/admin-dashboard.test.ts`: the dashboard parts and limits.
- `tests/unit/admin-panel-guide.test.ts` and `admin-panel-guide-view.test.tsx`: the guide and the collection lines.
- `tests/unit/admin-publish-status.test.ts`, `admin-publish-status-component.test.tsx` and `tests/integration/panel-read-versions.test.ts`: the status line and reading the published version.
- `tests/unit/collection-tabs.test.ts` and `admin-panel-wave2.test.ts`: the tabs and the live preview sizes.
- `tests/unit/admin-row-labels.test.ts`, `admin-step-outline.test.ts` and `admin-checklist-pickers.test.ts`: row labels, the outline and the pickers.
- `tests/unit/admin-color-field.test.tsx`: the color picker and the message under the field.
- `tests/e2e/panel-refrescos.spec.ts`: the «Refrescos de datos» line and button.
- `tests/unit/admin-a11y-fixes.test.ts` and `admin-panel-a11y-provider.test.tsx`: the accessibility names.
- `tests/unit/panel-writing-kit.test.tsx`: `DocContext`, `PanelNote`, `OptionCards` and `foldTechnical`.
- `tests/unit/checklist-admin-components.test.tsx`, `dofus-admin-card.test.tsx`, `metalogro-admin.test.tsx`, `page-admin.test.tsx`, `site-pages-preview.test.ts`, `game-data-admin.test.tsx` and `quest-admin.test.ts`: the previews per collection.
- `tests/e2e/panel-ola2.spec.ts` and `tests/e2e/panel-a11y.spec.ts`: these aids in a browser, and axe on the panel with no exceptions.
