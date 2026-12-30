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
  - id: openwiki-source-93873b18f46661549e12a3c0
    resource: repo://src/app/(frontend)/index-route.ts
  - id: openwiki-source-634bf6b3a837758761e92bb2
    resource: repo://src/app/(frontend)/novedades/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-d80d8d03b9143a8012a80fbd
    resource: repo://src/app/sitemap.xml/route.ts
  - id: openwiki-source-065acfa3714ec36824e97f6e
    resource: repo://src/components/news/news.css
  - id: openwiki-source-0698ec6dea6488748fe1e7db
    resource: repo://src/components/news/NewsPage.tsx
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-4bd6fa799b0febbb9c8f133d
    resource: repo://src/components/site/SiteFooter.tsx
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-b11c582928efa3e0ba832fe4
    resource: repo://src/lib/news/news.json
  - id: openwiki-source-f60a3980c95a7ee2cca57d17
    resource: repo://src/lib/news/news.ts
  - id: openwiki-source-bfc7edcdffb5c3af0058bc40
    resource: repo://src/lib/news/path.ts
  - id: openwiki-source-b8d4f279e5701176cf6805d4
    resource: repo://src/lib/redirects/known-slugs.ts
  - id: openwiki-source-822a517477bd727b386d5aa2
    resource: repo://tests/unit/news-plan.test.ts
  - id: openwiki-source-ac7a4d17f6e88d8fea72df4f
    resource: repo://tests/unit/news.test.tsx
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# News page (/novedades)

`/novedades` («Novedades») tells the people who use the site what changed, newest first, grouped by month and day. Unlike every other public page, its content does not come from Payload: the news live in the repo, in `src/lib/news/news.json`, and only cover what the project programs, never what Torre publishes in the panel. The page changes only with a release.

## The data: `src/lib/news/news.json`

`src/lib/news/news.ts` types the file and reads it:

- **`days`** are the published entries, newest first. Each `NewsDay` has a `date` (`AAAA-MM-DD`, the day it shipped), the `versions` it covers, `items` and `small`.
- **An item** (`NewsItem`) is a change that deserves its own block: an `icon` path under `public/img/` (game art, at least 48 px so it is never enlarged), a `title`, one or two sentences of `text`, an `href` to where it is used on the site with its `link` text, an optional `premium` flag that adds the «Premium» tag, and an optional `image` capture.
- **A small change** (`NewsSmall`) is one sentence, with an optional `premium` flag.
- **`next`** is the proposal for the next release. It is either a `NewsDraft` (`approved`, `items`, `small`), `{ "nothing": "<why>" }` for a release with nothing to tell readers, or `null`. It is never rendered, so a PR can write it before its release ships.
- **`quiet`** lists the versions that had nothing to tell and why.

`newsDays()` returns only `days`. `newsMonths(days)` groups them by month (`id` is `AAAA-MM`) and formats the month title and each day label in Spanish with the UTC time zone, so a date never slides a day.

The address itself is `NEWS_PATH` in `src/lib/news/path.ts`, kept apart from the data so the footer can link it without loading `news.json`.

## Writing an entry

The deploy rules (`docs/agents/deploys.md`, linked from AGENTS.md) set it: a PR that adds something readers notice writes it in `next` with `approved: false`, as an item or a line in `small`. Texts are written for players: no versions, PRs or technical words, no counts, nothing still switched off and nothing about ads. The owner approves the texts with each release, and only then is `approved` set to `true`.

Captures go in `public/img/novedades/<name>-dark.webp` and `<name>-light.webp`, both the same size, at most 800 px wide, and with no personal data or test account in sight. The item's `image` gives the `name`, an `alt` text and the `width` and `height`.

## Moving the proposal onto its release

`scripts/news-plan.ts` holds the git-free logic both release scripts share:

- **`cutNews(news, version, date)`** runs from `pnpm changelog <version>` (`scripts/changelog.ts`) when it cuts a version. An approved draft becomes that version's day, joining whatever already shipped on the same date (newer items first, versions merged), and `next` goes back to `null`. A `nothing` proposal is filed in `quiet` with its reason. An unapproved draft stays where it is. Running it again changes nothing, and a version prepared on another day moves its entry to the new date unless it shares that day with another version that already shipped. The script formats the result with Prettier and writes it only when it changed, so the move lands in the same `docs(changelog)` commit as the changelog, on the release's `release/v<version>` branch (`pnpm changelog <version>` refuses to cut a version on any other branch).
- **`newsWarnings(news, version)`** says what is still missing: a draft not yet approved, an approved or `nothing` proposal not yet moved to the version, or a version that is neither in `days` nor in `quiet`. `pnpm changelog` prints them after cutting, and `pnpm review:release` (`scripts/review-release.ts`) reads `news.json` and `CHANGELOG.md` from the commit under review and adds them to its warnings (see [Release review](../workflows/release-review.md)).

## The page

`src/app/(frontend)/novedades/[[...ruta]]/page.tsx` is an optional catch-all route like the indexes: `generateStaticParams` returns nothing, so the build, which has no database for the menu, renders no copy, and the first visit generates and stores it (ISR, `revalidate` of a day). `onlyIndex` answers 404 for any longer address. The metadata comes from `indexMetadata` with the fixed SEO texts in `src/components/news/strings.ts`.

`NewsPage` (`src/components/news/NewsPage.tsx`) ships no client JavaScript of its own and is the same for every visitor. It renders the title, the lead and a note that explains the «Premium» tag and links `/premium` («se podrá usar cuando abra», never a date). Then a section per month and one per day, each day with an anchor on its date (`#2026-12-23`). The items come first; when a day also has small changes they follow under «También».

An item with a capture puts both the dark and the light capture in the HTML, and CSS hides the other mode's one (`.nv-only-dark`, `.nv-only-light`), which lazy loading then never downloads. Only the first item's dark capture loads at once with `fetchPriority="high"`: on a phone it is the largest thing in view (LCP), and dark is the default mode. From 64rem the date sits in an 11rem sticky column beside its day (`src/components/news/news.css`). The layout rules are in DESIGN.md, News page.

## Where it is linked

- The footer (`SiteFooter`) and the phone menu (`Sheet`) link it through `MORE_PAGES` in `src/components/site/nav.ts`, next to `/premium`.
- The sitemap appends `/novedades` with `lastModified` taken from the newest day (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)).
- `novedades` is a reserved slug (`RESERVED_SLUGS` in `src/lib/guides/slug.ts`) and one of the proxy's own routes (`OWN_ROUTES` in `src/lib/redirects/known-slugs.ts`), so no page can take its address.
- Lighthouse CI measures it, and the CSP end-to-end test loads it.

## Tests

- `tests/unit/news.test.tsx` checks `news.json` itself: days newest first with no repeated date or version and none empty, every item linking a page of the site with an icon of at least 48 px, every capture present in both modes as WebP with the size it declares, and texts free of versions, PR numbers and programmer words. It also checks the month grouping, that `next` never renders, approved or not, that only the first capture is fetched early and in dark, the Premium tag and note, and the page metadata.
- `tests/unit/news-plan.test.ts` covers `cutNews` (approved move, unapproved stays, two versions on one day, a re-dated version, `nothing` filed in `quiet`) and `newsWarnings`.

## Related pages

- [Standalone pages](standalone-pages.md)
- [Release review](../workflows/release-review.md)
- [Redirects, sitemap and robots](../operations/redirects-and-seo.md)
