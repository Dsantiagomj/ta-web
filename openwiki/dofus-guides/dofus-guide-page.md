---
type: feature
title: Dofus guide page
description: How /<slug> renders a published Dofus guide in the achievement page's two-column layout - the route order, what readDofusGuide loads and hides from visitors, the cached loader and draft preview, the dofusGuideView view model (counts, the sheet's Prerrequisitos, Necesitarás and Recompensas, parts, video, checklist, previous and next) and the components that draw it.
tags: [dofus-guides, frontend, page, cache, preview]
sources:
  - id: openwiki-source-a139cba41ecfce162ffa7efc
    resource: repo://src/app/(frontend)/%5Bslug%5D/DofusGuideView.tsx
  - id: openwiki-source-c7403ffa805d074d48baea6e
    resource: repo://src/app/(frontend)/%5Bslug%5D/seo-data.ts
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-85e62579e26be062b8a8ac5b
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/preview-data.ts
  - id: openwiki-source-10b98fc83fb5e49b777c3566
    resource: repo://src/components/achievement/achievement.css
  - id: openwiki-source-4d5101e22a43d90e5f3610c9
    resource: repo://src/components/dofus/DofusGuideParts.tsx
  - id: openwiki-source-7ba3e6f5057719fdf70c6941
    resource: repo://src/components/game/game.css
  - id: openwiki-source-a19416c9f54c24ae8460b19b
    resource: repo://src/components/game/QuestDone.tsx
  - id: openwiki-source-6b6e580c1a038dee5598f21f
    resource: repo://src/components/site/own-pages.ts
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-6c5141b803eb1f150eb8e36d
    resource: repo://src/lib/achievements/page.ts
  - id: openwiki-source-e73131df56ebe53f18c77bc5
    resource: repo://src/lib/achievements/queries.ts
  - id: openwiki-source-af2465572edd8138ad48c4b8
    resource: repo://src/lib/dofus-guides/page.ts
  - id: openwiki-source-e18039c22e80b6762eaaedaf
    resource: repo://src/lib/dofus-guides/published.ts
  - id: openwiki-source-103e36851b256d561f7bbe2b
    resource: repo://src/lib/dofus-guides/queries.ts
  - id: openwiki-source-645e7dfea3e69b6f6527bcce
    resource: repo://src/lib/planner/client/strings.ts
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
  - id: openwiki-source-aa30c412faf864bf6cc7181a
    resource: repo://tests/integration/dofus-guide-queries.test.ts
  - id: openwiki-source-dfcb2081da061b860bb5cf7e
    resource: repo://tests/unit/dofus-guide-page.test.ts
  - id: openwiki-source-e5664fd020f70db255ed74ad
    resource: repo://tests/unit/dofus-sheet.test.tsx
generated: { by: "claude-code", at: "2026-12-29T09:00:17.992Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-29T09:00:17.992Z
---

# Dofus guide page

A published Dofus guide (see [Dofus guide data model](dofus-guide-data.md)) renders at `/<slug>`, the same route as quest guides, achievement pages, standalone pages and checklists. Since 2026-11-23 it uses the [Achievement page](../achievements/achievement-page.md) layout, left aligned and as wide as the frame (`.logro` pads its sides with `--frame-pad`, see [Styles and layout shell](../frontend/styles-and-shell.md)). The left column holds the breadcrumb, a header with the egg, then the checklist card, Torre's intro, the achievements and quests in order, the optional step-by-step body, the closing, the video and the previous and next Dofus. The sheet (Prerrequisitos, Necesitarás and Recompensas) is a 20rem column on the right from 64rem; on phones and tablets it sits folded between the header and the intro.

## Route

`SlugContent` (`src/app/(frontend)/[slug]/slug-page.tsx`), which the public `/<slug>` page and the preview share, tries, in order, a quest guide, an achievement page, a Dofus guide, a standalone page and a checklist; slugs never collide across them. `loadDofusGuide(slug)` runs only when neither of the first two exists; when it returns null the route tries the rest and finally answers a 308 to a changed slug's new address or 404 (see [Request pipeline](../architecture/request-pipeline.md)). `slugMetadata` uses the same order: for a Dofus guide the title and description come from `dofusPageStrings.seo` with the guide name, the canonical URL is `/<slug>`, Open Graph type is `article` with the site name from «Ajustes del sitio» and the page's own share card (`/<slug>/og`, the Dofus egg on the card), and a preview sets `robots: { index: false, follow: false }`. The route also renders the page's Article JSON-LD and passes the loaded guide to the view through `withSiteLinks` and `withTitleLinks` (excluding the guide's own path), together with the live slugs and the published titles (`loadTitleLinks`): Torre's links to his own site become relative where this site serves the path, and names of published pages in his text link to them (see [Title links](../frontend/title-links.md) and [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).

