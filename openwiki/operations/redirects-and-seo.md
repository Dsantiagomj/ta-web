---
type: operations
title: Legacy redirects, sitemap and robots.txt
description: How src/proxy.ts sends the bare domain to www, answers old Squarespace URLs with a 301, 307 or 410 from one validated table and unknown addresses with an uncached 404, how the generated stubs section is rebuilt, what /sitemap.xml lists and how it is cached, and what robots.txt says in each environment.
tags: [seo, redirects, proxy, sitemap, robots, cutover]
sources:
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-82f1b32e478d5fc16ad98ce4
    resource: repo://scripts/fix-lost-letter-slugs.ts
  - id: openwiki-source-7ad9a198e69c253980868284
    resource: repo://scripts/redirects/build-stub-redirects.ts
  - id: openwiki-source-1fa432ccfd33a86db645af45
    resource: repo://scripts/redirects/read-all-docs.ts
  - id: openwiki-source-fafd2870de82b70071978944
    resource: repo://scripts/redirects/stub-map.ts
  - id: openwiki-source-394f592b7129d91f3031a0e2
    resource: repo://scripts/redirects/stubs.ts
  - id: openwiki-source-11d341d71890919314cfb155
    resource: repo://scripts/slugs/lost-letter-slugs.ts
  - id: openwiki-source-14ca87abed0f0ffc69067570
    resource: repo://src/app/(frontend)/%5Bslug%5D/redirect-data.ts
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-9693c3b4699e943c55c0d6f4
    resource: repo://src/app/(frontend)/slug-conocido/route.ts
  - id: openwiki-source-3061e3a8e501d4b8bc05c253
    resource: repo://src/app/global-not-found.tsx
  - id: openwiki-source-d80d8d03b9143a8012a80fbd
    resource: repo://src/app/sitemap.xml/route.ts
  - id: openwiki-source-9b463f6e95f19dbe107025a0
    resource: repo://src/collections/Redirects.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-a93f1ff2ed8916a30885274d
    resource: repo://src/collections/root-slug.ts
  - id: openwiki-source-a3a5ee234cca72cd23e5a201
    resource: repo://src/collections/slug-redirects.ts
  - id: openwiki-source-d7f7bf5d3e0f69a0ae70820b
    resource: repo://src/lib/admin/slug.ts
  - id: openwiki-source-2ce84534e6026072681beb8b
    resource: repo://src/lib/dev-gate/robots.ts
  - id: openwiki-source-2e6afb8b3de1d384a6108ad7
    resource: repo://src/lib/http/reply.ts
  - id: openwiki-source-5b8e10db0e9c77418822b1a4
    resource: repo://src/lib/redirects/cache.ts
  - id: openwiki-source-ccfbe498557680796b2d7513
    resource: repo://src/lib/redirects/gone-page.ts
  - id: openwiki-source-b8d4f279e5701176cf6805d4
    resource: repo://src/lib/redirects/known-slugs.ts
  - id: openwiki-source-c60c97b53b228e22a84074aa
    resource: repo://src/lib/redirects/legacy-urls.json
  - id: openwiki-source-259062e53093f9093f8068ab
    resource: repo://src/lib/redirects/lost-letters.ts
  - id: openwiki-source-3842197569b76b7b5efafbaa
    resource: repo://src/lib/redirects/published.ts
  - id: openwiki-source-4d67b0f7b982e950838bad5a
    resource: repo://src/lib/redirects/queries.ts
  - id: openwiki-source-2d620fc50059960f72ea2ef8
    resource: repo://src/lib/redirects/slug-redirects.ts
  - id: openwiki-source-adfb85d7e3a0787cb2bbed03
    resource: repo://src/lib/redirects/slug-snapshot.ts
  - id: openwiki-source-ad90cd8e9adaf3420039eb76
    resource: repo://src/lib/redirects/strings.ts
  - id: openwiki-source-d1e24e2e789285adcf1d4076
    resource: repo://src/lib/redirects/table.ts
  - id: openwiki-source-1f3c0b7c0356b68e08b7c0ea
    resource: repo://src/lib/seo/read-sitemap.ts
  - id: openwiki-source-f2cbd23a46d400c9ec031b6b
    resource: repo://src/lib/seo/sitemap.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-a02ad5732395a77e7898a0c9
    resource: repo://src/lib/site/canonical-host.ts
  - id: openwiki-source-0fa0f0f5e78cf27e39bf0e1c
    resource: repo://src/lib/site/doc-tag.ts
  - id: openwiki-source-2637012080c19560cf6fc4aa
    resource: repo://src/lib/site/edge-cache.ts
  - id: openwiki-source-d7984cca81aea65b0b072b91
    resource: repo://src/lib/site/live-slugs.ts
  - id: openwiki-source-2e24cfbb628a19f71e2bf154
    resource: repo://src/lib/site/origin.ts
  - id: openwiki-source-0d7ee8b23c7e115457b05c3b
    resource: repo://src/lib/site/site-links.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
  - id: openwiki-source-a976bd3068a0e57bcc18a4a6
    resource: repo://tests/e2e/redirecciones.spec.ts
  - id: openwiki-source-5499b0246aea502e21e3ff29
    resource: repo://tests/integration/lost-letter-slugs.test.ts
  - id: openwiki-source-a1af73d9f0a035c2bd1e32e3
    resource: repo://tests/integration/slug-redirects.test.ts
  - id: openwiki-source-d00bc1a8220306cbef7cfd3d
    resource: repo://tests/unit/blocked-crawlers-proxy.test.ts
  - id: openwiki-source-3d30092a8434bc7a5696b17c
    resource: repo://tests/unit/canonical-host-proxy.test.ts
  - id: openwiki-source-ce5bd0fd9f05fa81040e778e
    resource: repo://tests/unit/legacy-redirects-proxy.test.ts
  - id: openwiki-source-76b373a8d442ad4c95cdc9d3
    resource: repo://tests/unit/lost-letters.test.ts
  - id: openwiki-source-577bc028d27c09e78269a916
    resource: repo://tests/unit/not-found-page.test.tsx
  - id: openwiki-source-682b4ae84c67d5f34ac5396f
    resource: repo://tests/unit/proxy-unknown-slug.test.ts
  - id: openwiki-source-0c8031c037c760eff8d2923b
    resource: repo://tests/unit/redirect-table.test.ts
  - id: openwiki-source-299f708a96902b808ff05ee6
    resource: repo://tests/unit/robots.test.ts
  - id: openwiki-source-1671321acf5a442819c95f78
    resource: repo://tests/unit/site-links.test.ts
  - id: openwiki-source-62e5a36d160a00b20aa82106
    resource: repo://tests/unit/sitemap-route.test.ts
  - id: openwiki-source-7d83132159a0b5463b4737b0
    resource: repo://tests/unit/sitemap.test.ts
  - id: openwiki-source-903f34c0649a5042a4e32af3
    resource: repo://tests/unit/slug-redirects.test.ts
  - id: openwiki-source-bb37d3b89f33065093a57e7f
    resource: repo://tests/unit/slug-snapshot.test.ts
  - id: openwiki-source-bdd83d0bfa58ad00bbe25676
    resource: repo://tests/unit/stub-redirects.test.ts
