---
type: system
title: Public quest guide page
description: How a published quest guide renders at /<slug> - loading and caching the guide, its quest, the quest giver, its route, the next quest and its achievement page, turning the stored body into the breadcrumb, header, introduction, steps beside the route map, closing, the ending scene and the overlay promo, the member layers, draft preview on its own route from the panel, and revalidation on save.
tags: [frontend, guides, routing, caching, preview]
sources:
  - id: openwiki-source-57a1bcccb8c49e3210958ed7
    resource: repo://src/app/(frontend)/%5Bslug%5D/LivePreviewRefresh.tsx
  - id: openwiki-source-cb49e3c4d1015b8673e71275
    resource: repo://src/app/(frontend)/%5Bslug%5D/page.tsx
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-55e66e24d582261478c4f2e5
    resource: repo://src/app/(frontend)/PreviewBar.tsx
  - id: openwiki-source-4bc03cfbb356f5cb5b290aa6
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/page.tsx
  - id: openwiki-source-85e62579e26be062b8a8ac5b
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/preview-data.ts
  - id: openwiki-source-78958b9431f22ab5b15fe28e
    resource: repo://src/app/(frontend)/vista-previa/route.ts
  - id: openwiki-source-0420116e7819c3a8a94dd140
    resource: repo://src/collections/revalidate-dependents.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-a64a6f33d44864940b91cc8b
    resource: repo://src/components/game/comments/CommentsSection.tsx
  - id: openwiki-source-7ba3e6f5057719fdf70c6941
    resource: repo://src/components/game/game.css
  - id: openwiki-source-e6b031a451b6bb1faea87335
    resource: repo://src/components/game/guide-who.ts
  - id: openwiki-source-14a42937e4b81401fbe9cbee
    resource: repo://src/components/game/GuideBody.tsx
  - id: openwiki-source-9f8d7f132d35b6a713f94e20
    resource: repo://src/components/game/GuideRichText.tsx
  - id: openwiki-source-21870d3fdea9af743e0a917c
    resource: repo://src/components/game/overlay-promo.pcss
  - id: openwiki-source-cd5a384e3da74c5e557c48e2
    resource: repo://src/components/game/OverlayPromo.tsx
  - id: openwiki-source-64a48f715c8cb34ff6620e55
    resource: repo://src/components/game/quest-route.pcss
  - id: openwiki-source-a19416c9f54c24ae8460b19b
    resource: repo://src/components/game/QuestDone.tsx
  - id: openwiki-source-0fefd458c48e12ce07e2db27
    resource: repo://src/components/game/QuestFacts.tsx
  - id: openwiki-source-231761ea7db75e92c98c9a96
    resource: repo://src/components/game/QuestHeader.tsx
  - id: openwiki-source-5153c7994bf63a4d781f257a
    resource: repo://src/components/game/QuestRoute.tsx
  - id: openwiki-source-6f7e5e7067b453933249db2e
    resource: repo://src/components/game/team-island.ts
  - id: openwiki-source-187c07aaac79953b10defe9e
    resource: repo://src/components/game/ZoneBackground.tsx
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-89adbedeb13374903e7f2cfe
    resource: repo://src/components/site/use-page-slots.tsx
  - id: openwiki-source-6c5141b803eb1f150eb8e36d
    resource: repo://src/lib/achievements/page.ts
  - id: openwiki-source-5439148ebc92dee697c9d9aa
    resource: repo://src/lib/guides/cache.ts
  - id: openwiki-source-0794c35754e9ab1d3aaa60be
    resource: repo://src/lib/guides/city-lists.ts
  - id: openwiki-source-b3d5f4d7cc2e39297841f4af
    resource: repo://src/lib/guides/ending.ts
  - id: openwiki-source-78db5ac3e6e2f889c846f969
    resource: repo://src/lib/guides/need-notes.ts
  - id: openwiki-source-2efd0ab12eb840046b0bfea3
    resource: repo://src/lib/guides/overlay-demo.ts
  - id: openwiki-source-9f70274a1ac569334b33eaff
    resource: repo://src/lib/guides/page-entry.ts
  - id: openwiki-source-09ec39f59a9916ea0a2bf2d6
    resource: repo://src/lib/guides/page.ts
  - id: openwiki-source-4816d0085d52caa629c733e4
    resource: repo://src/lib/guides/preview-target.ts
  - id: openwiki-source-4bedb59f331a4000143225dc
    resource: repo://src/lib/guides/published.ts
  - id: openwiki-source-8ed39edff3cde5d6dec00a2b
    resource: repo://src/lib/guides/queries.ts
  - id: openwiki-source-9ea1b84d7237e84872d47e03
    resource: repo://src/lib/guides/route-read.ts
  - id: openwiki-source-e60cac435837e1469ff0bade
    resource: repo://src/lib/guides/route.ts
  - id: openwiki-source-dbac7be6fd3e0e1cbbf39231
    resource: repo://src/lib/guides/shot-coordinates.ts
  - id: openwiki-source-7c8d27e389afcc66bc579a2f
    resource: repo://src/lib/guides/step-nav.ts
  - id: openwiki-source-5b8e10db0e9c77418822b1a4
    resource: repo://src/lib/redirects/cache.ts
  - id: openwiki-source-adfb85d7e3a0787cb2bbed03
    resource: repo://src/lib/redirects/slug-snapshot.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-ce29dd4e64286822b1a3eb97
    resource: repo://src/lib/site/linked-pages.ts
  - id: openwiki-source-4ce53faeba840c49a0c7717e
    resource: repo://src/lib/site/read-access.ts
  - id: openwiki-source-e8f899e04122bc971bcfbf9a
    resource: repo://src/lib/site/title-links.ts
  - id: openwiki-source-755be5e180b5a1d98afeee35
    resource: repo://src/lib/theme/mode-script.ts
  - id: openwiki-source-8728a958dd5a79ae9c3ca846
    resource: repo://src/styles/theme.css
  - id: openwiki-source-15d81576125ffd9d62dc8605
    resource: repo://tests/e2e/app-server.ts
  - id: openwiki-source-870648cc3288ecf5c87bb3a4
    resource: repo://tests/e2e/guia.spec.ts
  - id: openwiki-source-c1a763f1b73857b38a438dd8
    resource: repo://tests/integration/guide-page-queries.test.ts
  - id: openwiki-source-40683541093829b688fc32ef
    resource: repo://tests/unit/guide-body.test.tsx
  - id: openwiki-source-d0bb03e37a11a0837dbc448a
    resource: repo://tests/unit/guide-page-data.test.ts
  - id: openwiki-source-c7e2a7c36a8d4839af506c59
    resource: repo://tests/unit/guide-page-entry.test.tsx
  - id: openwiki-source-aa555d49f397d3197f9524fc
    resource: repo://tests/unit/guide-step-nav.test.ts
  - id: openwiki-source-bf9fb1ff7357ca38b1ad1283
    resource: repo://tests/unit/revalidate-guides.test.ts
  - id: openwiki-source-8ee204bac961797c52d4814a
    resource: repo://tests/unit/shot-coordinates.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Public quest guide page

