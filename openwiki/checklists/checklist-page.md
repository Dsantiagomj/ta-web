---
type: feature
title: Checklist page
description: How /<slug> renders a published steps checklist (route order, the cached loader with the checklists tag, draft preview, the redirect of a checklist «En preparación»), the server-rendered window with Torre's route lines inside each quest, the totals in «Objetos», the details endpoint the island fetches after paint, and the island with its lazily loaded progress UI.
tags: [checklists, nextjs, routing, caching, island, endpoint]
sources:
  - id: openwiki-source-7382aecd8b46a81ca66efc96
    resource: repo://lighthouserc.cjs
  - id: openwiki-source-824582d159abdf0aa24a3451
    resource: repo://src/app/(frontend)/%5Bslug%5D/ChecklistView.tsx
  - id: openwiki-source-f99876ac34bb51e955600bc0
    resource: repo://src/app/(frontend)/%5Bslug%5D/paso/%5Bn%5D/page.tsx
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-1e8233dd4f31e09f8a44d486
    resource: repo://src/app/(frontend)/api/pasos/%5Bslug%5D/%5BstepId%5D/route.tsx
  - id: openwiki-source-85e62579e26be062b8a8ac5b
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/preview-data.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-33333f441d299367d5a92f2a
    resource: repo://src/components/checklist/character-ui.ts
  - id: openwiki-source-c652d969991c939ee0ea357a
    resource: repo://src/components/checklist/checklist-list.css
  - id: openwiki-source-bc066643e7cf93f096d047c6
    resource: repo://src/components/checklist/checklist-page.css
  - id: openwiki-source-ae43b98b296fa20020db6f35
    resource: repo://src/components/checklist/checklist-progress.css
  - id: openwiki-source-91ded370f103300c73faa31c
    resource: repo://src/components/checklist/checklist-quests.css
  - id: openwiki-source-9be1d902198a5693e32c92df
    resource: repo://src/components/checklist/checklist-sheet.css
  - id: openwiki-source-ebf2f4a61c1a17652d2f7655
    resource: repo://src/components/checklist/checklist-ui.ts
  - id: openwiki-source-f805548e8447f40d629e0c00
    resource: repo://src/components/checklist/ChecklistHeader.tsx
  - id: openwiki-source-18319f256508213c34533c97
    resource: repo://src/components/checklist/ChecklistIsland.tsx
  - id: openwiki-source-99b0827cd3633151de6916ef
    resource: repo://src/components/checklist/ChecklistTabs.tsx
  - id: openwiki-source-0eba1826059e6302f0792d59
    resource: repo://src/components/checklist/early-pick.ts
  - id: openwiki-source-ed4c88ad102f25abb94d9f87
    resource: repo://src/components/checklist/early-settings.ts
  - id: openwiki-source-50f3f23d24047655b1540551
    resource: repo://src/components/checklist/fragment.ts
  - id: openwiki-source-01101066f54348836180c33c
    resource: repo://src/components/checklist/group-mount.ts
  - id: openwiki-source-94e50ccd1e864cd40f9c25a4
    resource: repo://src/components/checklist/GuideText.tsx
  - id: openwiki-source-7fd88c074806d24990a6f773
    resource: repo://src/components/checklist/Needs.tsx
  - id: openwiki-source-c508062fa0963be57dad20d6
    resource: repo://src/components/checklist/page-strings.ts
  - id: openwiki-source-527f62ae4db1e905e6306191
    resource: repo://src/components/checklist/Prerequisites.tsx
  - id: openwiki-source-7d0703f319f0f8dba577fd0a
    resource: repo://src/components/checklist/progress-ui.ts
  - id: openwiki-source-632fc8d15a257767e2ed9b9f
    resource: repo://src/components/checklist/ProgressStrip.tsx
  - id: openwiki-source-9a437a184244a083cb5ea65b
    resource: repo://src/components/checklist/QuestRow.tsx
  - id: openwiki-source-3d2f7744bdd8a581e6cbd2c0
    resource: repo://src/components/checklist/road-ui.ts
  - id: openwiki-source-0b49d10b582c68042070e4cc
    resource: repo://src/components/checklist/settings.ts
  - id: openwiki-source-c05a919766447a21a1f351a7
    resource: repo://src/components/checklist/step-loader.ts
  - id: openwiki-source-612b503fb884590b147d7da1
    resource: repo://src/components/checklist/step-settings-part.ts
  - id: openwiki-source-c040d2514b2fad47703ab51f
    resource: repo://src/components/checklist/StepList.tsx
  - id: openwiki-source-0e76e64b6b4eeaf19ef49cd4
    resource: repo://src/components/checklist/StepPageRedirect.tsx
  - id: openwiki-source-5ebad2f2a73ed075ce6ed050
    resource: repo://src/components/checklist/Totals.tsx
  - id: openwiki-source-e7e05ebf93811151a36fb849
    resource: repo://src/components/checklists/team/team-real.ts
  - id: openwiki-source-48e9c1d666a3c64d200f23cd
    resource: repo://src/components/checklists/team/team-ui.ts
  - id: openwiki-source-6ffacac7797a8c9d8baac863
    resource: repo://src/components/checklists/team/Team.tsx
  - id: openwiki-source-89adbedeb13374903e7f2cfe
    resource: repo://src/components/site/use-page-slots.tsx
  - id: openwiki-source-7c15ae8d86f1d3a4af1d4666
    resource: repo://src/lib/checklists/cache.ts
  - id: openwiki-source-ca10bee9313bd6a52b23b00a
    resource: repo://src/lib/checklists/compact.ts
  - id: openwiki-source-b302606a8cc84af7a30d22cd
    resource: repo://src/lib/checklists/details.ts
  - id: openwiki-source-a9d35f2b15b7ce3b8ca33963
    resource: repo://src/lib/checklists/mentions.ts
  - id: openwiki-source-0cb986b9dee2806b719ee720
    resource: repo://src/lib/checklists/page.ts
  - id: openwiki-source-73026502786207e17ff8413e
    resource: repo://src/lib/checklists/prerequisite-card.ts
  - id: openwiki-source-4f4970fc93c73037253294c0
    resource: repo://src/lib/checklists/progress/apart.ts
  - id: openwiki-source-c72e801621a7966af1951ce2
    resource: repo://src/lib/checklists/progress/character-list.ts
  - id: openwiki-source-20660e079137b61865db51df
    resource: repo://src/lib/checklists/progress/character.ts
  - id: openwiki-source-188016a448b9e86cc0f514fe
    resource: repo://src/lib/checklists/progress/shared-until.ts
  - id: openwiki-source-371e358f6a2c7ae51f93192b
    resource: repo://src/lib/checklists/published.ts
  - id: openwiki-source-64cb67184a332f58fce45aeb
    resource: repo://src/lib/checklists/queries.ts
  - id: openwiki-source-7a2e3264c126bbd868a1abd9
    resource: repo://src/lib/checklists/relations.ts
  - id: openwiki-source-6744ab0739caa2a85b3bb571
    resource: repo://src/lib/checklists/road.ts
  - id: openwiki-source-ce1838c8237df05b5a0e096e
    resource: repo://src/lib/checklists/stamp.ts
  - id: openwiki-source-992ddc3026bcb456bd713c77
    resource: repo://src/lib/checklists/step-name.ts
  - id: openwiki-source-4b33b77992f54d4a635629f5
    resource: repo://src/lib/checklists/step-response.ts
  - id: openwiki-source-491d3486b0a295d720cc6bc4
    resource: repo://src/lib/checklists/step-url.ts
  - id: openwiki-source-08cbe0247863351418b06e35
    resource: repo://src/lib/checklists/strings.ts
  - id: openwiki-source-42cc77444ebc3cfb278bb950
    resource: repo://src/lib/site/cache-size.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-c85d129e18c768b2d3178f2a
    resource: repo://src/lib/site/compact-value.ts
  - id: openwiki-source-01f990e0303471b855257171
    resource: repo://src/lib/site/data-cache.ts
  - id: openwiki-source-fb8279296835a1a58ec3f427
    resource: repo://src/lib/site/legacy.ts
  - id: openwiki-source-8728a958dd5a79ae9c3ca846
    resource: repo://src/styles/theme.css
  - id: openwiki-source-e563370eccb4ef7bba56d00d
    resource: repo://tests/e2e/checklist-tramos.spec.ts
  - id: openwiki-source-e658a4e440d3afffbd1102c8
    resource: repo://tests/e2e/checklist.spec.ts
  - id: openwiki-source-1382709055f587d276bd6a96
    resource: repo://tests/integration/checklist-page-queries.test.ts
  - id: openwiki-source-32d243fc1b3c75f6d8fa3f97
    resource: repo://tests/unit/checklist-compact.test.ts
  - id: openwiki-source-047e09f9b2ecbf06e4bdfa8e
    resource: repo://tests/unit/checklist-components.test.tsx
  - id: openwiki-source-3334082eaeaee281cc62905a
    resource: repo://tests/unit/checklist-page.test.ts
  - id: openwiki-source-5725e0d36321b0c5eee90e65
    resource: repo://tests/unit/checklist-prerequisite-card.test.ts
  - id: openwiki-source-61555a7ba595ee970c5606d9
    resource: repo://tests/unit/checklist-road-ui.test.tsx
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Checklist page

