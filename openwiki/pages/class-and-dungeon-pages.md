---
type: feature
title: Class and dungeon pages
description: The `class-pages` and `dungeon-pages` collections where Torre edits his class builds and dungeon pages before they have a public page, and the menu-list code built for them that the header no longer calls.
tags: [pages, payload, navigation, squarespace, classes, dungeons]
sources:
  - id: openwiki-source-97b983a867f232780d665912
    resource: repo://src/collections/ClassPages.ts
  - id: openwiki-source-456fa8d56bb86f8a4a80bff2
    resource: repo://src/collections/DungeonPages.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-2de0435ed289d1d9851c5592
    resource: repo://src/collections/public-change.ts
  - id: openwiki-source-24de97f928cdb5ae90f176b5
    resource: repo://src/collections/published-collection.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-899ad2bd146eda3e8bb742c7
    resource: repo://src/collections/section-pages.ts
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-b2c6274265baf86e81c153a5
    resource: repo://src/lib/section-pages/cache.ts
  - id: openwiki-source-39ac60cdefd49a99f4f1f88c
    resource: repo://src/lib/section-pages/nav.ts
  - id: openwiki-source-771de7318e6d8f1525d0a4f1
    resource: repo://src/lib/section-pages/queries.ts
  - id: openwiki-source-2d2abaa0e342ff94984403f3
    resource: repo://src/lib/site-pages/editor.ts
  - id: openwiki-source-f388fec8a6ac97cf6b55ef10
    resource: repo://tests/integration/section-pages.test.ts
  - id: openwiki-source-bd71cec4b2724179748d174d
    resource: repo://tests/unit/section-nav.test.ts
  - id: openwiki-source-ead0a954a62073d6b4b2a256
    resource: repo://tests/unit/section-pages-collections.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Class and dungeon pages

Torre's class pages (backlog S-10) and dungeon pages (S-11) live in two Payload collections, `class-pages` («Clases») and `dungeon-pages` («Mazmorras»), in the panel's «Contenido» group after the standalone pages. Neither has a public page in this app yet. For now they let Torre prepare the content and decide what the menu's class and dungeon lists show and where each entry leads, which is still his Squarespace site.

## One factory for both collections

`sectionPageCollection(options)` in `src/collections/section-pages.ts` builds both collections from the same field set on top of `publishedCollection` (`src/collections/published-collection.ts`), the shared mold of every collection Torre edits and publishes at `/<slug>`, the way standalone pages are built (see [Standalone pages](standalone-pages.md)):

- **Access and versions.** Drafts with up to 50 versions per document, `readPublishedOrAll` (visitors read only what is published, panel accounts also drafts), create and update for panel accounts, and delete through `adminOrNotImported('importSnapshot')`: an editor deletes only what the import did not bring, an admin anything (see [Admin panel](../cms/admin-panel.md)).
- **Slug.** A required, unique, non-localized slug in the sidebar, validated like quest guide slugs, with Torre's Squarespace slugs (`feca-1`, `mazmorra-crunchidor`). Both collections are in `ROOT_SLUG_COLLECTIONS`, so `rejectSharedSlug` keeps their slugs apart from every other page at `/<slug>`, and in `SLUG_REDIRECT_COLLECTIONS`, so a published slug change stores a redirect (see [Achievement data model](../achievements/achievement-data.md#one-slug-space-at-the-root) and [Redirects, sitemap and robots](../operations/redirects-and-seo.md)).
- **State.** The shared `state` field, single-valued. Its validator refuses «Publicada» with the message that the page does not exist here yet, so every document stays «En preparación». `legacyHref` («Enlace en Squarespace») shows only while the state is «En preparación», folded inside «Datos técnicos» (summary «enlace antiguo») at the end of the «Dónde va» tab.
- **Menu.** «Sale en el menú» (`inMenu`, ticked by default) and «Nombre en el menú» (`menuName`, optional and localized) decide whether and how the entry appears in the menu list.
- **Content.** The form opens with the `DocContext` card («Qué es y dónde se ve»: «Clase» or «Mazmorra», and that its page on this site comes later, so the menu leads to Squarespace for now). Then `pageEditorTabs` (`src/lib/site-pages/editor.ts`, shared with standalone pages) arranges the fields in unnamed tabs that change nothing stored: «Contenido» with the title and the body, which uses the quest guide blocks (rich text, image, video, callout, fight, table and step); «Dónde va» with «Sale en el menú», «Nombre en el menú» and the `WherePreview` of the address and of the menu entry; and «En Google» with the `seoGroup` (a title and a description of at most 160 characters, each saying what fills it when empty) and the `SearchPreview` of the result. A hidden `importSnapshot` records what the import last wrote, only an admin can change it and only panel accounts can read it (`importMarkerAccess`; since an external audit on 2026-12-07 the public API neither returns it nor filters by it), and it is cleared on duplicate.
- **Hooks.** From `publishedCollection`: `beforeValidate` runs `rejectSharedSlug`, `beforeChange` and `afterChange` record and apply slug moves (without the «Actualizado el» date, which only collections with a public page carry), and `sectionPagesRevalidation(slug)` (`src/collections/revalidate-guides.ts`, built on `publicRevalidation` in `src/collections/public-change.ts`) adds a `beforeChange` that reads the published row, an `afterChange` that compares it with the new one, and an `afterDelete`. The `section-pages` cache tag expires only when what visitors see changes: a published document is saved with different content, published, unpublished or deleted. Saving a draft or autosaving expires nothing. A failed lookup falls back to expiring the tag and logs the error.

