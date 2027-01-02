---
type: architecture
title: Request pipeline
description: How an HTTP request moves through the Next.js proxy, the frontend and Payload route groups, robots.txt and Payload custom endpoints, and where server errors are reported.
tags: [architecture, nextjs, payload, routing, proxy]
sources:
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-81c70ed5cb0cd392226621d6
    resource: repo://src/app/(frontend)/%5Bslug%5D/objetos/page.tsx
  - id: openwiki-source-cb49e3c4d1015b8673e71275
    resource: repo://src/app/(frontend)/%5Bslug%5D/page.tsx
  - id: openwiki-source-f99876ac34bb51e955600bc0
    resource: repo://src/app/(frontend)/%5Bslug%5D/paso/%5Bn%5D/page.tsx
  - id: openwiki-source-14ca87abed0f0ffc69067570
    resource: repo://src/app/(frontend)/%5Bslug%5D/redirect-data.ts
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-fc513e547b4cb17a6ef20ce0
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-source.ts
  - id: openwiki-source-76377707736a6b735d206292
    resource: repo://src/app/(frontend)/almanax/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-3553a13f167cf3065594b904
    resource: repo://src/app/(frontend)/api/almanax/anio/route.ts
  - id: openwiki-source-bd21dc513958bc16410bb85c
    resource: repo://src/app/(frontend)/api/auth/%5B...all%5D/route.ts
  - id: openwiki-source-f53e61642aff47cc12b7a412
    resource: repo://src/app/(frontend)/api/grupos/route.ts
  - id: openwiki-source-f360caa73852aff62a028b6d
    resource: repo://src/app/(frontend)/api/health/route.ts
  - id: openwiki-source-d406329edb6d730cf7d4f86e
    resource: repo://src/app/(frontend)/api/me/route.ts
  - id: openwiki-source-d4851a97f92cb581bf58f9e3
    resource: repo://src/app/(frontend)/api/progress/route.ts
  - id: openwiki-source-2967c9d4785a7dbba77b5dd1
    resource: repo://src/app/(frontend)/api/ready/route.ts
  - id: openwiki-source-d06f792e9c840e97e2654fa2
    resource: repo://src/app/(frontend)/compacto/layout.tsx
  - id: openwiki-source-3efcbf955d649eb4bf23be6c
    resource: repo://src/app/(frontend)/cuenta/layout.tsx
  - id: openwiki-source-7c05cd80ad284e5e75c31e44
    resource: repo://src/app/(frontend)/entrar/layout.tsx
  - id: openwiki-source-f6463aeeb13df0785c5218a1
    resource: repo://src/app/(frontend)/error.tsx
  - id: openwiki-source-57f8bec0258d7f32b9cf331b
    resource: repo://src/app/(frontend)/ErrorView.tsx
  - id: openwiki-source-24e42b7af2de3dbad8efee5f
    resource: repo://src/app/(frontend)/grupo/%5Bcodigo%5D/page.tsx
  - id: openwiki-source-6522b339d59b67e30f8ff8c0
    resource: repo://src/app/(frontend)/guardadas/page.tsx
  - id: openwiki-source-93873b18f46661549e12a3c0
    resource: repo://src/app/(frontend)/index-route.ts
  - id: openwiki-source-7fdb201877824d554f987403
    resource: repo://src/app/(frontend)/intercambios/page.tsx
  - id: openwiki-source-21000da0568a7851f60de2a6
    resource: repo://src/app/(frontend)/juegos/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-2e6fee629bc404afc5c7e879
    resource: repo://src/app/(frontend)/juegos/%5Bjuego%5D/page.tsx
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-634bf6b3a837758761e92bb2
    resource: repo://src/app/(frontend)/novedades/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-0b11f7aeb08259454875cab7
    resource: repo://src/app/(frontend)/planificador/page.tsx
  - id: openwiki-source-8d77221a74d4c947e2508af0
    resource: repo://src/app/(frontend)/premium/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-55e66e24d582261478c4f2e5
    resource: repo://src/app/(frontend)/PreviewBar.tsx
  - id: openwiki-source-c8b5f64889dc78057a8be334
    resource: repo://src/app/(frontend)/sin-conexion/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-9693c3b4699e943c55c0d6f4
    resource: repo://src/app/(frontend)/slug-conocido/route.ts
  - id: openwiki-source-65709a1f57b9ac8db2dae8db
    resource: repo://src/app/(frontend)/tablero/page.tsx
  - id: openwiki-source-4bc03cfbb356f5cb5b290aa6
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/page.tsx
  - id: openwiki-source-85e62579e26be062b8a8ac5b
    resource: repo://src/app/(frontend)/vista-previa/%5Bslug%5D/preview-data.ts
  - id: openwiki-source-78958b9431f22ab5b15fe28e
    resource: repo://src/app/(frontend)/vista-previa/route.ts
  - id: openwiki-source-07144b2bfe70fe832648abcc
    resource: repo://src/app/(payload)/api/%5B...slug%5D/route.ts
  - id: openwiki-source-1cc46ad4e4240a3b361caf82
    resource: repo://src/app/(payload)/api/graphql/route.ts
  - id: openwiki-source-365a288e787778862b0f084f
    resource: repo://src/app/global-error.tsx
  - id: openwiki-source-3061e3a8e501d4b8bc05c253
    resource: repo://src/app/global-not-found.tsx
  - id: openwiki-source-92e7194e47ea5652f723471b
    resource: repo://src/app/robots.ts
  - id: openwiki-source-d80d8d03b9143a8012a80fbd
    resource: repo://src/app/sitemap.xml/route.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-ca3f3b5cc2631860f09b58c0
    resource: repo://src/collections/rest-limits.ts
  - id: openwiki-source-4563c6781f32461806ff9616
    resource: repo://src/collections/SubAreas.ts
  - id: openwiki-source-6b6e580c1a038dee5598f21f
    resource: repo://src/components/site/own-pages.ts
  - id: openwiki-source-1e1f10541d2f60e6ad8364a8
    resource: repo://src/endpoints/checklist-poster-progress.ts
  - id: openwiki-source-def7d1eb211fec2407ad644c
    resource: repo://src/endpoints/search-index.ts
  - id: openwiki-source-9590a4560b64dabe63780a03
    resource: repo://src/endpoints/step-guide-needs.ts
  - id: openwiki-source-273f067cfdf4642d554d72d2
    resource: repo://src/endpoints/zone-background.ts
  - id: openwiki-source-2dcb4ef15a24888e2bf6e8b3
    resource: repo://src/instrumentation.ts
  - id: openwiki-source-6b5b0b91901d811a67455497
    resource: repo://src/lib/almanax/http.ts
  - id: openwiki-source-9f27f890e8ed62d0c9064556
    resource: repo://src/lib/checklists/poster-progress-url.ts
  - id: openwiki-source-4b33b77992f54d4a635629f5
    resource: repo://src/lib/checklists/step-response.ts
  - id: openwiki-source-e4c45fef8bde031392e92296
    resource: repo://src/lib/deploy/readiness.ts
  - id: openwiki-source-2ce84534e6026072681beb8b
    resource: repo://src/lib/dev-gate/robots.ts
  - id: openwiki-source-6be9693856b2f5e4c589388e
    resource: repo://src/lib/dofus-import/client/reader-files.ts
  - id: openwiki-source-5439148ebc92dee697c9d9aa
    resource: repo://src/lib/guides/cache.ts
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-b8d4f279e5701176cf6805d4
    resource: repo://src/lib/redirects/known-slugs.ts
  - id: openwiki-source-adfb85d7e3a0787cb2bbed03
    resource: repo://src/lib/redirects/slug-snapshot.ts
  - id: openwiki-source-70a68757393f697687fb55e0
    resource: repo://src/lib/site-copy/metadata.ts
  - id: openwiki-source-a02ad5732395a77e7898a0c9
    resource: repo://src/lib/site/canonical-host.ts
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-01f990e0303471b855257171
    resource: repo://src/lib/site/data-cache.ts
  - id: openwiki-source-2637012080c19560cf6fc4aa
    resource: repo://src/lib/site/edge-cache.ts
  - id: openwiki-source-516f97ca8da44864fbc5a19e
    resource: repo://src/lib/site/form-fields.ts
  - id: openwiki-source-3adf5daf916797fac221f9d0
    resource: repo://src/lib/site/panel-host.ts
  - id: openwiki-source-069b818e16fe64dcbe2eebbc
    resource: repo://src/lib/site/public-image-headers.ts
  - id: openwiki-source-c1bf10b1451be9ef01c9e308
    resource: repo://src/lib/site/public-query.ts
  - id: openwiki-source-d135822e403979be6e0b4d35
    resource: repo://src/lib/site/reader-headers.ts
  - id: openwiki-source-7f135c28b19dea5b6aa48c68
    resource: repo://src/lib/site/security-headers.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
  - id: openwiki-source-d00bc1a8220306cbef7cfd3d
    resource: repo://tests/unit/blocked-crawlers-proxy.test.ts
  - id: openwiki-source-486ad82a8c55c43af9a04fc7
    resource: repo://tests/unit/next-compression.test.ts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Request pipeline