A guide in state `preparing` has no page: the query filters it out for visitors, so the route returns 404.

## Loading

`loadDofusGuide` (`src/lib/dofus-guides/published.ts`) is wrapped in React `cache`, so the page and its metadata share one read per request.

- **Visitors** read through `cachedDoc` (`src/lib/site/cached-read.ts`), the shared wrapper of `unstable_cache` for a document page: under the guide's own `docTag('dofus-guides', slug)` and the shared `dataTag('dofus-guides')` for a day (`DATA_CACHE_REVALIDATE`), with a warning in the logs before the entry nears Next's 2 MB limit; a miss goes through `sharedDocumentRead`, so simultaneous misses for the same guide share one read and only a few document reads run at once (see [Cache revalidation](../architecture/cache-revalidation.md#reading-once-under-load)); the loader never reads the request, so the ISR page is stored once and regenerated every hour or when the tag expires, reading the cache rather than Postgres (see [Request pipeline](../architecture/request-pipeline.md)).
- **Preview**: `/vista-previa/<slug>` reads the latest draft for the panel user without the cache, `preparing` guides included (`readDofus(slug, { preview: { user } })` and `hydrateDofus(stored, true)` in `vista-previa/[slug]/preview-data.ts`); without a session it answers 404.

`unstable_cache` stores JSON, so the loader's maps (achievement pages, quest guides, guide by quest, shared quests, quest givers, dungeon bosses and reward note items) travel as arrays of pairs (`storeMaps`) and become `Map`s again (`restoreMaps`, both in `src/lib/site/stored-maps.ts`); a cache entry saved before the bosses, the note items or the shared quests existed gives an empty map. The loader adds `SITE_URL` for the breadcrumb's JSON-LD.

`readDofusGuide` (`src/lib/dofus-guides/queries.ts`) always runs with the viewer's permissions (`overrideAccess: false`), taking them from `readAccess` and `VISITOR` (`src/lib/site/read-access.ts`):

1. Return null for a reserved or malformed slug (`isGuideSlug`), before any query.
2. Find the guide by slug at depth 2, populating only the Dofus item's name and image and the Necesitarás items, and of every page a rich text links only what its link needs (`LINKED_PAGES` in `src/lib/site/linked-pages.ts`: slug, and state or legacy link where the collection has one), so a linked guide never comes whole with its body and screenshots. A visitor gets `draft: false` and `state: published` only; a preview reads drafts as the panel user.
3. Collect the IDs of the achievement pages and quest guides its parts link, including the guides of Torre's own quest rows, and load them **as a visitor**, even in preview: an unpublished achievement page or quest guide does not appear. Achievement pages come with their quests (name, minimum level, start positions, DofusDB ID) and the achievement icon; quest guides with their slug, title and quest (with the same quest fields).
4. Find the published quest guide of every quest of those achievements, keyed by quest.
5. Load the NPCs that start those quests, and the quests of loose quest guides, for their right-facing render.
6. Read the list of all Dofus with `readDofusList`, for previous and next.
7. Read the boss image of each dungeon note in «Necesitarás» (`readDungeonBosses`, matching by name or boss; Dofus guides have no hand-picked dungeons).
8. Find the first published checklist (in Torre's order) whose `dofusGuide` is this guide, for the checklist card.
9. Read the game items that the lines of «Recompensas» name (`readNoteItems` with `dofusRewardNames`, the same reader the achievement page uses for its notes).

`readDofusList` returns every Dofus guide a visitor can read, sorted by `order` then `name`, with the Dofus item's image (the egg) and counts of achievements and quests. Its parts are populated with only what the counts need (`LINKED_PAGES` for linked pages, each achievement page's `quests`): at depth 2 they used to bring every linked guide and page whole with its media, about 5,700 media rows per call, and the Dofus menu reads the list on every page. The counts only include what a visitor can read: an achievement page counts when it has a published version, with its number of quest rows, and a loose quest counts when its guide has one. The index and the header menu use the same list (see [Dofus guides index and menu](dofus-guides-index.md)).

## View model

`dofusGuideView` (`src/lib/dofus-guides/page.ts`) is pure code that turns the loaded documents into what the components render.

- **Body** (`dofusBody`): the step-by-step body through the quest guide's `guideContent` (intro, steps and closing), without priority on its first screenshot because it sits below the header. A step with no blocks to render and no coordinates is dropped.
- **Header**: the egg (`dofusEgg`: Torre's own egg or the Dofus item's image with his correction), the name, the color (the glow behind the egg), the tag label and the meta line "N logros - N misiones - Nivel N", built by `dofusMeta`, which leaves out a zero count or a missing level. The counts are of what the page actually shows.
- **Prerrequisitos** (`prerequisiteLines`): Torre's rich text split into one `PrerequisiteLine` per list point (nested points included) or per paragraph; empty lines are dropped. A line whose only content is one link (ignoring spaces and the final period) to a page of this site or Torre's Squarespace site, resolved with `linkHref` from `src/lib/guides/rich-links.ts`, is `kind: 'quest'`: its text without his bold or the final period, and its href. Any other line is `kind: 'text'`, his sentence as he wrote it, links included; with the published titles known, such a sentence also links every title of a published page it names except the guide itself, a one-word title only with framing words around it (`withSheetTitleLinks`, `withInlineTitleLinks` with `singles`).
- **Recompensas** (`rewardsView`, since 2026-12-07): every line of Torre's text that names a game item (`foldRewardNotes`) becomes that item, with its icon and quantity, linked to the published page with its name when there is one (`linkRewardItems`), and leaves the text; lists left empty are dropped, and when every line was an item no text remains. An item Torre hid stays in the text, and with no matching item the text is shown as is.
- **Necesitarás** (`needsView`): groups with their rows. An item row takes the linked item's name and icon (with Torre's correction; a hidden item is dropped), or the typed name when no item is linked; a row with neither is dropped. A note row splits a leading «3 x» (also «3 X» or «3 ×») off Torre's text into `quantity` (`noteQuantity`), so the sheet draws it as «3 ×» in bold while the rest of the text stays as he wrote it. A note that is a dungeon note gets an icon slot with the boss of the dungeon it names, or the generic dungeon icon when it names no single one, as in «Necesitarás en total» on achievement pages; any other note of the «Combates» group is marked `combat`, for the combat icon. A note without quantity links the published page titles it names (several words only). A group with no rows is dropped, and with no groups the section is not rendered. The title is the guide's own or "Necesitarás", and the guide's `note` goes above the groups.
  - When every group has a group from the fixed list (see [Dofus guide data model](dofus-guide-data.md)), groups with the same group are merged and sorted in the list's order, each shown with its Spanish name. Inside a group, each part keeps Torre's subtitle above its rows, and loose rows of the same group run together. A subtitle that only repeats the group name («Combates» under Combates) is hidden; one like «1 x Mazmorra» shows as «1 × Mazmorra:». A lone «Otros» group without subtitles shows without a title.
  - If any group has no fixed group (a migrated guide nobody has sorted yet), everything stays in its stored order, without moving rows.
- **Parts**, in Torre's order:
  - An achievement shows its name, icon, a meta line (quests, level range, points) and its quest cards. With `pageQuests` checked, the cards come from the achievement page's `questRows` and `questCards` (see [Achievement page](../achievements/achievement-page.md)). With it unchecked (`hasOwnQuests`), they are Torre's rows (`torreRowCard`): his text as the title, linked to the row's visible guide with its giver and level; a row that links several guides («La fatalidad - El destino - La rivalidad») splits its text on « - », « o » or « / » and links each piece to its guide, with the lowest level and no NPC, or links the whole text to the first guide when the pieces do not match. A row Torre left without a link takes the link of the published page whose title is its text, never the guide itself (`withTitleLinks` with `linkCardTitles`). In a multi-guide row each link covers only its own text, not the whole row (no `::after`), so the link itself carries the keyboard focus ring, `--focus-width` (2px) in ink (WCAG 2.4.7). An achievement page that is not `published` is shown disabled with "En preparación"; its name links to Torre's old page when he gave a `link` (a site path, on his Squarespace origin), and otherwise has no link.
  - A metalogro is numbered ("Metalogro 1", in the order metalogros appear) and lists its achievements the same way.
  - Loose quests and a single quest are cards of their quest guides, titled with Torre's text when he wrote one and with his note. A guide the visitor cannot see leaves a row with Torre's text unlinked («Sin guía todavía»). A row that is a link and not a quest («Logro: Cazadores cazados») is a `kind: 'link'` card, without number, linked only through `siteOrWebHref`.
  - A note is Torre's rich text.
  - A part whose achievement page or quest guide the visitor cannot see is not rendered; a metalogro or loose-quest list left empty is dropped.
- **Video**: the YouTube ID, the guide name as title and the poster from Media.
- **Checklist**: a card when the guide has a checklist name and somewhere to link: the published checklist of this Dofus on this site, or else the guide's Squarespace checklist URL, made relative when this site serves its path (`ownLink`, which applies `resolveSiteLink` to every link Torre wrote on the guide: the checklist URL and the loose link rows; a preparing achievement's link goes through it too). A link that leads nowhere this site serves (`null`) leaves the card or row unlinked. Links to other sites open in a new tab (`SiteOrWebLink`).
- **Previous and next**: the neighbours of the current guide among the published Dofus of the list, each with its egg and meta line.
- **Breadcrumb**: "Guías de Dofus" (`/guias-dofus`) as the only parent; the guide itself goes only in the `BreadcrumbList` JSON-LD.