A checklist (see [Checklist data and import](checklist-data.md)) renders at `/<slug>`, the route it shares with quest guides, achievement pages and Dofus guides. This page covers a steps checklist; a souls checklist renders `SoulsView` (see [Souls checklist](souls-checklist.md)). The `/checklists` index has its own page (see [Checklists index](checklists-index.md)).

## Route

`SlugContent` (`src/app/(frontend)/[slug]/slug-page.tsx`, shared by the public `/<slug>` page and the preview, see [Request pipeline](../architecture/request-pipeline.md)) tries a quest guide, an achievement page, a Dofus guide and a standalone page first, then the source's checklist loader. With no checklist the public page answers a 308 to a changed slug's new address or 404 (`redirectOrNotFound`), and the preview answers 404. Otherwise `checklistRoute` (`src/lib/checklists/page.ts`) decides through `legacyRoute` (`src/lib/site/legacy.ts`), the rule standalone pages share:

| Case | Result |
|---|---|
| Preview, or `state` is `published` | Render `SoulsView` for a souls checklist, `ChecklistView` otherwise |
| `preparing` with a `legacyHref` on another origin | `redirect()` to the Squarespace checklist |
| `preparing` with no link, an invalid link, or a link to this same site (it would loop) | 404 |

`generateMetadata` uses the same rule: only a checklist that would render gets a title (`checklistPageStrings.title`, «Checklist del <name>», or the name as is when it already starts with «Checklist», such as the progression checklist; the plain name for a souls checklist such as «Almas del Ocre»), its description (or a default) and a canonical `/<slug>`.

