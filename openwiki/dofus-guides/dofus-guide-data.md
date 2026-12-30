---
type: data-model
title: Dofus guide data model
description: The dofus-guides collection (one guide per Dofus, with Necesitarás groups, ordered achievement and quest parts, an optional step-by-step body, video and checklist) and the dofus-guides-index global, with their access rules, shared root slugs, cache tag and migrations, plus the pure views derived from them (the path to the egg, shared dungeons, planner cards, places art, the Dofus way and the travel script).
tags: [dofus-guides, payload, collections, globals, slugs, cache, view-transitions]
sources:
  - id: openwiki-source-b5ebd1b0d78d15bedec5d16c
    resource: repo://src/collections/content-date.ts
  - id: openwiki-source-153285322f1fa0bfb7572570
    resource: repo://src/collections/delete-guard.ts
  - id: openwiki-source-708be0163b21a8d064e79c3c
    resource: repo://src/collections/DofusGuides.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-2de0435ed289d1d9851c5592
    resource: repo://src/collections/public-change.ts
  - id: openwiki-source-24de97f928cdb5ae90f176b5
    resource: repo://src/collections/published-collection.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-a93f1ff2ed8916a30885274d
    resource: repo://src/collections/root-slug.ts
  - id: openwiki-source-03c3a5f04c11ef281ccd09b3
    resource: repo://src/components/dofus-admin/DofusCardPreview.tsx
  - id: openwiki-source-b450986b88b66a930e94b109
    resource: repo://src/globals/DofusGuidesIndex.ts
  - id: openwiki-source-98fb658ab637ba5e751fb194
    resource: repo://src/lib/dofus-guides/cache.ts
  - id: openwiki-source-2a4f8db33f6922e975c90112
    resource: repo://src/lib/dofus-guides/cards.ts
  - id: openwiki-source-9c81b515d209a3ac7b95cba8
    resource: repo://src/lib/dofus-guides/color.ts
  - id: openwiki-source-2237e095c005029df3a25713
    resource: repo://src/lib/dofus-guides/egg.ts
  - id: openwiki-source-174a8ca60339af6e6c022a42
    resource: repo://src/lib/dofus-guides/links.ts
  - id: openwiki-source-651d65b97f9c21955a79c567
    resource: repo://src/lib/dofus-guides/need-groups.ts
  - id: openwiki-source-af2465572edd8138ad48c4b8
    resource: repo://src/lib/dofus-guides/page.ts
  - id: openwiki-source-eafaaee9a91b1adc667cea17
    resource: repo://src/lib/dofus-guides/places.ts
  - id: openwiki-source-103e36851b256d561f7bbe2b
    resource: repo://src/lib/dofus-guides/queries.ts
  - id: openwiki-source-034e2dcc9141c9a74e8506c7
    resource: repo://src/lib/dofus-guides/shared-dungeons.ts
  - id: openwiki-source-c7d7120f906b7a38fb02fab5
    resource: repo://src/lib/dofus-guides/steps.ts
  - id: openwiki-source-9660b854ff872f4ab63d720d
    resource: repo://src/lib/dofus-guides/strings.ts
  - id: openwiki-source-e8cf7a85dcb32c6374c2e99e
    resource: repo://src/lib/dofus-guides/travel-script.ts
  - id: openwiki-source-53fbb8d871c3c2bc78119d93
    resource: repo://src/lib/dofus-guides/travel.ts
  - id: openwiki-source-bf0e8dbcc2f76499124252fe
    resource: repo://src/lib/dofus-guides/way-script.ts
  - id: openwiki-source-f71271a82c3ff89e77fb1685
    resource: repo://src/lib/dofus-guides/way.ts
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-dc75d15d5eb9ed82ac1d5f2b
    resource: repo://src/lib/planner/queries.ts
  - id: openwiki-source-01f990e0303471b855257171
    resource: repo://src/lib/site/data-cache.ts
  - id: openwiki-source-923f2de442e5ba235acca1ce
    resource: repo://tests/integration/dofus-guides.test.ts
  - id: openwiki-source-1ee82b60b6d78b5a8ef28299
    resource: repo://tests/unit/dofus-guide-dungeon-entries.test.ts
  - id: openwiki-source-17fc3d83b00f0267e2dab471
    resource: repo://tests/unit/dofus-guides-collection.test.ts
  - id: openwiki-source-1e12278c7c763b31645f4aca
    resource: repo://tests/unit/dofus-guides-index-global.test.ts
  - id: openwiki-source-558cf3dfa70f536c3db87b11
    resource: repo://tests/unit/dofus-need-groups.test.ts
  - id: openwiki-source-bf9fb1ff7357ca38b1ad1283
    resource: repo://tests/unit/revalidate-guides.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Dofus guide data model

