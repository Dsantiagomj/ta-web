---
type: architecture
title: Cache revalidation on publish
description: How a save in the Payload panel expires only the cached pages whose visitor-facing content changed, through per-document cache tags, a none/own/shared change classification and reverse lookups of the pages that show a document, and how every expiry schedules one debounced purge of Railway's CDN HTML.
tags: [caching, revalidation, payload, nextjs, isr]
sources:
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-13a4a70459b559cdd8e4d8fd
    resource: repo://scripts/refresh-game-data.ts
  - id: openwiki-source-8092c7bdb3b37e9aac9fb6ad
    resource: repo://scripts/stale-pages-notice.ts
  - id: openwiki-source-cb49e3c4d1015b8673e71275
    resource: repo://src/app/(frontend)/%5Bslug%5D/page.tsx
  - id: openwiki-source-2de0435ed289d1d9851c5592
    resource: repo://src/collections/public-change.ts
  - id: openwiki-source-0420116e7819c3a8a94dd140
    resource: repo://src/collections/revalidate-dependents.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-def7d1eb211fec2407ad644c
    resource: repo://src/endpoints/search-index.ts
  - id: openwiki-source-d7081acbf69d07325e52281b
    resource: repo://src/globals/Ads.ts
  - id: openwiki-source-2dcb4ef15a24888e2bf6e8b3
    resource: repo://src/instrumentation.ts
  - id: openwiki-source-99f6c9296aff47489c0b72ec
    resource: repo://src/lib/almanax/cache.ts
  - id: openwiki-source-7ee5f67e4729f9c954d220a0
    resource: repo://src/lib/deploy/liveness.ts
  - id: openwiki-source-5b8e10db0e9c77418822b1a4
    resource: repo://src/lib/redirects/cache.ts
  - id: openwiki-source-adfb85d7e3a0787cb2bbed03
    resource: repo://src/lib/redirects/slug-snapshot.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-0f1fe37abb9a05d37158df2b
    resource: repo://src/lib/site/cdn-purge.ts
  - id: openwiki-source-dd7966cbccb2cc8cad3d17bb
    resource: repo://src/lib/site/compressed-cache.ts
  - id: openwiki-source-0fa0f0f5e78cf27e39bf0e1c
    resource: repo://src/lib/site/doc-tag.ts
  - id: openwiki-source-2637012080c19560cf6fc4aa
    resource: repo://src/lib/site/edge-cache.ts
  - id: openwiki-source-f03c1a7afbbc8b1ed1ad719c
    resource: repo://src/lib/site/shared-read.ts
  - id: openwiki-source-6f246de931b87d349e0052c4
    resource: repo://src/lib/site/stale-pages.ts
  - id: openwiki-source-347eb000e18281022fd8e505
    resource: repo://src/lib/site/warm-up.ts
  - id: openwiki-source-94af8b2504fe0807df781931
    resource: repo://tests/integration/cache-dependents.test.ts
  - id: openwiki-source-2fcf072a4347fe9108d516d5
    resource: repo://tests/integration/public-revalidation.test.ts
  - id: openwiki-source-720b54650de6598139ed9efc
    resource: repo://tests/unit/cdn-purge.test.ts
  - id: openwiki-source-b1b1ea133706af1135d07339
    resource: repo://tests/unit/public-change.test.ts
  - id: openwiki-source-12aba6717fce6e1ff6164adb
    resource: repo://tests/unit/shared-read.test.ts
  - id: openwiki-source-5db8a19b61baf85b34ca8da2
    resource: repo://tests/unit/stale-pages-notice.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Cache revalidation on publish

Public pages are stored once and served from cache (ISR plus `unstable_cache`, see [Request pipeline](request-pipeline.md)). The pages export `revalidate = 86400`, so Next and Railway's CDN keep each page's HTML for up to a day. A save in the panel must make the next visit show what was published, without re-rendering the whole site and without hitting Postgres for pages that did not change. The hooks in `src/collections/public-change.ts`, `src/collections/revalidate-dependents.ts` and `src/collections/revalidate-guides.ts` do that by working out what a visitor would see differently and expiring only those cache entries.

## Two kinds of cache tag

`src/lib/site/doc-tag.ts` defines the tags the cached reads carry:

- **Per document.** The cached read behind each page carries `docTag(collection, slug)` (`quest-guides:<slug>`, `achievement-pages:<slug>` and so on) and `dataTag(collection)` (`data:quest-guides`…). The readers are the `published.ts` modules of `src/lib/guides/`, `src/lib/achievements/`, `src/lib/dofus-guides/`, `src/lib/pages/` and `src/lib/checklists/`, all built on `cachedDoc` (`src/lib/site/cached-read.ts`), plus the checklist details endpoint; lists and indexes use its sibling `cachedList`. `dataTag` is for what cannot be traced to single pages (game data, media).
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

