---
type: feature
title: Home page
description: The home page at / - the hero with Torrente-Arcano dealing a card per section, the search drawn as a card deck that loads its engine and index on first focus, the sections (checklists lineup, latest news, tools, Premium, world map, guide tour, sign up, author) brought to life by one lazy island, Torre's Twitch live state and notice, the art, and the JavaScript budget.
tags: [frontend, home, search, islands, performance, images]
sources:
  - id: openwiki-source-08041eccd454d12ff003046d
    resource: repo://scripts/build-home-images.ts
  - id: openwiki-source-8b054a832ae70e24221792f3
    resource: repo://src/app/(frontend)/%5B%5B...inicio%5D%5D/page.tsx
  - id: openwiki-source-424a702b86cb9da1fb58c6f9
    resource: repo://src/app/(frontend)/api/directo/route.ts
  - id: openwiki-source-93873b18f46661549e12a3c0
    resource: repo://src/app/(frontend)/index-route.ts
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-4cfa2dcb380905ec07fd173f
    resource: repo://src/components/home/art.ts
  - id: openwiki-source-6a1ab48c9a917538efadee26
    resource: repo://src/components/home/base.css
  - id: openwiki-source-24add6e5170fea84092acc2c
    resource: repo://src/components/home/deal/deal.css
  - id: openwiki-source-32089496d500d972eab9c38f
    resource: repo://src/components/home/deal/Deal.tsx
  - id: openwiki-source-f20b6ec2f60075e58ffb94c7
    resource: repo://src/components/home/Hero.tsx
  - id: openwiki-source-8aa1cfd34110191b3c1c376c
    resource: repo://src/components/home/HeroResults.tsx
  - id: openwiki-source-b2dcc3b69dbff1da922eb36e
    resource: repo://src/components/home/HeroSearch.tsx
  - id: openwiki-source-997b30d388f1de69f5d3984b
    resource: repo://src/components/home/HomeIsland.tsx
  - id: openwiki-source-05f312244249829da6d691e5
    resource: repo://src/components/home/LiveStrip.tsx
  - id: openwiki-source-503c183269bad145b574695c
    resource: repo://src/components/home/NoticeClose.tsx
  - id: openwiki-source-1cba537b5cd48f5bf1e3f20a
    resource: repo://src/components/home/scene-art.ts
  - id: openwiki-source-ffe147de8f87b14990c59960
    resource: repo://src/components/home/sections-ui.ts
  - id: openwiki-source-7cd25f534d97162dcd4484d4
    resource: repo://src/components/home/tools/Tools.tsx
  - id: openwiki-source-0e283ce25d9791b0609648df
    resource: repo://src/components/home/tour/GuideTour.tsx
  - id: openwiki-source-3099c1d6f339495a60a419f8
    resource: repo://src/components/home/tour/tour.css
  - id: openwiki-source-9fabd614a4cecfb7400d6b39
    resource: repo://src/components/home/well-read.ts
  - id: openwiki-source-db0ecf70e71c6b4f96a5a666
    resource: repo://src/components/home/world/World.tsx
  - id: openwiki-source-64b9d874ee66892c6e820e69
    resource: repo://src/components/home/world/zones.ts
  - id: openwiki-source-7b334d78ef746e2428cddfd0
    resource: repo://src/components/news/HomeNews.tsx
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-6b6e580c1a038dee5598f21f
    resource: repo://src/components/site/own-pages.ts
  - id: openwiki-source-f374fdb676d18bc70e50086f
    resource: repo://src/components/site/search-result-strings.ts
  - id: openwiki-source-66bf87151b29d7c77f7b681f
    resource: repo://src/components/site/search.ts
  - id: openwiki-source-2527b990816180ac80987e20
    resource: repo://src/components/site/site.css
  - id: openwiki-source-a39e63ca093a9c5f4cd8cd39
    resource: repo://src/lib/achievements/world.ts
  - id: openwiki-source-4546b5f9c31ca4295866e12f
    resource: repo://src/lib/browser-storage/keys.ts
  - id: openwiki-source-f60a3980c95a7ee2cca57d17
    resource: repo://src/lib/news/news.ts
  - id: openwiki-source-74617dd61aed35536e30e4de
    resource: repo://src/lib/search/read-index.ts
  - id: openwiki-source-8c168032ac363c3936a309f8
    resource: repo://src/lib/site-copy/notice.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-bf8e9f6d6570c9b0df47bfe1
    resource: repo://src/lib/site/counts.ts
  - id: openwiki-source-e917033cef40494d844249a6
    resource: repo://src/lib/site/live.ts
  - id: openwiki-source-755be5e180b5a1d98afeee35
    resource: repo://src/lib/theme/mode-script.ts
  - id: openwiki-source-1ad069df7a453770f4cdef35
    resource: repo://tests/e2e/inicio.spec.ts
  - id: openwiki-source-19cc7586a735dfddff60c63a
    resource: repo://tests/unit/hidden-has-css.test.ts
  - id: openwiki-source-3e3179409ea49f06dbda4ea5
    resource: repo://tests/unit/home-hero.test.tsx
  - id: openwiki-source-c5fecf663ba0b41d5e883593
    resource: repo://tests/unit/home-notice.test.ts
  - id: openwiki-source-7e849917dbb1911c0d611883
    resource: repo://tests/unit/home-scene-art.test.ts
  - id: openwiki-source-f5bb52b30eff93118a46d132
    resource: repo://tests/unit/home-sections.test.tsx
  - id: openwiki-source-08af922f839b8aad64c664d3
    resource: repo://tests/unit/home-world.test.ts
  - id: openwiki-source-a2796d58a6f59336ef40d234
    resource: repo://tests/unit/site-live.test.ts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Home page

