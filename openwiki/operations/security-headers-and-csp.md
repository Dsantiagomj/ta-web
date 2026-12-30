---
type: feature
title: Security headers and Content-Security-Policy
description: The security headers every response carries from next.config.ts, the blocking Content-Security-Policy the proxy builds per request from the runtime environment (no nonces or hashes), how configured origins are filtered before they enter it, which responses skip it, and the unit, E2E and smoke tests that check it.
tags: [security, headers, csp, proxy, nextjs, sentry]
sources:
  - id: openwiki-source-c8e16e16c743abca9f070b43
    resource: repo://docs/legacy/security.md
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-7528eac9cc1f3b976f1d49dc
    resource: repo://src/lib/site/panel-theme-hints.ts
  - id: openwiki-source-d135822e403979be6e0b4d35
    resource: repo://src/lib/site/reader-headers.ts
  - id: openwiki-source-7f135c28b19dea5b6aa48c68
    resource: repo://src/lib/site/security-headers.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
  - id: openwiki-source-5ee695624fc63f00c807b515
    resource: repo://tests/e2e/csp.spec.ts
  - id: openwiki-source-bf51634fabe85c63e00d3500
    resource: repo://tests/e2e/panel-csp.spec.ts
  - id: openwiki-source-bf9b52b1df56e703779fdec4
    resource: repo://tests/e2e/security-headers.ts
  - id: openwiki-source-153af485acd1231d85069139
    resource: repo://tests/e2e/smoke-acceso.spec.ts
  - id: openwiki-source-a493eb920ff6a7f8859a6c69
    resource: repo://tests/e2e/smoke.spec.ts
  - id: openwiki-source-66ee8c4949e282b4b8752ad3
    resource: repo://tests/unit/csp.test.ts
  - id: openwiki-source-7b3622645d9508310c14db47
    resource: repo://tests/unit/next-config.test.ts
  - id: openwiki-source-e2201f7458144d68c4449dfc
    resource: repo://tests/unit/proxy-csp.test.ts
  - id: openwiki-source-a768e820e78cd4215f3d23bb
    resource: repo://tests/unit/security-headers.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Security headers and Content-Security-Policy

An external audit on 2026-12-07 found the site's responses without security headers and with `X-Powered-By: Next.js, Payload`. Since then every response carries a fixed set of security headers, and every document also carries a Content-Security-Policy, Report-Only at first (task SEC-2 in `docs/legacy/security.md`) and blocking since 2026-12-13 (SEC-2b). The two live in different places on purpose: the fixed headers are known at build time, while the policy depends on variables read when the app runs.

## Fixed headers: `next.config.ts`

`src/lib/site/security-headers.ts` defines them and `securityHeaders()` returns them as `next.config.ts` `headers()` rules, merged with the public image cache rules (`publicImageHeaders`), the screenshot reader rule (`readerHeaders`, `src/lib/site/reader-headers.ts`: the Tesseract files under `/lector/7.0.0`, a folder named after the tesseract.js version, are `public, max-age=31536000, immutable`, so the browser downloads those few megabytes once; see [Import from Dofus screenshots](../members/dofus-import.md)) and the `/buscar` CDN cache rule (`searchPageHeaders`, `src/lib/site/edge-cache.ts`):