There is no live preview, since there is no page to preview. The publish status line in the sidebar (`withPublishStatus`) says, for a published version «En preparación», whether the menu takes visitors to the Squarespace page or keeps its usual link (see [Panel dashboard and editing aids](../cms/panel-editing-aids.md)). The dashboard lists preparing class and dungeon pages like the other small collections.

Each collection adds its own fields:

| Collection | File | Extra fields |
|---|---|---|
| `class-pages` | `src/collections/ClassPages.ts` | A «Builds» tab before «Contenido» with `pvmBuilds` and `pvpBuilds`: rows with an optional localized name (only the row label in the panel), a required image in Media and an optional link validated as a web address, usually the build on Dofusbook. Most class pages are only builds; the Yopuka and Selotrop pages are long guides in the text tab |
| `dungeon-pages` | `src/collections/DungeonPages.ts` | An optional `dungeon` relationship in the sidebar to the DofusDB `dungeons` collection, which gives its bosses and level. The slug is `dungeon-pages` because `dungeons` is the game data collection |

The delete guard counts a class page's build images and body images, and a dungeon page's body images, as uses of a Media file. The panel texts live in `src/lib/section-pages/strings.ts`. The schema arrived in the `20261116_122735_class_and_dungeon_pages` migration.

## The menu's class and dungeon lists

`src/components/site/nav.ts` keeps the built-in lists, `CLASSES` (the 19 classes, Feca and Yopuka with `-1` in their slugs) and `DUNGEONS` (eight dungeons), each entry a `SectionLink` with its slug and a `legacyHref` link to Squarespace. `classLinks(docs)` and `dungeonLinks(docs)` put the published documents on top of them through `sectionNavLinks` (`src/lib/section-pages/nav.ts`, pure code):

- With no documents, the built-in list is returned as it is.
- A built-in entry whose slug has a published document takes the document's «Nombre en el menú» if any, and its link: `/<slug>` when its state is «Publicada», otherwise its «Enlace en Squarespace», otherwise the built-in link. An entry Torre takes out of the menu disappears.
- A published document with no built-in entry joins the list with its menu name or title, but only when it is in the menu and has somewhere to lead.
- Everything is sorted by name with a Spanish collator.

`readSectionNav(payload, collection)` (`src/lib/section-pages/queries.ts`) reads as a visitor (`overrideAccess: false`, `draft: false`, `_status` published) only the fields the menu needs.

Since the header redesign, where each section opens a game scene, nothing on the site calls `readSectionNav`, `classLinks` or `dungeonLinks`: the layout's `loadSectionNav` read in `src/app/(frontend)/site-data.ts` was removed, and with it the menu phrase that counted the classes and dungeons. Clases and Mazmorras start as «Próximamente» in «Navegación», so they stay out of the menu; unticked, each is a plain link to its address in `SECTION_CODE` (Clases to Torre's `clases-1` page, Mazmorras to the Crocantería page, `DUNGEONS[1]`). The collections' hooks still expire the `section-pages` tag (`SECTION_PAGES_TAG`, `src/lib/section-pages/cache.ts`), which no cached read uses any more, and the panel's `DocContext` and publish status texts still speak of the menu leading to Squarespace. The list code stays covered by its tests. See [Site header, footer and search](../frontend/site-shell-and-search.md) and [Site settings, index texts and navigation](../cms/site-copy.md).

## Where the content came from

Torre's class and dungeon pages were brought from Squarespace before the cutover by `pnpm import:section-pages`, which created each one as a draft «En preparación» with its Squarespace link, its catalog «Sale en el menú» and the hidden `importSnapshot` that still guards deletion. That script, its catalog and its tests were retired on 2026-12-25 with the rest of the Squarespace importer (commit `f861d3e0` is the last one that has them); the pages are now edited only in the panel.

## Tests

- `tests/unit/section-pages-collections.test.ts`: the panel group, drafts and versions, access, the shared slug space and redirects, cache expiry, the refused «Publicada», `legacyHref` only while preparing, the menu fields, the body blocks, SEO, the hidden snapshot, the builds and the DofusDB dungeon link.
- `tests/unit/section-nav.test.ts`: `sectionNavLinks` with no documents, preparing and published documents, an entry taken out of the menu or renamed, and a new entry.
- `tests/integration/section-pages.test.ts`: visitors read only published documents, the menu read, an editor not deleting imported pages, the shared slugs, and «Publicada» refused against a real database.

## Related pages

- [Standalone pages](standalone-pages.md)
- [Collections and access](../cms/collections.md)
- [Site header, footer and search](../frontend/site-shell-and-search.md)
- [Site settings, index texts and navigation](../cms/site-copy.md)