## Loading and caching

`loadChecklist` (`src/lib/checklists/published.ts`, reached through `publishedSource` in `src/app/(frontend)/[slug]/slug-source.ts`) is wrapped in React `cache` and never reads the request. It calls `readPublishedChecklist`, a `cachedDoc` read (`src/lib/site/cached-read.ts`) that wraps `readChecklist` in `unstable_cache` with the checklist's own `docTag('checklists', slug)` and `dataTag('checklists')` (`src/lib/site/doc-tag.ts`) and the one-day `DATA_CACHE_REVALIDATE`. The poster progress endpoint of the index reuses the same cached read. The published read includes checklists «En preparación», because the route decides what to do with them. The preview route reads the latest draft for the panel user without any cache (`readChecklistPage(slug, { preview: { user } })` in `vista-previa/[slug]/preview-data.ts`).

Who gives each quest and where, and every objective's coordinates and subarea, live in their own cache entry: `loadChecklistDetails` calls `readPublishedDetails` (`published.ts`), another `cachedDoc` read of `readChecklistDetails` with the same two tags and `revalidate`. `checklistDetails` (`src/lib/checklists/details.ts`) packs them as short tuples keyed by DofusDB quest id, because a checklist has many quests; they are half the size of the checklist, and together the two would pass Next's 2 MB limit.

Before storing, `cachedDoc` passes every page read through `warnNearCacheLimit` (`src/lib/site/cache-size.ts`, shared with the other page reads), which measures the entry the way Next does (`cacheEntrySize`) and, from three quarters of Next's 2 MB limit (`CACHE_ENTRY_WARN_AT`), logs a warning with the slug and size and sends it to Sentry as a `warning` message fingerprinted per read and slug (without an initialized SDK, locally and in CI, nothing is sent). Next only logs when it refuses an oversized entry and then keeps serving the old one, so the warning arrives before that happens.

`readChecklist` (`src/lib/checklists/queries.ts`) loads the checklist with its quests (name and level), the «Necesitarás» items, achievements, figures, bosses and images, its Dofus guide with the egg, and the slugs of the published quest guides and achievement pages it links. Linked guides and pages are always read as a visitor would, so an unpublished one never becomes a link. It also reads the stages of every quest a step stops in (including «Más paradas»), with the names of the NPCs, items and monsters their objectives mention (`readObjectiveNames`), so the page can print the objectives as text. `readQuestGraph` adds what the progress engine needs: each quest's objectives, start criteria and prerequisites, following prerequisites outside the checklist to the end of the chain. It reads only those quests by ID, one query per level of the chain, each quest once; it used to read the whole quests table (almost 2,000 rows) to follow the chain in memory. `readMentions` resolves the names quoted in the steps' text and in the prerequisite rows (below); for the achievements the prerequisites quote, it also reads the achievement's icon (Torre's corrected one first) into `achievementIcons`, keyed by the quoted name, from the first achievement with that name. When the checklist has `needsFromGuides` on, it also reads the needs of the quest guides behind its quests (`readGuideNeeds`), and `stepsWithGuideNeeds` merges them into each step's «Necesitarás» before the data is compacted (see [Step needs from quest guides](needs-from-guides.md)); with the switch off, the step's stored rows are still the whole list. A souls checklist skips all of this and reads its souls instead.

Both branches return through `compactChecklistData` (`src/lib/checklists/compact.ts`), which keeps the same shape but drops what the page never renders: every populated Media document is cut to its id, alt text, URL, size and the image sizes that have a file (what `mediaImageAsset` reads) and an empty Torre correction is removed, both through `compactValue` (`src/lib/site/compact-value.ts`), which other cached reads share; `importSnapshot` is left out; the quests of a «Necesitarás» row are kept only by id; and the quests a step stops in keep only the kind and text of their objectives. The achievement icons of the prerequisites are cut like any other Media. Next does not store an `unstable_cache` entry over 2 MB and keeps serving the old one, and with whole Media documents repeated on every item, boss, banner and NPC the progression checklist reached 2.9 MB. `tests/unit/checklist-compact.test.ts` builds a 300-step checklist and fails when the compacted data passes 1.5 MB (three quarters of the limit) or when the page renders differently from the full data.

A checklist's own save expires its `docTag` when only its own fields changed, and `data:checklists` for any other published change; a shared change of a quest guide, achievement page or Dofus guide expires `data:checklists` too, and changing or deleting a media file expires every checklist (see [Cache revalidation on publish](../architecture/cache-revalidation.md)). The `checklists` collection tag now marks only the shared lists (the index, the menu and search). Quests and subareas change only through `pnpm data:refresh`, outside the request that renders the page, so they show within the one-day `DATA_CACHE_REVALIDATE` or at the next deploy, and the script warns on exit that stored pages keep the old data.

Game records go through `shown` (`src/lib/checklists/relations.ts`): Torre's correction wins and a record he hid is left out; a hidden item drops out of «Necesitarás» (see [Torre corrections to DofusDB data](../data/torre-corrections.md)). A step figure shows Torre's uploaded image before the NPC's render, and its `name` before the NPC's name or the image's alt text.

## The page