| Header | Value | Where |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | Every path (`/:path*`) |
| `Strict-Transport-Security` | `max-age=31536000` | Every path except `/_next/static/` |
| `X-Frame-Options` | `SAMEORIGIN` | Same |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Same |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` | Same |

- HSTS lasts a year for the domain that answers only: no `includeSubDomains` or `preload`, which would force HTTPS on subdomains this app does not control and are hard to undo.
- `SAMEORIGIN` and not `DENY`, because the panel's live preview frames the site from the same domain; no other site can frame it.
- The `/_next/static` chunks get only `nosniff`: the other headers act on documents and navigations, and each one added about 200 bytes to every script, which counts against the JS budget because `lighthouserc.cjs` measures transferred bytes, headers included (see [Performance budgets](../testing/performance-budgets.md)).
- `poweredByHeader: false` removes `X-Powered-By`, both Next's and the one `withPayload` adds.
- `panelThemeHints` (`src/lib/site/panel-theme-hints.ts`) wraps `withPayload`'s `headers()` in `next.config.ts`: it moves the headers whose value is `Sec-CH-Prefers-Color-Scheme` (`Accept-CH`, `Critical-CH`, `Vary`) to one rule with source `/admin/:path*` and leaves every other header where Payload put it. Payload adds those hints so the panel can ask for the system theme; on the public site `Critical-CH` made Chrome discard the first response and request the page again (about 570 ms on slow 4G), while the site picks its mode with its own head script.

## The Content-Security-Policy

`src/proxy.ts` sets `Content-Security-Policy` (`CSP_HEADER`) with `contentSecurityPolicy(process.env, pathname)` from `src/lib/site/csp.ts`. It cannot go in `next.config.ts`, because Next evaluates `headers()` once at build time, and the policy carries `UMAMI_HOST` and `SENTRY_DSN`, which change with a restart, not a build. The proxy runs before the cache of stored (ISR) pages, so adding a header does not make those pages dynamic.

**Blocking.** The browser does not load what the policy does not allow and reports it to `report-uri`. The policy ran as `Content-Security-Policy-Report-Only` (SEC-2) until the reports only showed browser extensions, then switched to the blocking header (SEC-2b); no response carries the Report-Only header any more. The request path matters for one directive only: `script-src` on `/entrar` and its sub-paths.

**No nonces or hashes.** Scripts are `'self' 'unsafe-inline'`, by the owner's decision. Next emits different inline scripts on every page and build (`self.__next_f.push(...)`, Turbopack's bootstrap), so no hash covers them, and with a hash present the browser ignores `'unsafe-inline'`. Nonces would force every request to render and break the stored pages.

| Directive | Sources | Why |
|---|---|---|
| `default-src` | `'self'` | Everything else falls back to the site itself |
| `script-src` | `'self' 'unsafe-inline'`, plus `https://challenges.cloudflare.com` on `/entrar` and its sub-paths (`loadsTurnstile`), plus `'unsafe-eval'` only under `NODE_ENV=development` | Only the sign-up, resend and recovery screens load the Turnstile script (see [Member screens](../members/member-screens.md)); `next dev` reloads with `eval` |
| `style-src` | `'self' 'unsafe-inline'`, `https://www.gstatic.com` | Next, Payload and components write `style="…"`; Chrome's page translator injects its styles |
| `img-src` | `'self'`, the `MEDIA_BASE_URL` origin, `https://api.dofusdu.de`, `https://lh3.googleusercontent.com`, `https://cdn.discordapp.com`, `https://translate.google.com`, `https://www.gstatic.com`, `data:`, `blob:` | Media files (the `/api/media/file/<name>` 301 lands there and counts as an image), the panel's item picker icons not yet in Media (see [Item picker](../cms/dofusdb-item-picker.md)), the profile pictures Google and Discord return at sign-in, the icons of Chrome's translator (visitors who do not read Spanish), upload previews in the panel |
| `font-src` | `'self'` | `next/font/local` |
| `connect-src` | `'self'`, the `MEDIA_BASE_URL` origin, the Umami origin, plus `ws:` and `wss:` in development | The API, the search index and the panel are the site's own; the panel fetches media files when it edits a document with images; DofusDB and the Twitch worker are called by the server, not the browser |
| `frame-src` | `'self'`, `https://www.youtube-nocookie.com`, `https://challenges.cloudflare.com` | The panel's live preview frames `/vista-previa`, the video facade embeds YouTube on click, Turnstile for member accounts |
| `frame-ancestors` | `'self'` | Same as `X-Frame-Options` |
| `form-action` | `'self'`, `https://accounts.google.com`, `https://discord.com` | Google and Discord sign-in; the payment provider will add its own |
| `base-uri` | `'self'` | |
| `object-src` | `'none'` | No plugins |
| `report-uri` | Sentry's security endpoint, when Sentry runs and the document serves no ads | Below |