`changedPaths` compares top-level keys, ignoring `updatedAt` and `createdAt`, and goes one level into groups named in `ownOnly` (`summary.rewardKamas`), so a group can mix own and shared fields. `derived` covers an own field that another page reads part of: a quest guide's body is own, but its first image and its `background` are the card and landscape of the previous guide's «Siguiente misión», so a change of either turns the change shared (`DERIVED_PATH`).

## Finding the pages that show a document

For a shared change the collection's `shared` callback looks up which pages show the document (`src/collections/revalidate-dependents.ts`) and expires their `docTag`s:

- `pagesShowingGuide` (quest guide): the guide itself, the guide of the quest just before it in its DofusDB achievement (its «Siguiente misión» card), the guides of quests that require it, the guides of the other quests in the same achievement row (`questsInSameRow`: when one guide explains a whole row the game asks for together, those guides read it through `readSharedQuests`), the achievement pages whose quest rows contain its quest or a quest that requires it, the achievement pages that link the guide in their prerequisites, and the alignment pages whose intro or outro names the guide's slug before or after the save in a city list (`cityPages`, through `cityQuests` and `cityGuideSlugs`), since those pages link it only from Torre's text.
- `pagesShowingAchievementPage`: the guides of its quests (breadcrumb and «Misión 2 de 3»), the guides that close each achievement of its metalogro (`closingQuests`, the last quest row of each page, whose ending shows the next achievement with its landscape) and every achievement page of its metalogro (the chain and the next achievement at the end of each page).
- `pagesShowingGroup` (metalogro): its achievement pages and the guides of their quests, looked up only when `_status`, `name` or `slug` changed.

Dofus guides and checklists are few and read a lot, so a shared change expires their `dataTag` as a whole instead of tracing them. A checklist's `kind`, `soulsQuest` and `soulOverrides` count as shared because the other checklists with «Almas para el Ocre» read them from the souls checklist; a change limited to those and to the checklist's own fields expires every checklist's data but not the Dofus guides' data or the lists (`CHECKLIST_SOUL_FIELDS`). A change to a field the lists read (`GUIDE_LIST_FIELDS`, `ACHIEVEMENT_LIST_FIELDS`, `DOFUS_LIST_FIELDS`, `CHECKLIST_LIST_FIELDS`, `PAGE_LIST_FIELDS`, always including `_status`) also expires the collection list tags.

The lookups run with `payload.find` without passing `req`, so they run outside the save's transaction. They only read documents that are already stored, and a failing query inside the transaction would abort it in Postgres and lose the save even if the error were caught. If a lookup throws anyway, `runShared` logs `cache dependents lookup failed` and calls the collection's `fallback`, which expires everything the collection and its readers show, as before this system existed. A failed lookup never blocks a save.

## What each collection expires

| Collection | Own-only change | Shared change |
| --- | --- | --- |
| `quest-guides` | its page and the sitemap | its page, the pages from `pagesShowingGuide`, the data of every Dofus guide and checklist, the sitemap; list tags when a list field changed |
| `achievement-pages` | its page and the sitemap | its page, its metalogro's pages, its quests' guides and the guides closing its metalogro's achievements, Dofus guide and checklist data, the sitemap; list tags when a list field changed |
| `achievement-groups` | (no own fields) | its pages and their guides when name, slug or status changed; the achievement and guide list tags and the sitemap always |
| `dofus-guides` | its page and the sitemap | the data of every Dofus guide and checklist, the sitemap; Dofus guide and checklist lists when a list field changed |
| `checklists` | its page, the sitemap and the poster tag | the data of every checklist, the poster tag and the sitemap; Dofus guide data unless only checklist-read fields changed; the checklist lists when a list field changed |
| `pages` | its page and the sitemap | the old and new slugs' pages, every standalone page's data, the sitemap; the page lists when a list field changed |
| `class-pages`, `dungeon-pages` | (no own fields) | the section pages menu tag |

Collections without this classification keep whole-tag expiry: changing or deleting a `media` file expires every guide, achievement page, Dofus guide, checklist and standalone page (a new upload shows nowhere yet, so it expires nothing); a Torre correction saved in the panel and the «Traer ahora» refresh expire all game-data pages, the Almanax included (`ALMANAX_TAG` in `src/lib/almanax/cache.ts`), through `revalidateGameData`; redirects and site copy expire their own tags, and the «Publicidad» global expires `ADS_TAG` (`ads`) through `revalidateAds` (see [Advertising](../operations/advertising.md)).