`checklistView` turns the data into what `ChecklistView` (`src/app/(frontend)/[slug]/ChecklistView.tsx`) renders, with the details beside it (`SlugContent` passes `source.checklistDetails(slug)`). Everything is rendered on the server, but the page carries only the step list and the first step: with every step the long checklists weighed more than 10 MB (SA-55). The other steps and the Objetos tab come as HTML fragments when the island opens them, and without JavaScript each is a page of its own (see [Steps and Objetos on demand](#steps-and-objetos-on-demand)). One part after another:

- the breadcrumb and `ChecklistHeader`, with the «Actualizado el» date under the description (`UpdatedDate`, from `contentDate(checklist).modified`) and the Dofus egg and its color (`eggStyle` passes the color as a CSS custom property). The color is the Dofus guide's, or, for a checklist without one (the rush), its card's `color`;
- the ambience particles behind the page (`Ambience`, with `checklistAmbience(checklist.ambience)`), rendered inside the page so they inherit the egg color; `theme` leaves the site's own (see [Styles and layout shell](../frontend/styles-and-shell.md));
- a window (`ck-win`) with the progress strip and three tabs. After the strip's «Siguiente» button sits an empty `span.ck-encima[data-overlay-checklist="<slug>"]`, hidden while empty: the stored ISR page is the same for everyone, so only the account button's page slots (`usePageSlots` in `src/components/site/use-page-slots.tsx`, which look for the guide's slot, then the checklist's, the Ocre's and a Dofus guide's arrival) fill it, and only for Premium, with the «Encima del juego» button (see [Compact mode and game overlay](../frontend/compact-mode-and-overlay.md)). The tabs are «Diario» (the step list and the open step; on phones the step opens in a sheet), «Prerrequisitos» (when there are groups, notes or items) and «Objetos» (only when some row counts; the page carries an empty `TotalsPlaceholder` that the island fills). Each step in the list links `/<slug>/paso/<n>`; an inline script (`early-pick.ts`) turns a click that comes before the island into `#paso-N`, whose skeleton the CSS shows through `:target` until the island opens it, and after the skeleton's 12 seconds, when the island evidently could not load, the link goes to the step page again;
- the step sheet and progress dialogs, used by the island. In the sheet the close button sits over the top right of the step, so the step's scroll area starts 1.875rem lower and a long step title never runs under it (the title is not narrowed, since a short one beside the icon would break into one word per line).

The `<main>` carries `pageSection('dofus')`, so the header marks the Dofus section as current.

### One color

A checklist page uses no item hues (the theme hues that tint lists on guide, achievement and metalogros pages). The window (`.ck-win`) has a 1px `--color-line` border, `--radius-sm` (8px) and `--color-surface`. Step numbers (`.ck-row__n`) are `--color-accent`. Three parts keep the Dofus-tinted gradients of the old hub on purpose: the progress strip (`.ck-strip`), the tabs row (`.ck-tabsrow`) and the step banner. The header egg of a Dofus checklist stays dim (greyscale, darker in dark mode, faded in light mode, no glow) until the checklist is complete: the progress island writes `data-ck-state` on `.ck`, and only at `done` does the egg light up in its colors. Without JavaScript there is no state and the egg stays dim. The rush's road eggs (`.ck-egg--road`) follow their own rules.

### The Dofus road

Every checklist whose steps give Dofus gets a `road`: the steps whose `dofus` field names Dofus guides, in order, each with the Dofus's name, color, egg and, when the guide is published, its link. A draft guide reaches a visitor unpopulated, so it is left out. Only a checklist without a Dofus guide (the rush, which gives every Dofus) also gets `roadInHeader`; a checklist of a single Dofus (the Silvestre's twelve, the Nebuloso's Dofus de los vigilantes) keeps its one egg in the header and shows its steps' Dofus only in the strip (`DESIGN.md`, Dofus checklist).

- `ChecklistHeader` renders the road only when `roadInHeader` is set: one egg and one «Siguiente Dofus: …, en el paso N.» line per road stop, all hidden but the first, plus a «Camino terminado» line. Otherwise it renders the checklist's own egg.
- `RoadRow` renders «Dofus del camino» at the end of the progress strip for any checklist with a road: every road stop as a link to its step, with its eggs.

`startRoad` (`src/components/checklist/road-ui.ts`), started by the progress island, paints both from the saved progress: it marks done and next stops in the strip and, when the header carries the road (`data-road-hero`, the rush only), shows there the first Dofus whose step is not done (`roadState` in `src/lib/checklists/road.ts`), or the last one lit once all are done. When a tick completes the header's Dofus, its egg lights and flashes and the next one enters after 900 ms; with reduced motion the change is immediate. On a single-Dofus checklist the strip lights the same way and the header does not change. A checklist whose steps give no Dofus has no road and `startRoad` returns null.

### Sections of the step list

A step with a `section` title opens a section of the «Diario» list («Nivel 1 a 20 · Incarnam»), which lasts until the next step with a title (see [Checklist data](checklist-data.md)). `sectionOf` trims the title and intro and ignores a section without a title; `stepSections` groups the steps in order, and steps before the first section (or all of them, in a checklist without sections) go in one group without a title. `StepRows` renders each titled group as a `<section class="ck-tramo">` with an `<h3>`, its optional intro and its own `<ol>` labelled by the heading; an untitled group is the usual `ck-rows` list. Step numbers run through the whole checklist, not per section.

In the list, each step row (`StepRow`) shows the step's label and zone and, under them on one line of text (`ClosesLine`), where it closes and what it closes: «Se cierra en el 94 · cierra el 82», or «cierra 72, 73, 85 y 86» for several steps (`closesAll`). These used to be one pill each, and four pills outweighed the step's name.

Only typography separates sections, with no bars or chips. A step's search text includes the title of the section it falls in, so searching a section's title finds its steps; a section whose steps the filter or the search all hide is hidden with its title (`.ck-tramo:not(:has(.ck-row:not([hidden])))`).

### A step

Each step (`StepDetail`) shows:

- a banner header with the step number, its zone, the figure and the step icon, and its label (`stepName` in `src/lib/checklists/step-name.ts`, the same name the panel and the dashboard show: Torre's `title`, else the achievement the text quotes, in straight quotes as in the ported checklists or in «» as in the progression checklist, else its first sentence). The step's search text adds the title before its text (`stepText`);
- Torre's text as segments, with the red «detente aquí», the green «aquí se resuelve» and the callouts. Every name quoted in any segment («…» or "…") that is a quest or an achievement, by its game name or Torre's corrected one, is a mention (`src/lib/checklists/mentions.ts`): `readMentions` finds the quests and achievements with that name, skipping what Torre hid, and for each kind the slug of its published guide or achievement page, or none when there is no page or several with that name have different ones. `mentionParts` cuts the text, and `Mention` (`ChecklistParts.tsx`) renders the quest or achievement icon glued to the opening quote, the name linked when it has a page, and the type for screen readers unless the text already says it right before («Logro «…»», «la misión «…»»). A quoted name the read did not resolve to a page (no quest or achievement with that name, or one without a published guide) falls back to the published page with that exact title (`titlePage`, through the page's `titles`, never the checklist itself; see [Published-title links](../frontend/title-links.md)); when that page is neither a quest guide nor an achievement page (a Dofus guide, another checklist) the mention is kind `page` and renders only the linked name, without an icon. A segment that links a quest guide (`guide`, for a Torre quest that is not in DofusDB) skips the mention search: `guideParts` in the same file turns its text into one quest mention linking the guide, without the leading «Misión:» and the final period. `readChecklist` reads those guides' slugs separately (`readSegmentGuides`) as a visitor, also in the preview, and `withSegmentGuides` replaces each segment's link with the slug only when a visitor can see the guide, so an unpublished guide leaves the text unlinked. The achievements a step lists still link their quoted names;
- tags that link related steps: «se cierra en el N» (the step that closes this one), «cierra el N», «avanza el N» and «se retoma en el N»;
- its quests, each with who gives it and where (`questPlaces` in `src/lib/checklists/places.ts`, from the details), each linked to its published guide, which opens in a new tab so the checklist stays on its step. A generic row shows its label and how many quests satisfy it (`anyOf`). Each quest row is a grid with fixed columns (mark, name, level, the guide link and the checkbox); a quest without a checkbox («Solo tomarla») keeps the checkbox column, so levels and links line up down the list. Torre's note for a quest goes on its own line under the kind (`ck-q__note`) instead of being appended to it;
- for every quest a step stops in, the route (`Route`): the quest's objectives as text, with their coordinate chips and subareas (an objective on the same map as the previous one does not repeat its coordinates, nor its subarea name), with Torre's line placed before the objective where it stops. `routeLines` follows the old checklist: without a green segment each stop is where to stop (red); with one, the red is where the quest resumes and the line is the green text (or `resumeLine`), except when another step closes this one and the green leaves no stop of its own. A stop after a green segment and a `later` stop stay red. Child quests of the same step that start inside the quest show at the objective where they start;
- the note, the «Necesitarás» rows grouped by category and sub-group (with their alternatives, «Pandaburg o Pandapils»), and the bosses. A row for a Dofus that this step or an earlier one of the road gives (`givenDofus`, the steps whose `dofus` field names its guide) carries `givenIn` and reads «Lo consigues en el paso N».

The step does not list its achievements.

### Prerrequisitos and Objetos

«Prerrequisitos» shows Torre's intro, his notes (start the Dofus Ocre early, the alignment order) and his groups, plus the items the prerequisites ask for with the prerequisite that spends each one.

The notes go together in one panel titled «Antes de empezar» (`ck-notes`, a `section` labelled by its heading), each a `role="note"` block with its title as an `h4` and its text. Without notes there is no panel.

Each group heading carries a count slot (`data-ck-pg-n`) that the progress island fills with the ticked rows of that group («3/11»). Each row is a card, as on the old site (`PrerequisiteCard`). `prerequisiteParts` (`src/lib/checklists/prerequisite-card.ts`) splits Torre's text without changing what it says:

- a final parenthesis becomes the detail, and «no obligatorio», «opcional», «Opcional pero útil» and the like at its start mark the row optional, keeping what follows;
- a trailing «nivel N» becomes «Nivel N» at the front of the detail («Nivel 100 · Para ser autosuficiente»);
- what comes before «: » becomes the zone, unless it quotes something or says «misión N».

`prerequisiteLook` picks the icon and the link from the names the row quotes, resolved by `readMentions`: a row that mentions quests («misión 1: …», even of an achievement) shows the quest mark; a row quoting an achievement shows that achievement's game icon (the trophy when it has none); a row quoting only a quest shows the quest mark; otherwise up to four job icons in the order the text names them (`JOB_ICONS`, from the old checklist's job images) or a spell icon (`SPELL_ICONS`: «captura de almas», «llamilla», «zanahowia sabwosa»), and the quest mark when it recognises nothing. The link is the published achievement page of a quoted name, else its quest guide, else the published page whose title is one of the quoted names (`titlePage`), and shows as «Guía ↗» in a new tab.

The card's checkbox is invisible and covers the whole card, so a click anywhere ticks it, with Torre's full text as its accessible name; the label with the icon, zone, title and detail is hidden from assistive tech. «Opcional» and the ✓ sit at the top right, and the guide link sits above the checkbox.

«Objetos» (`totalRows`) sums what the prerequisites (as step 0) and every step ask for, one row per item, or per text when the row is not an item, keyed like its tick. Rows with `countsInTotal` off are left out, and a row merged from a guide that counts only part of its quantity (`countedQuantity`) adds only that part. A row marked reusable in any step takes the largest quantity of each option instead of the sum. Each row remembers the steps that ask for it and sits in the group of the first one. The server renders it in three groups: «Tus próximos pasos» (without progress, what the prerequisites and the first five steps that ask for something need), «Más adelante» and «Ya utilizados» (empty on the server). The island moves each row to its group from the saved progress and filters by category. A search field («Buscar objeto») above the categories filters rows by name: each row carries `data-search`, the names of all its options folded without accents or case, and the island keeps the rows that contain every typed word (see [Checklist progress](progress.md)).

### What the island receives

The view hands the island only structure, never text (`ChecklistIslandData`):

- the checklist id, slug and version;
- each step's stepId, old number and quests, where a quest carries the objective where the step leaves it open and whether a later step finishes it (`openStops` in `src/lib/checklists/open-stops.ts`);
- the steps each one closes (its resolve segments and its `closes`), the optional quests each step finishes, the generic rows with every quest that satisfies them, and the quests that finish on their own (`completedBy`);
- the prerequisite keys and the composite keys of rows with alternatives or a sub-group, which the migration needs;
- the `legacy` migration data, the progress weights, each quest's objective count, prerequisites and parent quests;
- the Objetos items, each with the steps that count it, its prerequisites, the steps that list it apart and, for a road Dofus, the steps that give it; once one of those is done the progress UI shows the Dofus obtained and locks its box (`given` in `progress-ui.ts`);
- the names and old ids of every checklist.

A generic row's progress key is the DofusDB id of its first quest, negated (`questRowKey`), so ticking it never marks one specific class quest as done.

## Steps and Objetos on demand

`GET /api/pasos/<slug>/<stepId>` (`src/app/(frontend)/api/pasos/[slug]/[stepId]/route.tsx`) renders one step with the same `StepDetail` through `renderToStaticMarkup`, and `GET /api/objetos/<slug>` the Objetos tab. They read through `loadChecklistStep` and `loadChecklistView` (`checklist-step.ts`), the published checklist for a visitor and, with `?vista-previa=1` and a panel session, the latest draft. `checklistFragmentResponse` (`src/lib/checklists/step-response.ts`) answers `text/html` with `X-Robots-Tag: noindex` and `public, max-age=300, s-maxage=86400, stale-while-revalidate=3600`, so the CDN keeps a fragment a day and the purge on publish empties it with the pages; a 404 or anything the preview asked for is `private, no-store`, even without a session, so whoever later enters the panel never gets the published copy at the draft's address.

The island asks by stepId, which does not change when the list is reordered, and adds `stamp`, `contentStamp` (`src/lib/checklists/stamp.ts`): a hash of the deployed commit, the steps and the details the page rendered. A copy of another version therefore has another address, and neither the CDN nor the browser can hand out a step from an older version. The URLs live in the dependency-free `src/lib/checklists/step-url.ts`, which the island imports.

Without JavaScript, `/<slug>/paso/<n>` and `/<slug>/objetos` render the same parts as pages of their own: `force-dynamic` (hundreds of short pages would each leave a stored ISR entry; the read itself is cached), `noindex, follow` with the canonical on the checklist, a breadcrumb through the step, and 404 for a step that does not exist (a renamed checklist redirects to its new slug). With JavaScript, `StepPageRedirect` replaces the page with `/<slug>#paso-<n>` (or the Objetos tab) once it has downloaded `checklist-ui.ts`, so the island opens it there; if that download fails, the visitor reads the step where they are.

## The island

`ChecklistIsland` (`src/components/checklist/ChecklistIsland.tsx`) is a client component that renders nothing. Its only work is to load `checklist-ui.ts` with `import()` and call `startChecklist`, which syncs with the server HTML, `<dialog>`, `matchMedia` and the fragment routes and returns its cleanup. It turns the tab links into ARIA tabs, keeps one step open (the one in `#paso-N`, or the first on wide screens), filters steps by search text, and moves between steps. Text typed into the search before the island arrived, or restored by the browser on back navigation, fired no `input` event, so `startChecklist` filters once at start when the field already holds text. The search field carries the long placeholder («Buscar paso por número o texto») and a short one in `data-short` («Buscar paso»); `fitPlaceholder` measures the long text with the field's font on every width change through a `ResizeObserver` and falls back to the short one when it does not fit, keeping the long text in `data-long` so a restarted island on a narrow field still knows it (UX-17).

A step the page did not bring is loaded the first time it is needed by `createStepLoader` (`src/components/checklist/step-loader.ts`) and stays in its place in the pane; Objetos is loaded once, when its tab opens, by `totals-loader.ts`. Both go through `fetchFragment` (`fragment.ts`), which gives up after 15 seconds. While a step loads its list row carries `data-ck-load="loading"`, and `error` when it fails. A 404 means the checklist changed with the page open (`StaleFragment`): asking again would not help, so the island reloads the page, whose address already holds `#paso-N`. Another island (the «Encima del juego» window) can ask for a step without opening it through an event that carries its number. The coordinate chips inside a loaded step are copied by the guides' `PageEnhancements` island. The effect restarts only for another checklist or a new version, so a live preview refresh that brings the same data does not reset it. Its strings live in `island-strings.ts`, so it never pulls in the panel strings.

The `/<slug>` route ships this island to quest guides, achievement pages and Dofus guides too, which sit close to their 155 KB JavaScript budget. So the island itself holds only the `import()` of `checklist-ui.ts`, and `checklist-ui.ts` in turn loads the progress UI (`progress-ui.ts`, with its strings in `progress-strings.ts`; the texts only the server renders live in `page-strings.ts`, which no island module imports) with `import()`; both run only on a checklist page. See [Checklist progress engine](progress.md). Lighthouse CI gives checklist pages 180 KB of JavaScript instead of 155 KB (see [Performance budgets](../testing/performance-budgets.md)).

### Whose progress

With a member session the progress UI also starts `character-ui.ts` («Progreso de [personaje]», PREM-1). The same module paints the picker next to «Tus Dofus» on the planner, which passes its own `host`. It reads the account's characters from the `ta-web:character` key that the sync start writes, and paints a picker in the checklist header only when there are two or more; its list follows the same order as the account menu (`src/lib/checklists/progress/character-list.ts`): from five characters it carries a search field that matches every typed word against the name, the class (taken from the head picture's file name) and the server, and puts the three most recently used first; names sort with numbers in order («Kiwi 2» before «Kiwi 10»), and from 17 characters spread over several servers each server folds into one row (`foldsByServer`). `ta-web:recent-characters`, cleared on sign-out, now keeps up to eight IDs (`RECENT_KEPT`), because the guide's «Últimos con los que jugaste» and the account room read it too; without an account, or with one character, the header stays as the ISR page served it and the picker itself (`character-chip.ts`) is never downloaded. Its slot (`.ck-who`) is reserved at once with its height (`character-ui.css`), so nothing jumps when it arrives and the group button already has a place. The picker does not switch characters itself: it sends `PICK_CHARACTER_EVENT` to the header's account menu, which runs the switch, and repaints when `ta-web:character` changes through a `storage` event. When the active character is read-only (a free account keeps progress only on its first character), a tick is refused, repainted as it was, and a toast offers «Cambiar a …» the writable character; progress the island deduces is painted but not saved for that character. See [Characters and the active character](../members/characters.md).

### Each checklist on its own without Premium

Since this release, what is ticked in one checklist shows in the others only with Premium. The engine still works on a progress with one entry per quest; `progress-ui.ts` gives it the checklist's view instead (`apartView` in `src/lib/checklists/progress/apart.ts`) and wraps every change in `apart`, which writes what the checklist changed under keys of the form `<checklist ID>:<quest>`, so the same quest can be done in one checklist and not in another. A quest entry with no checklist (from a guide or an import) belongs to every checklist. `sharedUntil` (`shared-until.ts`) says until when the reader shared: `Infinity` while `<html>` carries `data-premium`, otherwise the later of `SHARED_FOR_ALL_UNTIL` (30 December 2026, 22:00 UTC, the day of v1.40.0, the release that ships the change) and the sharing date `/api/me` last gave, which `applyPremium` keeps under `SHARED_UNTIL_KEY`. Everything ticked before that date stays done in every checklist; leaving Premium removes nothing. Unticking a shared quest in one checklist leaves a removal mark under that checklist's key, which only it reads; `staysOff` decides whether the mark still hides the shared entry (a mark from before the last Premium no longer counts) and `offAt` dates it so it holds whatever the device's clock says. A `MutationObserver` on `data-premium` repaints the checklist when `/api/me` answers after the page was painted. The reset, the backup restore and the legacy migration go through the same view. `tests/unit/shared-until.test.ts` checks the date against `CHANGELOG.md`: the cut-off must fall after the start of the day of v1.40.0, the release that ships the change.

«Deshacer» after ticking a quest is downloaded on demand (`undoPart`, through `onDemand`): it is prepared when the toast that offers it appears, and a failed download shows «No se pudo deshacer…».

### The team map on /checklists

The `/checklists` index has a team map (`src/components/checklists/team/`). `Team.tsx` renders on the server an example team of four figures on the world map picture, each at the step `stepPlace` gives for its part of the Silvestre route (`checklist-silvestre`), with a list beside it; `map-spot.ts` places each figure without covering another. `team-ui.ts` switches between the map and list views, starts the figures moving when the section enters the screen and, only for Premium, loads `team-real.ts` with `import()`. That module shows up to eight of the account's characters (`shownTeam`: the active one, its server mates when that server plays as a team, the recently used, then the rest), asks `GET /api/equipo/checklists` where each one is in every started checklist, picks the checklist last ticked or else the one most characters are on (`teamChecklist`), and paints their figures, list rows and heads in the index windows. See [Checklists index](checklists-index.md) and [Team progress](../members/team-progress.md).

### The group

With a member session, `checklist-ui.ts` also loads `group-ui.ts` with `import()` (PREM-7). It treats the account as signed in when `ta-web:character` holds the account's characters, checks again whenever the characters change (`onCharacterChange`: a `storage` event for that key, the same tab's change event, or a page restored from the back-forward cache), and destroys the group UI when the key goes away, so a visitor without an account downloads none of it. The group UI joins the step filter: a step shows only when the search, the progress filter and the group's own filter all match, and the empty-list message comes from the progress filter first and the group second. `group-mount.ts` places the group button inside «Progreso de» (`.ck-who`) when the character picker painted it, or in its own `.gr-who` box in the header otherwise, and watches the header so the button returns to its place when the picker appears or goes. See [Checklist groups](../members/checklist-groups.md).

### Reader settings

A button next to «⋯» in the tab bar (`data-ck-settings`) opens «Ajustes de la checklist». The settings are the same for every checklist and live only in the browser, under one `localStorage` key (`CHECKLIST_SETTINGS_KEY`, `src/components/checklist/settings.ts`), without an account; sign-out removes them with the rest of the account's traces. A saved value the code does not recognise falls back to its default, a value the browser refused to store holds while the page stays open, and `onSettingsChange` also reports changes made in another tab. The panel itself (`settings-panel.ts`) is downloaded with `import()` the first time the button is pressed: a card at the side on wide screens, so each change shows at once, and a modal sheet on phones. «Restablecer» resets only the panel's own settings.

- **Al usarla.** «Al abrirla, ir a» the first pending step (default) or step 1; «Al completar un paso» opens the next pending one (default) or stays.
- **Lista de pasos.** «Pasos hechos» shown or hidden, the same as the «Todos» and «Pendientes» filters, which are remembered; «Cada paso» full (zone and what it closes) or compact (number and name).
- **Dentro del paso.** Owned «Necesitarás» items, done quests (full or folded to name and ✓), optional quests, and the Ocre souls (without them, their bosses show under «Jefes»). The server renders the whole step with these parts marked; `step-settings.ts` only hides and shows them, with a fade and the rest moving into place unless reduced motion is on. It is downloaded only when one of these four settings differs from its default (`stepSettingsWanted` in `step-settings-part.ts`), because checklists sit close to their JavaScript budget.
- **Lectura.** «Tamaño de letra» in three sizes.

The Ocre's «Ocultar las que tengo» is stored with the same settings but chosen in its own list (see [Souls checklist](souls-checklist.md)).

So a returning reader does not see step 1 and then their own step a moment later, `ChecklistView` inlines `earlySettingsScript` (`early-settings.ts`), which runs before any module: it sets `data-ck-list` and `data-ck-size` on `<html>` and, when the checklist opens at the next step, the first step is done and the address names no step, `data-ck-opens-next`, so the CSS shows the step skeleton until the island opens the right step. On a phone the island does not open the sheet by itself; it scrolls the list to that step.

## Tests

- `tests/unit/checklist-page.test.ts`, `tests/unit/checklist-helpers.test.ts`, `tests/unit/checklist-quest-graph.test.ts` and `tests/unit/checklist-open-stops.test.ts`: the view model, `checklistRoute`, the quest graph and the open stops.
- `tests/unit/checklist-details.test.ts`, `checklist-details-query.test.ts` and `checklist-places.test.tsx`: the details payload, its query and how a step renders givers, coordinates and subareas.
- `tests/unit/checklist-steps-on-demand.test.tsx`, `checklist-totals-on-demand.test.tsx`, `checklist-step-url.test.ts`, `checklist-stamp.test.ts` and `checklist-step-redirect.test.tsx`, with `tests/e2e/checklist-paso.spec.ts`: steps and Objetos loaded on demand, their URLs and stamp, and the step pages with and without JavaScript.
- `tests/unit/checklist-components.test.tsx` and `checklist-island.test.tsx`: the parts and the island, including the prerequisite cards, «Antes de empezar» and the Objetos search field.
- `tests/unit/checklist-prerequisite-card.test.ts`: how a prerequisite's text splits into zone, title, detail and optional, and which icon and link it gets.
- `tests/integration/checklist-page-queries.test.ts`: the queries with real access rules.
- `tests/unit/checklist-search-placeholder.test.ts` and the last test of `tests/e2e/checklist.spec.ts`: the search placeholder switches to «Buscar paso» at phone width and fits the field at both widths.
- `tests/unit/checklist-settings.test.tsx`, `checklist-step-settings.test.tsx` and `checklist-step-settings-load.test.tsx`, with `tests/e2e/checklist-ajustes.spec.ts`: the reader settings, the in-step settings and when their code is downloaded.
- `tests/unit/checklist-apart.test.ts`, `shared-until.test.ts` and `progress-sync-when-apart.test.ts`: each checklist's own view without Premium and the sharing date.
- `tests/unit/checklists-team.test.tsx` and `team-island.test.tsx`: the team map, its example and the real team.
- `tests/e2e/checklist-tramos.spec.ts`: sections with their titles and steps numbered across the checklist, the filter and search hiding a section left without steps, the step title clear of the sheet's close button at phone width, and a checklist without sections keeping its plain list.
- `tests/e2e/checklist.spec.ts`, `checklist-silvestre.spec.ts` and `checklist-hielos.spec.ts`: the seeded Nebuloso, Silvestre and Hielos pages, with axe; `checklist.spec.ts` also clicks a prerequisite card and checks its group count, and filters Objetos by name; `scripts/seed-e2e.ts` seeds them from `tests/e2e/seed/checklists.ts`.
