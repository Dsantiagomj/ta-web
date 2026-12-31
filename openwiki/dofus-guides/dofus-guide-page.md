---
type: feature
title: Dofus guide page
description: The public page of a published Dofus guide at /<slug> since the 2026-12-29 redesign - the walk from the arrival down a path of quest stops to the egg over the Dofus place - with its route, loading, view model, components, Premium per-character progress and the view-transition travel between the gallery, the guide and its quests.
tags: [dofus-guides, page, route, cache, view-model, premium, view-transitions]
sources:
  - id: openwiki-source-a139cba41ecfce162ffa7efc
    resource: repo://src/app/(frontend)/%5Bslug%5D/DofusGuideView.tsx
  - id: openwiki-source-c7403ffa805d074d48baea6e
    resource: repo://src/app/(frontend)/%5Bslug%5D/seo-data.ts
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-85e62579e26be062b8a8ac5b
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/preview-data.ts
  - id: openwiki-source-dd73b7c2c627571d933194c2
    resource: repo://src/components/dofus/dofus-guide.pcss
  - id: openwiki-source-57eb92bce65769053b991b68
    resource: repo://src/components/dofus/DofusArrival.tsx
  - id: openwiki-source-f08c09267e3c2d9a8a447ef0
    resource: repo://src/components/dofus/DofusEnd.tsx
  - id: openwiki-source-2ce25ab2ef03efdd83cbef76
    resource: repo://src/components/dofus/DofusGuidePage.tsx
  - id: openwiki-source-1a0234c9a87efdf0a0471359
    resource: repo://src/components/dofus/DofusNeeds.tsx
  - id: openwiki-source-320a8bebc797d5eb0aa67c22
    resource: repo://src/components/dofus/DofusPath.tsx
  - id: openwiki-source-1131345d6c55b56e3b1fe978
    resource: repo://src/components/dofus/DofusQuests.tsx
  - id: openwiki-source-36c4b5dc5fb748f3099cac05
    resource: repo://src/components/dofus/egg-fill.ts
  - id: openwiki-source-a0a4cb380bc1c8caaf74f947
    resource: repo://src/components/dofus/path-island.ts
  - id: openwiki-source-1431f528d631ac4c6c6d1b80
    resource: repo://src/components/dofus/path-progress.ts
  - id: openwiki-source-4ea0d234a5936fe29d4a65c7
    resource: repo://src/components/dofus/path-start.ts
  - id: openwiki-source-c43072c081e20707f919631b
    resource: repo://src/components/dofus/quest-way.ts
  - id: openwiki-source-3f2f075dece8983d842b5d13
    resource: repo://src/components/dofus/QuestWay.tsx
  - id: openwiki-source-6081692e2bc7b1eab3f21a54
    resource: repo://src/components/dofus/way-record.ts
  - id: openwiki-source-0a767b960002622057d3948f
    resource: repo://src/components/game/team-progress.ts
  - id: openwiki-source-6c5141b803eb1f150eb8e36d
    resource: repo://src/lib/achievements/page.ts
  - id: openwiki-source-e73131df56ebe53f18c77bc5
    resource: repo://src/lib/achievements/queries.ts
  - id: openwiki-source-2a4f8db33f6922e975c90112
    resource: repo://src/lib/dofus-guides/cards.ts
  - id: openwiki-source-af2465572edd8138ad48c4b8
    resource: repo://src/lib/dofus-guides/page.ts
  - id: openwiki-source-d06566c773d4472fede95cd8
    resource: repo://src/lib/dofus-guides/path-view.ts
  - id: openwiki-source-e18039c22e80b6762eaaedaf
    resource: repo://src/lib/dofus-guides/published.ts
  - id: openwiki-source-103e36851b256d561f7bbe2b
    resource: repo://src/lib/dofus-guides/queries.ts
  - id: openwiki-source-bf0e8dbcc2f76499124252fe
    resource: repo://src/lib/dofus-guides/way-script.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-ce29dd4e64286822b1a3eb97
    resource: repo://src/lib/site/linked-pages.ts
  - id: openwiki-source-4ce53faeba840c49a0c7717e
    resource: repo://src/lib/site/read-access.ts
  - id: openwiki-source-f03c1a7afbbc8b1ed1ad719c
    resource: repo://src/lib/site/shared-read.ts
  - id: openwiki-source-0541138ab33ba7b069dd2d9c
    resource: repo://tests/e2e/guias-dofus.spec.ts
  - id: openwiki-source-dfcb2081da061b860bb5cf7e
    resource: repo://tests/unit/dofus-guide-page.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Dofus guide page