`src/app/(frontend)/[[...inicio]]/page.tsx` renders the home page (DESIGN.md, Layout: Home). It is a server component; its client code is the hero's quest search, the notice's close button when Torre has a notice up, and `HomeIsland`, the one island that brings the sections to life. It is an optional catch-all route only so the build, which has no database, renders nothing (`noStaticIndex` in `src/app/(frontend)/index-route.ts`), and `onlyIndex` answers 404 for any longer address. The first visit generates the page and Next and Railway's CDN keep it (ISR, `revalidate = 86400`, a day); regenerating it only reads the data cache, and what shortens its life is Torre's live state, read again every minute (see [Request pipeline](../architecture/request-pipeline.md)). Its `metadata` sets the canonical URL to `/`; the title and description come from the layout, which takes them from «Ajustes del sitio».

The page loads, in parallel: the checklists the lineup shows (`loadHomeLineup`), the zones and «Muy leídas ahora» quests (`loadHomeWorld`), the «Portada e índices» texts (`loadIndexTexts().home`), «Ajustes del sitio» (name, description, Torre's channels and notice), «Navegación» and Torre's live state. Two environment switches shape it: `plannerOpen` (members mode on) and the community places switched on (`communityPlaces`, `src/components/site/own-pages.ts`). Each section gets its texts from «Portada e índices», falling back to `indexTextDefaults.home` (see [Site settings, index texts and navigation](../cms/site-copy.md)); this adds no JavaScript. It also renders the site's `WebSite` JSON-LD with a `SearchAction` that points search engines at `/buscar?q=` (`websiteJsonLd`, see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).

## Sections

In order:

| Section | Component | What it shows |
|---|---|---|
| Live strip | `LiveStrip` | Only while Torre is live: the first thing under the header, a thin band from edge to edge that is one link to his Twitch channel. Torre's face (`TORRE_AVATAR`, 40px, decorative) with a `--color-live` ring, «Torre está en directo» after a `--color-live` dot, the stream title on one line with an ellipsis, and a `--color-twitch` pill with the Twitch icon and «Ver directo» in white (`--color-twitch-hi` on hover). The band is `--color-bg` tinted with Twitch violet at 22 percent on the left, fading out by 70 percent. Under 40rem it is one line: a 32px face, the headline and «Ver», without the title or the icon. It slides down on load and the dot sends out a ring every 1.8s, both only without reduced motion. Nothing when he is not live |
| Hero | `Hero`, `Deal` | The name and what it is (one word per line on purpose, so its height does not change when the font arrives; `data-layout-lint-ignore`), a lead sentence, Torre's notice when there is one, Torre asking which quest you are doing as the search field's label, the search, «Muy leídas ahora» and, after the text in the HTML, the deal of cards (below) |
| Checklists | `Lineup` | The checklists as a cast: a tablist of six fixed characters (`lineup/cast.ts`), each with a place behind it and the sheet of its published checklist (a road, its steps or its souls, from `src/lib/checklists/lineup.ts`), and a link to `/checklists`. Nothing when none of the cast's checklists is published |
| Latest news | `HomeNews` | «Lo último en la web»: the three latest news items from `src/lib/news/news.json`, each from a different place (`latestNews`), drawn with the same list as `/novedades` (`NewsList`, its images lazy), and a link to all of them. Its styles (`news-list.css`, `news-home.css`) come in through `home.css`. Nothing when there are no news (see [News page](../pages/news-page.md)) |
| Tools | `Tools` | A stage with vertical tabs, one per tool open here (`openTools`): the planner, the games, the notice board, «Encima del juego», the soul trades and the import, each with its scene, landscape, NPC and a call to action. The games always show; the board and the trades only when their routes are on; the rest only while the planner is open, so the section is never empty. The overlay tab plays a sample window (`overlay-ui.ts`) and the games tab a «guess the monster» pixel reveal (`guess-ui.ts`) |
| Premium | `Perks` | «Juega con Premium»: a free versus Premium comparison slider, the feature list and buttons to try the themes, with other copy for members who already have Premium (`when-basic`, `when-premium`). Only while the planner is open. A theme tried without Premium is not saved and goes back when the visitor leaves |
| Every guide on the world map | `World` | The guides over the game's world map: a tablist of twelve hand-picked zones (`world/zones.ts`, each with its camera view in `views.ts`), a card per zone with up to three guides and a link to its place in `/metalogros`, a link to the Dofus guides only while that menu section is live, and a link to every guide. Nothing without zones (`src/lib/achievements/world.ts` builds them from the metalogros view) |
| One guide per quest | `GuideTour` | Four numbered points beside a miniature drawing of a real guide, with the same numbers on each part; it draws its own static coordinates chip. On the desktop the point crossing the screen frames its part (`tour-ui.ts`), and hovering, focusing or clicking a point overrides it |
| Sign up | `SignUp` | «Crea tu personaje»: a radiogroup of class faces with sign-up and sign-in links; the picked face goes into the preview (`signup-ui.ts`). Only while the planner is open, and hidden by CSS for a signed-in member (`when-out`) |
| The author | `Author` | Torre's portrait, his sentence, the Discord invitation, whether he is live and three of his channels. The home page footer therefore does not repeat him |

`DealRest` wraps every section after the hero and, when there are cards, adds a sticky button back to the cards.

### The deal of cards

`Deal` (`src/components/home/deal/Deal.tsx`, `deal.css`) is the hero's stage: Torrente-Arcano, the site's hipermago, in the Templo Celeste, dealing one card per thing the home holds, numbered I to VIII. Each card is a link to its section; the cards are the lineup when a cast checklist is published, then the open tools, then the world when there are zones. The overlay and import cards draw a small window instead of a game object. The temple is the page's `fetchPriority="high"` image, with its own phone source, and the mage is lazy; a `<link rel="expect" href="#escenario" blocking="render">` keeps the first paint from showing the page without its stage.

The dealing is CSS only: where scroll-driven animations exist and motion is allowed, the cards fly out as the page scrolls, and from 64rem the fan opens on load and the stage stays sticky. Without JavaScript, without scroll timelines or with reduced motion the cards are already dealt. The only script is the mage's breathing: after 3 seconds `HomeIsland` swaps the image for its animated one, unless motion is reduced.

## Torre's notice

When «Ajustes del sitio» has an active notice (its «Aviso» tab, see [Site settings, index texts and navigation](../cms/site-copy.md)), the hero shows it as a speech bubble from Torre above his search question, outside the search form. The page computes `visibleNotice(settings.notice, new Date())` (`src/lib/site-copy/notice.ts`) when it is generated: nothing when the notice is off, has no text, has not started or has ended; otherwise its text, its link (only a site path or a full web address, labelled «Ver más» when Torre gave no label) and an `id` hashed from the text and link, so a new text is a new notice that reappears for visitors who closed the old one.

`NoticeBubble` in `src/components/home/Hero.tsx` renders an `aside` labelled for screen readers, the text, the link (`SiteOrWebLink`, which opens another site in a new tab) and `NoticeClose`. The close button (`src/components/home/NoticeClose.tsx`) is a minimal client island that gets the storage key as a prop (`NOTICE_CLOSED_KEY` in `src/lib/browser-storage/keys.ts`), never importing `notice.ts` or the icons, to keep the home page inside its script budget. Clicking it stores the notice's `id` in `localStorage` under `ta-web:notice-closed` and sets `data-notice-closed` on `<html>`. On later visits the `<head>` theme script (`src/lib/theme/mode-script.ts`) sets that attribute from storage before paint, and a `<style>` rendered with the bubble (`noticeClosedStyle(id)`) hides `.ask-news` for that id, so a closed notice never flashes. Because the stored page can outlive the notice's end, the button also hides the bubble on mount once «Hasta» has passed. The bubble's styles are in `base.css`.

## Data

- **Lineup.** `loadHomeLineup` (`src/app/(frontend)/site-data.ts`) is a `cachedList` read of the sheets of the cast's published checklists.
- **World and «Muy leídas ahora».** `loadHomeWorld` composes the metalogros view and the search index into the zones and their guides, and into the four «Muy leídas ahora» quests: picked by hand from Umami readings (`src/components/home/well-read.ts`), titled from the search index and dropped when unpublished. They show in the hero only on a screen at least 64rem wide and 51rem tall.
- **Live state.** `LiveStrip` and `Author` link Torre's Twitch and other channels from «Ajustes del sitio», each opening in a new tab with the screen reader note. Whether he is live comes from Torre's own Cloudflare Worker, which asks Twitch and answers `{"live":false,"channel":…}` with a 120-second cache (`TWITCH_LIVE_URL` in `src/lib/site/live.ts`). `fetchLiveState` asks it with a 2-second timeout and never throws: a network error, a non-2xx answer, broken JSON or a timeout count as not live, and only `live: true` counts as live, with the stream title when the worker sends a non-empty one. `loadLiveState` caches the answer with `unstable_cache` for 60 seconds, so a stream that starts shows within about three minutes. The `TWITCH_LIVE_URL` variable changes the worker's address and `off` never asks, which the E2E and Lighthouse servers set (see [Environment configuration](../architecture/configuration.md)). The page passes that cached read straight to `LiveStrip` and `Author`; the stored page never reads the request. The same cached read also answers `GET /api/directo` (`src/app/(frontend)/api/directo/route.ts`, through `liveResponse`, with `Cache-Control: public` for the same 60 seconds), which the footer's Torre card asks from the browser on every other page, so the home page and the footer never disagree and the worker still gets at most one request a minute (see [Site header, footer and search](site-shell-and-search.md#footer)).
- **Counts.** The home page no longer shows counts. `countSiteGuides` (`src/lib/site/counts.ts`) still counts, as a visitor, published quest guides and achievement pages that are published and in state `published`, the same ones the metalogros index links, and `loadSiteCounts` keeps that read cached under the `guide-pages` tag.

## Hero search

The hero's form is server-rendered by `Hero`: `role="search"`, its label and help text, and `action="/buscar"`. Without JavaScript, submitting goes to this site's results page (see [Site header, footer and search](site-shell-and-search.md)). The field is drawn as the top card of a deck lying on the table, with two decorative card backs under it (`.ask__pile`) that straighten while the results are open.

`HeroSearch` (`src/components/home/HeroSearch.tsx`) is the client island: the field (placeholder "Misión, logro o Dofus") of a WAI-ARIA combobox with a listbox whose results float under it, so opening it, typing or loading never moves the page. The results panel (`.cbx`) drops in and out like a menu (DESIGN.md, Motion). Below 64rem the open panel covers half the page, so a flat veil (`.ask__field::before`, fixed, without pointer events) covers the page under the field while the panel is open. «Buscar» is the filled primary button.

- **Lazy loading.** The result rows (`HeroResults.tsx`) and the search engine (`src/components/site/search.ts`) arrive with `import()` the first time the field gets focus, never on page load. The search index (guides, achievement pages, metalogros, and the Dofus guides, checklists and pages of `content`) is fetched then too. The engine and the index are shared with the header's search dialog: one request per page between the two (see [Site header, footer and search](site-shell-and-search.md)).
- **Matching.** One letter asks for another; from two letters `heroResults` (in `search.ts`) ranks everything that opens: the quests, the published achievement pages, the metalogros, the Dofus guides, the checklists and the pages. Since the home has no menu at hand, the pages group also holds the menu sections not marked «Próximamente» (`sectionPages`) and the site's own pages that no collection stores (`ownPages`, `src/components/site/own-pages.ts`): the Almanax, the two games, Premium, Novedades and, only when accounts are open to everyone, the planner, the board and the trades. Matches go in `<mark>`, as text, never as `innerHTML`. A page in «En preparación» has no page here and is not found. The status line counts each group ("1 misión · 1 logro"); with nothing found it says «No encontramos nada con «…». Prueba con otra palabra.»
- **Groups.** The listbox is named "Resultados". With one group the options are listed directly; with more than one, `HeroOptions` (`HeroResults.tsx`) wraps each in a `role="group"` labelled by its title (Misiones, Logros, Metalogros, Guías de Dofus, Checklists, Páginas), the ARIA APG grouped-options pattern. Option ids run on across groups, so the arrow keys walk every option in the order shown. Groups go from best match to worst, quests first on a tie.
- **Keyboard.** The arrows move the active option; Enter opens it, and Enter with nothing chosen opens the first result. Enter while a new list is still loading opens the first result for what was typed, not one from the old list. A typed query waits 90 ms before it is ranked; an arrow pressed in that window ranks it at once (`arrowItems`) and moves into the new list, so the keystroke is never lost. Esc closes, a second Esc clears, and a click outside closes. With Ctrl, Cmd or the middle button a result opens in a new tab.
- **Errors.** If the index fails to load, the panel says so and the next focus retries.
- **Mobile.** The field rises under the header and the panel fits in what is visible above the keyboard. Under 40rem the floating Ko-fi button sits where «Buscar» is, so it waits: an `IntersectionObserver` sets `data-past` on `.ask__field` once the field's bottom edge is above the Ko-fi's room, and `site.css` hides `.kofi-fab` until then and moves it away while the list is open (it hides `.kofi-dock` while the field says `aria-expanded="true"`, rather than watching the list's `hidden`, because Safari would recompute the whole page each time a row is hidden); without JavaScript only the footer's Ko-fi remains there.

`hero-search-strings.ts` (the field and option ids) is small on purpose and rides with the island; the result strings stay in the lazy chunk.

## Sections island

The sections are server-rendered and readable whole without JavaScript; their tablists stay hidden then and every panel shows (`pieces.css`). `HomeIsland` (`src/components/home/HomeIsland.tsx`) is the only island for them: an `IntersectionObserver` with a 600px margin watches each `[data-home]` section and, when one comes near, runs that section's `start` over the server HTML and marks it `data-started`. The lineup's script (`lineup/lineup-ui.ts`: the tabs, a swipe that picks the centered character on phones, the sheet drawn when seen) is imported with the island, because the lineup peeks out under the hero; the others (`tools-ui.ts`, `perks-ui.ts`, `world-ui.ts`, `tour-ui.ts`, `signup-ui.ts`) arrive together with the first `import('./sections-ui')`, so none of them weighs on the page load. They are plain DOM scripts sharing `tabs-ui.ts` (ARIA tabs, `isStill` for reduced motion) and `scene-ui.ts` (waking lazy art, the mage's breath, depth and tilt). The tools stage tours its tabs by itself while visible, with a pause, and stays still with reduced motion; a `#t-<key>` link opens its tab. The world flies its camera between zones with pins and touch swipes and loads the map images lazily.

## Art and styles

The new scenes are AVIF files under `public/img/inicio/`, listed with their sizes in `src/components/home/scene-art.ts` (the mage and the temple, the card art, the «Muy leídas ahora» art) and drawn by `SceneImg`, a decorative `<img>` that can wait with `data-src` until a section's script wakes it. `scripts/build-home-hero.ts`, `build-home-mage.ts` and `build-home-scenes.ts` generate them. `src/components/home/art.ts` keeps the earlier art from `scripts/build-home-images.ts`: the home still uses Torre's two images from it, and the rest serves the `/sistema` catalog.

`page.tsx` imports one stylesheet, `src/components/home/home.css`, which imports in order `base.css` (the page, the live strip, the hero, the notice and the search), `deal/deal.css`, `pieces.css` (shared parts) and each section's own file.

## Budget

The home page sits close to its 155 KB JavaScript budget (see [Performance budgets](../testing/performance-budgets.md)), so it keeps work out of the initial load:

- The search rows and engine load on first focus, as above.
- The section scripts load with the first section that comes near, in one chunk.
- The deal of cards is CSS; only the mage's breath needs a script.
- `GuideTour` draws its own static coordinates chip instead of importing `CoordinatesChip`, which would bring `game.css` in as a render-blocking stylesheet.

Lighthouse CI measures `/`.

## Tests

- `tests/unit/home-hero.test.tsx`: the hero (the `h1` and the name one word per line, the question as the field's label, the combobox, the card backs), the deal (the text before the stage, the render-blocking `expect` link, one card per thing on the page, every tool card's target, closed accounts, nothing to deal, the back button, the phone rows, the temple's priority, the mage's breath under 5 seconds), «Muy leídas ahora», the live strip, `HeroOptions` with one group and several, the lazy import, Torre's texts and Torre's notice.
- `tests/unit/home-notice.test.ts`: when the notice shows (active, inside its dates, with text), the «Ver más» default and rejected links, a new text giving a new id, the hiding rule, and the panel's link and end-date validation.
- `tests/unit/home-sections.test.tsx`: «Lo último en la web» (three items without a repeated place, the link to `/novedades`, every image lazy), the world, the guide tour, sign up, the lineup, the tools, Premium, the author and the texts Torre edits.
- `tests/unit/home-world.test.ts` checks the zones' order and names, an unpublished zone left out, a camera view for every zone, and «Muy leídas ahora» (order and titles, no zone name, four different quests); `tests/unit/home-scene-art.test.ts` checks that each scene file matches its declared size.
- `tests/unit/site-live.test.ts`: the worker's answer (not live, live with or without a title, a non-boolean `live`), the read (non-2xx, broken JSON, a network error, a timeout, no URL with `off`), and the worker URL.
- `tests/integration/site-counts.test.ts`: the counts as a visitor.
- `tests/e2e/inicio.spec.ts` (helpers in `tests/e2e/fixtures/portada.ts`): the hero and «Muy leídas ahora»; the cards going to their sections; «Buscar»; the index requested on focus, not on load; one letter versus two; no layout shift when the panel opens; arrows and Enter, including during ranking and the 90 ms wait; Esc and outside clicks; the load error and retry; the header search; achievements in their own group; Dofus guides, checklists and pages found; Torre still with reduced motion; the field, panel, veil and help text on mobile, without horizontal overflow, and only the phone temple downloaded; the lineup, the tools (only the games without accounts), the world map, the guide tour and Torre; every image loading; no section overflowing; everything readable without JavaScript; the half-loaded HTML already in place; the top bar over the sky, by day or night; and axe (WCAG 2.2 AA) in every search state and on the whole page in both modes.
