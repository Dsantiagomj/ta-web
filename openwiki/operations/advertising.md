---
type: operations
title: Advertising
description: How ads reach the public site, covering the ADS_ENABLED switch, the administrator-only «Publicidad» global and its networks, the inline head script that skips premium members, frames and account screens and loads consent-gated networks after the AdSense CMP, /ads.txt, the CSP it opens and the cache the global's hook expires.
tags: [ads, adsense, payload-globals, csp, operations]
sources:
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-f533aca3cad9e189818f04bc
    resource: repo://src/app/ads.txt/route.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-2527b990816180ac80987e20
    resource: repo://src/components/site/site.css
  - id: openwiki-source-d7081acbf69d07325e52281b
    resource: repo://src/globals/Ads.ts
  - id: openwiki-source-f9cb4541526ba053bc7295a8
    resource: repo://src/lib/ads/ads.ts
  - id: openwiki-source-e12a81c8781596b3e6d7dd8e
    resource: repo://src/lib/ads/cache.ts
  - id: openwiki-source-3c333b6e4e665238b1e47870
    resource: repo://src/lib/ads/load.ts
  - id: openwiki-source-3c0b2a14d67a21a47ab72bcf
    resource: repo://src/lib/ads/networks.ts
  - id: openwiki-source-32a7837c67d78266b808cc8b
    resource: repo://src/lib/ads/validate.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-01f990e0303471b855257171
    resource: repo://src/lib/site/data-cache.ts
  - id: openwiki-source-13697ff46e81b49dcb27ba68
    resource: repo://src/styles/globals.css
  - id: openwiki-source-305220e6dc5fc89907c24b88
    resource: repo://tests/integration/ads.test.ts
  - id: openwiki-source-0d30abf6ba09b79facdcea21
    resource: repo://tests/unit/ad-networks.test.ts
  - id: openwiki-source-6fae1772cb09867ac07a4ac6
    resource: repo://tests/unit/ads.test.ts