Every expiry goes through `expire(tag)`, which calls `revalidateTag(tag, { expire: 0 })` and ignores only Next's «static generation store missing» invariant, raised when a script or a test writes outside a Next request. When the tag is one of `SLUG_LOOKUP_TAGS` (the lists the address lookup reads), `expire` also drops the proxy's in-memory slug snapshot with `dropSlugSnapshot` (see [Request pipeline](request-pipeline.md)). Writes made outside the server cannot expire anything and show within the one-day data cache or when the web service restarts. In that case `expire` records it with `noteStalePages` (`src/lib/site/stale-pages.ts`), and every script that writes public content calls `noticeStalePagesOnExit` (`scripts/stale-pages-notice.ts`) before starting Payload, so it prints at exit that the pages already cached still show the old content; `tests/unit/stale-pages-notice.test.ts` fails if a new script forgets it.

## Where stored pages live

Stored pages (ISR), share cards and the data cache (`unstable_cache`) live only in the server's memory. `next.config.ts` sets `cacheHandler` to `src/lib/site/compressed-cache.ts`, caps it with `cacheMaxMemorySize` (192 MB) and turns off `experimental.isrFlushToDisk`, because files Next writes under `.next` count as container memory. The handler extends Next's own `FileSystemCache` and swaps only its in-memory LRU (`FileSystemCache.memoryCache`) for a `CompressedStore`, so expired tags, stale entries and the files the build leaves behave as in Next.