ta-web is a single Next.js App Router application with Payload CMS 3 mounted inside it. One Node process serves the public site, the Payload admin panel, Payload's REST API and the custom endpoints (Payload's GraphQL is disabled). There is no separate CMS service.

```
request
  └─ src/proxy.ts            with PANEL_URL: panel host routing (308 / 404 / robots);
       │                       blocked crawler → 403; /api/media/file/* → 301 to R2 domain;
       │                       bare domain → 301 to www;
       │                       CDN-kept public API with unread params → 307 without them;
       │                       legacy URL → 301/307 or 410;
       │                       changed slug → 308 to its new address;
       │                       unknown address → rewrite to /_not-found (uncached 404);
       │                       dev and panel host: adds X-Robots-Tag noindex;
       │                       site host: strips and expires the panel session cookie;
       │                       documents: adds the blocking CSP
       ├─ src/app/robots.ts               /robots.txt, computed per request
       ├─ src/app/sitemap.xml/route.ts    /sitemap.xml, computed per request, cached data
       ├─ src/app/global-not-found.tsx    the 404 of unknown addresses, inside the site layout
       ├─ src/app/global-error.tsx        last resort when the site layout itself fails
       ├─ src/app/(frontend)/…            public site (server components, ISR)
       │    ├─ [[...inicio]]              home page
       │    ├─ [slug]                     quest guide, achievement page, Dofus guide,
       │    │                               standalone page or checklist; else slug redirect or 404
       │    ├─ [slug]/paso/[n], [slug]/objetos  a checklist step and its item totals, without JavaScript
       │    ├─ metalogros/[[...ruta]]     metalogros index
       │    ├─ guias-dofus/[[...ruta]]    Dofus guides index
       │    ├─ checklists/[[...ruta]]     checklists index
       │    ├─ almanax/[[...ruta]]        the Almanax: today, next days, calendar
       │    ├─ sistema                    component catalog (not in production)
       │    ├─ buscar                     /buscar, search results without JavaScript
       │    ├─ og                         /og, the brand share card (and /[slug]/og per page)
       │    ├─ ads.txt                    /ads.txt, from the «Publicidad» global
       │    ├─ error.tsx                  error page inside the site shell
       │    ├─ slug-conocido              does /<slug> exist? (proxy only)
       │    ├─ api/auth/[...all]          Better Auth for member accounts (dynamic, no-store)
       │    ├─ api/me                     who is signed in, for the header (dynamic, no-store)
       │    ├─ api/progress               the member's saved progress (dynamic, no-store)
       │    ├─ api/personajes, api/cuenta/*  character, account image, export, deletion
       │    ├─ api/comentarios            quest guide comments (dynamic, no-store)
       │    ├─ api/correo/webhook         Resend bounces and complaints
       │    ├─ api/pasos, api/objetos     checklist step and item-total HTML fragments
       │    ├─ api/almanax/<YYYY-MM>, anio  an Almanax month and the known days (public, CDN)
       │    ├─ api/directo                whether Torre is live, for the footer
       │    ├─ api/health, api/ready      liveness and the database check (own routes, not Payload)
       │    ├─ api/tablero, api/intercambios  notice board and soul trades (404 when off)
       │    ├─ api/en-vivo                the live channel (Server-Sent Events)
       │    ├─ tablero, intercambios      board and trades screens (dynamic, 404 when off)
       │    ├─ novedades                  site news, from src/lib/news/news.json
       │    ├─ entrar, cuenta             member screens (dynamic, noindex, 404 when off)
       │    └─ vista-previa               /vista-previa?slug= entry, /vista-previa/<slug> draft page
       └─ src/app/(payload)/…             Payload, generated files
            ├─ admin/[[...segments]]      /admin panel
            ├─ api/[...slug]              REST + custom endpoints (/api/search/guides,
            │                               /api/dofusdb-values, /api/game-items/*,
            │                               /api/game-data/refresh, /api/panel-search,
            │                               /api/checklists/poster-progress, guide-needs,
            │                               /api/subareas/:id/zone-background)
            ├─ api/graphql                generated; 404, GraphQL is disabled
            └─ api/graphql-playground     generated; 404
errors → src/instrumentation.ts → Sentry (server only, when configured)
```

