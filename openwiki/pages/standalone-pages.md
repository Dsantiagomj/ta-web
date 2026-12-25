---
type: feature
title: Standalone pages
description: The `pages` collection for Torre's loose pages (emotes, how-tos, the legal pages), how `/<slug>` renders them or sends an «En preparación» page to Squarespace, their SEO, breadcrumb, cache and footer links, and `pnpm import:pages`, which brings them from Squarespace.
tags: [pages, payload, frontend, squarespace, import, seo]
sources:
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-8d7caf59736b532597a45b23
    resource: repo://scripts/import/import-pages.ts
  - id: openwiki-source-6a5170585430535d3f294553
    resource: repo://scripts/import/pages/catalog.ts
  - id: openwiki-source-6cbfecb8c24fef3368e51d8e
    resource: repo://scripts/import/pages/convert.ts
  - id: openwiki-source-88197bfd87b02251ea3cb861
    resource: repo://scripts/import/pages/load.ts
  - id: openwiki-source-7295db4ccc1c910ecc16cce8
    resource: repo://scripts/import/section-pages/load.ts
  - id: openwiki-source-033c6b075349ca47608b1252
    resource: repo://src/app/(frontend)/%5Bslug%5D/SitePageView.tsx
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-f6463aeeb13df0785c5218a1
    resource: repo://src/app/(frontend)/error.tsx
  - id: openwiki-source-57f8bec0258d7f32b9cf331b
    resource: repo://src/app/(frontend)/ErrorView.tsx
  - id: openwiki-source-280e1af53644023b19557c17
    resource: repo://src/app/(frontend)/not-found.tsx
  - id: openwiki-source-d91bcfe9b85be5b5860292ba
    resource: repo://src/app/(frontend)/strings.ts
  - id: openwiki-source-85e62579e26be062b8a8ac5b
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/preview-data.ts
  - id: openwiki-source-365a288e787778862b0f084f
    resource: repo://src/app/global-error.tsx
  - id: openwiki-source-3061e3a8e501d4b8bc05c253
    resource: repo://src/app/global-not-found.tsx
  - id: openwiki-source-bace80e7330972a9373885ea
    resource: repo://src/collections/bulk-delete.ts
  - id: openwiki-source-153285322f1fa0bfb7572570
    resource: repo://src/collections/delete-guard.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-85b41a41ce498767de963f3a
    resource: repo://src/collections/Pages.ts
  - id: openwiki-source-2de0435ed289d1d9851c5592
    resource: repo://src/collections/public-change.ts
  - id: openwiki-source-24de97f928cdb5ae90f176b5
    resource: repo://src/collections/published-collection.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-4816d0085d52caa629c733e4
    resource: repo://src/lib/guides/preview-target.ts
  - id: openwiki-source-e7ac5638d0daef0f6b0a6cf6
    resource: repo://src/lib/pages/cache.ts
  - id: openwiki-source-272a461bdaef1661029831c3
    resource: repo://src/lib/pages/page.ts
  - id: openwiki-source-07d9d3c243df6219e91ba7f2
    resource: repo://src/lib/pages/published.ts
  - id: openwiki-source-af4106cf9cee172fa9209bee
    resource: repo://src/lib/pages/queries.ts
  - id: openwiki-source-3bfb7d1c9c70a90421f7113d
    resource: repo://src/lib/seo/seo-texts.ts
  - id: openwiki-source-2d2abaa0e342ff94984403f3
    resource: repo://src/lib/site-pages/editor.ts
  - id: openwiki-source-597002e2a7fd35c193289d17
    resource: repo://src/lib/site-pages/preview.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-0fa0f0f5e78cf27e39bf0e1c
    resource: repo://src/lib/site/doc-tag.ts
  - id: openwiki-source-fb8279296835a1a58ec3f427
    resource: repo://src/lib/site/legacy.ts
  - id: openwiki-source-ce29dd4e64286822b1a3eb97
    resource: repo://src/lib/site/linked-pages.ts
  - id: openwiki-source-4ce53faeba840c49a0c7717e
    resource: repo://src/lib/site/read-access.ts
  - id: openwiki-source-d33df43572e5728236d37447
    resource: repo://tests/unit/error-pages.test.tsx
  - id: openwiki-source-577bc028d27c09e78269a916
    resource: repo://tests/unit/not-found-page.test.tsx
  - id: openwiki-source-1351e09db98ec93252501857
    resource: repo://tests/unit/section-pages-panel.test.ts
  - id: openwiki-source-3f13270d4d1458e3fe94d56d
    resource: repo://tests/unit/site-pages-preview.test.ts