## Components

`DofusGuideView` (`src/app/(frontend)/[slug]/DofusGuideView.tsx`) lays out the page in a `main.logro.dg-page`, with `logro--sheet` when `hasDofusSheet` finds prerequisites, Necesitarás, rewards text or reward items; without any, the page is a single column. Inside `logro__main` go the breadcrumb, `DofusHeader`, `DofusSheet` and a `logro__body` with the checklist card, the intro, `DofusParts`, `DofusBody`, the outro, `DofusVideo` and `DofusNav`. The achievement page's grid puts the sheet in the right column from the breadcrumb down, so it adds no height above the quests (see [Achievement page](../achievements/achievement-page.md)). Unlike the achievement page's, the Dofus guide's sheet stays in view while scrolling from 64rem (2026-12-02): it is `position: sticky` 5.5rem from the top, under the site header, and when it is taller than the window it scrolls on its own (`max-height: calc(100dvh - 10.5rem)`), leaving room for the floating Ko-fi button. The achievement page keeps a static sheet because its rewards bag list is absolutely positioned and an inner scroll would clip it.

The parts are in `src/components/dofus/DofusGuideParts.tsx`. They reuse the achievement page's styles (`achievement.css`, classes `logro`, `lhead`, `lsheet`, `lneeds`, `lq`, `lnav`), two of its exported components (`SheetFold` and `NumberedQuests` from `AchievementParts.tsx`) and the guide components. What only the Dofus guide needs sits in the `dg-` rules of the same stylesheet, because the `/<slug>` route serves several page types and every extra stylesheet blocks the first paint.

