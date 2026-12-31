---
type: operations
title: Panel host
description: Why the Payload panel moves to its own host when PANEL_URL is set, covering host routing in the proxy, the Cloudflare edge-secret check on the panel host, the 404 for panel login routes and the payload-token strip on the site host, Payload's serverURL, csrf and cookies, the live preview origin and the smoke tests that pin it.
tags: [payload-admin, security, proxy, cloudflare, operations]
sources:
  - id: openwiki-source-c46dfd6e94656494b7d9df7b
    resource: repo://src/collections/Users.ts
  - id: openwiki-source-21608b24def9c73939548b30
    resource: repo://src/lib/admin/live-preview.ts
  - id: openwiki-source-cff37b4ebb9dae3adf3c091e
    resource: repo://src/lib/members/client-ip.ts
  - id: openwiki-source-3adf5daf916797fac221f9d0
    resource: repo://src/lib/site/panel-host.ts
  - id: openwiki-source-c1bf10b1451be9ef01c9e308
    resource: repo://src/lib/site/public-query.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
  - id: openwiki-source-a0d775c45870642d3e521b66
    resource: repo://tests/unit/panel-host-proxy.test.ts
  - id: openwiki-source-dfaca331e47ee4dafe20397f
    resource: repo://tests/unit/panel-host-users.test.ts
  - id: openwiki-source-7cdcb92200db82e15c7ad764
    resource: repo://tests/unit/panel-host.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Panel host

With `PANEL_URL` set (`https://panel.torrentearcano.com` in production), the Payload panel lives on its own origin instead of the public site's. The reason is ads: the public host lets third-party ad scripts run (see [Advertising](advertising.md)), and if the panel's `payload-token` session cookie lived there, one of those scripts could call Payload's API with it. The cookie belongs to a single host, so on the panel host the browser never sends it to the site. Without `PANEL_URL` (local, tests, dev) none of this acts and the panel stays on the site's origin.

The logic lives in `src/lib/site/panel-host.ts` and runs from `src/proxy.ts` (see [Request pipeline](../architecture/request-pipeline.md)).

## Deciding the panel origin

`panelOrigin` returns the origin of `PANEL_URL`, or `null` when the variable is empty or has the same origin as the site. A value that is not an http(s) URL throws instead of silently leaving the session exposed. Both Railway environments declare `PANEL_URL` with `preserve()`; it is empty in dev (see [Deployment](deployment.md) and [Configuration](../architecture/configuration.md)).

## Routing by host

