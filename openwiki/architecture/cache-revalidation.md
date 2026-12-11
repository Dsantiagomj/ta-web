---
type: architecture
title: Cache revalidation on publish
description: How a save in the Payload panel expires only the cached pages whose visitor-facing content changed, through per-document cache tags, a none/own/shared change classification and reverse lookups of the pages that show a document.
tags: [caching, revalidation, payload, nextjs, isr]
verified:
  - by: openwiki/0.4.3
    at: 2026-12-11T11:00:37.527Z
sources:
  - id: openwiki-source-5070cf9485858a3914a90ea6
    resource: repo://src/app/(frontend)/%5Bslug%5D/data.ts
  - id: openwiki-source-2de0435ed289d1d9851c5592
    resource: repo://src/collections/public-change.ts
  - id: openwiki-source-0420116e7819c3a8a94dd140
    resource: repo://src/collections/revalidate-dependents.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-0fa0f0f5e78cf27e39bf0e1c
    resource: repo://src/lib/site/doc-tag.ts
  - id: openwiki-source-94af8b2504fe0807df781931
    resource: repo://tests/integration/cache-dependents.test.ts
  - id: openwiki-source-2fcf072a4347fe9108d516d5
    resource: repo://tests/integration/public-revalidation.test.ts
  - id: openwiki-source-b1b1ea133706af1135d07339
    resource: repo://tests/unit/public-change.test.ts
generated: { by: "claude-code", at: "2026-12-11T11:00:37.527Z" }
---

# Cache revalidation on publish

Public pages are stored once and served from cache (ISR plus `unstable_cache`, see [Request pipeline](request-pipeline.md)). A save in the panel must make the next visit show what was published, without re-rendering the whole site and without hitting Postgres for pages that did not change. The hooks in `src/collections/public-change.ts`, `src/collections/revalidate-dependents.ts` and `src/collections/revalidate-guides.ts` do that by working out what a visitor would see differently and expiring only those cache entries.

## Two kinds of cache tag

`src/lib/site/doc-tag.ts` defines the tags the cached reads carry:

- **Per document.** The cached read behind each page carries `docTag(collection, slug)` (`quest-guides:<slug>`, `achievement-pages:<slug>` and so on) and `dataTag(collection)` (`data:quest-guides`…). The readers are `src/app/(frontend)/[slug]/data.ts` (quest guides), `achievement-data.ts`, `dofus-data.ts`, `page-data.ts` (standalone pages), `src/lib/checklists/published.ts` and the checklist details endpoint. `dataTag` is for what cannot be traced to single pages (game data, media).
- **Per collection.** `GUIDE_PAGES_TAG` (`guide-pages`), `ACHIEVEMENT_PAGES_TAG`, `DOFUS_GUIDES_TAG`, `CHECKLISTS_TAG`, `PAGES_TAG` and the rest now mark only the lists that appear on every page: the menu, the counts, search, the slug lists and the indexes. Expiring one of them re-renders every page's HTML on its next visit, but each page's data comes from its own cached entry, so Postgres is not queried again.
- `SITEMAP_TAG` marks the sitemap read, which carries each page's date, so any published change expires it. `CHECKLIST_POSTER_TAG` marks the progress percentage of the checklist index posters.

## Classifying a save

`publicRevalidation(collection, options)` returns three hooks for a collection with drafts:

1. `beforeChange` reads the row as stored before the save (`payload.db.findOne`) and keeps it in `req.context`. The stored row is what is published; Payload's `previousDoc` is the latest version, which may be a draft with the same content.
2. `afterChange` reads the row after the save and calls `publicChange(before, after, ownOnly, groups, derived)`.
3. `afterDelete` treats deleting a published document as a shared change of `_status`; deleting a draft expires nothing.

`publicChange` returns one of three kinds:

- `none`: neither row is published (a draft save, an autosave, a page never published), or the published row did not change. Nothing expires.
- `own`: every changed field is listed in the collection's `ownOnly` (fields only the document's own page shows). The `own` callback expires that page's `docTag` and the sitemap.
- `shared`: publishing, unpublishing, or a change to any field not in `ownOnly`. A field nobody listed counts as shared, so a new field never leaves a stale page; it stays shared until someone checks that only its own page renders it.