Torre's Dofus guides say what each Dofus asks for and which achievements and quests give it. They live in the `dofus-guides` collection (`src/collections/DofusGuides.ts`, "Guías de Dofus" in the panel group «Contenido», searchable by name, slug and aliases), one document per Dofus. Each published guide renders at `/<slug>` (see [Dofus guide page](dofus-guide-page.md)), and every guide, published or not, has a card on `/guias-dofus` (see [Dofus guides index and menu](dofus-guides-index.md)). The first guides came from Torre's old Squarespace site through a one-off import, since retired.

An achievement in a Dofus guide shows either the quests of its achievement page, read at render time, or the quest rows Torre wrote for that guide, as his own text with the guides each row links (`pageQuests` and `ownQuests`, below). Loose quests point to quest guides or carry his own text and link.

## Editorial rules

The collection is built with `publishedCollection` (`src/collections/published-collection.ts`), which gives every collection Torre edits and publishes at `/<slug>` the same drafts, access, shared slug check, slug redirects, «Actualizado el» date and cache hooks; `DofusGuides.ts` passes only its fields, its delete rule (`canDelete`), its revalidation hooks and its `beforeDelete` guard (see [Collections and access](../cms/collections.md)):

- **Drafts** with up to 50 versions per document (`versions: { drafts: true, maxPerDoc: 50 }`).
- **Access**: `readPublishedOrAll` (panel users read drafts, visitors only `_status: published`); create and update need a panel user. Delete is `adminOrNotImported('importSnapshot')`: an admin deletes any guide, an editor only one without an import snapshot (the retired import created the first ones); a duplicate drops `importSnapshot`, `originalUrl` and the Dofus item (`clearOnDuplicate`), so the copy is the editor's, and its slug gets a free «-copia» address (`copySlugOnDuplicate`). A `beforeDelete` hook (`refuseReferencedDelete('dofus-guides')`) refuses to delete a guide a checklist points at. See [Admin panel](../cms/admin-panel.md).
- **Locked fields**: the Dofus item (`dofus`) and `order` take `lockedOnceSet`: anyone fills them while empty, only an admin changes a saved value.
- **Preview**: `pagePreview`, with the «Móvil», «Tableta» and «Escritorio» live preview sizes and `preview`, both through `guidePreviewUrl`, the same `/vista-previa` route as quest guides.
- **Default order**: `order`. The default columns are name, order, state, status and updated date.

Two states matter and they are different things. `_status` (draft or published) is Payload's version status. `state` (`published` or `preparing`, the shared `stateField` from `src/collections/achievement-fields.ts`) is Torre's: a Dofus "En preparación" has a card on the index and an entry in the menu, but no page and no link.

## Fields