generated: { by: "claude-code", at: "2026-12-25T09:00:32.948Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
---

# Standalone pages

Torre's site has a handful of pages that are not a quest, an achievement, a Dofus guide or a checklist: the emote pages, how to reach a place, and the legal texts. The `pages` collection (`src/collections/Pages.ts`, built with `publishedCollection` from `src/collections/published-collection.ts`, the mold every collection Torre publishes at `/<slug>` shares) holds them, and they render at `/<slug>` with the quest guide's blocks and flat layout (DESIGN.md, Site page).

## The collection

| Field | Notes |
|---|---|
| `title` | Required, localized |
| `slug` | Required, unique and indexed, validated like a quest guide's slug. It shares the root slug space with the other `/<slug>` collections: `rejectSharedSlug('pages')` refuses one another collection already uses |
| `state` | «Publicada» or «En preparación», the same field as achievement pages |
| `legacyHref` | «Enlace en Squarespace», shown only while the page is «En preparación», folded in «Datos técnicos» at the end of the «Dónde va» tab; must be a valid URL when set |
| `parent` | «Va dentro de», a relationship to another page (never itself), used only for the breadcrumb; its help says it does not change the address |
| `body` | Rich text, image, video, callout, fight, table and step blocks, in the «Contenido» tab |
| `contentUpdatedAt` | Hidden: when a panel user last published a content change, for the «Actualizado el» line and the JSON-LD (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)) |
| `seo` | `metaTitle` and `metaDescription` (at most 160 characters), localized, in the «En Google» tab, each saying what fills it when empty |
| `importSnapshot` | Hidden JSON with what the last import wrote; only an admin can change it and only panel accounts can read it (`importMarkerAccess`), so the public API never returns it; cleared on duplicate |

Access follows the other editorial collections: anyone reads published pages and the panel reads everything (`readPublishedOrAll`), a panel account creates and updates, and an imported page can be deleted only by an administrator (`adminOrNotImported('importSnapshot')`). A page that other pages name as their `parent` is not deleted, not even by an administrator (`refuseReferencedDelete('pages')`, `src/collections/delete-guard.ts`), unless they all go in the same bulk delete: `planPagesDelete` (`src/collections/bulk-delete.ts`) notes before the operation which selected pages can leave together, and the guard then ignores those. Pages keep drafts and up to 50 versions, have live preview (`/vista-previa` finds a standalone page after the guides, achievement pages, Dofus guides and checklists; see [Guide page](../frontend/guide-page.md)) and the «En la web» line, and sit in the panel's «Contenido» group.

The form opens with the `DocContext` card («Qué es y dónde se ve»: «Página suelta» and its `/<slug>` address), then `pageEditorTabs` (`src/lib/site-pages/editor.ts`, shared with class and dungeon pages) arranges the fields in unnamed tabs that change nothing stored: «Contenido» (title and body), «Dónde va» (`parent`, the `WherePreview` and the folded Squarespace link) and «En Google» (`seo` and the `SearchPreview`). The slug and the state stay in the sidebar, since the slug is required and nothing fills it. The two previews are client `ui` fields in `src/components/page-admin/` that read the form as Torre types, with their logic in pure functions in `src/lib/site-pages/preview.ts`:

- `SearchPreview` draws the Google result: `searchResult` gives the address («torrentearcano.com › <slug>»), the SEO title or else the page title, and the SEO description or a note that the site will use the start of the text.
- `WherePreview` draws the breadcrumb and the address. It fetches the parent page through the REST API and `breadcrumbPreview` puts it in the trail only when it is «Publicada», as the site does, warning otherwise; the address stays `/<slug>` either way. With `showMenu`, as on class and dungeon pages, it also says how the entry appears in the menu.

Hooks, all from `publishedCollection`: `trackSlugMove('pages')` and `applySlugMove('pages')` record a changed slug in `redirects`, so the old address answers with a 308 (see [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md)); `pagesRevalidation` (`src/collections/revalidate-guides.ts`, built on `publicRevalidation` in `src/collections/public-change.ts`) compares the published row before and after a save. A draft or a page never published expires nothing. A published change only to `body`, `seo`, `importSnapshot` or `contentUpdatedAt` expires that page's own tag (`docTag('pages', slug)`) and the sitemap. Publishing, unpublishing, deleting or changing another field expires the tags of the pages before and after, `dataTag('pages')` and the sitemap, and also the `pages` list tag when `_status`, `title`, `slug`, `state` or `legacyHref` changed, since the footer, the search and the other pages' breadcrumbs and links read those.

## How `/<slug>` serves a page

`SlugContent` (`src/app/(frontend)/[slug]/slug-page.tsx`), which the public ISR page and the preview share, tries, in order, a quest guide, an achievement page, a Dofus guide, a standalone page and a checklist (see [Request pipeline](../architecture/request-pipeline.md)). For a page:

1. `loadSitePage` (`src/lib/pages/published.ts`) reads it once per request and never reads the request: it reads the published version through `cachedDoc` (`src/lib/site/cached-read.ts`), keyed by slug, under that page's own tag (`docTag('pages', slug)`) and `dataTag('pages')` (`src/lib/site/doc-tag.ts`) for a day (`DATA_CACHE_REVALIDATE`), and warns in the log before the cached value nears the 2 MB Next stops storing. The `pages` tag (`PAGES_TAG`, `src/lib/pages/cache.ts`) marks only the lists (the footer, the search, the slugs). The preview route reads the latest draft as the panel user, uncached (`readPage(slug, { preview: { user } })` in `vista-previa/[slug]/preview-data.ts`). `readSitePage` (`src/lib/pages/queries.ts`) always reads with `overrideAccess: false` (`readAccess` from `src/lib/site/read-access.ts`: the visitor's published read, or the panel user's draft in preview), returns a page in any state, and populates only what the breadcrumb and the links need: the parent's title, and for every page its text links to the fields of `LINKED_PAGES` (`src/lib/site/linked-pages.ts`: the slug, plus the state and `legacyHref` where the collection has them), so a linked document never arrives whole (an internal link to a page «En preparación» goes to its `legacyHref`).
2. `sitePageRoute` applies `legacyRoute` (`src/lib/site/legacy.ts`), the same rule as checklists: a published page, or any page in preview, renders; a page «En preparación» redirects to its `legacyHref`, unless that link is missing, invalid or points at this same site, which answers 404.
3. `SitePageView` renders the quest guide's reading column: the breadcrumb, the title as the `h1` with the «Actualizado el» date under it (`UpdatedDate`), and the body through `GuideSections`, with `PageEnhancements` as the only client island and the live preview refresh in draft mode (the preview bar comes from the layout, above the header). No quest header, next quest card or progress. Before it renders, `SlugContent` passes the page through `withSiteLinks` and then `withTitleLinks`, so Torre's links to his own site go straight to the final page (or become text when they lead nowhere) and a paragraph that is exactly the title of another published page links to it (see [Published-title links and links audit](../frontend/title-links.md)).