Quest guides are served at the site root, `/<slug>`, the same flat Spanish slugs as the old torrentearcano.com (`/seis-pies-bajo-tierra`). The route is `src/app/(frontend)/[slug]/page.tsx`, an ISR page (generated on the first visit, regenerated at most once a day, `revalidate = 86400`, or when a save expires its tags, never reading the request; see [Request pipeline](../architecture/request-pipeline.md)). It renders `SlugContent` (`slug-page.tsx`) with the published loaders, a server component that loads one guide and renders the v5 layout from DESIGN.md (Quest guide): a single reading column, left aligned and as wide as the frame (`.quest` pads its sides with `--frame-pad`; running text stops at `--measure`, 75ch; see [Styles and layout shell](styles-and-shell.md)), with the zone landscape in view at the top, behind the header, and veiled behind the rest of the page when the guide has one (see [Zone background](zone-background.md)), the breadcrumb to the guide's achievement, the quest header (title, subtitle, the render of the NPC who gives the quest to the right of the title, a start line «Empieza con» with the NPC's name and start coordinates, a row of member buttons, and the "Prerrequisitos", "Necesitarás" and "Recompensas" parts in one band, with the reward items in the rewards bag), the introduction, the steps separated by a line next to the quest's route on the world map, the closing, the ending (the next quest as a scene, with the achievement chain) and, for readers without Premium, «Esta guía, encima del juego». What the guide does not store is not rendered. When no guide has the slug, the same route renders an achievement page instead, then a Dofus guide, then a standalone page, then a checklist (see [Achievement page](../achievements/achievement-page.md), [Dofus guide page](../dofus-guides/dofus-guide-page.md), [Standalone pages](../pages/standalone-pages.md) and [Checklist page](../checklists/checklist-page.md)). A standalone page or checklist still in preparation has no page: the route redirects to its old Squarespace page or answers 404. With nothing at all, a slug Torre changed answers a 308 to its new address (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)).

```
GET /<slug>
  └─ page.tsx (server, ISR)       slugMetadata + SlugContent(publishedSource) → QuestGuideView
       └─ loadGuidePage(slug)      src/lib/guides/published.ts, React cache: once per request
            └─ readPublishedGuide(slug)   cachedDoc (unstable_cache), docTag + dataTag
GET /vista-previa/<slug>          same SlugContent with previewSource (force-dynamic)
       └─ readGuide(slug, { preview: { user } })   no cache, needs a panel session
                 findGuideBySlug         depth 3, readAccess / VISITOR (overrideAccess false)
                 then, in parallel:
                 findPublishedGuideLinks prerequisites that have a published guide
                 findQuestGiver          npcs by DofusDB ID, renders populated
                 findNextQuest           next quest of the achievement + its guide, giver, scene
                 findGuideAchievement    its achievement page: breadcrumb, "Misión 2 de 3",
                                         the chain and the next achievement
                 readGuideRoute          npcs and subzones of the quest's route
       ├─ guideBreadcrumb / questHeaderProps / guideContent / guideStart /
       │  nextQuestCard / guideEnding / overlayDemo / guideSeo
       │                                                 src/lib/guides/, src/lib/achievements/ (pure)
       └─ ZoneBackground + ZoneTop, Breadcrumb, QuestHeader (button slots, done tag), notes mount,
          QuestRoute(GuideSections), QuestEnd (done button, notes slot, next stop, chain),
          OverlayPromo, CommentsSection, QuestDock, PageEnhancements
```

## Loading the guide