## 1. Proxy

`src/proxy.ts` is the Next 16 proxy (formerly middleware). It runs in the Node runtime and has no `matcher`, so it sees every request, including static files and the admin panel. It reads `process.env` on each request rather than at build time, which lets one build serve both dev and production.

It first works out which host the request reached (`hostRouting`), then tries eight answers in order and passes the request on when none applies:

1. **Blocked crawlers.** A request whose `User-Agent` matches one of `BLOCKED_CRAWLERS` (`src/lib/dev-gate/robots.ts`: AhrefsBot, Amazonbot, GPTBot, SemrushBot, Bytespider, DotBot and PetalBot, case-insensitive) gets an empty 403 with `Cache-Control: private, no-store`, on every path except `/robots.txt`. `robots.txt` already disallows them, but only crawlers that read it obey it. A request without a user agent passes, because Railway's CDN revalidates pages that way (see [Redirects, sitemap and robots.txt](../operations/redirects-and-seo.md)).
2. **Panel host.** Only with `PANEL_URL` set (production): `routeByHost` (`src/lib/site/panel-host.ts`) answers on the panel host only what came through Cloudflare, serves there only the panel, its API, the preview, `/_next` and static files, and sends everything else to the site (308); on the site host it sends `/admin` and `/vista-previa` to the panel (308) and answers 404 to Payload's REST API and GraphQL (its auth routes `/api/users/…` included), keeping only the `/api` routes the pages use (`siteServesApi`: the site's own API routes, `/api/health`, `/api/ready`, the search index, the poster progress and `/api/media/file/`). See [Panel host](../operations/panel-host.md).
3. **Form fields in a page address.** The account forms send their fields only to the API, in the body. A page request that carries them another way goes back to the page without them (`formFieldsRedirect` in `src/lib/site/form-fields.ts`): `password` and `password2` are dropped from any page address, and `email`, `acceptTerms` and `profile` from the addresses of `/entrar`, `/cuenta` and `/grupo`, with a 307 that keeps the rest of the query; a plain `POST` to one of those account pages (not a Next server action) gets a 303 to the same page, because the pages read no body. Both answers are `no-store`. It runs before the other redirects, which keep the query, and never on the panel host, `/admin` or paths that are not documents.
4. **Media files.** With `MEDIA_BASE_URL` set, a `GET` or `HEAD` for `/api/media/file/<name>` gets a 301 to the same file on the R2 domain (`mediaFileRedirect` in `src/lib/media/file-redirect.ts`), so neither Payload nor the database sees it. Writes and deletes through the Payload API pass untouched (see [Media storage](../media/storage.md)).
5. **Canonical host.** `canonicalHostRedirect` (`src/lib/site/canonical-host.ts`) answers a 301 to the same path and query on `www` when the request reached the bare domain (`torrentearcano.com`) and the public origin (`NEXT_PUBLIC_SITE_URL`) is on `www`. Behind Railway's proxy the public host arrives in `X-Forwarded-Host`, otherwise in `Host` (`requestHost`, which the panel host routing uses too). The path is appended to the origin, never resolved against it, so `//other.com` cannot change the host. An origin without `www` (dev, tests) never redirects.
6. **Unread query parameters.** On the site host, a `GET` or `HEAD` for one of the public `/api` routes the CDN keeps (`/api/comentarios`, the checklist fragments under `/api/pasos` and `/api/objetos`, an Almanax month under `/api/almanax/<YYYY-MM>`, `/api/almanax/anio`, `/api/juegos/clasificacion`, `/api/juegos/nombres`, the live channel, the search index and the poster progress) that carries a parameter the route does not read, or a value it would reject, gets a 307 to the same path with only the valid parameters (`publicQuery` in `src/lib/site/public-query.ts`), with `Cache-Control: private, no-store`. Railway's CDN keeps one copy per address with all its parameters, so an unread parameter used to compute the same response again; the redirect is temporary and unstored so a parameter a later version reads is never stuck redirected. A new public route with `s-maxage`, or a new parameter of one of these, is added to that list.
7. **Legacy URLs.** `lookupLegacyUrl` (`src/lib/redirects/table.ts`) looks the path up in a `Map` built once from `src/lib/redirects/legacy-urls.json`. A hit answers before Next renders anything: a 301 (or 307 for a section still being rewritten) to the new page on the public origin (`siteUrl`, falling back to the request's origin), without the old query string, or a 410 with a short Spanish HTML page (`gonePage`) in the visitor's mode and theme: the `ta-theme` cookie when it names a free theme (`isFreeTheme`), otherwise Amakna, because the 410 does not know whether the visitor has Premium. See [Redirects, sitemap and robots](../operations/redirects-and-seo.md).
8. **Unknown addresses.** `/[slug]` is ISR, so Next would store an entry on disk for every invented address it renders, a 404 included. `classifyPath` (`src/lib/redirects/known-slugs.ts`) sorts the path: `pass` for the home page, `robots.txt`, `ads.txt`, the sitemap, the generated icons, any path ending in a slash, an existing file in `public/`, and the own routes listed in `OWN_ROUTES` with only the subpaths each one has (everything under `/api`, `/admin` and `/_next`; one segment under `/compacto` and `/grupo`, and at most one under `/vista-previa`; the named screens under `/entrar` and `/cuenta`; the two games under `/juegos`; nothing under the indexes, `/almanax`, `/premium`, `/novedades`, `/guardadas`, `/sin-conexion`, `/planificador`, `/tablero`, `/intercambios`, `/buscar`, `/sistema`, `/og` and `/slug-conocido`); `lookup` for `/<slug>`, `/<slug>/og`, `/<slug>/paso/<n>` and `/<slug>/objetos` with a valid, unreserved slug; `missing` for everything else (`/zz.php`, `/a/b/c`, `/checklists/x`, `/cuenta/x`). A `missing` path is rewritten to `NOT_FOUND_PATH` (`/_not-found`), which `src/app/global-not-found.tsx` renders. For `lookup` the proxy first asks the in-memory copy of the slug list (`snapshotAnswer`, below) and, without one, its own server, `http://127.0.0.1:<PORT>/slug-conocido?slug=…` with a two-second timeout and the `x-slug-lookup` header from `lookupToken` (a hash of `PAYLOAD_SECRET`); it rewrites to `/_not-found` only when the answer is `known: false`. When the answer carries `to` (a slug Torre changed, followed to the end of its chain) and the request is `/<slug>` itself, the proxy answers a 308 to `/<to>` on the public origin: the `/[slug]` route is ISR, and its first visit used to send the `Location` header twice when the page itself redirected. Any error or timeout passes the request on, so a failed lookup never takes a page down.

On top of whichever response it returns, when `isDevEnvironment(process.env)` is true or the request reached the panel host it adds `X-Robots-Tag: noindex, nofollow`, redirects and 410s included. On the site host a request carrying the panel's `payload-token` cookie reaches the app without it (`forwarded`, also on the 404 rewrite) and the response expires it. Dev is public, with no basic auth. Details are in [Dev environment gate](../operations/dev-gate.md).

Last, a response that is neither a redirect nor the crawler 403 gets the blocking `Content-Security-Policy` header when `carriesCsp` says its path is a document (pages, the panel and the preview, but not `/api`, `/_next`, share images or files). The policy is built per request by `contentSecurityPolicy(process.env, pathname)` because it carries `UMAMI_HOST` and the Sentry report endpoint, read at run time, because only the `/entrar` screens get Turnstile in `script-src`, and because `ADS_ENABLED` opens `https:` only on the paths that may carry ads; setting a header in the proxy does not make ISR pages dynamic. The other security headers come from `next.config.ts`. See [Security headers and Content-Security-Policy](../operations/security-headers-and-csp.md).

It never asks for credentials and never queries the database itself.

### Known slugs

`/slug-conocido` (`src/app/(frontend)/slug-conocido/route.ts`) answers only a request carrying the right `x-slug-lookup` header (anything else gets a bare 404) with `{ known, to? }` (`answerLookup`) and `Cache-Control: no-store`. It reads `loadSlugLookup` (`site-data.ts`): `readSlugLookup` lists the published slugs of the five collections with a page (quest guides, achievement pages, Dofus guides, standalone pages and checklists, «En preparación» included, because those redirect to Squarespace) plus the changed-slug redirects as old/new pairs, through `unstable_cache` under every page tag and the `redirects` tag. A page that publishes an old address wins over its redirect row, and a chain that loops is known but has no target, so the page answers 404. `loadLiveSlug` reads the same cached lookup to send Torre's links straight to the final page (see [Published-title links](../frontend/title-links.md)). So a lookup touches the database only after a save expires the list.

The proxy does not call that route on every request. `src/lib/redirects/slug-snapshot.ts` keeps the indexed list in `globalThis` (the proxy and the routes run in one process but are compiled apart, so a module variable would be two copies); `/slug-conocido` fills it each time it answers, `snapshotAnswer` answers from it for `SNAPSHOT_MAX_AGE_MS` (one minute), and a save in the panel drops it (`dropSlugSnapshot`, from the revalidation hooks) and keeps it empty for `SNAPSHOT_HOLD_MS` (one minute), because the expired tag only applies once the save's request ends.

`src/app/global-not-found.tsx` (enabled by `experimental.globalNotFound` in `next.config.ts`) is `force-dynamic` and renders the site's `NotFound` inside the frontend layout, with the 404 title from `notFoundStrings`: the 404 is a full document rendered on the server, so it shows without JavaScript, and it is stored neither on disk nor in the CDN, however many different addresses are requested. A `notFound()` thrown by a page still renders `(frontend)/not-found.tsx`.

## 2. Route groups

The App Router tree has two route groups, each with its own root layout.

**`src/app/(frontend)/`** is the public site. Its pages are generated once and stored (ISR): `/[slug]`, the home page and the three indexes export `revalidate = 86400` and `generateStaticParams` returning no params, so the build, which has no database, renders none of them, the first visit generates each one and Railway's CDN keeps its HTML for that day. A save in the panel regenerates them sooner through the cache tags its hooks expire (only the pages whose visitor-facing content changed), and each expiry schedules a purge of the CDN's HTML, so a published change shows in under a minute (see [Cache revalidation on publish](cache-revalidation.md)). Regenerating a page only rereads the data cache: every `unstable_cache` read from Postgres lives one day (`DATA_CACHE_REVALIDATE` in `src/lib/site/data-cache.ts`), so while nobody publishes the database gets no queries. What is written outside the server (scripts such as `pnpm data:refresh` and `pnpm seed:site-copy`) cannot expire a tag and shows within that day, or at the next deploy, which starts with an empty cache. The production CDN itself is declared in `.railway/railway.ts` (`cdn: { enabled: true, defaultTtlSeconds: 86400 }` for responses without their own `Cache-Control`; see [Deployment](../operations/deployment.md)). None of them reads the request (cookies, headers or draft mode); the only page that does is the preview, in its own dynamic route.

The home page and the indexes are optional catch-all routes (`[[...inicio]]`, `[[...ruta]]`) for one reason: a page without params would be rendered at build time and fail without a database. `src/app/(frontend)/index-route.ts` holds `noStaticIndex` (no static params) and `onlyIndex`, which answers 404 when the address has any extra segment (`/checklists/otra-cosa`).

The layout does not read cookies either: it renders `<html lang="es">` with `data-theme` and `data-mode` set to the defaults (`DEFAULT_THEME`, `DEFAULT_MODE`) and injects the pre-paint mode script, which applies the visitor's saved theme and mode before paint, plus `freshScript`, which reloads a tab left on an older deployed version (`src/lib/site/fresh-script.ts`), the inline Umami tracker when `umamiConfig(process.env)` returns a configuration when the page is generated (see [Analytics with Umami](../operations/analytics.md)), and, when `ADS_ENABLED` allows ads and the «Publicidad» global has live networks (`loadAdsSettings`, cached under the `ads` tag), the inline ads script, which asks `/api/me` once in the browser and shares that answer with the header's account button (see [Advertising](../operations/advertising.md)). Its `generateViewport` returns the header bar's theme-color for the default theme and mode (`themeViewport`), and the same script updates it for the visitor; see [Theme and mode](../frontend/theme-and-mode.md). It wraps every page in the site header and footer, passes the header the accounts mode (`membersMode(process.env)`, so the header knows whether to ask `/api/me`; see [Member accounts and sign-in](../members/accounts-and-auth.md)), puts the floating Ko-fi button (`KofiFloat`) right before the footer, adds the ambience particles (`Ambience`) after the footer, passes the header and footer the community places (`communityPlaces`: the board and the trades, when accounts are open to everyone and their switch is on) and whether the planner is linked (`plannerOpen`, the same condition), and loads in parallel, from `src/app/(frontend)/site-data.ts`, the Dofus of the menu and search (`loadDofusNav`, under the `dofus-guides` tag, from the `dofus-guides` collection), the checklists of the menu (`loadChecklistNav`, mapped from `loadChecklists` under the `checklists` tag), the standalone pages for the footer's legal links and the search (`loadPageNav`, under the `pages` tag, which the header receives after the site's own pages from `ownPages(process.env)`: the games, Premium, the news and, only when accounts are open to everyone, the planner, the board and the trades; the Almanax has its own menu link), «Ajustes del sitio» (`loadSiteSettings`, under the `site-copy` tag) for the footer, the social links and the site-wide metadata and «Navegación» (`loadNavigation`, under the `site-copy` and `dofus-guides` tags) for the menu sections and the featured Dofus eggs. It no longer loads the class and dungeon pages. Its `generateMetadata` builds `metadataBase` from `SITE_URL` and the site name, description and share image from those settings (see [Site settings and index texts](../cms/site-copy.md)); see [Site header, footer and search](../frontend/site-shell-and-search.md).

The group holds:

- the [home page](../frontend/home-page.md) at `/`;
- `/[slug]`, which renders `SlugContent` (`src/app/(frontend)/[slug]/slug-page.tsx`) with `publishedSource` (`slug-source.ts`, the cached published readers in each feature's `published.ts`). `SlugContent` tries in order a quest guide, a published achievement page, a published Dofus guide, a standalone page and a checklist, loading each once per request. When none exists, `redirectOrNotFound` (`src/app/(frontend)/[slug]/redirect-data.ts`) looks the slug up in the cached table of changed slugs and answers a 308 to the page's current address, or calls `notFound()`; it runs last, so a page that takes an old address wins over its redirect row. A standalone page or checklist «En preparación» redirects to its Squarespace page instead, and a souls checklist renders `SoulsView` instead of `ChecklistView`. Guides, achievement pages, metalogros, Dofus guides, checklists and standalone pages share one slug space, so they never collide. See [Public quest guide page](../frontend/guide-page.md), [Achievement page](../achievements/achievement-page.md), [Dofus guide page](../dofus-guides/dofus-guide-page.md), [Standalone pages](../pages/standalone-pages.md), [Checklist page](../checklists/checklist-page.md), [Souls checklist](../checklists/souls-checklist.md) and [Redirects, sitemap and robots](../operations/redirects-and-seo.md);
- the [metalogros index](../achievements/metalogros-index.md) at `/metalogros`;
- the [Dofus guides index](../dofus-guides/dofus-guides-index.md) at `/guias-dofus`;
- the [checklists index](../checklists/checklists-index.md) at `/checklists`;
- `/premium`, the public Premium page: ISR like the indexes (an optional catch-all with no static params), regenerated at most hourly or when the site settings change (a copy stored before the Christmas gift ends stops counting it down in the browser), and never reads the session (see [Premium entitlements and billing](../members/premium-and-billing.md));
- `/novedades`, the site news: ISR like `/premium` with a one-day revalidate, read from `src/lib/news/news.json` in the repo, so it changes with each release, which empties the stored pages (see [News page](../pages/news-page.md));
- `/juegos`, `/juegos/mapa` and `/juegos/monstruo`, the games: ISR pages with a one-day revalidate and no static params that are the same for everyone; the browser asks `/api/juegos` for rounds, the ladder and today's challenge, and any other game segment answers 404 (see [Games and monthly ladder](../members/games-and-ladder.md));
- `/almanax`, the Almanax: an ISR optional catch-all page that is the same for everyone and whose data expires at the next midnight in Paris; the browser asks the public `/api/almanax/<YYYY-MM>` for other months and the public `/api/almanax/anio` for the days known from today on, which the bonus finder uses; both answer with an hour of CDN cache (`handleAlmanaxMonth` and `handleAlmanaxYear` in `src/lib/almanax/http.ts`) (see [Almanax page](../pages/almanax.md));
- `/tablero` and `/intercambios`, the notice board and soul trade screens: `force-dynamic`, 404 unless their switch is on, and indexed only while accounts are open to everyone (`placeMetadata` in `src/lib/site-copy/metadata.ts` adds `noindex, nofollow` otherwise) (see [Notice board](../members/notice-board.md) and [Soul trades](../members/soul-trades.md));
- `/sin-conexion`, the page the service worker serves offline when the requested page has no saved copy: ISR, `noindex`, with no member data (see [Saved guides and offline copies](../members/saved-guides-and-offline.md));
- `/buscar`, the search results page that works without JavaScript (see [Site header, footer and search](../frontend/site-shell-and-search.md));
- `/<slug>/paso/<n>` and `/<slug>/objetos`, one step of a checklist and its item totals as plain pages for visitors without JavaScript: `force-dynamic`, `noindex, follow`, 404 when the slug is not a published checklist. The checklist island loads the same content as HTML fragments from `/api/pasos/<slug>/<stepId>` and `/api/objetos/<slug>`, which the CDN keeps for a day (`checklistFragmentResponse` in `src/lib/checklists/step-response.ts`); see [Checklist page](../checklists/checklist-page.md);
- `/og` and `/[slug]/og`, the route handlers that draw the share cards (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md));
- the preview: `/vista-previa?slug=…` (`vista-previa/route.ts`) answers 400 for a bad slug and 401 without a Payload session, finds the document for the panel user and redirects to `/vista-previa/<slug>`. That page is `force-dynamic` and renders the same `SlugContent` with `previewSource` (`vista-previa/[slug]/preview-data.ts`), which reads the latest draft for the session's user without the cache, plus the server-rendered `PreviewBar` under the header with a button back to `/<slug>`. Without a session it answers 404. A draft therefore never reaches a page the CDN stores. See [Guide authoring](../cms/guide-authoring.md);
- the `/sistema` component catalog outside production;
- the member API routes under `src/app/(frontend)/api/`: `/api/auth/*` (Better Auth), `/api/me`, `/api/progress`, `/api/personajes`, `/api/cuenta/avatar`, `/api/cuenta/exportar`, `/api/cuenta/borrar`, `/api/comentarios`, and the Premium routes `/api/notas`, `/api/guardadas` (with `/api/guardadas/<id>` and `/api/guardadas/<id>/visto`), `/api/equipo`, `/api/planificador`, the checklist group routes under `/api/grupos`, the notice board routes under `/api/tablero`, the soul trade routes under `/api/intercambios`, and `/api/en-vivo`, the live channel (see [Live channel and shared conversations](live-channel.md)). Their static `api` folder wins over Payload's catch-all `(payload)/api/[...slug]`, so Payload's REST API does not change. The core three (`/api/auth/*`, `/api/me`, `/api/progress`) are `force-dynamic`, answer 404 unless `MEMBERS_ENABLED=1`, and send `Cache-Control: private, no-store` on every response, a 500 included, because they carry session cookies or member data; the newer routes follow the same rules through `memberRoute` (`src/lib/members/route.ts`), which checks, cheapest first, the switch (404), the Origin of a write (403), the address parameters (400), the session (401), the rate limit (429) and Premium (403); the board and trade routes wrap it in `conversationRoute`. `/api/correo/webhook` is Resend's webhook and answers 404 without its secret, and `/api/directo` tells the footer whether Torre is live, from the same one-minute cache as the home page. Public pages never read the session: the header asks `/api/me` with `fetch` after load (see [Member accounts and sign-in](../members/accounts-and-auth.md), [Member screens and account APIs](../members/member-screens.md), [Quest guide comments and moderation](../members/quest-comments.md) and [Account progress sync](../members/progress-sync.md));
- the member screens `/entrar/*` and `/cuenta/*`, and the Premium pages `/compacto/<slug>` and `/guardadas`, and the group invitation `/grupo/<código>`: `force-dynamic`, `noindex`, 404 while accounts are off; `/planificador` is `force-dynamic` and 404 while accounts are off too, but indexed like the board while accounts are open to everyone. These and the board and trades are the only pages that read the session (see [Checklist groups](../members/checklist-groups.md), [Member screens and account APIs](../members/member-screens.md), [Compact mode and the in-game overlay](../frontend/compact-mode-and-overlay.md), [Saved guides and offline copies](../members/saved-guides-and-offline.md) and [Dofus planner](../members/dofus-planner.md));
- `error.tsx`, a client error boundary that renders `ErrorView` (`src/app/(frontend)/ErrorView.tsx`) inside the header and footer: the page title, which takes focus on mount, a sentence, a «retry» button that calls `reset` and a full-load link to the home page, and beside the text the broken-messenger side scene, laid out like the 404 (see [Standalone pages](../pages/standalone-pages.md)). The scene markup is written inline rather than through `SideScene`, because `error.tsx` is a client island Next loads on every page. When the browser reports it is offline (`useSyncExternalStore` over the `online` and `offline` events) it says so and drops the home link, which would not open; if this browser has saved guides it links to them instead. `src/app/global-error.tsx` is the last resort when the site layout itself fails: a client component with its own `<html>`, the Amakna colors inline (the site's stylesheet, fonts and mode script do not load without the layout), `noindex`, and a button that reloads the page, because `reset` would repaint the same broken layout.

Top-level routes win over `/[slug]`, so their segments (`admin`, `api`, `sistema`, `vista-previa`, `metalogros`, `guias-dofus`, `checklists`, `buscar`, `og`, `slug-conocido`) are listed in `RESERVED_SLUGS` in `src/lib/guides/slug.ts`, together with the member pages `entrar`, `cuenta`, `premium` and `compacto`, the saved guides `guardadas` and the offline page `sin-conexion`, the Dofus planner `planificador`, the notice board `tablero`, the soul trades `intercambios`, the checklist group invitation `grupo`, the games `juegos`, the Almanax `almanax` and the site news `novedades`. The panel rejects them as slugs and the page returns 404 before querying. A new top-level route adds its segment there.

AGENTS.md defines the conventions: server components by default, data fetched on the server through Payload's local API, and client islands only where interaction requires them.

**`src/app/(payload)/`** is generated by Payload and must not be hand-edited (each file carries a "generated automatically" header). The layout wraps Payload's `RootLayout` with the admin import map and a server function handler. The catch-all `api/[...slug]/route.ts` exports Payload's REST handlers for every method; `api/graphql/route.ts` is still generated, but `graphQL: { disable: true }` in `src/payload.config.ts` turns GraphQL off, because nothing uses it (the panel goes through REST and server actions), so its routes answer 404. Every collection goes through `withRestLimits` (`src/collections/rest-limits.ts`) and the config sets `maxDepth: 3`: an anonymous REST read gets depth 1 by default and never more than 2, and a capped `limit` (100 unless the collection sets its own), so nobody outside the panel can pull a whole collection with its relations in one request.

## 3. robots.txt and sitemap.xml

`src/app/robots.ts` is marked `force-dynamic` so it is computed per request: the environment is only known when the container starts, not at build time. It returns `robotsFor(process.env)`, which disallows everything in dev and, elsewhere, allows everything except `/admin` to every crawler, disallows the whole site to the crawlers in `BLOCKED_CRAWLERS`, and points to `<public origin>/sitemap.xml`.

`/sitemap.xml` is a route handler, `src/app/sitemap.xml/route.ts`, `force-dynamic` too, because the build has no database. Its data read goes through `cachedList` with the `guide-pages`, `achievement-pages`, `dofus-guides`, `checklists`, `pages` and `sitemap` tags; it adds `/premium`, `/almanax`, `/juegos` with each game and `/novedades`, public pages with no document in the panel (the news entry dated by its latest day), plus `/planificador`, `/tablero` and `/intercambios` only while accounts are open to everyone and, for the last two, their switch is on (the same rule that lets them be indexed), unless the panel read already lists them, and answers with `SITEMAP_CACHE_CONTROL` (`src/lib/site/edge-cache.ts`: the CDN keeps it an hour). Every published change expires `sitemap`, even one that touches only its own page, because the sitemap carries each page's date; what changes outside the panel shows within the one-day data cache. See [Redirects, sitemap and robots](../operations/redirects-and-seo.md).

## 4. Custom endpoints

Endpoints listed in the Payload config's `endpoints` array are mounted under `/api` by the REST catch-all route. `src/payload.config.ts` registers six:

| Endpoint | File | Purpose |
|---|---|---|
| `GET /api/search/guides` | `src/endpoints/search-index.ts` | The header and home page search index of published guides, fetched by the browser on first use. See [Site header, footer and search](../frontend/site-shell-and-search.md) |
| `GET /api/dofusdb-values/:source/:id` | `src/endpoints/dofusdb-values.ts` | What DofusDB gives for an achievement page or a metalogro, for the panel notes; panel users only. See [Achievement data model](../achievements/achievement-data.md) |
| `GET /api/game-items/search?q=` and `POST /api/game-items/pick` | `src/endpoints/game-items.ts` | The panel's «Buscar un objeto» under item fields: search the stored game catalog and fetch the picked item's icon; panel accounts only. See [Item picker](../cms/dofusdb-item-picker.md) |
| `GET /api/panel-search?q=` | `src/endpoints/panel-search.ts` | The search of the panel menu (Ctrl K); panel accounts only. See [Admin panel](../cms/admin-panel.md) |
| `POST /api/game-data/refresh` | `src/endpoints/game-data-refresh.ts` | The panel's «Traer ahora»: starts a full game data refresh in the server process; admins only. See [Game data refresh](../data/dofusdb-refresh.md) |

A collection can mount its own endpoints under its slug. The `subareas` collection mounts `POST /api/subareas/:id/zone-background` (`src/endpoints/zone-background.ts`), the panel's «Traer fondo del juego» button, admins only; see [Zone background](../frontend/zone-background.md). The `checklists` collection mounts two. `GET /api/checklists/guide-needs?quests=` (`src/endpoints/step-guide-needs.ts`) returns, for panel accounts only and uncached, what the published guides of a step's quests ask for, for the step's «Necesitarás» tab (see [Step needs from quest guides](../checklists/needs-from-guides.md)). `GET /api/checklists/poster-progress` (`src/endpoints/checklist-poster-progress.ts`) returns what the progress engine of each poster on `/checklists` needs, for every published checklist. It reads as a visitor through `unstable_cache` under the `checklists`, `checklist-poster` and `data:checklists` tags (`POSTER_PROGRESS_TAGS`), returns plain JSON with `Cache-Control: public, max-age=300, stale-while-revalidate=3600`. The index island requests it only when the browser has saved progress. See [Checklists index](../checklists/checklists-index.md). The checklist page no longer loads its details from an endpoint: quest givers, coordinates and objectives come with the page.

`/api/health` and `/api/ready` used to be Payload endpoints and are now own routes under `src/app/(frontend)/api/`: Payload does not start without a database, so with it down at boot both answered a Payload 500 even though the process was up. `/api/health` imports nothing that reaches Payload or the database (`checkLiveness` in `src/lib/deploy/liveness.ts`), and `/api/ready` answers 503 when Payload cannot start or the pool does not answer in time (`src/lib/deploy/readiness.ts`). See [Health and readiness checks](../operations/health-check.md).

New endpoints belong in `src/endpoints/` and get added to the config's array or to their collection.

The JSON endpoints (the search index and the poster progress) return plain `Response.json` and let Next compress them like any response. Up to Next 16.4.5 route handler headers were stored as arrays and Next's `compression` middleware skipped them, so these endpoints gzipped their own bodies; 16.4.6 fixed it, the hand-made gzip is gone, and a `Content-Encoding` set by the handler would now be dropped. `tests/unit/next-compression.test.ts` runs Next's own compression and `sendResponse` against a route handler response and fails if a future Next version stops compressing it.

## 5. Error capture

`src/instrumentation.ts` is Next's instrumentation hook. `register()` runs only when `NEXT_RUNTIME` is `nodejs`; it first installs `neverCacheErrors` (`src/lib/site/error-cache.ts`), so no 5xx response carries a cacheable `Cache-Control` even on a route with cache headers in `next.config.ts`, then imports the Sentry options builder dynamically and calls `Sentry.init` only when options are returned, then runs `assertSafeBoot` (`src/lib/site/boot-checks.ts`), which logs the problem and exits with code 1 when the production configuration is unsafe, in production empties what the previous process stored (`clearDataCache`), because the tags it expired died with it, starting anyway if that fails, starts the cache warm-up without awaiting it (`warmUp`, which asks this same server for the most expensive pages while `/api/health` answers 503) and, once the warm-up finishes, schedules one purge of the CDN's HTML (`scheduleCdnPurge`), because a purge scheduled or being retried by the previous process died with it and purging earlier would let the CDN store the previous version's pages (see [Cache revalidation on publish](cache-revalidation.md)), and on SIGTERM or SIGINT closes the open live streams (`shutDown`), which would otherwise keep Next's graceful shutdown waiting (see [Live channel and shared conversations](live-channel.md)). `onRequestError` is wired to `Sentry.captureRequestError`, which covers errors from server components, route handlers and the proxy, and does nothing when Sentry was not initialized. There is no browser SDK and no edge runtime. See [Error monitoring with Sentry](../operations/error-monitoring.md).

## Build-level settings that affect requests

`next.config.ts` wraps the config with `withPayload` and then `withSentryConfig`. Relevant settings:

- `images.unoptimized: true`. The app never resizes images on request; Payload generates the AVIF and WebP variants on upload.
- `agentRules: false`, so `next dev` does not append its own block to `AGENTS.md`.
- `devIndicators: false`, so the Next indicator bubble does not cover the panel in development screenshots.
- `distDir` from `NEXT_DIST_DIR` (default `.next`), so the E2E analytics server can run on a copy of the build (see [Configuration](configuration.md)).
- `poweredByHeader: false`, so no response says `X-Powered-By` (neither Next's nor the one `withPayload` adds).
- `experimental.globalNotFound: true`, so unknown addresses render `src/app/global-not-found.tsx` (see above).
- `headers` returns `securityHeaders()` (`src/lib/site/security-headers.ts`: `nosniff` on every path, HSTS, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` outside `/_next/static`) and `publicImageHeaders` (`src/lib/site/public-image-headers.ts`), which gives `/img/*` from `public/` `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`, so the browser and the CDN keep them for a day, `readerHeaders` (`src/lib/site/reader-headers.ts`), which marks the text reader of the Dofus import under `/lector/<version>/` `public, max-age=31536000, immutable` because its folder carries the tesseract.js version (see [Import from Dofus screenshots](../members/dofus-import.md)), and `searchPageHeaders` (`src/lib/site/edge-cache.ts`), which lets the CDN keep `/buscar` for five minutes (see [Media storage](../media/storage.md) and [Security headers and Content-Security-Policy](../operations/security-headers-and-csp.md)).
- `experimental.clientTraceMetadata` is deleted after `withSentryConfig`, so pages do not ship `sentry-trace` and `baggage` meta tags that would only serve a browser SDK and expose the DSN key.

## Related pages

- [Payload CMS configuration](../cms/payload-config.md)
- [Dev environment gate](../operations/dev-gate.md)
- [Health and readiness checks](../operations/health-check.md)
- [Redirects, sitemap and robots](../operations/redirects-and-seo.md)
- [Public quest guide page](../frontend/guide-page.md)
- [Achievement page](../achievements/achievement-page.md)
- [Site header, footer and search](../frontend/site-shell-and-search.md)
- [Theme and mode](../frontend/theme-and-mode.md)