There is no `upgrade-insecure-requests`: HSTS already forces HTTPS and every origin the policy opens is HTTPS.

**Ads.** With `ADS_ENABLED=1`, on a path `servesAds` accepts, `script-src`, `style-src`, `img-src`, `font-src`, `connect-src` and `frame-src` each add the `https:` scheme. AdSense cannot work with an origin allowlist because its ad domains change without notice, and flower-ads loads Seedtag, which brings its own buyers. `http:` is never added, and `default-src`, `frame-ancestors`, `form-action`, `base-uri` and `object-src` stay the same. `report-uri` is dropped on those documents: what gets blocked there is the ad networks' own scripts trying `eval` or `blob:` video on every visit, with nothing to fix on the site, and those reports buried real errors. Only where violations are reported changes; the policy blocks the same with or without it. `/admin`, `/vista-previa`, `/entrar` and `/cuenta` keep the closed policy, so passwords, drafts and the panel session never share a document with third-party scripts (see [Advertising](advertising.md)). With `PANEL_URL` set the panel also lives on its own host, so ad scripts on the site cannot reach its session at all (see [Panel host](panel-host.md)).

### Origins from the environment

No list of origins lives outside `csp.ts`, and each origin comes from something the site really uses. `originOf` keeps only the origin of a configured URL (never its path) and only when it matches `SAFE_ORIGIN`, `^https?://[A-Za-z0-9.-]+(:\d+)?$`. `URL` accepts `;` and `,` in a host, and a `;` would close the directive, so a mistyped variable could otherwise add one of its own (`;sandbox`). A value that is not http(s) or fails the pattern is left out. Umami's origin enters only when `umamiConfig` returns a complete configuration (see [Analytics](analytics.md)), and a port stays in the origin.

### Violation reports to Sentry

`sentryReportUri` builds `https://<host>[/<prefix>]/api/<project>/security/?sentry_key=<public key>&sentry_environment=<env>[&sentry_release=<commit>]` from the DSN, under the same conditions as the server SDK (`sentryServerOptions`): no DSN or no deployed environment (local, CI) means no `report-uri`, and neither does a document with ads (above). A DSN it cannot parse, whose origin fails `SAFE_ORIGIN`, without a public key or a numeric project, or with a path segment before the project that is not `[A-Za-z0-9._-]+`, also gives no directive rather than a half-built one; the query values are URL-encoded, so a release can never cut the directive. The browser sends these reports to Sentry directly, so they do not pass through the server's scrubber and carry the page URL and the visitor's IP (see [Error monitoring](error-monitoring.md)).

### Which responses carry it

`carriesCsp(pathname)` accepts documents: pages, the panel and the preview. It rejects `/api` and everything under it, `/_next/`, the generated share images (`/og` and `/<slug>/og`), and any path whose last segment contains a dot (`robots.txt`, `sitemap.xml`, `public/img`); a dot earlier in the path does not count. On top of that, the proxy skips any response with a `Location` header and the 403 for a blocked crawler, because they are not documents. The 410 page of an old Squarespace URL is a document and carries it. The dev environment's `noindex` header is unaffected (see [Dev environment](dev-gate.md)).

## The panel

The policy covers `/admin` like any document. The panel's avatar is `avatar: 'default'` in `src/payload.config.ts`: with Gravatar, Payload would request each account's avatar from gravatar.com with a hash of its email, personal data of the editors sent to a third party. In production Cloudflare Access sits in front of the panel's own host (SEC-1), so the production smoke checks the panel there with a service token (see [Deployment and releases](deployment.md#reusable-smoke-workflow)).