`changedPaths` compares top-level keys, ignoring `updatedAt` and `createdAt`, and goes one level into groups named in `ownOnly` (`summary.rewardKamas`), so a group can mix own and shared fields. `derived` covers an own field that another page reads part of: a quest guide's body is own, but its first image is the card of the previous guide's «Siguiente misión», so a change of that image turns the change shared (`DERIVED_PATH`).

## Finding the pages that show a document

For a shared change the collection's `shared` callback looks up which pages show the document (`src/collections/revalidate-dependents.ts`) and expires their `docTag`s:

- `pagesShowingGuide` (quest guide): the guide itself, the guide of the quest just before it in its DofusDB achievement (its «Siguiente misión» card), the guides of quests that require it, the achievement pages whose quest rows contain its quest or a quest that requires it, and the achievement pages that link the guide in their prerequisites.
- `pagesShowingAchievementPage`: the guides of its quests (breadcrumb and «Misión 2 de 3») and every achievement page of its metalogro (the group list).
- `pagesShowingGroup` (metalogro): its achievement pages and the guides of their quests, looked up only when `_status`, `name` or `slug` changed.

Dofus guides and checklists are few and read a lot, so a shared change expires their `dataTag` as a whole instead of tracing them. A change to a field the lists read (`GUIDE_LIST_FIELDS`, `ACHIEVEMENT_LIST_FIELDS`, `DOFUS_LIST_FIELDS`, `CHECKLIST_LIST_FIELDS`, `PAGE_LIST_FIELDS`, always including `_status`) also expires the collection list tags.

The lookups run with `payload.find` without passing `req`, so they run outside the save's transaction. They only read documents that are already stored, and a failing query inside the transaction would abort it in Postgres and lose the save even if the error were caught. If a lookup throws anyway, `runShared` logs `cache dependents lookup failed` and calls the collection's `fallback`, which expires everything the collection and its readers show, as before this system existed. A failed lookup never blocks a save.

## What each collection expires

| Collection | Own-only change | Shared change |
| --- | --- | --- |
| `quest-guides` | its page and the sitemap | its page, the pages from `pagesShowingGuide`, the data of every Dofus guide and checklist, the sitemap; list tags when a list field changed |
| `achievement-pages` | its page and the sitemap | its page, its metalogro's pages, its quests' guides, Dofus guide and checklist data, the sitemap; list tags when a list field changed |
| `achievement-groups` | (no own fields) | its pages and their guides when name, slug or status changed; the achievement and guide list tags and the sitemap always |
| `dofus-guides` | its page and the sitemap | the data of every Dofus guide and checklist, the sitemap; Dofus guide and checklist lists when a list field changed |
| `checklists` | its page, the sitemap and the poster tag | the data of every checklist and Dofus guide, the poster tag, the sitemap; the checklist lists when a list field changed |
| `pages` | its page and the sitemap | the old and new slugs' pages, every standalone page's data, the sitemap; the page lists when a list field changed |
| `class-pages`, `dungeon-pages` | (no own fields) | the section pages menu tag |

Collections without this classification keep whole-tag expiry: changing or deleting a `media` file expires every guide, achievement page, Dofus guide, checklist and standalone page (a new upload shows nowhere yet, so it expires nothing); a Torre correction saved in the panel and the «Traer ahora» refresh expire all game-data pages through `revalidateGameData`; redirects and site copy expire their own tags.

Every expiry goes through `expire(tag)`, which calls `revalidateTag(tag, { expire: 0 })` and ignores only Next's «static generation store missing» invariant, raised when a script, the import or a test writes outside a Next request. Writes made outside the server cannot expire anything and show within the one-day data cache or at the next deploy.

## Tests

- `tests/unit/public-change.test.ts` covers `changedPaths`, the three kinds of `publicChange` (including a derived value and an unlisted field counting as shared) and the hooks: a draft expires nothing, an own change expires one slug, a failed lookup still saves and falls back.
- `tests/integration/public-revalidation.test.ts` runs the standalone page hooks against Payload: creating published, saving drafts, publishing own fields, a new title, unpublishing and deleting an unpublished page.
- `tests/integration/cache-dependents.test.ts` checks the reverse lookups: a guide title change reaches the previous guide, the requiring guide and the achievement pages; an achievement page name reaches its metalogro and its quests' guides; a metalogro name reaches its pages and guides.
