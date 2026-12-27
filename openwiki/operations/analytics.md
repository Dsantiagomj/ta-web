---
type: operations
title: Analytics with Umami
description: How ta-web counts page views with a self-hosted Umami through its own small inline script, without cookies or personal data, how two environment variables turn it on in production only, and how the tests keep it off or point it at a fake Umami.
tags: [analytics, umami, privacy, operations, testing]
sources:
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-e97ce5e3668d477e63c70413
    resource: repo://playwright.dev-gate.config.ts
  - id: openwiki-source-46e3a73cc0193a1423e94520
    resource: repo://scripts/copy-build.ts
  - id: openwiki-source-f0b0dfee6a793bb5e8050714
    resource: repo://scripts/lhci-env.ts
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-e9e26ee2897fda0162e25a27
    resource: repo://src/components/members/entrar/SignUpForm.tsx
  - id: openwiki-source-0e1e78f128fdb44de6f7c855
    resource: repo://src/components/members/personaje/WelcomeEditor.tsx
  - id: openwiki-source-eb770d7e6a663089ebeaab11
    resource: repo://src/components/progress-sync/openImport.tsx
  - id: openwiki-source-e965b6641188ef68128dbe01
    resource: repo://src/lib/analytics/track.ts
  - id: openwiki-source-805634794c8e4fbf34a2f5bc
    resource: repo://src/lib/analytics/umami.ts
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-92d3ab1ac58352db5a7208ba
    resource: repo://tests/e2e-dev-gate/analitica.spec.ts
  - id: openwiki-source-32431d29f06d622fcef95733
    resource: repo://tests/e2e/analitica.spec.ts
  - id: openwiki-source-15d81576125ffd9d62dc8605
    resource: repo://tests/e2e/app-server.ts
  - id: openwiki-source-2e509032babb44ebaf661afa
    resource: repo://tests/unit/analytics-track.test.ts
  - id: openwiki-source-dd62398385d25039a9f7793a
    resource: repo://tests/unit/umami.test.ts