- `DofusHeader`: the achievement header (`lhead--logro`) with the egg in its slot on a glow in the Dofus color (`Picture` with `priority`, the LCP image), the title, the meta line with the tag pill and, on one row, the «Actualizado el» date (`UpdatedDate`, from `contentDate(guide).modified`) and the «Planificar este Dofus» button, a plain link to `/planificador?dofus=<slug>` (see [Dofus planner](../members/dofus-planner.md)). The view passes the slug, and so shows the button, only when the planner is open (`plannerOpen`, members mode on). Nothing else goes in it.
- `DofusSheet`: the achievement sheet with Torre's parts. Prerrequisitos and Necesitarás are `SheetFold`s, closed in the HTML, open from 64rem through the CSS and the guides' island; Recompensas comes last, always visible. An empty part is not drawn.
  - Prerrequisitos: a `quest` line renders through the guide's `PrerequisiteRows` with the quest icon and its link; a `text` line is his rich text without a slot, in `--color-ink-2`.
  - Necesitarás: the guide's note, then one `DofusNeedGroup` per group (also drawn alone by the `/sistema` catalog for the panel thumbnails), its name as an `h3` and, per part, Torre's subtitle over one row per line. In each part the item rows go first (icon well, "N ×" in bold and the name as a `CopyName`, which copies it to search in the game, with Torre's remark after it) and the notes after them, each in Torre's order. A note row shows its quantity in bold and his text, its first paragraph on the same line; its slot is the dungeon boss (`kind="dungeon"`), the dungeon icon or the combat icon, and notes of other groups have no slot. On a tablet the folded sheet splits a list of seven rows or more into two columns, as on the achievement page.
  - Recompensas: the reward items first, as loose `RewardItemRow`s (icon well, «N ×» in bold, the name linked when its page is published, not copyable) without the bag list, since the sheet scrolls inside and would clip it; then the rest of his rich text, one line per point without indent.
- `DofusChecklist`: the checklist card with the egg, a `Card` of variant `link`.
- `DofusParts`: under «El logro», «Los logros, en orden» or «La misión», each part is a `DofusPart` (also drawn alone by `/sistema`). The metalogro and the achievement are headings; the quests are the achievement page's numbered list (`NumberedQuests`) in a single column, however many there are. Each row has its number in a diamond, the quest giver's render or the generic quest icon, Torre's title (each piece linking its own guide when the row links several, so the row does not open as a whole), «Nivel N», his note and «Sin guía todavía» when there is no guide. A single quest and a link row have an empty diamond, and a link row shows no level. A quest row also carries the DofusDB IDs of its quests (`questIds`, from `rowQuestIds`; a row of Torre's that links several guides carries all of them), rendered as `data-q` so a Premium member can mark it done, and the list starts with `QuestListLock`, the hint shown to visitors without Premium (see [Quest done marks](#quest-done-marks)).
- `DofusBody`: the «Paso a paso» section, rendered with the quest guide's `GuideSections` at heading level 3; nothing when the body is empty.
- `DofusVideo`: the guides' `VideoFacade`, which loads YouTube only on click.
- `DofusNav`: previous and next as `Card`s of variant `link`, like the next-quest card of a guide.
- Hues: the section titles of the body (`.dg-sec > h2`) cycle through `--color-hue-2`, `--color-hue-5` and `--color-hue-8`; the quest rows take the eight hues in order through the achievement page's `.lq__item` rules (see [Achievement page](../achievements/achievement-page.md#hues)). The video stays at `--width-video` however wide the column is.

The only client island in the HTML is the guides' `PageEnhancements` (copy buttons, the video, the screenshots and the sheet kept open from 64rem); `LivePreviewRefresh` renders only in preview.

### Quest done marks

The page stays the same ISR HTML for everyone. For a Premium member, the account button's `useAccountStart` (`src/components/site/use-account-start.ts`) loads the quest-done island once the page has a quest row, which finds every row with `data-q` and adds a toggle that marks those quests done in the member's progress; a row of alternatives counts as done with any of its quests.

Some achievement rows ask for several quests together (the DofusDB achievement lists them in separate objectives). `readDofusGuide` also returns `sharedQuests`, read by `readSharedQuests` (`src/lib/achievements/queries.ts`) over the quests of the guide's achievement pages and the quests of its linked quest guides: for each such quest, the DofusDB IDs that go with it and whether a single published quest guide explains them. An achievement part's rows that ask for the whole set carry `allQuests` and count as done only when every quest is. A row that links the only guide explaining such a set carries every quest of the set (`guideQuestIds`), so it marks the same quests as the guide it opens. `partQuestRows`, which `readDofusQuestRows` uses for the index card's share, counts each quest of a shared set as its own row once, however many rows link it. The same marks show on the achievement pages and quest guides that list the quest, and the Dofus index card shows the share of rows done. The rules live in [Checklist progress](../checklists/progress.md#quest-done-outside-a-checklist).

## Tests

- `tests/unit/dofus-guide-page.test.ts`: the header meta, Necesitarás groups and title, achievement and metalogro parts with their quest cards, loose quests and notes, hidden parts, the video and checklist, previous and next, the breadcrumb; the sheet data: one prerequisite line per point, a lone link to Torre's site as a quest without bold or period, a loose paragraph as a line, and a note's quantity split from its text; a row without a guide linking the published page with its title (never the guide itself); title links in prerequisite sentences and in Necesitarás notes without quantity; Recompensas lines that name an item becoming that item, inside a list too, a hidden item kept in the text, no text left when every line is an item.
- `tests/unit/dofus-sheet.test.tsx`: `DofusSheet` (Prerrequisitos and Necesitarás folding, Recompensas last; the quest icon on a quest prerequisite and none on a sentence; the note over the groups; the combat icon and «3 ×» in bold; the dungeon boss or icon with the subtitle over its rows; items first with a copyable name; Recompensas item rows with icon, quantity and a linked name that is not copyable; no sheet when there is nothing) and `DofusPart` (one column past three quests; number, giver, title and level; the generic quest icon; no link and «Sin guía todavía»; a multi-guide row; a link row without number).
- `tests/integration/dofus-guide-queries.test.ts`: the guide with its published achievements, quests, guides and givers; a `preparing` guide hidden from visitors but visible in preview; no query for a non-guide slug; the list in Torre's order with its counts; quests an achievement asks together (`readSharedQuests`): rows that link the one guide explaining them mark all of them, the Dofus counts each once, and a second guide for one of them makes each guide only its own.
- `tests/e2e/guias-dofus.spec.ts` (guide part): breadcrumb, header with the egg, the sheet with Prerrequisitos, the checklist and intro; the sheet on the right from 64rem, open and level with the breadcrumb; folded on phones between the header and the intro, opening on tap; Necesitarás items that copy their name, one row per line with the notes after the items; achievement quests as Torre wrote them and the loose quest's note; the numbered list in one column; no side list, with the previous Dofus; the step-by-step body (prose, screenshot, step and closing); dungeon bosses; each link of a row with several guides showing keyboard focus; 404 for a `preparing` Dofus; axe (WCAG 2.2 AA) in both modes.