| Field | Type | Notes |
|---|---|---|
| `dofus` | relationship to `items`, unique | The Dofus item of the game data, labelled «Dofus del juego» in the panel. Its image, with Torre's correction, is the egg on the card, the header and the menu unless `egg` is set |
| `egg` | upload to `media` | «Huevo», optional: Torre's own egg, which wins over the Dofus item's image on the index card, the menu, the checklist poster and the guide header (`dofusEgg` in `src/lib/dofus-guides/egg.ts`) |
| `name` | text, required, localized | The card and page title |
| `slug` | text, required, unique, indexed, not localized | `/<slug>`, the same as on Torre's site (`dofus-abisal`). Validated by `validateSlug` from quest guides; in the sidebar |
| `state` | select | `published` or `preparing` (see above) |
| `order` | number, required | Position in the index, the menu and previous/next; 1 is first |
| `level`, `tag`, `color` | number, select, text | One row. `tag` is `primordial` or `event` (labels "Primordial" and "Evento"), or empty; it drives the index filters. `color` is the glow behind the egg, validated by `validateColor` (`src/lib/dofus-guides/color.ts`) as a six-digit hex such as `#2a5aaa`, in the browser too, with a color picker in front of the field (see [Panel dashboard and editing aids](../cms/panel-editing-aids.md)) |
| `aliases` | text, localized | Other names, matched by the index search |
| `prerequisites` | rich text, localized | Torre's text with its links |
| `needs` | group | Necesitarás: an optional `title` (empty means "Necesitarás"), an optional `note` over all of it, and `groups` (below) |
| `rewards`, `intro`, `outro` | rich text, localized | |
| `parts` | blocks | The achievements and quests, in order (below) |
| `body` | blocks | "Paso a paso", for step-by-step guides such as the Piñata de pino. Uses the quest guide blocks: rich text, image, video, callout, fight, table and step (see [Guide body blocks](../cms/blocks.md)) |
| `video` | text | Optional YouTube URL, validated like the video block (`validateOptionalVideoUrl`), in the browser too through `OptionalVideoUrlField` |
| `videoPoster` | upload to `media` | The video's poster, stored in Media so the page never fetches it from YouTube |
| `checklist` | group of `name` and `url` | The checklist card on the page; `url` is validated by `validateOptionalUrl` |
| `importSnapshot` | json, hidden | What the retired Squarespace import last wrote per field; it now only marks the guides that import created. Built by `importSnapshotField()`: only an admin can change it and only a panel account can read it (`importMarkerAccess`), so an editor cannot empty it to delete an imported guide and the public API never returns it |
| `originalUrl` | text | The Squarespace URL, folded in «Datos técnicos: enlace antiguo» in the «Ajustes» tab. Only panel accounts read it (`access.read: isPanelUserField`): it belongs to the old site, so the public API does not return it |
| `contentUpdatedAt` | date, hidden | When a panel user last published a content change (`trackContentDate`); the page's «Actualizado el» date (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)) |

The form starts with the `DocContext` card («Guía de Dofus» and a link to its page) and then the Dofus item and name; the state and slug sit in the sidebar. The rest goes in four unnamed tabs, which only order the form, each with a help line under its name:

- «Contenido»: intro, parts, body and outro, in the order the page reads.
- «Ficha y tarjeta»: `DofusCardPreview` on top, the `/guias-dofus` card as it will look with the egg glow in the chosen color, the name, level and tag as `DofusGallery` draws them (it draws neither the egg, which comes from the Dofus item or the upload, nor its place, which ships with the code in `places.ts`); then level, tag and color in one row, egg, prerequisites, rewards, aliases, checklist, video and poster.
- «Necesitarás».
- «Ajustes»: `order`, and `originalUrl` folded in «Datos técnicos: enlace antiguo».

An achievement part's «Qué misiones enseña» choice (`pageQuests`) is drawn with `OptionCards`, two cards that say what each option does; it stores the same checkbox. See [Panel dashboard and editing aids](../cms/panel-editing-aids.md#the-writing-kit).

### Necesitarás groups

`needs.groups` is an array of groups, each with:

- `name`: required, chosen from a fixed list (`NEED_GROUPS` in `src/lib/dofus-guides/need-groups.ts`): «Combates», «Mazmorras», «Recursos», «Equipables», «Consumibles», «Oficios», «Emotes», «Logros» and «Otros», the order of the guides Torre has well arranged. The page renders groups in that order, and a group added in the panel lands in its place in that order. The panel labels each row by its group («Grupo 3: Consumibles»).
- `subtitle`: optional, localized, shown under the group name above its rows, such as «1 x Mazmorra» or «Dependiendo de tu nivel».
- `rows` of two block types:

- `needItem`: an `item` relationship to `items`, a required `quantity` (at least 1, default 1), a localized `name` and a short `note` such as "(solo empezarla)". A row without a linked item must have a name (`validateNeedName`), or it would render empty. The `item` field carries «Buscar un objeto» (`itemPickerComponents`), so Torre can link any game item, not only those quests use (see [Item picker](../cms/dofusdb-item-picker.md)).
- `needNote`: a required localized rich `text` for what is not an item, such as a job, a dungeon or kamas.