generated: { by: "claude-code", at: "2026-12-27T09:00:26.865Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-27T09:00:26.865Z
---

# Analytics with Umami

Page views go to a self-hosted Umami (backlog S-18), its own Railway service with its own Postgres. The site sets no cookies, sends no personal data and shows no consent banner.

## The tracker

Umami's own `script.js` would be one more request and several KB on pages that sit at the edge of their 155 KB JavaScript budget (see [Performance budgets](../testing/performance-budgets.md)). The site sends the same request itself instead. `umamiScript` (`src/lib/analytics/umami.ts`) returns an inline script of under 1 KB, which the frontend layout puts in `<head>` next to the mode script, so it adds no file to the page's JavaScript.

What it sends and when:

- `POST {UMAMI_HOST}/api/send` with `{ type: 'event', payload: { website, hostname, language, referrer, screen, title, url } }`, the shape Umami's script uses, through `fetch` with `keepalive` and `credentials: 'omit'`.
- Once when the page finishes loading, and once per App Router route change: it wraps `history.pushState` and `history.replaceState` and listens to `popstate`. It waits 300 ms after a change so the new page's title is in place, as Umami's script does.
- `url` is the path alone, without query or hash. A change that keeps the path (an anchor, a query, Next's own `replaceState`) is not a new view. The previous path becomes the referrer of the next view.
- A navigation before `load` is not lost and not counted twice. A network error is caught and ignored.

The configuration enters the script as JSON with every `<` escaped, so no value can close the `<script>` tag.

## Account funnel events

The script also defines `window.taTrack(name, data)`, which sends an Umami event (`name` and `data` on the current path, through the same `send`, without cookies). An event is not a page view, so the load still counts once. Code never calls it directly: it goes through `track` (`src/lib/analytics/track.ts`), which does nothing when `taTrack` is missing (dev, or Umami not configured), drops any string value containing `@` so no email can travel, and swallows errors so analytics never breaks a screen.

| Event | Sent by | Data |
|---|---|---|
| `signup_start` | `SignUpForm`, on submit or when a Google or Discord button starts | `method`: `email`, `google` or `discord` |
| `signup_done` | `SignUpForm` after an email sign-up succeeds; `WelcomeEditor` once for a Google or Discord sign-up (`?alta=`, then removed from the URL so a reload does not count it again) | `method` |
| `import_offered` | The progress import dialog when it opens | `rows`: how many rows it offers |
| `import_done` | The import dialog after the server confirms the chosen rows | `rows`: how many were chosen |

See [Member screens](../members/member-screens.md) and [Progress sync](../members/progress-sync.md).

## Turning it on

`umamiConfig(process.env)` decides, each time the layout is rendered, whether it renders the script:

| Condition | Result |
|---|---|
| The dev environment (`isDevEnvironment`) | Off, even with both variables set, so test visits never mix with real ones |
| `UMAMI_WEBSITE_ID` is not a UUID | Off: only a UUID ever enters the script, never free text from the environment |
| `UMAMI_HOST` is not an `http` or `https` URL, or carries credentials | Off |
| Both valid | On, with the host's origin and path without a trailing slash (Umami may live under a path) |

Public pages are generated once and stored (ISR), so the variables are read when a page is generated: changing them needs a restart, not a build, and a stored page shows the change when it regenerates. Only production declares them in `.railway/railway.ts`, with `preserve()` (see [Environment configuration](../architecture/configuration.md)).

Owner setup, once: in Umami, Settings, Websites, «Add website» with the production domain; copy its Website ID from the website's edit page; in Railway's production `web` service set `UMAMI_HOST` to Umami's public URL (no trailing slash) and `UMAMI_WEBSITE_ID` to that ID, then redeploy. The Content Security Policy adds Umami's origin to `connect-src` from the same `umamiConfig`, so turning Umami on or off needs no CSP change (see [Security headers and CSP](security-headers-and-csp.md)).

## How the tests keep it off

- **Main E2E suite and Lighthouse.** The app servers always start with both variables blank (`appEnv` in `tests/e2e/app-server.ts`, `lhciEnv` in `scripts/lhci-env.ts`), so no test counts a visit even when the shell has them. They also blank `ADS_ENABLED`, so tests never reach ad networks and the Lighthouse budgets measure only the site's own JavaScript (see [Advertising](advertising.md)).
- **Analytics server.** `pnpm test:e2e` starts a second server on the same database and a copy of the same build (`analyticsWebServer`): `scripts/copy-build.ts` copies `.next` to `.next-analytics` without `cache` and `server/route-cache`, and the server starts with `NEXT_DIST_DIR=.next-analytics`, because stored ISR pages carry the environment they were generated with and pages from the main server would come without Umami. Each server now keeps those pages in its own memory (the compressed `cacheHandler` in `next.config.ts`), but Next still reads any it finds in `.next/server/route-cache`, so the copy leaves them out. It runs on `E2E_ANALYTICS_PORT` (default `E2E_PORT` + 2), with Umami pointed at `https://umami.e2e.invalid`. `tests/e2e/analitica.spec.ts` intercepts every request to it and to any `/api/send` (`tests/e2e/analytics-capture.ts`), so nothing leaves the machine. It checks that the main server renders no script and sends nothing, that each loaded page sends one visit with its path and title and no cookies, and that App Router route changes count once per path. The analytics server only starts locally, not against `SMOKE_BASE_URL`.
- **Dev gate suite.** `playwright.dev-gate.config.ts` sets both variables on a `APP_ENV=dev` server, and `tests/e2e-dev-gate/analitica.spec.ts` checks that dev renders no script and sends no visit.
- **Unit tests.** `tests/unit/umami.test.ts` covers `umamiConfig` (both variables, a host under a path, invalid IDs and hosts, the dev environment) and runs the script against a fake window: the visit on load and not before, path only, each route change with the new title and previous page, no repeat for the same path, `popstate`, a navigation before load, a network error, the escaped JSON, `taTrack` sending a custom event without counting a view, and the size under 1 KB. `tests/unit/analytics-track.test.ts` covers `track`: nothing without `taTrack`, values with `@` dropped, and errors swallowed.