A published Dofus guide (see [Dofus guide data model](dofus-guide-data.md)) renders at `/<slug>`, the same route as quest guides, achievement pages, standalone pages and checklists. Since the 2026-12-29 redesign it is the scene of the [gallery](dofus-guides-index.md) seen from inside: the Dofus and its place of the game stay still behind while the reader walks down a path of its quests to the egg. The page opens with the arrival (the name, what it takes, «Empezar», Torre's intro and «Antes de salir»), then one stop per achievement with its quests, and ends with the egg, its rewards and the row of every Dofus. A bar keeps the stops and the egg in reach. Everything is in the server HTML and reads whole without JavaScript; the island only measures and marks. The design lives in `docs/agents/design/achievements-dofus.md` (Guide page).

## Route

`SlugContent` (`src/app/(frontend)/[slug]/slug-page.tsx`), which the public `/<slug>` page and the preview share, tries, in order, a quest guide, an achievement page, a Dofus guide, a standalone page and a checklist; slugs never collide across them. `loadDofusGuide(slug)` runs only when neither of the first two exists; when it returns null the route tries the rest and finally answers a 308 to a changed slug's new address or 404 (see [Request pipeline](../architecture/request-pipeline.md)). `slugMetadata` uses the same order: for a Dofus guide the title and description come from `dofusPageStrings.seo` with the guide name, the canonical URL is `/<slug>`, Open Graph type is `article` with the site name from «Ajustes del sitio» and the page's own share card (`/<slug>/og`, the Dofus egg on the card), and a preview sets `robots: { index: false, follow: false }`. The route also renders the page's Article JSON-LD and passes the loaded guide to the view through `withSiteLinks` and `withTitleLinks` (excluding the guide's own path), together with the live slugs and the published titles (`loadTitleLinks`): Torre's links to his own site become relative where this site serves the path, and names of published pages in his text link to them (see [Title links](../frontend/title-links.md) and [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).

A guide in state `preparing` has no page: the query filters it out for visitors, so the route returns 404.

## Loading

`loadDofusGuide` (`src/lib/dofus-guides/published.ts`) is wrapped in React `cache`, so the page and its metadata share one read per request.