generated: { by: "claude-code", at: "2026-12-25T09:00:32.948Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
---

# Advertising

Ads load on public pages only when two switches agree: the `ADS_ENABLED` environment variable allows them, and the «Publicidad» global in the panel says which networks load. Pages are ISR and identical for everyone, so whether a visitor is premium is decided in the browser by an inline script, not on the server.

```text
ADS_ENABLED=1 (env, every request) ──► layout.tsx ──► loadAdsSettings() ── unstable_cache tag "ads"
                                         │                  ▲
                                         │                  └── «Publicidad» afterChange ── revalidateAds()
                                         ▼
                              <head> inline adsScript ──► /api/me (premium?) ──► AdSense ──► __tcfapi ──► consent-gated networks
proxy.ts ──► csp.ts: `https:` sources only when adsEnabled && servesAds(path)
/ads.txt ──► adsTxt(loadAdsSettings())
```

## The environment switch

`adsEnabled` is true only when `ADS_ENABLED` is exactly `1` and the environment is not the dev environment, whose domain AdSense does not serve (see [Dev environment gate](dev-gate.md)). It is read on every request, like the Umami variables, so flipping it on Railway needs no rebuild. Besides allowing the script, it is what opens the Content Security Policy for ad networks. `.env.example` documents it as production only.

## The «Publicidad» global

`src/globals/Ads.ts` (slug `ads`, in the «Ajustes» group) is readable and editable only by panel administrators, because a network's script runs on every public page; the API URL is hidden. It holds:

- `enabled`, the panel's general switch (default on).
- `networks`, an ordered array. Each row has a `name`, `active`, the `script` URL, `crossOrigin`, `waitsForConsent` (default on), its `adsTxt` lines and a `dashboard` URL. The dashboard field shows a link to the network's revenue panel once it holds an https address (`AdDashboardLink`).

Administrators can paste the whole `<script>` tag a network gives them. A `beforeValidate` hook keeps only its `src` and ticks `crossOrigin` when the tag carried `crossorigin`. `parseAdScript` reads the attributes one by one, so a `src=` inside another attribute's value does not count. It accepts only an https URL without username or password, or a single empty `<script>` tag whose `crossorigin` is absent, valueless or `anonymous`. The same validators run on the server and in the panel's text field (`src/lib/ads/validate.ts`).

`resolveAds` turns the stored document into what the site uses: a global that was never saved falls back to `DEFAULT_NETWORKS` (Google AdSense with crossorigin, then flower-ads waiting for consent, which only injects Seedtag), while a global saved with no networks loads none. Only active rows with a valid script count. `liveNetworks` returns none when the panel switch is off.

## Cache and invalidation

`loadAdsSettings` (`src/lib/ads/load.ts`) reads the global on the server with `overrideAccess` through `cachedList` (`src/lib/site/cached-read.ts`), the `unstable_cache` wrapper of the site's lists, under the `ads` tag (`ADS_TAG`), revalidating after a day (`DATA_CACHE_REVALIDATE`) like the rest of the data cache. The global's `afterChange` hook calls `revalidateAds`, which expires the tag and schedules the CDN purge, so the next visit loads the new networks and the new ads.txt (see [Cache and revalidation](../architecture/cache-revalidation.md)).

## The head script

`src/app/(frontend)/layout.tsx` computes `adNetworks` (none unless `adsEnabled`) and, when any exist, renders `adsScript` inline in `<head>` after the mode and Umami scripts. The script's JSON config escapes `<`, so a URL containing `</script>` cannot close the tag. In the browser it:

1. Requests `/api/me` when accounts are not off and a cookie hints at a session (`MAY_HAVE_SESSION` from `src/lib/site/session-hint.ts`, passed into the script as a regular expression), and stores the promise in `window.__taMe`. `getMe` in `src/lib/site/me.ts` takes it from there, so the account button and every other island reuse the same request and the page makes one call (see [Site shell and search](../frontend/site-shell-and-search.md)). Without a session hint nothing is asked and the visitor gets ads.
2. Stops inside a frame (the panel's live preview frames the site) and on `NO_ADS_PATHS`: `/admin`, `/vista-previa`, `/entrar` and `/cuenta`, where passwords are typed. The path is decoded once, lowercased and has repeated slashes collapsed; a path that fails to decode or still contains `%` gets no ads. Links to `/cuenta` in the account menu are plain `<a>` elements so the document reloads and no ad script survives into the account screens.
3. Waits for both the `load` event and the `/api/me` answer, giving up on the answer after 3 seconds. A `premium: true` member gets no ads (see [Premium and billing](../members/premium-and-billing.md)); a failed or slow `/api/me` means ads, because the visitor is not known to be premium.
4. Loads the networks that do not wait for consent first, in panel order. AdSense is one of them; its Privacy & messaging banner is a Google-certified CMP.
5. Loads consent-gated networks only after every first network loaded and the IAB TCF API (`__tcfapi`) appeared within 10 seconds and reported `gdprApplies: false`, `tcloaded` or `useractioncomplete`. Without the API, with the CMP failing, with a first network blocked, or with no first network at all, they never load. Each network then reads its own consent from that API.
6. Watches AdSense anchor ads and writes the height of one fixed to the bottom of the screen to `--ads-bottom` on `<html>`. The body padding, the Ko-fi button and toasts use it to stay above the ad, and print styles hide `ins.adsbygoogle` (see [Styles and shell](../frontend/styles-and-shell.md)).

`NO_ADS_PATHS` does not protect the session: network scripts run on the site's origin on every public page and could call same-origin APIs with the visitor's cookies. The code comment and AGENTS.md record that this risk was accepted as inherent to on-page ads.

## /ads.txt

`src/app/ads.txt/route.ts` is force-dynamic and returns a comment line plus the deduplicated, non-empty `adsTxt` lines of the active networks, as `text/plain` with `Cache-Control: public, max-age=300`. It is served even when the panel switch is off, because it declares who may sell the space and loads nothing.

## Content Security Policy

`src/lib/site/csp.ts` adds the `https:` scheme to `script-src`, `style-src`, `img-src`, `font-src`, `connect-src` and `frame-src` only when `adsEnabled` and `servesAds(pathname)` are both true. AdSense does not support an origin allowlist because its ad domains change without notice, and Seedtag brings its own buyers. `http:` is never allowed, the other directives stay unchanged, and the panel, `/entrar` and `/cuenta` keep their closed policy (see [Security headers and CSP](security-headers-and-csp.md)). Documents that serve ads also drop `report-uri`: what the CSP blocks there is attempted by the networks' own scripts (`eval`, video from `blob:`) on every visit with nothing to fix in the site, and those reports buried real errors in Sentry. Only the reporting changes; the same things are blocked with or without it.

## Tests

- `tests/unit/ads.test.ts`: `adsEnabled`, `servesAds` path normalization, and `adsScript` run in a simulated browser covering premium, no `/api/me` request without a session cookie, `/api/me` failure and timeout, the `load` wait, frames, TCF ordering and failures, panel network ordering, `--ads-bottom` and the `</script>` escape.
- `tests/unit/ad-networks.test.ts`: `parseAdScript` with AdSense and flower-ads tags, attribute quoting and rejected inputs, plus `resolveAds` and `adsTxt`.
- `tests/integration/ads.test.ts`: defaults before the first save, administrator-only access, saving a pasted tag, rejecting a non-https script, and a global saved with no networks.