`sitePageSeo` (`src/lib/pages/page.ts`) gives the metadata through the shared `seoOf` (`src/lib/seo/seo-texts.ts`): Torre's SEO title and description when written; otherwise the page title, and the first text of the body (rich text, callout or a step's text) clipped at a word to 160 characters, or the title when the body has no text. Open Graph adds the site name from «Ajustes del sitio» (see [Site settings and index texts](../cms/site-copy.md)) and the page's own share card, `/<slug>/og`, and the page renders an Article JSON-LD (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)). Torre's links to his own site become relative where this site serves the path (`withSiteLinks`). A draft in preview is never indexed.

`sitePageBreadcrumb` gives «Inicio», then the parent page only when it is populated and published, then the page itself.

## Not found and error pages

Two pages of the site shell share one look: the page title in Rowdies capitals (`font-title`), a sentence and the filled primary button, left aligned in the page frame (`px-(--frame-pad)`), inside the site header and footer.

- **404.** `src/app/(frontend)/not-found.tsx` renders «Página no encontrada», a line saying the address leads to no guide or page, the `/buscar` search form (`SearchForm`, which sends `?q=` to `/buscar` and works without JavaScript), the indexes of the «Navegación» global as the search dialog's «Ir a» rows (`searchIndex` over its sections, in Torre's order and names, with no list when no section has a page), and «Volver a la portada» as a secondary `ButtonLink` to `/`, a normal link so the home page arrives with the page transition. It has no island: Next puts this content in the data of every page in case it ends in a 404. Next adds `noindex` to the response. An address that belongs to no page at all is rewritten by the proxy to `src/app/global-not-found.tsx`, which wraps the same view in the site layout as a whole document, force-dynamic and rendered on the server (see [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md)); `next.config.ts` enables `experimental.globalNotFound` so Next does not show its own English 404 with two root layouts. `tests/unit/not-found-page.test.tsx` covers the form, the index links and their order.
- **Error.** `src/app/(frontend)/error.tsx` is the client error boundary of the public site. It renders `ErrorView` (`src/app/(frontend)/ErrorView.tsx`): «Algo ha fallado», a line asking to try again or come back later, a primary button that calls `reset` and a secondary link that loads the home page whole. It never shows the error itself, and it stays small, depending only on the button classes and the offline device record, because Next loads it on every page. On mount it moves focus to the title (`tabIndex={-1}`) so a screen reader announces the error. Offline (`navigator.onLine` false, followed through `useSyncExternalStore` on the `online` and `offline` events, and assumed online on the server) it says «Sin conexión» and drops the home page link, which would not open. Only when this browser has saved guides (`hasOfflineGuides`, `src/lib/offline/device.ts`) does its line mention them and its secondary link go to `/guardadas`, which the service worker serves without a connection; with none saved, or a broken record, only the retry button remains.
- **Global error.** `src/app/global-error.tsx` shows when the site's own layout fails (its database reads). It is a whole Spanish document with `noindex`, the title «Algo ha fallado · Torrente Arcano», inline Amakna colors following the system's dark or light preference (no site stylesheet, fonts or mode script arrive without the layout), the same title and line, and a «Volver a cargar» button that reloads the page, because `reset` would paint the same broken layout without asking the server again. Together with the error view it is why the guide, home and index pages' JavaScript budget is 155 KB (see [Performance budgets](../testing/performance-budgets.md)). Their strings are `errorStrings` in `src/app/(frontend)/strings.ts`, and `tests/unit/error-pages.test.tsx` covers both.

The 410 page for old Squarespace URLs is written by the proxy outside Next, with the same button (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)).

## Links from the rest of the site

`readPageNav` reads the published pages by title, as a visitor (`VISITOR`). `pageNavItems` turns each into a link: its own page when «Publicada», its Squarespace page when «En preparación» with a `legacyHref`, and no link otherwise. Those links feed:

- The footer's legal links (`legalLinks` in `src/components/site/nav.ts`): the privacy, cookies and legal notice pages link to their page here when it exists and has a link, and to the Squarespace page with the same slug when it does not.
- The search: the header dialog finds published pages through the menu it already has, and the home page search through the `content` rows of the search index (see [Site header, footer and search](../frontend/site-shell-and-search.md)).

`/sitemap.xml` lists the published pages (see [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md)).

## Importing from Squarespace: `pnpm import:pages`

`scripts/import/import-pages.ts` brings the pages in `scripts/import/pages/catalog.ts` into the collection: the emotes index and two emote pages under it, the Wukin and Wukang access page, «Camino a Stim Power», the Weyes Magos gift page, and the three legal pages. The legal pages arrive «En preparación», because they mention ads and a cookie banner that no longer apply and Torre rewrites them. The «Dar un beso» emote is not in the catalog: it is already a quest guide.

`pnpm import:pages [--from <dir>] [--apply] [--remote] [--production]`:

- It downloads each page from the Squarespace site, or reads `<dir>/<slug>.html` with `--from`.
- `convertPage` (`pages/convert.ts`) keeps Torre's text, screenshots and videos in his order and drops empty spacer paragraphs. The first heading becomes the title only when the catalog title is that heading with other capitals; otherwise the heading stays in the body and is reported. Links to his own site stay relative only where this site serves the path. The Squarespace SEO title and description are kept when he wrote them. An image piece also keeps the link Torre put on it, which the class pages' builds use.
- `loadSitePages` (`pages/load.ts`) creates the missing pages in the catalog's state (the legal pages with their `legacyHref`), never changes `state`, rewrites only a field that still holds what the last import wrote (`importSnapshot`), leaves alone a page with an unpublished draft, and skips a slug another collection already uses. Screenshots go to Media once, reused by their source URL.
- Without `--apply` it only counts and reports. It refuses a remote database without `--remote` and production without `--production`. At exit it prints the stale-pages notice when it saved something visitors see (`noticeStalePagesOnExit`, `scripts/stale-pages-notice.ts`).

The class and dungeon import reuses this conversion and the loader's helpers (`buildBody`, `same`, `isEmpty`, `slugRejected` and `takenElsewhere`, which takes the importing collection so it checks every other root collection). See [Class and dungeon pages](class-and-dungeon-pages.md).

## Tests

- `tests/unit/pages-collection.test.ts`: fields, access, hooks.
- `tests/unit/site-pages.test.ts`: the route rule, SEO, breadcrumb and nav links.
- `tests/unit/section-pages-panel.test.ts`: the shared editor for pages, classes and dungeons (the context card, the three tabs with their help lines, the Squarespace link folded in «Datos técnicos», slug and state in the sidebar, the same stored fields, «Va dentro de», the classes' «Builds» tab).
- `tests/unit/site-pages-preview.test.ts` and `tests/unit/page-admin.test.tsx`: `searchResult`, `breadcrumbPreview` and `parentId`, and the rendered `SearchPreview`, `WherePreview` (parent published or not, menu entry) and `CopyDefaultDescription`.
- `tests/unit/error-pages.test.tsx`: the error page shows the page title and the sentence without the error, retries with the primary button and goes home with the secondary one, moves focus to the title, links the saved guides only offline with guides saved in this browser (only the retry button otherwise), changes its text as the connection comes and goes, and the global error page is a whole Spanish document that reloads.
- `tests/unit/import-pages-convert.test.ts`: the conversion, with fixtures in `tests/fixtures/pages/`.
- `tests/integration/pages.test.ts` and `tests/integration/import-pages.test.ts`: reads and the import against a real database.
- `tests/e2e/paginas.spec.ts`: the rendered page, Torre's SEO and the fallback, the redirect of a page «En preparación», the footer links, the header search, the sitemap and axe WCAG 2.2 AA, with seed data in `tests/e2e/seed/pages.ts`.