## Tests

- `tests/unit/next-config.test.ts`: the color-scheme hints exist only on `/admin/:path*`, the other headers stay where they were (also those Payload puts in that rule), and a `Vary` with another value is not the panel's and stays.
- `tests/unit/security-headers.test.ts`: `nosniff` on every path and the document headers everywhere but `/_next/static`, HSTS for a year without subdomains or preload, `SAMEORIGIN`, the referrer and permissions policies.
- `tests/unit/csp.test.ts`: the blocking header name; the whole production policy; scripts without hashes, nonces or eval; Turnstile only on `/entrar` and its screens; the Google and Discord avatar origins; the translator's images and styles and nothing more; images, fonts, frames and forms; no `upgrade-insecure-requests`; a DSN or variable with `;` or `,` adding no directive; Umami missing, partial, invalid, with a path or a port; the dev environment with a Sentry report but no Umami; no report without a DSN, without a deployed environment or with an unreadable DSN; a release-less report, a self-hosted Sentry prefix and an encoded release; `MEDIA_BASE_URL` origin only, in `img-src` and `connect-src`; development's eval and websockets; an empty environment giving a valid policy; no repeated or empty directive; with `ADS_ENABLED=1`, `https:` added to exactly the six directives on public pages, the whole ad-page policy without `report-uri` and identical with or without Sentry, never `http:`, and the account screens, the panel and the preview unchanged and still reporting to Sentry; and `carriesCsp` for documents, chunks, API, files and share images.
- `tests/unit/proxy-csp.test.ts`: documents get the blocking header and no Report-Only one, Turnstile enters `script-src` only on `/entrar` and below, `/_next/static`, the API and files do not, the environment is read per request, redirects and a crawler's 403 do not, the 410 page does, and `noindex` still applies in dev.
- `tests/e2e/csp.spec.ts`: the blocking header, and no Report-Only one, on the home page, a guide, search and the panel login; no report directive locally; chunks with only `nosniff`; API, files and redirects without it. Stored pages (home, quest guide, achievement, metalogro, Dofus guide, checklist) still return `x-nextjs-cache: HIT` on the second request with the policy, also with a member session cookie. Normal use leaves no `securitypolicyviolation` event (`watchViolations`): every page type (`/novedades` included), a checklist with a ticked quest, a reload and the search, the home search calling its own index, the video facade embedding YouTube (it waits until the player's own text shows inside the frame, which only happens when the policy allows it, rather than for network idle, which sometimes never came), and with Umami on, a visit sent to the configured Umami.
- `tests/e2e/panel-csp.spec.ts`, in the `panel` Playwright project because Payload locks the documents an account opens: the login page's header and no violations, the dashboard, a list and a document without violations, no request to Gravatar, and the live preview framing the site with no violations once the preview frame has loaded (it waits for the frame's `load`, not network idle, because the panel keeps a connection open).
- The `@smoke` suite (`tests/e2e/smoke.spec.ts`) checks the security headers and the absence of `X-Powered-By` on `/`, `/api/health` and `/img/marca/logo.png`, the blocking policy only on the document (its `script-src` is `'self' 'unsafe-inline'`, plus `https:` when ads are on) and no Report-Only header anywhere, the public image's cache header kept, `/_next/static` scripts with only `nosniff` (no `Accept-CH` or `Critical-CH` either), and the home page requested once, with no `Critical-CH` header and no redirect; `tests/e2e/smoke-acceso.spec.ts` checks the panel's headers, the blocking policy and `Critical-CH: Sec-CH-Prefers-Color-Scheme` included, with the Access token, on `SMOKE_PANEL_URL` when the panel has its own host (see [Test suites](../testing/test-suites.md)).

## Related pages

- [Request pipeline](../architecture/request-pipeline.md)
- [Deployment and releases](deployment.md)
- [Error monitoring](error-monitoring.md)
- [Test suites](../testing/test-suites.md)
