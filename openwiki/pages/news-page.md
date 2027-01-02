---
type: feature
title: News page (/novedades)
description: How /novedades tells readers what changed on the site, from the news.json file in the repo, what each entry holds, how its captures are served, and how `pnpm changelog` and `pnpm review:release` move the approved proposal onto the release that carries it.
tags: [pages, news, release, changelog, frontend]
sources:
  - id: openwiki-source-ce0f5ad4034d438230e9fb52
    resource: repo://docs/agents/deploys.md
  - id: openwiki-source-b90748180e499c1a3cece1bd
    resource: repo://scripts/changelog.ts
  - id: openwiki-source-c6accef26762d43f8fdc8568
    resource: repo://scripts/news-plan.ts
  - id: openwiki-source-b6d2ac28f484617caef7e1ad
    resource: repo://scripts/review-release.ts
  - id: openwiki-source-8b054a832ae70e24221792f3
    resource: repo://src/app/(frontend)/%5B%5B...inicio%5D%5D/page.tsx
  - id: openwiki-source-93873b18f46661549e12a3c0
    resource: repo://src/app/(frontend)/index-route.ts
  - id: openwiki-source-634bf6b3a837758761e92bb2
    resource: repo://src/app/(frontend)/novedades/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-d80d8d03b9143a8012a80fbd
    resource: repo://src/app/sitemap.xml/route.ts
  - id: openwiki-source-7b334d78ef746e2428cddfd0
    resource: repo://src/components/news/HomeNews.tsx
  - id: openwiki-source-ddc209e608038e5238a00ae1
    resource: repo://src/components/news/news-art.css
  - id: openwiki-source-334d5b6716279f7d8540ee19
    resource: repo://src/components/news/NewsItems.tsx
  - id: openwiki-source-0698ec6dea6488748fe1e7db
    resource: repo://src/components/news/NewsPage.tsx
  - id: openwiki-source-535e198cf12abc3e08c60a74
    resource: repo://src/components/news/places.ts
  - id: openwiki-source-b8f6ecf766a964b87aa7b131
    resource: repo://src/components/news/seen-script.ts
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-98d8505c9dd00bf383d6af4f
    resource: repo://src/components/site/scenes/News.tsx
  - id: openwiki-source-6997260167650fe7de064bc9
    resource: repo://src/components/site/scenes/Sheet.tsx
  - id: openwiki-source-4bd6fa799b0febbb9c8f133d
    resource: repo://src/components/site/SiteFooter.tsx
  - id: openwiki-source-2059dfd384f6c4b1990f43ef
    resource: repo://src/lib/browser-storage/news-keys.ts
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-423668cfd0c110809baf0410
    resource: repo://src/lib/legal-texts/news-seen.ts
  - id: openwiki-source-b11c582928efa3e0ba832fe4
    resource: repo://src/lib/news/news.json
  - id: openwiki-source-f60a3980c95a7ee2cca57d17
    resource: repo://src/lib/news/news.ts
  - id: openwiki-source-bfc7edcdffb5c3af0058bc40
    resource: repo://src/lib/news/path.ts
  - id: openwiki-source-d6b5f75fb9f219e66029f69b
    resource: repo://src/lib/news/seen.ts
  - id: openwiki-source-b8d4f279e5701176cf6805d4
    resource: repo://src/lib/redirects/known-slugs.ts
  - id: openwiki-source-822a517477bd727b386d5aa2
    resource: repo://tests/unit/news-plan.test.ts
  - id: openwiki-source-eddcee4227f155d67646a349
    resource: repo://tests/unit/news-seen.test.tsx
  - id: openwiki-source-ac7a4d17f6e88d8fea72df4f
    resource: repo://tests/unit/news.test.tsx
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# News page (/novedades)

`/novedades` («Novedades») tells the people who use the site what changed: the latest day large, then the path of the earlier days by month. The same news feed the header's news speaker and the home page's «Lo último en la web», and an inline script marks what is new since the reader's last visit. Unlike every other public page, its content does not come from Payload: the news live in the repo, in `src/lib/news/news.json`, and only cover what the project programs, never what Torre publishes in the panel. The page changes only with a release.

## The data: `src/lib/news/news.json`

`src/lib/news/news.ts` types the file and reads it:

- **`days`** are the published entries, newest first. Each `NewsDay` has a `date` (`AAAA-MM-DD`, the day it shipped), the `versions` it covers, `items` and `small`.
- **An item** (`NewsItem`) is a change that deserves its own block: an `icon` path under `public/img/` (game art, at least 48 px so it is never enlarged), a `place` (`NewsPlace`: the game scene that already presents that part of the site, such as `guides`, `checklists`, `almanax` or `planner`), a `title`, one or two sentences of `text`, an `href` to where it is used on the site with its `link` text, an optional `premium` flag that adds the «Premium» tag, and an optional `image` capture.
- **A small change** (`NewsSmall`) is one sentence, with an optional `premium` flag.
- **`next`** is the proposal for the next release. It is either a `NewsDraft` (`approved`, `items`, `small`), `{ "nothing": "<why>" }` for a release with nothing to tell readers, or `null`. It is never rendered, so a PR can write it before its release ships.
- **`quiet`** lists the versions that had nothing to tell and why.

`newsDays()` returns only `days`. `newsMonths(days)` groups them by month (`id` is `AAAA-MM`) and formats the month title and each day label in Spanish with the UTC time zone, so a date never slides a day. `latestNews(days, count)` flattens the days' items newest first, keeps only the first item of each `place` (so one busy day does not fill every slot) and adds each item's date and label.

`src/components/news/places.ts` maps each `NewsPlace` to its game scene (`NEWS_PLACES`, the same landscapes and places the home page and the menu use), gives a card the small file of that scene (`smallPlace`), and holds the page's own art: the wind kwak that carries the mail and its letter (`NEWS_ART`, downloaded by `scripts/build-page-scenes.ts`).

The address itself is `NEWS_PATH` in `src/lib/news/path.ts`, kept apart from the data so the footer can link it without loading `news.json`.

## Writing an entry

The deploy rules (`docs/agents/deploys.md`, linked from AGENTS.md) set it: a PR that adds something readers notice writes it in `next` with `approved: false`, as an item (with its `place`) or a line in `small`. Texts are written for players: no versions, PRs or technical words, no counts, nothing still switched off and nothing about ads. The owner approves the texts with each release, and only then is `approved` set to `true`.

Captures go in `public/img/novedades/<name>-dark.webp` and `<name>-light.webp`, both the same size, at most 800 px wide, and with no personal data or test account in sight. The item's `image` gives the `name`, an `alt` text and the `width` and `height`.

## Moving the proposal onto its release

`scripts/news-plan.ts` holds the git-free logic both release scripts share:

- **`cutNews(news, version, date)`** runs from `pnpm changelog <version>` (`scripts/changelog.ts`) when it cuts a version. An approved draft becomes that version's day, joining whatever already shipped on the same date (newer items first, versions merged), and `next` goes back to `null`. A `nothing` proposal is filed in `quiet` with its reason. An unapproved draft stays where it is. Running it again changes nothing, and a version prepared on another day moves its entry to the new date unless it shares that day with another version that already shipped. The script formats the result with Prettier and writes it only when it changed, so the move lands in the same `docs(changelog)` commit as the changelog, on the release's `release/v<version>` branch (`pnpm changelog <version>` refuses to cut a version on any other branch).
- **`newsWarnings(news, version)`** says what is still missing: a draft not yet approved, an approved or `nothing` proposal not yet moved to the version, or a version that is neither in `days` nor in `quiet`. `pnpm changelog` prints them after cutting, and `pnpm review:release` (`scripts/review-release.ts`) reads `news.json` and `CHANGELOG.md` from the commit under review and adds them to its warnings (see [Release review](../workflows/release-review.md)).

## The page

`src/app/(frontend)/novedades/[[...ruta]]/page.tsx` is an optional catch-all route like the indexes: `generateStaticParams` returns nothing, so the build, which has no database for the menu, renders no copy, and the first visit generates and stores it (ISR, `revalidate` of a day). `onlyIndex` answers 404 for any longer address. The metadata comes from `indexMetadata` with the fixed SEO texts in `src/components/news/strings.ts`.

`NewsPage` (`src/components/news/NewsPage.tsx`, `docs/agents/design/shell.md`, News page) ships no client island and is the same for every visitor. It renders the title, the lead and a note that explains the «Premium» tag and links `/premium` («se podrá usar cuando abra», never a date). Then:

- **The latest day, large** (`Now`): a full-width section over the game scene of its first item's `place` (or `guides`), requested at once with `fetchPriority="high"` because it is the largest thing on the first screen (LCP). On it go the date, the first item's title, text and button, up to two more items as cards from the home page's deck (`CARDS`), and the wind kwak with its letter saying «¿Kwaaak?». A day with only small changes opens with «Arreglos y mejoras» and no empty link. Up to three small changes (`SMALL`) sit under the button; with more, they go whole below, with any extra items, under «También el <day>», so nothing is split or lost.
- **The path of earlier days** (`Day`, grouped by `newsMonths`): «Antes, en <month>» for the first month and «En <month>» after, with the year only when it differs from the latest day's. Each day has an anchor on its date (`#2026-12-23`), its items with their captures (`NewsList`), and its small changes under «También». A single published day leaves no empty path.