`routeByHost` compares the request host, read the way Railway forwards it, against the panel host. Paths are compared after resolving one percent-escape, collapsing repeated slashes and lowercasing, so `/ADMIN/`, `//admin` or escaped forms cannot slip past. Redirect targets are glued to the other origin, never resolved against it, so a path starting with `//` or `\` cannot send the visitor to another host.

| Host | Request | Answer |
|------|---------|--------|
| Panel | Did not come through Cloudflare (`cameThroughEdge` false) | 404, `private, no-store` |
| Panel | `/robots.txt` | `User-agent: *` / `Disallow: /` |
| Panel | `/admin`, `/api`, `/vista-previa`, `/_next/`, icons, files in `public/` | Served |
| Panel | Anything else | 308 to the same path on the site |
| Site (any other host, including Railway's and localhost) | `/admin`, `/vista-previa` | 308 to the same path and query on the panel (308 keeps a POST's method) |
| Site | Any `/api` path the site does not serve: Payload's REST API (collections, globals, versions and the panel's endpoints), its login routes `/api/users/…`, `/api/graphql` and `/api/graphql-playground` | 404, `private, no-store`. GraphQL is also disabled in Payload (`graphQL: { disable: true }` in `src/payload.config.ts`, since the panel uses REST and server actions), so its routes answer 404 on the panel host too |
| Site | Anything else | Continues through the proxy chain |

The panel host only answers requests that carry the shared edge secret in `x-ta-edge`, which a Cloudflare Transform Rule adds (`cameThroughEdge` in `src/lib/members/client-ip.ts`, compared in constant time over SHA-256 digests). Railway routes by the `Host` header, so without that check a request to the public Railway origin with `Host: panel…` would skip Cloudflare Access. Without `EDGE_SECRET` configured (dev, tests) every request counts as having come through Cloudflare. The 404 for Payload's login routes on the site host covers GraphQL too, because its login mutation would be another way to open a panel session there. It also covers the rest of Payload's REST API, which only the panel uses on its own host; on the site host anyone could read every collection with it at once. `siteServesApi` keeps only what pages and monitors call: the site's own routes under `src/app/(frontend)/api` (`SITE_API_ROUTES`: `almanax`, `auth`, `comentarios`, `apoyos` (the Ko-fi webhook, see [Premium through Ko-fi donations](../members/kofi-support.md)), `correo`, `cuenta`, `directo`, `en-vivo`, `equipo`, `grupos`, `guardadas`, `health`, `intercambios`, `juegos`, `me`, `notas`, `objetos`, `pasos`, `personajes`, `planificador`, `progress`, `ready`, `regiones`, `tablero`; `health` and `ready` are Next routes too, see [Health and readiness endpoints](health-check.md)), the Payload endpoints `/api/search/guides` and `/api/checklists/poster-progress`, and `/api/media/file/…` (which the proxy already sends to R2 with `MEDIA_BASE_URL`). A new folder under `src/app/(frontend)/api` must be added to that list: `tests/unit/panel-host.test.ts` reads the folder and fails when one is missing. Paths are compared after `comparablePath` lowercases them, decodes escapes and collapses repeated slashes; the proxy's public-query redirect (`src/lib/site/public-query.ts`) reuses it so both read an address the same way.

In the proxy, the host answers run right after the blocked-crawler 403 and before the account form-field, media, canonical-host, public-query, legacy and unknown-slug answers. Every response on the panel host gets `X-Robots-Tag: noindex, nofollow` in any environment (see [Dev gate](dev-gate.md)); the site host never gets it outside dev.

## The session cookie on the site host

A `payload-token` cookie that reaches the site host is an old session. The proxy removes it from the request headers before the app sees it (`stripPanelCookie`; when it was the only cookie, the request continues without a `Cookie` header) and expires it in the response, redirects and 404s included. A request without it is left untouched.

## Payload settings

`panelAuth` feeds Payload:

- `serverURL` and `csrf` are the panel origin, so links in panel emails and API URLs point at the panel and a session cookie is only accepted from requests coming from it. Without a separate panel, neither is set.
- The `users` collection's session cookies are Secure when the panel is on https (or, without a panel, when the site is), SameSite `Lax` because Cloudflare Access returns to the panel with a cross-site navigation that `Strict` would drop, and without a `domain` so they stay on one host. The 5-attempt, 10-minute login lockout is unchanged.

`panelPreviewOrigin` makes the panel's live preview iframe load from the panel origin, because `/vista-previa` needs the panel session; without a separate panel it keeps the site or request origin (see [Panel editing aids](../cms/panel-editing-aids.md)).

## Tests

- `tests/unit/panel-host.test.ts`: `panelOrigin`, `routeByHost` on both hosts (edge secret, path normalization, `//` and `\` targets, static files, robots.txt, GraphQL, the REST API closed on the site host and every site API folder kept open), `stripPanelCookie`, `panelAuth` and `panelPreviewOrigin`.
- `tests/unit/panel-host-proxy.test.ts`: the proxy end to end with and without `PANEL_URL`, including cookie stripping and expiry, noindex only on the panel host, and the bare-domain redirect staying on the site.
- `tests/unit/panel-host-users.test.ts`: the `users` cookie attributes and the lockout.
- `tests/e2e/smoke-panel.spec.ts` (`@smoke`, only with `SMOKE_PANEL_URL`): in production the site host sends `/admin` and `/vista-previa` to the panel host (308 from the app or 301 from a Cloudflare rule) and answers 404 without a cookie for Payload's login, me and GraphQL routes and for its REST API (`/api/quest-guides`, `/api/globals/navigation`), while `/api/search/guides` answers 200. `tests/e2e/smoke-acceso.spec.ts` checks `/admin` itself on the panel host with the Cloudflare Access token.