generated: { by: "claude-code", at: "2026-12-25T09:00:32.948Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
---

# Legacy redirects, sitemap and robots.txt

On cutover day every URL of Torre's Squarespace site must either render or redirect (backlog B-03 to B-08). Most old slugs keep working because the new pages use the same flat slugs at `/<slug>` (see [Public quest guide page](../frontend/guide-page.md)). The URLs that have no page of their own live in one table, and the proxy answers them before Next renders anything. The same work added a sitemap and pointed `robots.txt` at it. Separately, when Torre changes the slug of a published page in the panel, the old address keeps working through the `redirects` collection (below).

## The table: `src/lib/redirects/legacy-urls.json`

Each top-level key is a section:

| Field | Meaning |
|---|---|
| `description` | Where its URLs come from: the backlog item and who keeps it |
| `moved` | Old path → new path on this site, with an anchor if needed |
| `gone` | Old paths with no replacement: `410` |
| `permanent` | `false` makes the section's redirects `307`; without it they are `301` |

Today there are three sections:

- **`hubs`** (B-06, kept by hand): old hubs such as `/home`, `/index` and `/inicio-20` go to `/`, and `/logros` goes to `/metalogros`. The data pages behind the old embeds (`/checklist-silvestre-datos`, `/checklist-hielos-datos`, `/checklist-nebuloso-datos`) held the whole checklist and now go to their checklist. Test copies (`/wip`, `/hielos-test`, `/pruebas`), `/cart` and `/subscribe` answer `410`; `/subscribe` stays gone until member accounts exist (D-01).
- **`metalogros`** (B-05, kept by hand): each `/metalogro-<x>` goes to the anchor of its panel on the metalogros index, `/metalogros#<x>`. `/metalogro-alineamiento-misiones` also goes to `#alineamiento`, and `/metalogro-misiones-principales`, which Torre links from his guides, goes to the world quests, `#misiones-de-mundo`. `/metalogro-montaa-de-los-koalaks`, whose «ñ» Squarespace dropped, goes to the corrected anchor `#montana-de-los-koalaks` (see [Slugs that lost a letter](#slugs-that-lost-a-letter)). `/metalogro-krosmoz` joins when that metalogro exists (S-08).
- **`stubs`** (B-04, generated, `permanent: false`): Squarespace's empty stub pages, sent to their achievement page or answered with `410`. See [The stubs section](#the-stubs-section).

The rules, also in AGENTS.md (Redirects):

- **301 for what is stable, 307 for what still changes.** Browsers and crawlers keep a 301 for good, so a section a script still rewrites answers 307.
- **410 only for what is gone for good.** A URL whose page will exist later gets no row and answers 404 until the page is published.
- **Do not redirect what is still on Squarespace.** Classes, dungeons, legal pages, tools, `/metalogro-krosmoz` and the checklists not yet ported stay out of the table until their section is ported or Torre drops them. When a section is ported (B-08), its URLs whose slug changes get a new section with a 301 each; a URL whose slug stays the same needs no entry.

## Validation: `src/lib/redirects/table.ts`

`buildLegacyTable` merges the sections into one `Map` from path to rule and throws on:

- a source that is not `/<slug>` with a valid slug, or is a reserved route of the site (`isGuideSlug`), so the table never hides the panel, the API or an index;
- the same source in two sections;
- a target that leaves the site: it must start with a single `/`, contain no backslash, whitespace or control character (a browser reads `/\other.com` as `//other.com`), and resolve to the same origin;
- a chain: a target whose path is itself a source in the table, which would mean two hops or a 301 to a 410.

`loadLegacyTable` wraps that for the running app. A table that fails validation is logged ("Redirecciones desactivadas: …") and replaced by an empty map, so one bad row leaves the site without redirects, not down, and `/api/health` keeps answering. `tests/unit/redirect-table.test.ts` runs the validation on the real file, so a bad row fails CI before it can reach production. `LEGACY_URLS` is built once when the module loads.

`legacyKey` normalizes a path for lookup: lowercased, without a trailing slash, and `null` for anything with a sub-path, since the table holds only first-level URLs. `lookupLegacyUrl(pathname)` returns the rule or `null`; `isLegacySource(slug)` says whether a slug is a source.

## How the proxy answers

`src/proxy.ts` runs on every request (no `matcher`). After the blocked crawlers' 403, the panel-host answers when `PANEL_URL` is set (see [Panel host](panel-host.md)) and the media file redirect, it tries these answers in order (see [Request pipeline](../architecture/request-pipeline.md)):

1. **Bare domain.** `canonicalHostRedirect` (`src/lib/site/canonical-host.ts`) answers a 301 to the same path and query on `www` when the request reached `torrentearcano.com` (read by `requestHost` from the first `X-Forwarded-Host` value, else `Host`; the panel-host routing reads the host the same way) and the public origin is on `www`. The path is appended to the origin, never resolved against it, so `//other.com` or `/\other.com` cannot change the host; an origin without `www` (dev, tests) never redirects. `tests/unit/canonical-host-proxy.test.ts` covers it.
2. **The legacy table** (below).
3. **Unknown addresses.** Because `/[slug]` is ISR and Next would store a 404 for every invented address, `classifyPath` (`src/lib/redirects/known-slugs.ts`) lets the home page and generated files (`robots.txt`, `ads.txt`, `sitemap.xml` and the generated icons) through, and checks the site's own first-level routes against `OWN_ROUTES`, which says what each one owns below it: everything (`api`, `admin`, `_next`), the route with or without one sub-page (`vista-previa`), exactly one sub-page (`compacto`, and the checklist group invitations at `/grupo/<code>`, see [Checklist groups](../members/checklist-groups.md)), or only a listed set (`entrar` and its `registro`, `restablecer`, `revisa-tu-correo` and `nueva-clave` screens, `cuenta` and its `personaje`, `suscripcion`, `privacidad` and `bienvenida` screens, `juegos` and its `mapa` and `monstruo` games, and none at all for `guardadas`, `sin-conexion`, `planificador`, `tablero`, `intercambios`, the indexes, `premium`, `novedades`, `buscar`, `sistema`, `og` and `slug-conocido`). A path a route owns passes; any other path under that route is missing, because the ISR home page (`[[...inicio]]`) would otherwise take it and store each answer. A slug that only starts like a route, such as `entrar-al-templo`, is still looked up. What can be no page (`/zz.php`, `/a/b/c`, `/checklists/x`, `/cuenta/x`) is rewritten straight to `NOT_FOUND_PATH` (`/_not-found`), which `src/app/global-not-found.tsx` renders as a force-dynamic, uncached 404 with the site layout, fully rendered on the server so it shows without JavaScript. A possible `/<slug>`, `/<slug>/og`, checklist step `/<slug>/paso/<n>` or `/<slug>/objetos` is looked up: first in the in-memory slug snapshot, then, when there is no fresh copy, by asking `/slug-conocido`. Only a definite `known: false` is rewritten, and any lookup failure lets the request through.

   The snapshot (`src/lib/redirects/slug-snapshot.ts`) is the indexed slug list (`indexLookup`: a set of pages and a map of rows) kept on `globalThis`, because `next start` runs the proxy and the routes in one process but compiles them separately, so a module variable would be two copies. The proxy cannot fill it itself (outside a route `unstable_cache` would not refresh), so `/slug-conocido` fills it through `refreshSlugSnapshot` each time it answers. A copy lasts `SNAPSHOT_MAX_AGE_MS` (one minute), which bounds how long writes made outside the server take to show. Expiring any of the `SLUG_LOOKUP_TAGS` (every page tag plus `redirects`) in the panel's revalidation hooks calls `dropSlugSnapshot`, which discards the copy and, for `SNAPSHOT_HOLD_MS` (one minute), refuses to store a new one, since a read during the saving request can still see the old list. `tests/unit/slug-snapshot.test.ts` covers it. The same lookup answers changed slugs: when `/slug-conocido` returns a `to` for `/<slug>` itself (not its `/og` card), the proxy answers a 308 to `/<to>` on the public origin with a single `Location` header. Before 2026-12-07 the ISR route sent that redirect, and its first render emitted the `Location` header twice. `tests/unit/proxy-unknown-slug.test.ts` covers it.

For the legacy table, `legacyResponse` looks the path up:

- **Moved (301 or 307).** A redirect to the target on the public origin, `siteUrl(process.env, request.nextUrl.origin)` from `src/lib/site/origin.ts`, because behind Railway's proxy the request only knows the internal host. The old query string is dropped; the target keeps its anchor.
- **Gone (410).** A short Spanish HTML page written by `gonePage(mode, theme)` (`src/lib/redirects/gone-page.ts`): «Esta página ya no existe», a line saying the address belonged to the old site, and «Volver a la portada» as the filled primary button. It is left aligned with the site's side margins, not a centered column, and uses the system fonts. The proxy writes it without going through Next, so it is standalone HTML with its CSS inline and no stylesheet, font or script. Its colors (`GONE_COLORS`: background, ink, secondary ink, button and button ink) are those of the visitor's free theme and mode, read from the `ta-theme` and `ta-mode` cookies: Amakna dark without cookies or with an unknown theme. Only the free themes, Amakna and Arcano, have colors: a Premium theme in the cookie (Bonta, Brâkmar or Ocre) renders Amakna, because the proxy does not know whether the visitor has Premium (see [Theme and mode](../frontend/theme-and-mode.md)). `tests/unit/legacy-redirects-proxy.test.ts` checks they still match each free theme in `theme.css`.
- **Not in the table.** The request continues to its page.

In the dev environment the proxy then adds the `noindex` header to every response, redirects and 410s included (see [Dev environment: public, never indexed](dev-gate.md)). The lookup is one `Map` read per request and never touches the database.

## No shadowing

A page whose slug is a table source would never be seen, because the proxy answers first. So:

- The root-slug hook (`src/collections/root-slug.ts`) rejects saving a quest guide, achievement page, Dofus guide, checklist or standalone page whose slug is in the table, and the slug field's validator (`src/lib/admin/slug.ts`) shows Torre `legacySlugStrings.taken`: the address is in the redirect table, the page would never show, and he should ask for the row to be removed. Metalogros are exempt: their slug is the anchor of their panel on `/metalogros`, not a page. See [Admin panel](../cms/admin-panel.md).
- `/sitemap.xml` never lists a table source.

## The stubs section

The 2026-11-02 crawl found 166 empty stub pages (`CRAWLED_STUBS` in `scripts/redirects/stubs.ts`), each titled with an achievement or quest name. Torre has since filled some of them with whole quest guides: those are listed in `FILLED_STUBS`, are imported by `pnpm import:delta` (see [Inventory and delta import](../data/delta-import.md)) and are no longer stubs, so they get no row and the guide answers. `LEGACY_STUBS` is the crawled list minus the filled ones. `pnpm redirects:stubs` (`scripts/redirects/build-stub-redirects.ts`) rewrites only the `stubs` section:

1. It reads each collection whole, as a visitor would see it, page by page through `readAllDocs` (`scripts/redirects/read-all-docs.ts`), which fails without writing if the pages read do not add up to `totalDocs`, since the REST API trims pages at its limit and answers 200. By default it reads the public REST API of dev without credentials (`restPageReader`), or `--from <origin>`. Production does not serve that API on the site host (see [Panel on its own host](panel-host.md)), so `--database` reads the database of `DATABASE_URL` through the local API with anonymous access (`localPageReader`, `overrideAccess: false`), never writes to it, and requires `--remote` for a database off this machine and `--production` for production's. It refuses to map from a database with no achievements, quests or achievement pages.
2. `mapStubs` (`scripts/redirects/stub-map.ts`) derives the slugs a title could have produced (no accents, with or without the ñ) and matches them against achievement names and the names of their quests, using the DofusDB data ta-web already holds. Each stub ends up as one of:
   - `moved`: to the achievement page, when a visitor can open it; `STUB_OVERRIDES` sends a few Dofus stubs to their Dofus guide;
   - `pending`: the page exists but is «En preparación», so no row and a 404 until it is published;
   - `gone`: an achievement with no page to wait for, a quest that no achievement of ta-web asks for, or a name that matches nothing, so `410`; the report gives each reason its own group;
   - `ambiguous`: the name matches several achievements, so no row and a report naming the candidates, for Torre to pick one in `STUB_OVERRIDES`;
   - `skipped`: the slug is already a ta-web document or is in another section.
3. `stubsSection` writes the redirects, with `permanent: false` (307) before the cutover, plus the 410s, and prints a report of what went where. `--dry-run` writes nothing.

Rerun it after Torre publishes achievement pages. Since production no longer serves its REST API on the site host, the production rerun is `railway run -s web -e production -- pnpm redirects:stubs --database --production --cutover`. On cutover day it ran against production with `--cutover`, which drops `permanent: false`, so since the cutover (2026-12-01) the committed stubs section has no `permanent` flag and its redirects are 301. `FILLED_STUBS` lists the stubs Torre filled as quest guides, found by the inventories of 2026-11-18 and 2026-11-30. `tests/unit/stub-redirects.test.ts` covers the matching, the outcomes, the section and the report.

## Torre's links to his own site

Torre's rich text, written for Squarespace, links his own pages as `https://www.torrentearcano.com/<path>` or `/<path>`. Since the domain moved here, Squarespace is this same site, so `resolveSiteLink` (`src/lib/site/site-links.ts`) decides what each link renders, and the pages go straight to the page that answers it (see [Published-title links and links audit](../frontend/title-links.md)):

- `ownSitePath` reads the path of a link to Torre's site, absolute (with or without `www`) or relative; a link to another site, an anchor or a non-address is left alone.
- `servedPath` says what this site answers there: an own route (the home page, a reserved slug), a legacy table row (`redirect`, or `gone` for a 410), a page whose slug is live, or nothing.
- The link follows the chain to a page this site serves: a legacy table row to its target (taking the target's anchor, or keeping the link's), a changed slug to its new slug, at most 8 hops. A link that went through no redirect stays exactly as Torre wrote it; one that did points at the final page. A 410, a 404, a loop or a chain that is too long returns `null`, and `withSiteLinks` replaces that link with its children, so the text stays without a link. Subroutes (`/s/guia.pdf`, `/api/…`) and root files are returned unchanged.
- `siteLinkHref` keeps the old behaviour for the importer and `pnpm links:legacy`: what leads nowhere keeps an absolute address on the old site, so the report can count it.

The changed slugs follow the same rule as the proxy: `linkRedirects` (`src/lib/redirects/known-slugs.ts`) lets a page that exists win over an old row with its address, otherwise it gives the end of the chain (`redirectResolver` in `src/lib/redirects/slug-redirects.ts`), `null` on a loop, or `undefined` when the slug was not changed.

`readLiveSlugs` (`src/lib/site/live-slugs.ts`) gives the live slugs as an anonymous visitor sees them: published quest guides, and achievement pages, Dofus guides, standalone pages and checklists in the Publicada state, plus the slugs Torre changed. `loadLiveSlug` (`src/app/(frontend)/site-data.ts`) caches them with `cachedList` under `SLUG_LOOKUP_TAGS` (every page tag plus `redirects`) and attaches the changed-slug resolver with `withRedirects`, built from `loadSlugLookup`, the same cache the proxy's `/slug-conocido` reads, so following redirects costs no extra query. The `/<slug>` route passes each loaded page through `withSiteLinks`, which rewrites every Lexical link and autolink node with a written URL, anywhere in the data, without touching the cached original. The Dofus guide import applies the same rule when it stores links (see [Importing Torre's Dofus guides](../data/dofus-guides-import.md)). The read-only reports that check what is left before cutover are in [Legacy link reports and URL map](legacy-links.md).

## Changed slugs: the `redirects` collection

The legacy table is code; slugs Torre changes after cutover live in data. When a published page of a collection with its own page (`SLUG_REDIRECT_COLLECTIONS` in `src/lib/redirects/slug-redirects.ts`: quest guides, achievement pages, Dofus guides, checklists, standalone pages, and the class and dungeon pages, whose public pages are still to come; not metalogros, whose slug is an anchor) gets a new slug, `/<old>` answers a 308 to `/<new>`.

- **Recording a move.** Each of those collections runs `trackSlugMove` (`beforeChange`) and `applySlugMove` (`afterChange`) from `src/collections/slug-redirects.ts`. `trackSlugMove` reads the stored row, which holds the published version (saving a draft only writes versions), and `slugMove` reports a move only when the save publishes with a slug different from the one that was published; a draft or a page never published has no address to keep. `applySlugMove`, after a publish, deletes any row whose `from` is the page's new slug (a page that publishes an old address takes it back) and, for a move, creates or updates the row `from: old, to: new` with `auto: true`. An old address that can no longer redirect (now a site route, or answered first by the legacy table) is skipped and never blocks publishing.
- **The collection.** `redirects` (`src/collections/Redirects.ts`, «Redirecciones» in «Ajustes») lets Torre see and edit the rows; anyone reads it, panel accounts write it. `validateRow` lowercases both slugs, rejects an invalid slug or one the legacy table owns (`redirectProblem`), rejects a loop, rejects a `from` that a published page still uses (the page would always win), and shortens the target to the end of any chain (`chainEnd`: A → B with B → C is saved as A → C). `collapseChains` then points rows that led to this row's `from` at its `to`, so the table has no chains. Every change expires the `redirects` cache tag.
- **Answering.** The proxy answers first, from its in-memory snapshot or `/slug-conocido`, which reads `readSlugLookup` (the published slugs of the five collections with a page, and the rows) through `loadSlugLookup`, cached under every page tag and `redirects`, and `answerLookup` returns `known` with `to`, the end of the chain, for a changed slug. A page that publishes an old address wins over its row, and a loop is known without a target, so the page answers it with a 404. Behind it, `/[slug]` still consults the table last, only when nothing published has that slug: `redirectOrNotFound` (`src/app/(frontend)/[slug]/redirect-data.ts`) reads all rows as a visitor through `readCachedRedirects` (`src/lib/redirects/published.ts`, a `cachedList` under the `redirects` tag with the one-day `DATA_CACHE_REVALIDATE`), follows the chain with `redirectTarget` (null on a loop), and calls `permanentRedirect` (308) to `/<target>`, or `notFound()`. So an old row never hides a page. See [Request pipeline](../architecture/request-pipeline.md).

## Slugs that lost a letter

Squarespace dropped the «ñ» from addresses instead of turning it into «n» (doña → `doa`, montaña → `montaa`), and the import kept those slugs, so there are addresses such as `/la-camarera-doa-claudia`. `src/lib/redirects/lost-letters.ts` holds the pure rule and `pnpm slugs:lost-letters` applies it.

- **The rule.** `lostLetterFix(slug, title)` compares the slug with its title word by word: a slug word that is a title word without its «ñ», «ü» or «ç» (`LOST_LETTERS`; Squarespace did convert accented vowels) is replaced by the slugified word with the letter («doa» → «dona»), and the rest of the slug stays, because Torre picked some slugs by hand that differ from the title. `lostLetterForm` gives the opposite, the slug as Squarespace would have left it, and `slugAliases` returns both other forms of a slug, so the metalogros index accepts an old anchor and a new one while the data changes (see [Metalogros index](../achievements/metalogros-index.md)).
- **The report.** `pnpm slugs:lost-letters [--apply] [--only <slug,slug>] [--remote] [--production]` (`scripts/fix-lost-letter-slugs.ts`, logic in `scripts/slugs/lost-letter-slugs.ts`) walks the latest version of every document of the collections with a public slug (quest guides, achievement pages, metalogros, Dofus guides, checklists, standalone, class and dungeon pages) and lists each slug the rule explains, with its fixed form, the letters it lost and whether it is published, published with a pending draft, or a draft never published. A fix conflicts when the fixed slug is already another document's address, already the source of a `redirects` row, or not a valid slug; it also lists the rows of `legacy-urls.json` that point at the old slug, which would become a chain. Slugs that differ from their title for no lost letter count as hand-picked, and one whose word is the lost form of a word in another title is listed apart as a suspect to review. It refuses remote and production databases without their flags and, without `--apply`, changes nothing.
- **Applying.** With `--apply` (or only the slugs given to `--only`) it changes the slugs without a conflict. A published document is published again with the fixed slug, so the slug move hooks store «old → new» in `redirects` and shorten any row that pointed at the old slug, leaving no chain. With a pending draft only the draft changes, and the address moves when Torre publishes it. A draft never published is listed and left alone: a row to a page that does not exist yet would count as a served address (`readLiveSlugs`), so Torre's links to the old address would stop going to Squarespace and give a 404. A metalogro gets no row, since its slug is an anchor and the island accepts the old one. A second run changes nothing. Like every script that writes public content, it warns on exit when it saved something visible (`noticeStalePagesOnExit`, `scripts/stale-pages-notice.ts`): a script cannot expire the server's cached pages, so they change on a web restart or within a day.

The delta import follows these `redirects` rows from each Squarespace slug to its current one, so a fixed page is not taken for a new one (see [Inventory and delta import](../data/delta-import.md)).

## `/sitemap.xml`

`/sitemap.xml` is a route handler (`src/app/sitemap.xml/route.ts`), not Next's `sitemap.ts`, so that only a successful response carries its `Cache-Control` (`SITEMAP_CACHE_CONTROL`, `public, max-age=0, s-maxage=3600`); set in `next.config`, the CDN would also store a 500. It is `force-dynamic`, like `robots.txt`: the build has no database. `sitemapXml` renders the entries as XML without escaping, since every URL carries a validated slug. `sitemapEntries` (`src/lib/seo/sitemap.ts`, pure code) lists, with absolute URLs on `SITE_URL` and no duplicates:

- the home page, `/metalogros`, `/guias-dofus` and `/checklists`;
- every published quest guide, and every published achievement page, Dofus guide, checklist and standalone page in Torre's `published` state, whose slug is a valid page slug and not a table source.

The route then appends `/premium`, `/juegos` with each game's page (`GAMES` from `src/lib/games/rules.ts`) and `/novedades` when they are missing, because those public pages have no panel document (see [Premium entitlements and billing](../members/premium-and-billing.md#what-a-member-sees), [Games and ladder](../members/games-and-ladder.md) and [News page](../pages/news-page.md)). `/novedades` carries as `lastModified` the date of its latest published day (`newsDays()[0]`).

Each page carries `lastModified` from its `updatedAt`. An index's date is the latest change among what it shows, its «En preparación» cards included because they appear on it (achievement pages count only when they belong to a metalogro; the Dofus index also counts its introduction global, `dofus-guides-index`). The home page's date is the latest of the guides and the three indexes. An index with nothing to show has no date.

`readSitemapData` (`src/lib/seo/read-sitemap.ts`) reads as an anonymous visitor (`VISITOR` from `src/lib/site/read-access.ts`: `overrideAccess: false`, no user, `draft: false`; plus `_status: published`), selecting only slugs, dates, states and the achievement page's group. The route caches the read with `cachedList` (`src/lib/site/cached-read.ts`), tagged `guide-pages`, `achievement-pages`, `dofus-guides`, `checklists`, `pages` and `sitemap`, with the shared one-day `DATA_CACHE_REVALIDATE`. The collection tags now expire only on list changes, so the panel's hooks also expire `SITEMAP_TAG` on every published change, even one that touches only the page's own fields, because each entry carries its page's date (see [Cache revalidation](../architecture/cache-revalidation.md)). Writes outside the panel show within a day. Drafts, the panel, the API, the `/sistema` catalog and the preview route are never listed.

## `robots.txt`

`robotsFor(env)` (`src/lib/dev-gate/robots.ts`, served by `src/app/robots.ts`) disallows everything in dev. Elsewhere it allows everything except the Payload panel (`/admin`). The member screens are left out on purpose: they carry `noindex`, and a crawler that may not enter never reads it and can index the bare address (see [Member screens](../members/member-screens.md)). It adds a second rule that disallows everything for the crawlers in `BLOCKED_CRAWLERS` (AhrefsBot, Amazonbot, GPTBot, SemrushBot, Bytespider, DotBot and PetalBot: third-party SEO tools and model-training scrapers that bring no visits and cost server time; search engines are not on the list), and points at `<public origin>/sitemap.xml`. In production `siteUrl` throws without `NEXT_PUBLIC_SITE_URL` instead of announcing localhost.

`robots.txt` only stops crawlers that read it, so the proxy also turns the others away. Its first check, before any redirect, is `isBlockedCrawler`: a user agent matching any `BLOCKED_CRAWLERS` name, ignoring case, gets an empty 403 with `Cache-Control: private, no-store` on every path, the API and static files included, except `/robots.txt`, which stays readable because it is where they are told not to come in. A request without a user agent passes, since Railway's CDN revalidates pages that way, and so do search engines and browsers. In dev the `noindex` header is added on top as usual (see [Dev environment: public, never indexed](dev-gate.md)).

The home page also sets its canonical URL to `/`, without the query string.

## Tests

- `tests/unit/redirect-table.test.ts`: `buildLegacyTable` (301 and 410 merged across sections, 307 with `permanent: false`, repeated sources, chains, non-slug sources, reserved routes, off-site and backslash or whitespace targets), `loadLegacyTable` falling back to an empty table, `isLegacySource`, `legacyKey`, `lookupLegacyUrl`, and the real file: it builds, each section has a description, the hubs and metalogros go where expected with 301 (the koalaks metalogro to its corrected anchor), the stubs use 307 or 410, a pending stub has no row, and pages still on Squarespace are not redirected.
- `tests/unit/canonical-host-proxy.test.ts` and `tests/unit/proxy-unknown-slug.test.ts`: the bare domain's 301 to `www` (path and query kept, no host change through `//` or `\`, nothing without `www` in the origin) and the uncached 404 for addresses that can be no page or whose slug is unknown; the changed slug's 308 with one `Location` header, its `/og` card left to its route, `answerLookup` (a page beating its row, chains, loops) and `linkRedirects`.
- `tests/unit/legacy-redirects-proxy.test.ts`: the proxy's 301 without the query and with the public origin, the stub's 301 since the cutover, the metalogro anchor, case and trailing slash, the 410 page, pass-through, `noindex` on redirects in dev, and the 410 page's standalone markup, left alignment, system fonts, filled primary button and colors of each free theme in both modes, Amakna dark by default, following the visitor's theme and mode, and Amakna for a Premium theme.
- `tests/unit/stub-redirects.test.ts`: stub matching and the generated section.
- `tests/unit/lost-letters.test.ts`: `lostLetterFix` (the «ñ», «ü» and «ç», a hand-picked prefix, several words, slugs already right or hand-picked, other accents untouched, no title) and `lostLetterForm`.
- `tests/integration/lost-letter-slugs.test.ts`: the report without changes, hand-picked slugs not listed, a conflict with another page, a published page republished with a redirect from its old slug, a row to the old slug repointed, a never-published draft left alone, a pending draft changed, a metalogro changed without a row, `--only`, and a rerun changing nothing.
- `tests/unit/slug-redirects.test.ts` and `tests/integration/slug-redirects.test.ts`: following chains and loops, row validation, when a save moves an address, and the hooks writing, updating and releasing rows on real publishes.
- `tests/unit/sitemap.test.ts`: the entries (home, indexes, published pages), drafts and «En preparación» left out, no panel or API, per-page and per-index dates, no table sources, no duplicates, and the XML. `tests/unit/sitemap-route.test.ts`: the route's XML response, the games' addresses and its cache header.
- `tests/unit/robots.test.ts`: `robotsFor` in and out of dev, the disallowed panel, member screens not disallowed, the blocked crawlers' rule, the sitemap pointer and the production failure without `NEXT_PUBLIC_SITE_URL`.
- `tests/unit/blocked-crawlers-proxy.test.ts`: `isBlockedCrawler` (case-insensitive match, search engines, browsers and requests without a user agent let through) and the proxy's uncached 403, also on the API and files, with `robots.txt` still served and nothing changed for anyone else.
- `tests/e2e/redirecciones.spec.ts`: a hub's 301, a metalogro landing on its panel, a published stub's 301 since the cutover, a stub Torre filled as a guide waiting for its guide, the 410 page, a stub with no page (410) and one whose page is in preparation (404), `/sitemap.xml` without drafts, the panel or the API, `robots.txt` pointing at the sitemap, the home page's canonical URL, and a changed slug answering a 308 to its new address, which opens its page.

## Related pages

- [Dev environment: public, never indexed](dev-gate.md)
- [Request pipeline](../architecture/request-pipeline.md)
- [Public quest guide page](../frontend/guide-page.md)
- [Admin panel](../cms/admin-panel.md)
- [Environment configuration](../architecture/configuration.md)