`src/lib/guides/queries.ts` holds the guide's Payload local API queries. All of them pass `overrideAccess: false`, through the shared `VISITOR` options or `readAccess(preview)` (`src/lib/site/read-access.ts`), so they run with the viewer's permissions and an anonymous visitor only ever receives published guides (see [Collections and access](../cms/collections.md#quest-guides-editorial-guides-with-drafts)).

- `findGuideBySlug(payload, slug, { preview })` returns `null` for anything that is not a guide slug (`isGuideSlug`: the slug format and not a reserved route), and otherwise finds the guide at depth 3 (`GUIDE_DEPTH`): the guide, its quest, what hangs off the quest (items and prerequisite quests) and those items' icons; the monsters of its fight blocks come with their image. The pages its rich text links are populated with `LINKED_PAGES` (`src/lib/site/linked-pages.ts`), only the fields a link needs (slug, state, legacy URL), instead of each linked document whole. With `preview` (`PreviewOptions`) `readAccess` asks for the latest draft with that user; without it, `draft: false`.
- `findPublishedGuideLinks(payload, questIds)` returns `{ questId, slug }` for the published guides of the prerequisite quests, so prerequisites with a guide become links.
- `findQuestGiver(payload, npcDofusId)` finds the NPC by its DofusDB ID at depth 1, so both renders come populated. The ID is the `npcId` of the quest's first start position that has one (`questGiverId`).
- `findNextQuest(payload, achievement)` finds the quest at the next position of the same DofusDB achievement (the order stored on each quest) and its published guide at depth 1, so the guide's images come populated, again with `LINKED_PAGES` for the pages it links. When that guide exists it also returns the next quest giver's render (`giver`) and its zone landscape (`scene`) for the ending. Without an achievement or a next quest it returns `null`.
- `findGuideAchievement(payload, questId, achievement)` (`src/lib/achievements/queries.ts`) finds the published achievement page that lists the guide's quest, with its metalogro, the quest's row and the number of rows, plus the achievement's quest chain and the next achievement of its metalogro for the ending. See [Achievement page](../achievements/achievement-page.md#a-guides-achievement).

`readGuide` (`src/lib/guides/published.ts`, moved from `[slug]/data.ts`) runs the last four in parallel once the guide is found, together with the dungeon bosses of the needs notes (`readDungeonBosses`, with Torre's picks) the zone background (`readZoneBackground` with the guide's own `background` as override and its quest) and the game items its notes name (`readNoteItems` over `guideNoteNames`: the Necesitarás note lines outside a block and the reward lines, each with and without its parenthesis), the quests the game asks for together with this one that only this guide explains (`readSharedQuests` over the guide's quest, then `guideQuestIds`): when they all share this one guide, the result carries their DofusDB ids as `sharedQuests`; and the quest's route (`readGuideRoute` in `src/lib/guides/route-read.ts`: the NPCs and subzones its stages pass through), read here because the quest's stages are not kept in the cached entry. All of them travel inside the cached read (the maps as pairs), so a visit costs no extra query; a cache entry stored before a field existed renders without it (the generic dungeon icon, no landscape, notes as text). Before returning, `readGuide` passes everything through `compactGuidePage` (`src/lib/guides/page-entry.ts`), so the cached entry keeps the shape Payload returned but holds only what the page paints: media trimmed and empty corrections dropped (`compactValue`), the quest without its game needs (Necesitarás comes from the guide's summary) or stages, its prerequisite quests reduced to id, DofusDB id and name, and the next quest reduced to what its card and the ending show (with its giver and scene), with only the first screenshot of its guide. Next refuses to store an entry over 2 MB and recomputes it on every request, so a long guide whose quest asks for hundreds of items must still fit. `QuestGuideView` renders `ZoneBackground` (the fixed, veiled backdrop) and `ZoneTop` (the same landscape in view at the top, behind the header, requested with high priority) first inside the page wrapper on the full guide, and its `<main>` carries `pageSection('misiones')` so the header marks «Misiones» as current.

`loadGuidePage(slug)` in `src/lib/guides/published.ts` is wrapped in React's `cache`, so the page and its metadata share one load per request. It never reads the request: it reads the published guide through `cachedDoc` and marks the result `preview: false`. The draft comes only from the preview route (below), whose loader in `vista-previa/[slug]/preview-data.ts` calls `readGuide(slug, { preview: { user } })` without any cache and marks the result `preview: true`.

An unknown slug, an unpublished guide and a malformed slug all end in `notFound()`. Next renders the Spanish 404 (`not-found.tsx`) and adds `noindex`. When no guide matches, the route tries an achievement page, a Dofus guide, a standalone page and then a checklist, and finally the table of changed slugs, before giving up. Top-level routes such as `/sistema`, `/admin`, `/vista-previa`, `/metalogros`, `/guias-dofus` and `/checklists` win over `/[slug]`; the reserved slug list in `src/lib/guides/slug.ts` keeps a guide from taking one of them (see [Collections and access](../cms/collections.md#quest-guides-editorial-guides-with-drafts)).

## Caching and revalidation

The frontend layout never reads the request's cookies: it always renders the default theme and mode, and a `<head>` script applies the visitor's theme and mode before paint. So the guide route is ISR (`revalidate = 86400`): each page is generated once and stored, and Railway's CDN keeps its HTML for that day; it is regenerated at most once a day or when a save expires its tags. Every tag a hook expires also schedules a purge of the CDN's HTML (`scheduleCdnPurge`, see [Cache revalidation](../architecture/cache-revalidation.md)), so a published change shows in under a minute; a list tag the proxy's slug lookup reads (`SLUG_LOOKUP_TAGS`) also drops its in-memory slug snapshot (`dropSlugSnapshot`). Under it, what is cached is the guide data read from Postgres: `readPublishedGuide` is a `cachedDoc` entry (`src/lib/site/cached-read.ts`, the same wrapper every published page read uses): an `unstable_cache` keyed by slug and tagged with the guide's own `docTag('quest-guides', slug)` and the shared `dataTag('quest-guides')` (`src/lib/site/doc-tag.ts`), with `revalidate` set to `DATA_CACHE_REVALIDATE`, one day like the rest of the data cache, and a warning in the log when the stored value nears the 2 MB cache limit. The `guide-pages` collection tag (`GUIDE_PAGES_TAG`) now marks only the lists every page reads: the menu, counts, search and slugs.

- **Saves from the panel.** `questGuidesRevalidation` (`src/collections/revalidate-guides.ts`) expires only what a save changed for a visitor (see [Cache revalidation](../architecture/cache-revalidation.md)). A draft save, or a guide never published, expires nothing. A published change confined to fields only the guide's own page shows (body, SEO, rewards, start NPC and coordinates, zone, import snapshot, content date) expires that page's `docTag` and the sitemap; the body counts as shared when its first image, the art of the previous guide's next-quest card, changes, and the background always does, because the previous guide's ending shows it as the next quest's scene. Any other published change expires this guide's page and the pages that show it (the guides and achievement pages found through its quest, and the alignment achievement pages, those without their own quest rows, whose intro or outro lists the guide among a city's quests), the `dofus-guides` and `checklists` data tags and the sitemap, plus the `guide-pages`, `achievement-pages` and `dofus-guides` list tags when the title, slug, quest, level or status changes. A saved achievement page expires its own page, its quests' guides and the Dofus guide and checklist data; its background is not page-only either, since the previous achievement's ending shows it. A changed or deleted media file still expires everything (`guide-pages`, `achievement-pages`, `dofus-guides`, `checklists` and `pages`, list and data tags), because it may be an icon, render or screenshot on any page; uploading a new file expires nothing. When a lookup inside a hook fails, the hook falls back to expiring everything the collection shows.
- **Game data.** `revalidateGameData` expires the list and data tags of quest guides, achievement pages, Dofus guides and checklists, and the Almanax tag, the pages that show quest, item, monster, NPC, achievement and dungeon names, levels and images. A Torre correction saved in the panel calls it from its `afterChange` hook only when the request has a user, so the DofusDB refresh script, which writes thousands of records, expires nothing per record; «Traer ahora» calls it once when the run ends (see [DofusDB refresh](../data/dofusdb-refresh.md) and [Torre corrections](../data/torre-corrections.md)).
- **Writes outside the server.** Scripts such as `pnpm data:refresh`, and tests, run outside a Next request, where `revalidateTag` throws a "static generation store missing" invariant. The hooks ignore that error and rethrow any other. Such writes show up after at most a day, when the cached read expires; the hook notes it (`noteStalePages`), and so does a Torre correction saved without a user, so the script can say so when it exits (see [Cache revalidation](../architecture/cache-revalidation.md)).
- **Tests.** The E2E app server runs `scripts/clear-data-cache.ts` before `pnpm start`, so a cached guide from an earlier run never hides a freshly seeded database.

## From stored guide to page

`src/lib/guides/page.ts` is pure code with no Payload or React: it turns the depth-2 guide into the props the components need. It never invents data.

### Header

`questHeaderProps(guide, links, giver, place, dungeonBosses, noteItems, titles)` builds the `QuestHeader` data:

- **Subtitle.** The zone (the guide's `summary.zone` when Torre wrote one, else the quest's), the level (`guideLevel`: the guide's `summary.level`, else the linked quest's `levelMin` with Torre's correction) and "Misión k de n". `place` is the quest's row and the row count in its achievement page, counted as Torre counts them (a class quest with alternatives is one); without an achievement page, the DofusDB position and total stored on the quest. The subtitle has no link: the achievement page is in the breadcrumb above the title.
- **Quest giver.** The name is the guide's `summary.startNpc`, else the NPC's name (with Torre's correction); the start coordinates come from `startX` and `startY`. They go in the «Empieza con» start line under the subtitle whether or not the NPC has a render. A render reaches the header only when the NPC has a right-facing one (`questHeaderProps` reads the left-facing render only then); `QuestHeader` then draws the left-facing one, which looks toward the title, when it exists, and otherwise the right-facing one. An NPC Torre hid gets no render.
- **Repeats.** A quest the game repeats (`repeats` on the quest, `daily` or `weekly`, from DofusDB's repeat type) adds «Diaria» or «Semanal» to the subtitle.
- **Prerrequisitos.** One row per line of `summary.prerequisites`, without the final full stop. A line that matches a prerequisite quest's name (ignoring accents, case and punctuation) gets the quest icon, and a link to that quest's guide when one is published; without a published guide it keeps the icon and no link, never another page with its name. A line that matches no prerequisite quest takes the link of the published page whose title it is, whole or inside the sentence (`prerequisiteLink` in `src/lib/site/title-links.ts`; a one-word title only with framing words around it), with the quest icon when that page is a quest guide (see [Title links](title-links.md)).
- **Necesitarás.** The `summary.needs.items` list without quest items (supertype 14), plus one row per line of the notes. A note such as "1 x Combate (solo)" (Torre also writes "1 X …", and "1 ×" works too) shows the quantity apart in bold, and a note about a fight (including one starting with «Lucha» or «Luchas») gets the combat icon. A dungeon note (one that says «mazmorra») gets the boss of the dungeon it names, or the generic dungeon icon when it names no single one, as in «Necesitarás en total» on an achievement page: the loader reads the boss images for `guideDungeonNotes(guide)` with `readDungeonBosses`, using the dungeons Torre picked in this guide first and matching by name otherwise. A hidden item (Torre's correction) is left out. A note that repeats a shown item with the same quantity («1 x Dofus esmeralda.» next to the Dofus Esmeralda icon row) is dropped, because Torre's text, brought over from his old site, repeats items DofusDB already gives: the names are compared with `needKey` (no accents, case or extra spaces), and a note with a different quantity, without a quantity, or naming an item not shown (a quest item) stays. The note parsing (`needNote`, `rowText`, `noteLines`, `noteItemName`, `needKey`) lives in `src/lib/guides/need-notes.ts`, pure code shared with the achievement page, the panel and the icon download.
  - **Notes that are items** (since 2026-12-07). `noteLines` first marks blocks: a note ending in a colon opens one. With a quantity («1 x Varita ósea (o la receta):») it is a recipe and the block runs to the end; without one («Ten preparado esto:») it only introduces a list and ends at the first line with a quantity. Notes inside a block always stay notes, together and in order (only one that repeats a linked item with the same quantity is dropped). Outside a block, a note that is neither a fight nor a dungeon (`isItemNote`) and names a game item, by its whole text or by the name before its parenthesis (`noteItemName`: «Varita pitusa (opcional)»), becomes an item row: when the item is already in the list the row takes the note's quantity (Torre's wins over the linked one, as his level wins over DofusDB's) and the parenthesis as `detail`; otherwise a new row with the item's icon is added. A quest item (supertype 14) that Torre names this way shows with its icon but its name is not copyable (`quest`). An item Torre hid stays as a note; a second note giving another quantity or another parenthesis for the same item stays as a note so it can be seen.
  - **Title links.** A note that is the whole title of a published page links to it; a note without quantity links only the titles it names, while one with a quantity never gets inline links, since inside a recipe they would be false matches.
- **Recompensas.** Torre's reward fields win over the linked quest's, field by field (a `0` removes a figure); see [Quest guide rewards](../data/guide-rewards.md). With two or more level tiers (his, or DofusDB's when he wrote none), the header shows one row per tier instead of loose figures. Otherwise: the XP as a range from the minimum to the XP when the minimum is lower, otherwise one figure (his XP goes only with his own minimum); kamas; and the reward items, his in his order or DofusDB's reversed into Torre's order, in the rewards bag; plus his «Otras recompensas» lines. Since 2026-12-07 a reward line that names a game item (`foldRewardNotes`, the same name and parenthesis rules as the notes) becomes that item: it merges into the existing item row with its quantity and remark, or adds a row with the item's icon (in level tiers it goes in the `items` beside them). Every reward item whose name is the title of a published page links to it (`linkRewardItems`, never the guide itself), and a remaining line that is a whole title links through `noteLinks` (`rewardNoteLinks`). A reward row whose item is missing (deleted, or not populated) or hidden by Torre is left out instead of breaking the page (`shownItems`). With nothing in fields or from DofusDB, the lines Torre wrote in `summary.rewards`, folded into items the same way.
- **Item and monster icons.** `gameItem` uses the item's or monster's imported `image` from Media when the refresh has imported it; otherwise the well stays empty.

### Breadcrumb

`guideBreadcrumb(achievement, guide, SITE_URL)` (`src/lib/achievements/page.ts`) builds "Metalogros / <metalogro> / <achievement page>" from `findGuideAchievement`, stopping at the metalogro when the achievement page is still in preparation. A guide whose quest is in no achievement page has no breadcrumb. The guide itself goes only in the `BreadcrumbList` JSON-LD.

### Body

`guideContent(guide)` splits `body` into `{ intro, steps, outro }`:

- Blocks before the first step are the introduction; blocks after the last step are the closing. A loose block between two steps joins the end of the previous step, so the reading order never changes. A guide without step blocks is all introduction: the page never splits prose into steps itself.
- Each step keeps its own blocks, including fight blocks with their monsters' images and tables (`tableView`, dropped when they have no columns or no rows, see [Guide body blocks](../cms/blocks.md#table)), and its coordinates only when both X and Y are set. Steps have no title (see [Guide body blocks](../cms/blocks.md#step)).
- An image without a file is skipped; images with Payload's generated sizes get `srcset` (see [Media storage](../media/storage.md)). A video without a title gets one built from the guide's title (`guideStrings.page.videoTitle`).
- The first image in document order, whether an image block or an image uploaded inside a text or callout, inside a step or not, gets `priority`: no lazy loading and `fetchPriority="high"`, because it is the LCP candidate. Only that one. A caller can turn this off with `{ priority: false }`, as the Dofus guide page does for its step-by-step body, which sits below its header (see [Dofus guide page](../dofus-guides/dofus-guide-page.md)).

The page renders the introduction and closing with `GuideBody`, and the steps with `GuideSteps`, which gives each the anchor `paso-N` and separates them with a line; they carry no visible number. Consecutive screenshots inside a step go together in a grid (`.figs`): one per row on a phone; from 40rem, a group of three or more in columns that fill the row, each at most `--width-shot-max` (40rem), all cropped to the same 17:10 box like the old site's «fill». The step is a `step` container, so the grid adds a column each time the row would pass 40rem per screenshot: two at 1440px, three from 81rem of step width, four from 122rem, five from 163rem. A lone screenshot in a step sits under the text at most `--width-shot` (36rem, 634px with the 110 percent root, the old site's size). A pair is sized like a lone one since 2026-11-23: two columns of half the row up to `--width-shot` each, left aligned with the rest of the row empty, so on wide screens it no longer grows (it reached 855px per screenshot at 1920px); its `sizes` value is the single one's (see [Design system components](design-system-components.md)). The video stops at `--width-video`. A screenshot narrower than 1.3 (width over height, such as an item tooltip, which the 17:10 crop cut off) shows whole instead: it keeps the 17:10 box's height and its own width, left aligned (`figs__tall`). A very small screenshot (the uploaded original fits under 480 × 282, the 17:10 box at 480px, which the 634px box stretched and pixelated, such as a 221 × 99 crop of the quest tracker) or a very wide one (at least twice as wide as tall, which the box would cut at the sides) goes as it is since 2026-11-30: its own size up to the column width, never stretched or cropped, at the top left of its cell, on phones too (`figs__loose`). A narrow image taller than that box, like an NPC render, still counts as tall, and the loose rule wins over the tall one, so a small tooltip is not blown up to the box height. A screenshot outside the steps keeps the column width.

**Coordinates over their screenshots.** Torre often ends a step's text with one paragraph per position (`[-8,-4]`, `[-7,-3]`) and below them one screenshot of each. In the grid the chips used to pile up above it and it was unclear which went with which. When the page renders, `coordinatesOverShots` (`src/lib/guides/shot-coordinates.ts`, pure code that never changes what is stored) moves those paragraphs onto the screenshots in order, the first coordinates to the first screenshot, but only when the prose right above a run of screenshots ends in exactly as many paragraphs holding only coordinates (bold, split text runs and non-breaking spaces still count; a paragraph with a link or more text does not; empty paragraphs between them go with them). The first coordinates may also close the sentence that introduces them («Las posiciones son [-9,-3]:», followed by `[-9,0]`), and then that sentence lends its coordinates, but only when the count then matches. With any other count nothing moves. Each such screenshot goes in a `.figs__cell` with its chip 8px above it: on the desktop the chips sit in a row, one over each screenshot, and on a phone each stays with its own. Rich text becomes server-rendered HTML with coordinate chips, a warning callout renders as `Callout` and a tip as Torre's tips. A paragraph that only says «Bonta:» or «Brakmar:» followed by a list becomes that city's panel, with its shield, color and ambience, and both panels sit side by side (`withCityLists`, `CityList`, since 2026-12-07). See [Design system components](design-system-components.md).

### Route map

On the full guide, `QuestRoute` (`src/components/game/QuestRoute.tsx`, its own stylesheet `quest-route.pcss`) wraps the steps with the quest's route on the game's world map: `guideRoute` (`src/lib/guides/route.ts`) turns the steps' coordinates and the quest's stages into stops, and `routeView` (`route-view.ts`) places them on the map tiles of each world visited (`worlds.ts`). From 80rem, with scroll timelines and motion allowed, a camera follows the stop of the step being read, with its NPC or the subzone's landscape, the place and the coordinates; a checkbox switches between following and the whole map, and each pin links to its step. Below 80rem the map sits after step 1; when a step names several places it is a still map. It renders nothing with fewer than two positions, in compact mode, and without map tiles when there is no media domain; it is hidden in print. See [World map and routes](world-map-and-routes.md).

### Step pin and the start sentence

`src/lib/guides/step-nav.ts` holds the step helpers:

- `stepAnchor(index)` is `paso-<n>`, the number a screen reader says from the `<ol>`.
- `stepPin(step)` returns the step's coordinates only when its text does not already name them (coordinates moved onto a screenshot count as named); `GuideSteps` then shows them as a chip at the start of the step, so coordinates entered in the panel are never lost.
- `startSentenceNpc(step, start)` covers a step 1 left without text: the retired Squarespace import moved "Habla con Hupe Esse [7,-19] para empezar la misión." into the summary, so when step 1 has no prose and its coordinates are the start's, the page writes that sentence again (with the NPC from `guideStart(guide)`, the summary's start NPC and coordinates) instead of showing a lone pin.

The "Pasos" side list and its current-step tracking were removed with the v5 single column.

### The ending

`nextQuestCard(quest, guide)` builds the next quest's data from `findNextQuest`, only when the next quest has a published guide. It carries the guide's title and link, the quest's minimum level, the first start position with an NPC name and its coordinates, the first image of the next guide's body in reading order as art (an image block or an image inside a text or callout, inside steps too), and the next quest giver's render and zone landscape. What is missing is left out.

`guideEnding` (`src/lib/guides/ending.ts`, pure code) turns that card, or else the next achievement of the metalogro from `findGuideAchievement`, into the ending: the next stop (`{ kind: 'quest', card }` or `{ kind: 'achievement', title, href, levels, zone }`), the scene (the next quest's landscape, falling back to this guide's zone background), the giver's render, and the achievement's chain when it has more than one quest, linking the achievement page only when it is published.

On the full guide the article ends with `QuestEnd` (`src/components/game/QuestEnd.tsx`, see [Design system components](design-system-components.md)): a dark `section#fin` over that landscape with «¿Terminaste la misión?», the done button and an empty slot for the step notes (`data-notes-add`) when the guide has a DofusDB quest, the next stop as one link, the giver, and the achievement chain. When the guide explains quests the game asks for together (`sharedQuests`), the done button and the dock mark all of them at once instead of the guide's own quest only. The button shows only to Premium; just below, `OverlayPromo` («Esta guía, encima del juego», its own stylesheet `overlay-promo.pcss`) tells everyone else what Premium gives on a guide, with a link to `/premium` and, when `overlayDemo` (`src/lib/guides/overlay-demo.ts`) finds three consecutive steps with text whose first has a screenshot, a mock overlay window over that screenshot cycling those steps (texts cut at 130 characters; CSS only, still with reduced motion); `html[data-premium]` hides it. After `<main>`, a guide with a quest gets `QuestDock`, the phone bar with «Marcar hecha» and «Ir al final». `/compacto` keeps the plain `NextQuestCard` instead of the ending. Following the next stop, its title and giver travel to the next guide's header (a view transition; PageEnhancements focuses the link first for Safari).

### Comments

After the article, inside `<main>`, `QuestGuideView` renders `CommentsSection` (`src/components/game/comments/`) with the guide's Payload id. The page stays ISR: the section holds only the «Comentarios» heading, a sentence and an empty mount (`data-comments="<guide id>"`) whose minimum height keeps the page from moving when the comments arrive. `PageEnhancements` loads the comments island with `import()` when the reader gets near, and the island asks `/api/comentarios` for them. With member accounts off the section is not rendered at all (the API would answer 404); in the closed beta it is rendered `hidden`, and only a signed-in member's browser reveals it (see [Quest comments](../members/quest-comments.md) and [Design system components](design-system-components.md#the-client-island-pageenhancements)).

### Member layers

The guide HTML is the same for every visitor, so everything that depends on the member is an empty slot or a CSS-switched control in that HTML, filled by code that only a signed-in browser downloads. The account button, which exists only with a session, fills the slots through `usePageSlots` (`src/components/site/use-page-slots.tsx`), which looks for them again on each route, and starts the Premium islands through `useAccountStart` (`use-account-start.ts`), each only when the page has what it marks (`whenFound`). `SlugContent` exports `loadQuestGuide`, `QuestGuideView`, `questGuideHasShots` and `questGuideMeta` so `/compacto/<slug>` renders the same guide (see [Compact mode and the in-game overlay](compact-mode-and-overlay.md)).

- **No view switch.** The full guide no longer links compact mode: only `/compacto/<slug>` renders `GuideViewSwitch`, to go back to the full guide.
- **Encima del juego.** `QuestHeader` gets `overlay={{ slug }}` and leaves an empty `data-overlay-guide` slot in its row of buttons (`qhead__acts`). For Premium the account button imports `OverlayPortal` into it, titled with the page's `h1` (see [Compact mode and the in-game overlay](compact-mode-and-overlay.md)).
- **Save.** `QuestHeader` gets `save={{ id }}` and leaves an empty `data-save-guide` slot in that row of buttons. The account button, which exists only with a session, finds the slot on each page and imports `SaveGuidePortal` into it (see [Saved guides and offline copies](../members/saved-guides-and-offline.md)). The «Qué cambió» note Torre writes reaches members through that saved-guide alert, not through the page.
- **Buscar gente.** Outside compact mode `QuestHeader` also gets `board={{ slug }}` and leaves a third empty slot (`data-board-guide`) in that row. With the notice board on, the account button imports `BoardSlots` into it (see [Notice board](../members/notice-board.md)).
- **Quest done.** `QuestHeader` gets the quest's DofusDB ID (`questDofusId`) and the quests explained together (`sharedQuests`), and renders the hidden «✓ Hecha» tag under the title (`QuestDoneTag`, shown only on phones) and, last in its row of buttons, «Marcar como hecha» (`QuestMarkTop`, shown to Premium from 48rem), while the same done button also lives in the end card and the phone dock (above); prerequisite rows that match a DofusDB quest carry its ID in `data-q` (`questHeaderProps` adds `questId`). `html[data-premium]` decides with CSS whether the button or the lock shows; for Premium the account button imports the quest-done island, which enables the button and marks the rows (see [Checklist progress](../checklists/progress.md#quest-done-outside-a-checklist)).
- **Step notes.** After the header the view renders a hidden `<div class="qnotes" data-notes="<guide id>">`, and each step carries its stable key in `data-step`. The account button imports `NotesIsland` into that mount when it finds one, and the island also fills the end card's `data-notes-add` slot (see [Step notes](../members/step-notes.md)).
- **Resume and «¿Con quién juegas?».** For Premium the account button also imports the resume island on every page, which records what the active character last touched for «Seguir donde ibas», and, when the page has a done button or quest rows and the member has two or more characters, the team island (`team-island.ts`, with `guide-who.ts`). On a guide it adds «¿Con quién juegas?»: a button in the header with the characters' faces and «Juegas con …», «Falta …» or «Todos la hicieron»; a row at the ending to change character or mark the quest for another one; a selector dialog with portraits by server (`play-select.ts`); the characters still missing the quest beside «you» on the route map; and, on multi-account servers, a team mode where the done button marks it for all those missing. Changing character changes the site-wide active character. `<html data-team>` is set before paint so the header keeps room for it (see [Team progress](../members/team-progress.md)).

### Metadata

`slugMetadata` (`slug-page.tsx`) uses `guideSeo`: the guide's `seo.metaTitle` and `seo.metaDescription`, or, when empty, the same templates the autofill uses (title, level and XP). It sets the canonical URL to `/<slug>` and Open Graph (`article`, site name, `es_ES`) with the guide's own share card, `/<slug>/og`, drawn with its title over its zone background, and a `summary_large_image` Twitter card. A preview adds `robots: noindex, nofollow`. The page also renders an Article JSON-LD with the card, the guide's creation date and its content date (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).

Before rendering, the route passes the loaded guide through `withSiteLinks`, so Torre's links to his own site become relative where this site serves the path and otherwise point at his Squarespace page, and through `withTitleLinks` with the published titles (`loadTitleLinks`, excluding the guide's own path), which `QuestGuideView` also hands to `questHeaderProps`. `QuestHeader` gets `updated={contentDate(guide).modified}` and shows «Actualizado el …» on the subtitle's line.

## Draft preview

Editors preview a draft from the panel without a secret in the URL; the Payload session protects it.

1. The collection's `preview` button and `livePreview` iframe point at `guidePreviewUrl(slug, origin)`: `/vista-previa?slug=…`, or nothing until the guide has a valid, non-reserved slug. The origin is `NEXT_PUBLIC_SITE_URL` when set, because behind Railway's proxy the request does not know the public domain and the live preview posts messages to that exact origin.
2. `GET /vista-previa` checks the slug (400 otherwise), authenticates the request with Payload (401 without a panel user) and finds the guide as that user, drafts included, or else the achievement page, the Dofus guide, the checklist or the standalone page with that slug (`findPreviewSlug` in `src/lib/guides/preview-target.ts`; 404 if none). Only then does it redirect to `/vista-previa/<slug>` (`previewPagePath`), never to any other address. Achievement pages, Dofus guides, checklists and standalone pages use the same preview URL. Error answers are `text/plain` with `Cache-Control: no-store`.
3. `/vista-previa/<slug>` (`src/app/(frontend)/vista-previa/[slug]/page.tsx`) is `force-dynamic` and the only page that reads the session (`previewUser`, once per request). It renders the same `SlugContent` as `/<slug>` with `previewSource`, which reads the latest draft for that user without any cache, or 404 without a session, so a draft never reaches a page the CDN stores. Its metadata marks it `noindex`. It renders `PreviewBar` (`src/app/(frontend)/PreviewBar.tsx`) on the server just under the site header, with a note and a ghost button whose `GET` form goes to the public `/<slug>`; no public page loads its code. The guide view adds `LivePreviewRefresh`, which renders Payload's `RefreshRouteOnSave` with the browser's origin, so each save in the panel re-renders the page on the server; it renders only in preview, so its JavaScript never reaches visitors.

There is no draft mode and no exit route: leaving the preview is just opening the public address.

## Tests

- `tests/unit/guide-page-data.test.ts` covers `guideLevel`, `questHeaderProps` (subtitle parts with "Misión k de n" from the achievement page or DofusDB, the giver's renders and name, prerequisite rows and links, needs items and notes, a note repeating an item with its quantity left out, the XP range, Torre's zone, level and rewards winning field by field, a 0 removing a figure, level tiers, Torre's reward lines as a fallback; notes that name a game item becoming item rows with their quantity and parenthesis, blocks opened by a colon keeping their notes, quest items without copy, hidden items and conflicting notes staying as notes, title links on prerequisites and notes; reward lines that name an item becoming reward items, merged or added, in tiers too, and linked to the page with their name), `questGiverId`, `prerequisiteQuestIds`, `guideContent` with and without steps (order, loose blocks, fight blocks, image priority in document order, skipped images, video titles, `srcset`), `nextQuestCard` and `guideSeo`.
- `tests/unit/guide-step-nav.test.ts` covers stable anchors and the pin rule.
- `tests/unit/guide-page-entry.test.tsx` checks that the compacted entry paints the same page, that a long guide whose quest asks for hundreds of items fits the cache easily, and the cases without a quest, without a next quest or with a next guide without screenshots.
- `tests/unit/guide-slug.test.ts`, `tests/unit/guide-preview.test.ts` and `tests/unit/revalidate-guides.test.ts` cover reserved slugs, preview URLs and origins, and the revalidation hooks.
- `tests/integration/guide-page-queries.test.ts` runs the queries against Postgres: the published guide with its quest and rewards populated; no draft-only guide for a visitor; no result for unknown, malformed or reserved slugs; the latest draft in preview with a user and none without; links only to published prerequisite guides; the NPC with its renders; the next quest and its published guide.
- `tests/e2e/guia.spec.ts` runs against the seeded guides (`pnpm seed:e2e`, `tests/e2e/seed/guides.ts`): the header with NPC, subtitle and columns; the zone landscape in view at the top behind the header; the NPC looking at the title from its right, whole and with room above, and a very wide NPC never covering the title or widening the page; Prerrequisitos and Necesitarás side by side with Recompensas below, stacked on mobile; Necesitarás notes read top to bottom in their columns with every note's text starting at the same offset; «Empieza con» under the title and the one-crumb breadcrumb on mobile; «Empieza con» with the name and coordinates and no NPC column when there is no render; a dungeon note with the boss it names or the dungeon icon; a note naming a game item the guide does not link («1 x Pico de tofu.») shown with the items, with its icon and a copyable name, and not as a note; everything 10 percent bigger from 1024px; introduction, steps without numbers, titles or checkboxes, and closing; the fight block; the guide ending with the next quest as a scene only when its guide is published, and its title and giver travelling to the next guide's header; one left-aligned, full-width column with the steps separated by a line; a pair of step screenshots at 634px each at most in 17:10 from 1440px up to 2560px, leaving the end of the row empty, one per row on mobile; a group of three or more filling the row without passing 40rem; and a lone one under the text at 634px at most; a tall screenshot shown whole at its row's height; each coordinate at the end of the text over its screenshot, in a row on the desktop and next to its own on a phone; the subtitle breaking between its parts on a phone, never starting a line with the dash; the header hues, the diamond wells, the callouts and Torre at each width; the rewards bag with the keyboard (Enter opens, Esc and tabbing out close), open in the page on mobile, visible without JavaScript, without horizontal scroll at any width and inside the window after a resize; a guide without steps read as prose; SEO, canonical and Open Graph; 404 with `noindex`; site routes winning over `/[slug]`; the fullscreen viewer showing the original, enlarged without cropping, stepping from one screenshot to the next with focus ending on the last one shown; the video facade at 390 px; copying a coordinates chip; axe WCAG 2.2 AA in Arcano dark and light with the bag open and closed; and preview (inactive without a session, the draft never on the public page even with a session, the preview never stored with `s-maxage`, the draft with `noindex` and an exit button with one, no preview JavaScript for visitors).
- Lighthouse CI measures `/seis-pies-bajo-tierra` next to the home page, an achievement page and `/metalogros`. See [Performance budgets](../testing/performance-budgets.md).

## Related pages

- [Writing a quest guide](../cms/guide-authoring.md)
- [Guide body blocks](../cms/blocks.md)
- [Collections and access](../cms/collections.md)
- [Design system components](design-system-components.md)
- [World map and routes](world-map-and-routes.md)
- [Compact mode and the in-game overlay](compact-mode-and-overlay.md)
- [Team progress](../members/team-progress.md)
- [Quest comments](../members/quest-comments.md)
- [Achievement page](../achievements/achievement-page.md)
- [DofusDB game data refresh](../data/dofusdb-refresh.md)
- [Request pipeline](../architecture/request-pipeline.md)
- [Media storage](../media/storage.md)