`CompressedStore` keeps every entry compressed with zstd, least recently used first. An entry can be read as soon as it is saved and is compressed in another thread; reading it opens it in another thread first (`prepare`, called from the handler's `get`). The most recently used entries also stay uncompressed, up to a quarter of the cap (`OPEN_SHARE`), because opening a page allocates about 1 MB per visit. An entry that cannot be compressed or opened counts as not stored and is generated again, never a 500. When the cap is reached the oldest entries leave and the server logs one warning per hour at most, with how many left since the last one, so a repeated warning means the cap is too small. The handler also dates an entry from when it was asked for rather than when it was finished (`set` stamps the time `get` recorded), so content published while a page is being generated expires that page instead of leaving it stale for a day. `tests/unit/compressed-cache.test.ts` runs the same cases against Next's handler and this one and fails if a Next upgrade moves the internal pieces it uses.

## Reading once under load

With an empty cache, `unstable_cache` starts one read per request even when they all ask for the same thing, and a checklist read costs seconds of CPU on Node's single thread. `src/lib/site/shared-read.ts` keeps a cold start from taking the site down:

- `cachedDoc` and `cachedList` wrap their read in `sharedDocumentRead` and `sharedRead`. A request that arrives while the same key is being read waits for that read and gets its own copy (the value is serialized to JSON once someone joins), instead of starting another.
- Document reads (guides, checklists…) also wait for a place: at most `MAX_DOCUMENT_READS` (3) run at once, in arrival order, because one document read fires dozens of queries and the Postgres pool has 10 connections. Reads nested inside a document read take no extra place and never wait, so they cannot deadlock on the queue.
- A read that takes longer than `READ_LIMIT_MS` (30 seconds) keeps going for whoever already waits on it, but gives up its place and its key: the next request for the same thing reads again, so three hung queries cannot stop every other read.
- The compressed cache handler's `revalidateTag` bumps a process-wide generation counter. A read that started before a publish is not shared with requests that arrive after it, which read again instead of storing the old content for a day.
- Both wrappers pass `unstable_cache` a function whose source text is fixed (`keyedRead`). Next includes the compiled function's text in the cache key, which differs between a page and an `/api` route, so each checklist used to be read and stored twice; now only the key counts, and every read needs its own (`tests/unit/cache-keys.test.ts`).

The queue and the in-flight reads live on `globalThis`, because Next can load the module more than once. `tests/unit/shared-read.test.ts` covers joining, the place limit, the time limit and the generation counter.

## Warming up before traffic

On Railway, `register` in `src/instrumentation.ts` starts `warmUp` (`src/lib/site/warm-up.ts`) without awaiting it. The new process asks itself, one at a time, for the home page, the search index and every published checklist page (the list comes from the checklist poster progress endpoint), so the first visitors do not all land on an empty cache. While it runs, `setWarmingUp(true)` makes `GET /api/health` answer 503 (see [Health check](../operations/health-check.md)), so Railway keeps the previous deployment serving. The warm-up never throws: after `WARM_UP_LIMIT_MS` (60 seconds, half of Railway's health check timeout) it aborts, reports a `Warm-up did not finish in time` warning to Sentry and lets visitors read the rest. Outside Railway (`RAILWAY_ENVIRONMENT_ID` unset: local, CI) it does nothing. It only helps when there is a previous version to keep serving, as on a deploy or `railway redeploy`; a `railway restart` stops the old process first. `tests/unit/warm-up.test.ts` covers it.

## Purging Railway's CDN

Expiring a Next tag refreshes the server, but Railway's CDN in front of production keeps its own copy of each page's HTML for the same day and knows nothing about panel saves. So after `revalidateTag` succeeds, `expire` calls `scheduleCdnPurge()` (`src/lib/site/cdn-purge.ts`); an expiry ignored outside a request schedules nothing.

Railway cannot purge one page, only all the HTML of a service (scripts, styles and images stay cached), so consecutive saves share one purge:

- Each save pushes the purge to `CDN_PURGE_DELAY_MS` (30 seconds) after it, and saving without pause never pushes it past `CDN_PURGE_MAX_WAIT_MS` (five minutes) after the first save of the burst. When the maximum fires before the last save has waited its 30 seconds, another purge is scheduled behind it. A save while the purge request is on its way gets its own purge.
- The wait lets Next apply the expired tag, which it does at the end of the save's request or its `after()`: if the CDN asked for the page earlier it would store the old version for a day. Each CDN node learns of a purge in about ten seconds, so published changes show in under a minute.
- The purge is a `purgeServiceCache` GraphQL mutation to `https://backboard.railway.com/graphql/v2` with `scope: 'HTML'`, the service's `RAILWAY_SERVICE_ID` and `RAILWAY_ENVIRONMENT_ID`, and the `Project-Access-Token` header carrying `CDN_PURGE_TOKEN`, with a ten-second timeout.
- Without `CDN_PURGE_TOKEN` or either Railway id (locally, in dev, in CI and in scripts) nothing is called. Only production has a CDN; the token is a production project token, declared with `preserve()` in `.railway/railway.ts`, and must be in Railway before the code that uses it deploys.
- A failed purge (HTTP error, a GraphQL error, no confirmation, a network failure) is reported to Sentry with the fingerprint `cdn-purge-failed` and the tag `area: cdn-purge`, without the token, and retried once `CDN_PURGE_RETRY_MS` (one minute) later. Reporting never throws, so the unawaited purge leaves no unhandled rejection. If the retry fails too, the change shows at the next save, the next deploy or within a day.
- The timers are `unref`'d, so a pending purge never keeps a process alive.
- A pending purge or retry lives only in its process, so `register` in `src/instrumentation.ts` calls `scheduleCdnPurge()` once on every start, after the warm-up finishes (until then the previous version answers, and the CDN would store its pages): a deploy or a crash between a save and its purge leaves no stale pages.

Some dynamic responses that are the same for everyone carry a short CDN lifetime instead of relying on the purge, because Railway documents the purge as HTML-only (`src/lib/site/edge-cache.ts`): `/sitemap.xml` is kept an hour (`s-maxage=3600`), `/buscar` five minutes (set in `next.config.ts` through `searchPageHeaders`), the search index JSON five minutes with five more of `stale-while-revalidate` (`SEARCH_INDEX_CACHE_CONTROL` in `src/endpoints/search-index.ts`), and the public comment thread one minute (see [Quest guide comments](../members/quest-comments.md)).

## Tests

- `tests/unit/public-change.test.ts` covers `changedPaths`, the three kinds of `publicChange` (including a derived value and an unlisted field counting as shared) and the hooks: a draft expires nothing, an own change expires one slug, a failed lookup still saves and falls back.
- `tests/integration/public-revalidation.test.ts` runs the standalone page hooks against Payload: creating published, saving drafts, publishing own fields, a new title, unpublishing and deleting an unpublished page.
- `tests/unit/cdn-purge.test.ts` covers the purger with fake timers: nothing without the token or ids, one HTML purge with the project token after the wait, consecutive saves sharing one purge while each still waits its 30 seconds, the five-minute maximum with a purge behind it, a save during the request getting its own purge, Sentry reports for refusals, HTTP and network errors without the token, a single retry, and the config reader.
- `tests/integration/cache-dependents.test.ts` checks the reverse lookups: a guide title change reaches the previous guide, the requiring guide and the achievement pages; an achievement page name reaches its metalogro and its quests' guides; a metalogro name reaches its pages and guides.