Before migration `20261114_163904_needs_group_select` the group name was free text. The migration moved the old name to `subtitle` and derived the group from it (see [Database](../data/database.md)). `itemGroup` maps a DofusDB item supertype to «Recursos», «Consumibles» or «Equipables»; the achievement page uses it to tell equipment apart. Those three are `COPIED_NEED_GROUPS`, the groups whose rows are all items: in them a `needNote` that starts with a quantity («1 x Pandasahi o 1 x Pandaporo») is split into items that render and copy like linked ones, unless it carries something else in parentheses (`namedNeeds` in `page.ts`).

#### The dungeons a guide asks for

`dungeonNeedEntries` (`src/lib/dofus-guides/page.ts`) reads the dungeons a guide's Necesitarás asks for, one entry per dungeon in the guide's order, for the [Dofus planner](../members/dofus-planner.md). It looks only at `needNote` rows that the page also shows as a dungeon. A note that opens with a level range before a colon («Nivel 80 al 114: Malefíscof.», «Nivel 180+: …») joins the notes with a range right before it in the same group as one entry with several options, each keeping its range as Torre wrote it; any other dungeon note, or a new group, starts a new single-option entry. Item rows neither split nor count. A guide without Necesitarás has none.

### Parts

`parts` holds five block types, rendered in the order Torre puts them:

| Block | Holds | Example |
|---|---|---|
| `dofusAchievement` | a required `achievement` (an achievement page), a `note`, and the own quest fields below | A single achievement with its quests |
| `dofusMetalogro` | a required `name` and an array of `achievements`, each with a `note` and the own quest fields. The panel calls it «Grupo de logros» so it is not confused with the metalogros of the menu, which have their own page; the slug stays | "Un comienzo ejemplar" in the Plateado |
| `dofusQuests` | an optional `title` and an array of `quests`, each with a quest guide, a `title` (empty means the guide's title), a `link` and a `note`; a row needs its guide or, when it is not a quest, Torre's text (`validateLooseQuest`) | "También algunas misiones random" |
| `dofusQuest` | one required quest guide, a `title` and a `note` | A quest that is a step on its own, such as the Nebuloso's gods |
| `dofusNote` | required rich `text` | One of Torre's tips between achievements |

Each achievement (alone or in a metalogro) carries `ownQuestFields`:

- `pageQuests` («Qué misiones enseña», two option cards; «Las de su página de logro» by default): the quests come from the achievement page, where they are edited.
- `ownQuests` («Tus misiones»), shown only when `pageQuests` is unchecked: Torre's rows in his order, each with a required localized `title` as he wants it shown («La fatalidad - El destino - La rivalidad»), the quest `guides` it links (several when he joins alternatives) and a `note`. Unchecked with no rows means no quests. They count in the guide's and the index's figures.
- `link`: his link to the achievement on his old site (`/en-marcha-hacia-la-aventura`), used while the achievement page is «En preparación».

A hand-written `link` (on an achievement or a loose quest row) must be a site path or an http(s) address (`validateSiteLink`, using `siteOrWebHref` in `src/lib/dofus-guides/links.ts`); anything else is rejected, and the page draws only a link that passes the same check.

Short table names keep Postgres's 63-character limit: the metalogro's achievement array has `dbName: 'dofus_meta_ach'`, and the own quest arrays `dofus_ach_quests` and `dofus_meta_ach_q`. The panel's block picker shows a thumbnail for each part and «Necesitarás» row (see [Guide body blocks](../cms/blocks.md#picker-thumbnails)).

## Views derived from a guide

Next to the collection, `src/lib/dofus-guides/` holds pure modules that turn the same parts and lists into what other screens draw. They read nothing themselves; the readers in `queries.ts` gather the documents as a visitor and hand them over.

- **The path to the egg** (`steps.ts`): `dofusSteps(parts, slug)` builds the index card's path from the same `partViews` as the guide page, so both say the same thing. With several achievements the steps are the achievements in order, each with its quest count and icon; with one achievement that has quests, its quests; with no achievement, the loose quests, or a single «follow the guide» step. Every step links into the guide (`/<slug>#<stop id>`, from `pathStops` in `path-view.ts`), `more` counts the quests the guide asks for beyond its achievements, and `readDofusSteps` adds the first published checklist of each Dofus. See [Dofus guides index and menu](dofus-guides-index.md).
- **Shared dungeons** (`shared-dungeons.ts`): `sharedDungeons` keeps the dungeons that the Necesitarás of two or more published Dofus ask for, most-shared first and Torre's order on ties, and `isShared` says whether two of the Dofus a reader picked share one. `readSharedDungeons` counts only single-option dungeon entries (a level-dependent choice does not count) and names each by its first boss through `chooseDungeonBosses`; the «¿Vas por varios a la vez?» island filters them.
- **Places art** (`places.ts`): `DOFUS_PLACES` maps a guide slug to the name of its art in `public/img/dofus`, built by `scripts/build-dofus-places.ts`. `dofusPlace(slug)` returns the game place at 800 and 1600 px wide and the large egg; a Dofus missing from the map is drawn with its color and its item's egg. `bossFigure` returns a full-body boss drawing for the six IDs in `BOSS_FIGURES`; any other boss uses its smaller game image.
- **Planner cards** (`cards.ts`): `dofusCards` gives one card per published guide, in Torre's order, with its egg, color, the egg line contrasted to 3:1 in each mode (`eggLine`), tag label and meta (see [Dofus planner](../members/dofus-planner.md)).
- **The Dofus way** (`way.ts`): when a reader opens a quest from a Dofus guide, the guide writes a `DofusWay` (its egg, art, places, stops and quests, and the guides of its prerequisite quests) to `sessionStorage` under `DOFUS_WAY_KEY`. The quest page reads it: `wayScript` (`way-script.ts`) fills the path bar and breadcrumbs before the first paint, and the ending island reads it afterwards. Quest guides stay the same for everyone instead of carrying every Dofus path; a quest reached from elsewhere renders as usual. See [Dofus guide page](dofus-guide-page.md).
- **The travel script** (`travel-script.ts`, constants in `travel.ts`): `tripScript(body)` is an inline ES5 script, shared by the gallery `/guias-dofus`, each guide and its quests, that crosses pages with a cross-document view transition. On `pageswap` and `pagereveal` it names the parts that travel between the two pages in a style sheet of its own (React would otherwise overwrite the names while hydrating), marks `<html data-travel>` while it lasts and fires `dofus-travel-end` for the islands. Timings live in `dofus-travel.pcss`. Running inline before the first paint keeps it out of the script budget.

## One slug space at the root

Dofus guides share `/<slug>` with quest guides, achievement pages, metalogros, checklists, standalone pages and the class and dungeon pages. `dofus-guides` is one of the eight `ROOT_SLUG_COLLECTIONS` in `src/collections/root-slug.ts`, and the collection runs `rejectSharedSlug('dofus-guides')` in `beforeValidate`: a slug another of the eight collections uses, stored or in its latest draft, is rejected with a message naming the owner ("una guía de Dofus" from the other side), and so is a source of the legacy redirect table. `/guias-dofus` is a reserved route segment, so no document of any of the eight can take it. Unlike the achievement pages, a Dofus guide's slug is never filled automatically. When a published guide changes its slug, `trackSlugMove` and `applySlugMove` add a redirect from the old address (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)). See [Achievement data model](../achievements/achievement-data.md#one-slug-space-at-the-root).

## The index global

`dofus-guides-index` (`src/globals/DofusGuidesIndex.ts`, "Índice de guías de Dofus" in the «Contenido» group) holds the index's only hand-written content: a localized rich-text `intro` under the page title. Anyone can read it and panel users can update it. The cards themselves come from the collection.

## Cache and revalidation

Dofus guide data is cached for a day, like all the data cache (`src/lib/site/data-cache.ts`), under two kinds of tag; `src/lib/dofus-guides/cache.ts` holds only the list tag. The `dofus-guides` collection tag (`DOFUS_GUIDES_TAG`) marks the lists every page reads: the header menu, the index, the counts and search. Each guide page's own read carries `docTag('dofus-guides', slug)` and `dataTag('dofus-guides')` (`src/lib/site/doc-tag.ts`). The hooks in `src/collections/revalidate-guides.ts` expire only what a save changed for a visitor (see [Cache revalidation](../architecture/cache-revalidation.md)):

| Saved or deleted | Tags expired |
|---|---|
| A Dofus guide, only its own fields (intro, body, outro, rewards, prerequisites, video, poster, Squarespace URL, import snapshot, content date) | Its own page's `docTag` and the sitemap |
| A Dofus guide, any other published change | `dataTag('dofus-guides')`, `dataTag('checklists')` (a checklist takes its egg, color and breadcrumb from its Dofus guide) and the sitemap; also the `dofus-guides` and `checklists` list tags when a field the lists read changes (`DOFUS_LIST_FIELDS`: status, name, slug, state, order, level, tag, color, aliases, Dofus, egg, parts…) |
| The index global | `revalidateDofusGuides`: the `dofus-guides` list tag and data tag |
| A quest guide | `dataTag('dofus-guides')` among others, and the `dofus-guides` list tag when its title, slug, quest, level or status changes |
| An achievement page | `dataTag('dofus-guides')` among others, and the list tag when a field the lists read changes |
| A checklist | `dataTag('dofus-guides')` (a Dofus guide links its checklist once it is published), except when the change touches only fields no Dofus guide reads: its own page's fields (`CHECKLIST_OWN_FIELDS`: steps, completedBy, prerequisites, ambience, import snapshot, content date) and the soul fields other checklists read (`CHECKLIST_SOUL_FIELDS`: kind, soulsQuest, soulOverrides) |
| A changed or deleted Media file | Everything, because the file may be an icon or render on any page |

A draft save, or a save of a guide that was never published, expires nothing (`src/collections/public-change.ts`); publishing, unpublishing and deleting always count as list changes. When a lookup inside a hook fails, the hook falls back to expiring everything the collection shows (`revalidateDofusGuides`, `revalidateGuidePages` and `revalidateChecklists` for a Dofus guide). Outside a Next request (scripts, tests) `revalidateTag` throws a "static generation store missing" invariant; `expire` only records it with `noteStalePages` (`src/lib/site/stale-pages.ts`) so the script can warn on exit. Writes made outside the server, such as a script, show within a day or at the next deploy.

## Migrations

- `20261110_000232_dofus_guides` creates `dofus_guides` with its locales and relations, the Necesitarás group tables, one table per part and body block, `dofus_meta_ach`, and the `_dofus_guides_v` version tables.
- `20261110_052805_dofus_guides_import` adds `video_poster_id` and `import_snapshot`.
- `20261110_131101_dofus_guides_index` creates the global's tables.
- `20261114_163904_needs_group_select` turns the group name into the fixed list and keeps the old name as the subtitle.
- `20261115_132426_dofus_torre_quest_rows` adds `pageQuests`, `ownQuests` and `link` to the achievement parts, and `title` and `link` to the loose quest rows.
- `20261115_191357_editable_missing_fields` adds the `egg` upload.

See [Database and migrations](../data/database.md).

## Tests

- `tests/unit/dofus-need-groups.test.ts`: the fixed list, `headingGroup` and `itemGroup`.
- `tests/unit/dofus-guide-dungeon-entries.test.ts`: `dungeonNeedEntries`, one entry per dungeon note in order, consecutive level-range notes as one entry with several options, a new group starting a new entry, and no entry without Necesitarás.
- `tests/unit/dofus-guides-collection.test.ts`: the panel group, drafts and versions, access, the shared slug space and the reserved `/guias-dofus`, preview, every field and its validation, the part and body blocks, the hidden import snapshot.
- `tests/unit/dofus-guides-index-global.test.ts`: the global's group and access, the rich-text intro, and that saving it expires the cache.
- `tests/integration/dofus-guides.test.ts`: visitors read only published guides and cannot write; Necesitarás groups and parts are saved in order; a Dofus guide cannot take a quest guide's slug or the reverse, nor a site route.
- `tests/unit/revalidate-guides.test.ts`: which tags each hook expires.