An item shows its game scene with its icon (`NewsArt`), or in the lists its capture: both the dark and the light capture go in the HTML and CSS hides the other mode's one (`.nv-only-dark`, `.nv-only-light` in `news-art.css`), which lazy loading then never downloads. From 64rem the date sits in a sticky column beside its day (`src/components/news/news.css`).

## Latest news in the header and on the home page

- **Header.** The megaphone button (`NewsButton` in `src/components/site/scenes/News.tsx`) opens a scene with the latest four items (`latestNews(newsDays(), 4)`) and a link to all; on phones the same items fold open in a «Novedades» strip of the menu, so the menu's more-pages list drops its separate link (see [Site header, footer and search](../frontend/site-shell-and-search.md#news-in-the-header)).
- **Home page.** `HomeNews` (`src/components/news/HomeNews.tsx`) renders «Lo último en la web» after the checklists lineup: the latest three items with `NewsList` and a link to `/novedades`, or nothing when there are no news (see [Home page](../frontend/home-page.md)).

## What is new since the last visit

Pages are stored (ISR), so only the browser knows what a reader has seen. `src/components/news/seen-script.ts` holds two inline ES5 scripts, which run before any module, import nothing and do not count against the JavaScript budget; they are one of the listed exceptions to going through `src/lib/browser-storage/`. Both use one key, `ta-web:novedades-vistas` (`NEWS_SEEN_KEY` in `src/lib/browser-storage/news-keys.ts`, kept apart so the header does not load the other keys), holding two days: up to where the header's news were seen, and up to where the page was.

- **The header's script** (`newsNoticeScript`, right after the speaker) records a first visit as up to date; otherwise, when the newest day is after the first stored day, it sets `data-news` on `<html>`, which lights the dot on the speaker and the burger. Opening the header scene or the phone strip calls `seeLatestNews` (`src/lib/news/seen.ts`), which removes the attribute and moves only the header's day, so `/novedades` still marks what is new.
- **The page's script** (`newsMarksScript`, at the end of `<main>`) reads the page's day, stores both days as the newest, clears `data-news`, writes «Nuevo» in the empty slots of every day after the last visit and, where the new days end, the line «Hasta aquí, lo nuevo desde tu última visita». The server renders those slots empty (`dangerouslySetInnerHTML` with an empty string, so React leaves them alone). A first visit marks nothing; after a long absence everything is new and no line is drawn; a broken value counts as nothing stored; blocked storage neither warns nor fails.

The privacy policy and cookie policy list the key: migration `20270101_190000_legal_texts_news_seen` adds its row after `ta-web:camino-dofus` (`src/lib/legal-texts/news-seen.ts`; see [Database and migrations](../data/database.md)).

## Where it is linked

- The footer (`SiteFooter`) links it through `MORE_PAGES` in `src/components/site/nav.ts`, next to `/premium`; the phone menu (`Sheet`) reaches it from its «Novedades» strip instead, and the header's news scene and the home section link it too.
- The sitemap appends `/novedades` with `lastModified` taken from the newest day (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)).
- `novedades` is a reserved slug (`RESERVED_SLUGS` in `src/lib/guides/slug.ts`) and one of the proxy's own routes (`OWN_ROUTES` in `src/lib/redirects/known-slugs.ts`), so no page can take its address.
- Lighthouse CI measures it, and the CSP end-to-end test loads it.

## Tests

- `tests/unit/news.test.tsx` checks `news.json` itself: days newest first with no repeated date or version and none empty, every item linking a page of the site with an icon of at least 48 px and a place, the page's own art at its declared size, every capture present in both modes as WebP with the size it declares, and texts free of versions, PR numbers and programmer words. It also checks the month grouping, `latestNews` (newest first, one per place, with its date), that `next` never renders, approved or not, the latest day large over its scene requested first, a busy day's two cards and the rest below, a day of fixes only, the path by months with the year only when it changes, no empty path for a single day, captures in both modes not requested early, the Premium tag and note, and the page metadata.
- `tests/unit/news-seen.test.tsx` runs both inline scripts: the header's dot on a first visit, with something newer and after opening the latest news, no write with nothing to see, blocked storage; and the page's «Nuevo» marks and line after the last visit, nothing on a first visit, everything after a long absence, a broken value, and empty slots from the server.
- `tests/unit/news-plan.test.ts` covers `cutNews` (approved move, unapproved stays, two versions on one day, a re-dated version, `nothing` filed in `quiet`) and `newsWarnings`.

## Related pages

- [Standalone pages](standalone-pages.md)
- [Release review](../workflows/release-review.md)
- [Redirects, sitemap and robots](../operations/redirects-and-seo.md)