- **Visitors** read through `cachedDoc` (`src/lib/site/cached-read.ts`), the shared wrapper of `unstable_cache` for a document page: under the guide's own `docTag('dofus-guides', slug)` and the shared `dataTag('dofus-guides')` for a day (`DATA_CACHE_REVALIDATE`), with a warning in the logs before the entry nears Next's 2 MB limit; a miss goes through `sharedDocumentRead`, so simultaneous misses for the same guide share one read and only a few document reads run at once (see [Cache revalidation](../architecture/cache-revalidation.md#reading-once-under-load)); the loader never reads the request, so the ISR page is stored once and regenerated every hour or when the tag expires, reading the cache rather than Postgres (see [Request pipeline](../architecture/request-pipeline.md)).
- **Preview**: `/vista-previa/<slug>` reads the latest draft for the panel user without the cache, `preparing` guides included (`readDofus(slug, { preview: { user } })` and `hydrateDofus(stored, true)` in `vista-previa/[slug]/preview-data.ts`); without a session it answers 404.

`unstable_cache` stores JSON, so the loader's maps (achievement pages, quest guides, guide by quest, shared quests, quest givers, quest places, prerequisite guides, dungeon bosses and note items) travel as arrays of pairs (`storeMaps`) and become `Map`s again (`restoreMaps`, both in `src/lib/site/stored-maps.ts`); a cache entry saved before one of them existed gives an empty map. The loader adds `SITE_URL` for the breadcrumb's JSON-LD.

`readDofusGuide` (`src/lib/dofus-guides/queries.ts`) always runs with the viewer's permissions (`overrideAccess: false`), taking them from `readAccess` and `VISITOR` (`src/lib/site/read-access.ts`):

1. Return null for a reserved or malformed slug (`isGuideSlug`), before any query.
2. Find the guide by slug at depth 2, populating only the Dofus item's name and image and the Necesitarás items, and of every page a rich text links only what its link needs (`LINKED_PAGES` in `src/lib/site/linked-pages.ts`: slug, and state or legacy link where the collection has one), so a linked guide never comes whole with its body and screenshots. A visitor gets `draft: false` and `state: published` only; a preview reads drafts as the panel user.
3. In parallel, and always **as a visitor**, even in preview, so unpublished linked content never appears: the achievement pages and quest guides its parts link, the guides of every quest of those achievements and the shared quest sets (`readPartLinks`); the list of all Dofus (`readDofusList`, for the row of eggs at the end); the boss of each dungeon note in Necesitarás (`readDungeonBosses`, matching by name or boss; Dofus guides have no hand-picked dungeons); the first published checklist (in Torre's order) whose `dofusGuide` is this guide; the game items that the lines of Recompensas and the item notes of Necesitarás name (`readNoteItems` over `dofusRewardNames` and `dofusNeedNames`); and the quest guides that Prerrequisitos links (`prerequisiteGuides`), for who gives each quest, where and its level.
4. Load the NPCs that start the path's quests and the prerequisite quests, for their full-length render, and the scene of the subarea where each path quest starts (`readZoneScenes`), returned as `questPlaces` (see [Zone background](../frontend/zone-background.md)).

`readDofusList` returns every Dofus guide a visitor can read, sorted by `order` then `name`, with the Dofus item's image (the egg) and counts of achievements and quests (`countParts`). Its parts are populated with only what the counts need (`LINKED_PAGES` for linked pages, each achievement page's `quests`): at depth 2 they used to bring every linked guide and page whole with its media, about 5,700 media rows per call, and the Dofus menu reads the list on every page. The counts only include what a visitor can read: an achievement page counts when it has a published version, with its number of quest rows, and a loose quest counts when its guide has one. The index and the header menu use the same list (see [Dofus guides index and menu](dofus-guides-index.md)).

## View model

`dofusGuideView` (`src/lib/dofus-guides/page.ts`) is pure code that turns the loaded documents into what the components render.

- **Header facts**: the egg (`dofusEgg`: Torre's own egg or the Dofus item's image with his correction), the name, the color, «56 misiones en 12 logros» (`dofusWork`, the same line as the gallery, counted from what the page actually shows) and «Nivel 20» with the tag. `dofusMeta` («7 logros - 40 misiones - Nivel 180»), which leaves out a zero count or a missing level, is now only used by the planner cards (`cards.ts`).
- **Parts** (`partViews`), in Torre's order:
  - An achievement has its name, icon and quest cards. With `pageQuests` checked, the cards come from the achievement page's `questRows` and `questCards` (see [Achievement page](../achievements/achievement-page.md)). With it unchecked (`hasOwnQuests`), they are Torre's rows (`torreRowCard`): his text as the title, linked to the row's visible guide with its giver and level; a row that links several guides («La fatalidad - El destino - La rivalidad») splits its text on « - », « o » or « / » and links each piece to its guide, with the lowest level and no NPC, or links the whole text to the first guide when the pieces do not match. A row Torre left without a link takes the link of the published page whose title is its text, never the guide itself (`withTitleLinks`). An achievement page that is not `published` is shown as «En preparación»; its name links to Torre's old page when he gave a `link`, and otherwise has no link.
  - A metalogro («Grupo de logros») lists its achievements the same way.
  - Loose quests and a single quest are cards of their quest guides, titled with Torre's text when he wrote one and with his note. A guide the visitor cannot see leaves a row with Torre's text unlinked («Sin guía todavía»). A row that is a link and not a quest («Logro: Cazadores cazados») is a `kind: 'link'` card, linked only through `siteOrWebHref`, with no level; it does not count as a quest.
  - A note is Torre's rich text. A part whose achievement page or quest guide the visitor cannot see is not rendered.
- **Stops** (`pathStops` in `src/lib/dofus-guides/path-view.ts`): the parts become the path. One stop per achievement (`p1`, `p2`…), with the metalogro over its first achievement, «Logro 2 de 12» and its level range; one per group of loose quests Torre titled; and one for the step-by-step body when there is one. Each quest gets its id in the guide (`m1`, `m2`…) and the scene of the place where it starts (`questPlaces`); Torre's notes between parts go with the next stop. `barStops` gives the bar's dots, and `first` is where «Empezar» goes: the first quest's guide or, with no path, the page Torre links in his intro.
- **Prerrequisitos** (`prerequisiteLines`): Torre's rich text split into one `PrerequisiteLine` per list point (nested points included) or per paragraph; empty lines are dropped. A line whose only content is one link (ignoring spaces and the final period) to a page of this site or Torre's Squarespace site is `kind: 'quest'`: its text without his bold or the final period, its href and, from the linked quest guide, its giver and «Misión de Cania, nivel 120» (`prerequisiteFacts`); with «Logro:» before the link it is an achievement. Any other line is `kind: 'text'`, his sentence as he wrote it, links included; with the published titles known, such a sentence also links every title of a published page it names except the guide itself (`withSheetTitleLinks`).
- **Necesitarás** (`needsView`): groups with their rows. An item row takes the linked item's name and icon (with Torre's correction; a hidden item is dropped), or the typed name; a row with neither is dropped. In Recursos, Equipables and Consumibles a note that starts with a quantity becomes the items it names (see [Dofus guide data model](dofus-guide-data.md#necesitarás-groups)). Any other note splits a leading «3 x» (also «3 X» or «3 ×») off Torre's text into `quantity` (`noteQuantity`), so it renders as «3 ×» in bold with the rest as he wrote it. A dungeon note (every note of «Mazmorras», and one in «Combates» that says «mazmorra») gets the boss of the dungeon it names, or the generic dungeon icon when it names no single one; any other note of «Combates» is marked `combat`. A note without quantity links the published page titles it names. A group with no rows is dropped. The title is the guide's own or «Necesitarás», and the guide's `note` goes above the groups.
  - When every group has a group from the fixed list, groups with the same group are merged and sorted in the list's order, each with its Spanish name. Inside a group, each part keeps Torre's subtitle above its rows. A subtitle that only repeats the group name is hidden; one like «1 x Mazmorra» shows as «1 × Mazmorra:». A lone «Otros» group without subtitles shows without a title.
  - If any group has no fixed group, everything stays in its stored order.
- **Recompensas** (`rewardsView`): every line of Torre's text that names a game item becomes that item, with its icon and quantity, linked to the published page with its name when there is one, never the guide itself, and leaves the text; when every line was an item no text remains. An item Torre hid stays in the text, and with no matching item the text is shown as is.
- **Body** (`dofusBody`): the step-by-step body through the quest guide's `guideContent` (intro, steps and closing), without priority on its first screenshot. A step with no blocks and no coordinates is dropped.
- **Video**: the YouTube ID, the guide name and the poster from Media.
- **Checklist**: a link when the guide has a checklist name and somewhere to link: the published checklist of this Dofus on this site, or else the guide's Squarespace checklist URL. Every link Torre wrote on the guide (the checklist URL, the loose link rows) goes through `ownLink`, which applies `resolveSiteLink` when the live slugs are known: relative where this site serves the path, `null` (unlinked) when it leads nowhere. Links to other sites open in a new tab (`SiteOrWebLink`).
- **¿Cuál sigue?** (`eggRow`): every published Dofus of the list, each with its egg and «40 misiones, nivel 180», the current one marked and the next one in Torre's order lit (wrapping round to the first). It replaced the previous and next cards.
- **Breadcrumb**: «Guías de Dofus» (`/guias-dofus`) as the only parent; the guide itself goes only in the `BreadcrumbList` JSON-LD.

## Components

`DofusGuideView` (`src/app/(frontend)/[slug]/DofusGuideView.tsx`) renders `DofusGuidePage` (`src/components/dofus/DofusGuidePage.tsx`), passing the update date and the slug for «Planificar este Dofus» only while the planner is open (`plannerOpen`, members mode on), then `PageEnhancements` and, in preview only, `LivePreviewRefresh`. `DofusGuidePage` draws a `main.dguide` with `--egg` set to the Dofus color and, in `data-scenes`, the scenes of its quests for the island:

- `DofusBackdrop` (`DofusArrival.tsx`): the place of the Dofus (`PlaceImage` with `dofusPlace(slug)`, see [Dofus guide data model](dofus-guide-data.md#views-derived-from-a-guide)) and the egg in large. A Dofus without its place keeps a gradient of its color.
- `svg.dtrail`: the dotted line the island draws through the stops to the egg (`trail.ts`).
- `DofusArrival`: on one side the breadcrumb, the h1, the facts, the `.dwho` slot for Premium, «Empezar», the «Encima del juego» slot (see [Compact mode and game overlay](../frontend/compact-mode-and-overlay.md)), «Abrir su checklist» and «Planificar este Dofus» (`/planificador?dofus=<slug>`, see [Dofus planner](../members/dofus-planner.md)). On the other, Torre's cut-out with his intro and the «Actualizado el» date (`UpdatedDate`) in his bubble, the video (an `a[data-video-embed]` over the Media poster that `PageEnhancements` turns into the YouTube player in place) and `DofusBefore` («Antes de salir», `DofusNeeds.tsx`): Prerrequisitos (a quest line with its giver, the underlined link and its facts; a sentence as Torre wrote it) and Necesitarás, one `DofusNeedGroup` per group with the items first, each name a `CopyName` that copies it to search in the game, and the notes after them; a list of more than 14 rows is cut with «Ver todo lo que necesitas».
- `DofusPath` (`DofusPath.tsx`, rows in `DofusQuests.tsx`): one `Stop` per stop, its name linked (smaller past 24 characters), «Logro 2 de 12» and its levels, Torre's notes and the quests. A quest row is the giver full length (the quest book without one), Torre's title and its level, and the whole row opens its guide; a row with several guides links each piece instead, and each link carries its own focus outline. Every row has `data-q` with its DofusDB quest IDs (`questIds`, all of them for a row of alternatives) and `data-scene` with its place. The body renders in its own stop through the quest guide's `GuideSections` under «Paso a paso», then the outro.
- `DofusEnd`: «Tu Dofus …» with the egg, the Recompensas (item rows with icon, «N ×» and a linked name that does not copy, then the rest of his text) and «¿Cuál sigue?».
- `DofusBar`: «Necesitarás», the start, one numbered dot per stop (per quest when there is a single stop) and the egg, with the current one marked; at the bottom from 64rem, under the site header on phones once the path starts. «Necesitarás» opens the list in a `<dialog>`, copied from the page the first time.
- `DofusTravel`: the travel script (below).

From 64rem the page has the three columns of the gallery's scene: the name on the left, the egg in the middle and the path on the right, with the scene sticky; under 64rem it is one column, the scene is the header and each stop has the place of its first quest behind its name. Its styles (`dofus-guide.pcss` and `dofus-bar.pcss`) are inlined into the HTML as one `<style href="dofus-guide">` (`inlineCss`), because only this page and the `/sistema` catalog use them; the achievement page's stylesheet no longer carries Dofus rules.

### The island

`PageEnhancements` starts `startDofusPath` (`src/components/dofus/path-start.ts`) on a Dofus guide. On load it only records the path for the quests (`way-record.ts`, below); the island (`path-island.ts`) arrives with the reader's first gesture, since nothing on the first screen needs it. It draws the trail, swaps the scene behind for the place where the quest being read starts, marks the current stop in the bar, fills the needs dialog and the egg's caption. Without JavaScript the page reads the same, only the line is missing.

### Your characters on the path

The page stays the same ISR HTML for everyone; the markup keeps the places of the Premium parts with `html[data-premium]`, so nothing moves when they arrive, and for other readers `.dwho` and the stop counts stay hidden. For a Premium member, `premium-start.ts` loads `start-progress.ts`, which starts `startPathProgress` (`src/components/dofus/path-progress.ts`):

- **Who**: `teamParty` gives the character being played or the whole team, the same pick as the quest guides; with two or more characters «¿Con quién juegas?» (`openPlaySelect`) opens the selector, and everything follows the pick.
- **Data**: `teamProgress` (`src/components/game/team-progress.ts`) reads what each character has done in the quests of the rows' `data-q`: the active character from the browser's progress, the rest from `GET /api/equipo`; a mark writes through `POST /api/progress` (see [Team progress](../members/team-progress.md)).
- **What it adds**: a round check at the end of each quest that marks it for whoever is picked (with the whole team, only for who is missing); the heads of the characters on the first quest each one is missing; «3 de 7 hechas» or «Terminado» per stop; the walked part of the trail as a solid line; the finished dots in the bar with the reader's head over the current one; «Empezar» becoming «Seguir: <quest>» or «Repasar desde el principio».
- **The egg** fills with color from the bottom with the share of rows done by the party, over a grey copy (`egg-fill.ts`).

Some achievement rows ask for several quests together. `readDofusGuide` also returns `sharedQuests`, read by `readSharedQuests` (`src/lib/achievements/queries.ts`) over the quests of the guide's achievement pages and linked quest guides. An achievement part's rows that ask for the whole set carry `allQuests` and count as done only when every quest is; a row that links the only guide explaining such a set carries every quest of it. `partQuestRows`, which `readDofusQuestRows` uses for the gallery's share, counts each quest of a shared set as its own row once. A row of Torre's whose guide carries no quest of its own (for example «Misión de clase», which links the page listing every class quest) takes the quests of the achievement page's row with the same name (`rowNamed`, comparing names with `needKey`), both on the guide page (its `questIds` and `allQuests`) and in `partQuestRows`, so it can be marked and counted like the page's row. The rules live in [Checklist progress](../checklists/progress.md#quest-done-outside-a-checklist).

## Travel between the gallery, the guide and its quests

Between `/guias-dofus`, a guide, another guide and the quests of its path, the egg, its place and its name are the same pieces and travel from one page to the other in a cross-document view transition. `DofusTravel` renders the inline `travelScript` built on `tripScript` (`src/lib/dofus-guides/travel-script.ts`): it names the travelling pieces in a style sheet of its own only for the trip, because React hydrates them meanwhile, and the page waits for its first paint until they are there; timings are in `dofus-travel.pcss`. With reduced motion, or in a browser without view transitions, the page just changes.

When a quest opens from the path, it stays inside it. On load the guide writes its `DofusWay` (egg, place, scenes, stops, quests and the guides of its prerequisite quests) to `sessionStorage` (`way-record.ts` scraping the rendered page; type in `src/lib/dofus-guides/way.ts`). The quest guide renders `QuestWay` (`src/components/dofus/QuestWay.tsx`): empty slots for the bar and the breadcrumbs and the inline `wayScript`, which fills them before the first paint when the reader arrives from the path, reloads or goes back, and sets `html[data-dofus]`. `quest-way.ts` then turns the quest's ending into the next quest of the path or the egg, and `quest-way-progress.ts` marks the done dots for a Premium member. A quest reached from anywhere else renders as usual. See [Quest guide page](../frontend/guide-page.md).

## Tests

- `tests/unit/dofus-guide-page.test.ts`: `dofusGuideView` (facts, Necesitarás groups and title, achievement and metalogro parts with their quest cards, loose quests and notes, hidden parts, the video and checklist, the row of eggs, the breadcrumb), dungeon notes, Torre's quest rows, links and title links, corrections, Recompensas items and the planner.
- `tests/unit/dofus-guide-markup.test.tsx`: «Antes de salir», the path and its rows, the end and the bar.
- `tests/unit/dofus-path-view.test.ts`: `pathStops` and `barStops`.
- `tests/unit/dofus-path-progress.test.tsx` and `tests/unit/dofus-path-start.test.ts`: the Premium marks and the island's start.
- `tests/unit/dofus-way.test.tsx` and `tests/unit/dofus-travel.test.tsx`: the recorded way, the quest's bar and ending, and the travel script.
- `tests/integration/dofus-guide-queries.test.ts`: the guide with its published achievements, quests, guides and givers; a `preparing` guide hidden from visitors but visible in preview; no query for a non-guide slug; the list in Torre's order with its counts; Torre's own quests; the checklist; links and shared quest sets.
- `tests/e2e/guias-dofus.spec.ts` (guide part): the arrival (breadcrumb, name, facts, «Empezar», checklist and Torre); the path with Torre's quests and a loose stop's note; the whole row opening its quest; a quest opened from the path staying inside it and its ending leading to the next; keyboard focus on each link of a row with several guides; Necesitarás copy and dungeon bosses; the bar reaching each stop, the egg and the needs; the step-by-step body; the page read whole without JavaScript; 404 for a `preparing` Dofus; axe (WCAG 2.2 AA) in both modes.
