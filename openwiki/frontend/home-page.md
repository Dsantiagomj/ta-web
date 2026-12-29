---
type: feature
title: Home page
description: The home page at / - its sections, the counts it shares with the header, Torre's Twitch live state from his worker, the hero quest search island that loads its engine and index on first focus, the static art pipeline, and how it stays inside its JavaScript and render-blocking CSS budget.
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
  - id: openwiki-source-382f77fb14b472e2e42a644e
    resource: repo://src/components/home/Areas.tsx
  - id: openwiki-source-4cfa2dcb380905ec07fd173f
    resource: repo://src/components/home/art.ts
  - id: openwiki-source-228a8245f897217ca3242367
    resource: repo://src/components/home/ChecklistsSection.tsx
  - id: openwiki-source-95f1b099d38d8d5d29e37405
    resource: repo://src/components/home/GuideTour.tsx
  - id: openwiki-source-f20b6ec2f60075e58ffb94c7
    resource: repo://src/components/home/Hero.tsx
  - id: openwiki-source-8aa1cfd34110191b3c1c376c
    resource: repo://src/components/home/HeroResults.tsx
  - id: openwiki-source-b2dcc3b69dbff1da922eb36e
    resource: repo://src/components/home/HeroSearch.tsx
  - id: openwiki-source-8d7561f0048965bae272d02d
    resource: repo://src/components/home/home.css
  - id: openwiki-source-05f312244249829da6d691e5
    resource: repo://src/components/home/LiveStrip.tsx
  - id: openwiki-source-503c183269bad145b574695c
    resource: repo://src/components/home/NoticeClose.tsx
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
  - id: openwiki-source-4546b5f9c31ca4295866e12f
    resource: repo://src/lib/browser-storage/keys.ts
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
  - id: openwiki-source-3e3179409ea49f06dbda4ea5
    resource: repo://tests/unit/home-hero.test.tsx
  - id: openwiki-source-c5fecf663ba0b41d5e883593
    resource: repo://tests/unit/home-notice.test.ts
  - id: openwiki-source-f5bb52b30eff93118a46d132
    resource: repo://tests/unit/home-sections.test.tsx
  - id: openwiki-source-a2796d58a6f59336ef40d234
    resource: repo://tests/unit/site-live.test.ts
generated: { by: "claude-code", at: "2026-12-29T09:00:17.992Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-29T09:00:17.992Z
---

# Home page

`src/app/(frontend)/[[...inicio]]/page.tsx` renders the home page (DESIGN.md, Layout: Home). It is a server component; its client islands are the hero's quest search and, when Torre has a notice up, the notice's close button. It is an optional catch-all route only so the build, which has no database, renders nothing (`noStaticIndex` in `src/app/(frontend)/index-route.ts`), and `onlyIndex` answers 404 for any longer address. The first visit generates the page and Next and Railway's CDN keep it (ISR, `revalidate = 86400`, a day); regenerating it only reads the data cache, and what shortens its life is Torre's live state, read again every minute (see [Request pipeline](../architecture/request-pipeline.md)). Its styles are in `src/components/home/home.css`. Its `metadata` sets the canonical URL to `/`; the title and description come from the layout, which takes them from «Ajustes del sitio». The page reads the «Portada e índices» texts, «Ajustes del sitio» and «Navegación» on the server alongside its data and passes each section its texts (`home.*`) and Torre's links (`socials`): the hero, the areas, the tour, the checklists section and the author section show what Torre wrote in the panel, falling back to `indexTextDefaults.home` and `siteSettingsDefaults` when rendered without them, and the areas get the sections of «Navegación» (see [Site settings, index texts and navigation](../cms/site-copy.md)). This adds no JavaScript. It also renders the site's `WebSite` JSON-LD with a `SearchAction` that points search engines at `/buscar?q=` (`websiteJsonLd`, see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).

## Sections

In order:

| Section | Component | What it shows |
|---|---|---|
| Live strip | `LiveStrip` | Only while Torre is live: the first thing under the header, a thin band from edge to edge that is one link to his Twitch channel (prototype A, «Franja», 2026-11-30; it replaced a card with a red border and a large headline that read like an error). Torre's face (`TORRE_AVATAR`, 40px, decorative) with a `--color-live` ring, «Torre está en directo» after a `--color-live` dot, the stream title on one line with an ellipsis, and a `--color-twitch` pill with the Twitch icon and «Ver directo» in white (`--color-twitch-hi` on hover, scaled down when pressed). The band is `--color-bg` tinted with Twitch violet at 22 percent on the left, fading out by 70 percent, with a `--color-line` bottom border. Under 40rem it is one line: a 32px face, the headline and «Ver», without the title or the icon, so the search stays on the first screen. It slides down on load and the dot sends out a ring every 1.8s, both only without reduced motion. Nothing when he is not live |
| Hero | `Hero` | The name and what it is (the name one word per line with any font, so its height does not change when the font arrives; it carries `data-layout-lint-ignore` so the layout review does not flag it as one word per line, see [Test suites](../testing/test-suites.md)), a lead sentence, Torre asking which quest you are doing over the quest search, and the Krosmoz island with the six primordial Dofus around it, the main image on phones. The island comes before the text in the HTML, the order phones show: with the text first and the island moved up with `order`, Chrome's first paint of half-loaded HTML put the text on top and shifted it 240px when the island arrived |
| What you will find | `Areas` | First a full-width missions card, four NPCs on the Astrub square with the counts of published guides and achievements; then Dofus guides and Checklists, and below them the Planificador, Juegos and, last, Comunidad (since 2026-12-25 these three replaced the greyed-out Classes and Dungeons cards). Each card with a page is one link, the text of its `h3`, with an `::after` covering the card; the sentence describes it through `aria-describedby`. Cards link where the header menu links, so the Dofus guides card goes to `/guias-dofus` (see [Dofus guides index and menu](../dofus-guides/dofus-guides-index.md)). Which section cards appear follows «Navegación», as in the menu: a section Torre hides or marks «Próximamente» there has no card, and the card order stays the design's; Classes and Dungeons (`soon` in `navigationDefaults`) come back before Comunidad once Torre unticks «Próximamente». The Planificador card (`/planificador`, the Dofus accent, a drawn route with three eggs) shows only while the planner is open (`plannerOpen`, members mode on). Juegos shows the challenge map behind the Crunchidor's silhouette. Comunidad has no page of its own: its title is plain text and under its sentence come the community places switched on in this environment (`communityPlaces`: the board and the trades, only with members mode on) and Torre's Discord in a new tab. Whatever the number of cards, the rows fill (`home.css`): from 1024px they go two by two and an odd last three share a row, a single one takes the whole row; on phones they go two by two with only the title, Comunidad on its own row with its links, and an odd last card also takes a whole row, its art in landscape |
| One guide per quest | `GuideTour` | Four points next to the real "Seis pies bajo tierra" guide in miniature, with the same numbers on each part. Where scroll-driven animations exist (`home.css`), the point crossing the middle of the screen frames its part, and so does hovering a point; with reduced motion, only the numbers |
| Checklists | `ChecklistsSection` | The first three checklists of the menu (`featuredChecklists`, the same three as the header's Dofus panel), from their collection and in its order (`loadChecklistNav`), each with its egg and its sentence, without figures. Torre picks which ones show by ordering them; the rest stay in the menu, the search and `/checklists` (decided 2026-11-30: with every checklist the row got cramped). A published checklist links to its page; one in preparation links to its old Squarespace page with a visually hidden note, or, without that link, is a `div` with `aria-disabled` and «En preparación» for screen readers. No checklists, no section. The rows are even: the list passes the number of checklists it shows as `--n`, and where the browser supports `round()` each cell computes how many fit per row from the list's container width (`--max`, two to seven), the rows needed and the columns that spread them evenly, so six checklists go three and three instead of five and one; without `round()` it is a plain `auto-fit` grid |
| The author | `Author` | Torre's portrait, his sentence, one invitation (Discord) and whether he is live. Without a live, a small note about his channels; live, a headline with the link. The home page footer therefore does not repeat him or his channels |

## Torre's notice

When «Ajustes del sitio» has an active notice (its «Aviso» tab, see [Site settings, index texts and navigation](../cms/site-copy.md)), the hero shows it as a speech bubble from Torre above his search question (prototype B, «Torre lo dice»), outside the search form. The page computes `visibleNotice(settings.notice, new Date())` (`src/lib/site-copy/notice.ts`) when it is generated: nothing when the notice is off, has no text, has not started or has ended; otherwise its text, its link (only a site path or a full web address, labelled «Ver más» when Torre gave no label) and an `id` hashed from the text and link, so a new text is a new notice that reappears for visitors who closed the old one.

`NoticeBubble` in `src/components/home/Hero.tsx` renders an `aside` labelled for screen readers, the text, the link (`SiteOrWebLink`, which opens another site in a new tab; it covers the whole bubble, with the close button above it) and `NoticeClose`. The close button (`src/components/home/NoticeClose.tsx`) is a minimal client island that imports only the storage key (`NOTICE_CLOSED_KEY` in `src/lib/browser-storage/keys.ts`, written through the shared storage helpers), never `notice.ts` or the icons, to keep the home page inside its script budget. Clicking it stores the notice's `id` in `localStorage` under `ta-web:notice-closed`, plays a 260ms shrink unless reduced motion is on, and sets `data-notice-closed` on `<html>`. On later visits the `<head>` theme script (`src/lib/theme/mode-script.ts`) sets that attribute from storage before paint, and a `<style>` rendered with the bubble (`noticeClosedStyle(id)`) hides `.ask-news` for that id, so a closed notice never flashes. Because the stored page can outlive the notice's end, the button also hides the bubble on mount once «Hasta» has passed.

The bubble (`.ask-news` in `home.css`) is tinted with the accent, has a tail toward Torre's head at the bottom left, lines up with his question on wide screens and spans the full width above Torre under 40rem. It enters 180ms after the page, scaling and rising, only without reduced motion.

## Data

- **Counts.** `loadSiteCounts()` (`src/app/(frontend)/site-data.ts`) is the same cached read the header uses, so the two never disagree; it is a `cachedList` (`src/lib/site/cached-read.ts`) under the `guide-pages` tag with the one-day data cache lifetime. `countSiteGuides` (`src/lib/site/counts.ts`) counts, as a visitor (`overrideAccess: false`), published quest guides and achievement pages that are published and in state `published`, the same ones the metalogros index links. The read is cached with the `guide-pages` tag and the guide pages' `revalidate` (`GUIDE_PAGES_REVALIDATE`, one day).
- **Checklists.** `loadChecklistNav()` (`site-data.ts`) turns the cached checklists read (`loadChecklists`) into menu items with `checklistNavItems`, the same list the header menu and footer use (see [Checklist data](../checklists/checklist-data.md)).
- **Live state.** `LiveStrip` and `Author` link Torre's Twitch and other channels from «Ajustes del sitio», each opening in a new tab with the screen reader note. Whether he is live comes from Torre's own Cloudflare Worker, which asks Twitch and answers `{"live":false,"channel":…}` with a 120-second cache (`TWITCH_LIVE_URL` in `src/lib/site/live.ts`). `fetchLiveState` asks it with a 2-second timeout and never throws: a network error, a non-2xx answer, broken JSON or a timeout count as not live, and only `live: true` counts as live, with the stream title when the worker sends a non-empty one. `loadLiveState` (`src/app/(frontend)/site-data.ts`) caches the answer with `unstable_cache` for 60 seconds, so a stream that starts shows within about three minutes. The `TWITCH_LIVE_URL` variable changes the worker's address and `off` never asks, which the E2E and Lighthouse servers set (see [Environment configuration](../architecture/configuration.md)). The page passes that cached read straight to `LiveStrip` and `Author`; there is no `?directo=1` simulation any more, because the stored page never reads the request. The same cached read also answers `GET /api/directo` (`src/app/(frontend)/api/directo/route.ts`, through `liveResponse`, with `Cache-Control: public` for the same 60 seconds), which the footer's Torre card asks from the browser on every other page, so the home page and the footer never disagree and the worker still gets at most one request a minute (see [Site header, footer and search](site-shell-and-search.md#footer)).

## Hero search

The hero's form is server-rendered by `Hero`: `role="search"`, its label and help text, and `action="/buscar"`. Without JavaScript, submitting goes to this site's results page (see [Site header, footer and search](site-shell-and-search.md)).

`HeroSearch` (`src/components/home/HeroSearch.tsx`) is the client island: the field (placeholder "Misión, logro o Dofus") of a WAI-ARIA combobox with a listbox whose results float under it, so opening it, typing or loading never moves the page. The results panel (`.cbx`) drops in and out like a menu (DESIGN.md, Motion): it fades and slides 6 px with a slight scale, entering with `@starting-style` and leaving through a `display` transition with `allow-discrete`. Below 1024px the open panel covers half the page, so a flat veil of `--color-bg` at 88 percent (`.ask__field::before`, fixed, without pointer events) covers the page under the field while the panel is open. «Buscar» is the filled primary button: `--color-btn` with `--color-btn-ink`, Lexend bold in capitals, 3rem high.

- **Lazy loading.** The result rows (`HeroResults.tsx`) and the search engine (`src/components/site/search.ts`) arrive with `import()` the first time the field gets focus, never on page load. The search index (guides, achievement pages, metalogros, and the Dofus guides, checklists and pages of `content`) is fetched then too. The engine and the index are shared with the header's search dialog: one request per page between the two (see [Site header, footer and search](site-shell-and-search.md)).
- **Matching.** One letter asks for another; from two letters `heroResults` (in `search.ts`) ranks everything that opens: the quests, the published achievement pages, the metalogros, the Dofus guides, the checklists and the pages. Since the home has no menu at hand, the pages group also holds the menu sections not marked «Próximamente» (`sectionPages`) and the site's own pages that no collection stores (`ownPages`, `src/components/site/own-pages.ts`): the Almanax, the two games, Premium, Novedades and, only when accounts are open to everyone, the planner, the board and the trades. Matches go in `<mark>`, as text, never as `innerHTML`. A page in «En preparación» has no page here and is not found. The status line counts each group ("1 misión · 1 logro"); with nothing found it says «No encontramos nada con «…». Prueba con otra palabra.»
- **Groups.** The listbox is named "Resultados". With one group the options are listed directly; with more than one, `HeroOptions` (`HeroResults.tsx`) wraps each in a `role="group"` labelled by its title (Misiones, Logros, Metalogros, Guías de Dofus, Checklists, Páginas), the ARIA APG grouped-options pattern. Option ids run on across groups, so the arrow keys walk every option in the order shown. Groups go from best match to worst, quests first on a tie.
- **Keyboard.** The arrows move the active option; Enter opens it, and Enter with nothing chosen opens the first result. Enter while a new list is still loading opens the first result for what was typed, not one from the old list. A typed query waits 90 ms before it is ranked; an arrow pressed in that window ranks it at once (`arrowItems`) and moves into the new list, so the keystroke is never lost. Esc closes, a second Esc clears, and a click outside closes. With Ctrl, Cmd or the middle button a result opens in a new tab.
- **Errors.** If the index fails to load, the panel says so and the next focus retries.
- **Mobile.** The field rises under the header and the panel fits in what is visible above the keyboard. Under 40rem the floating Ko-fi button sits where «Buscar» is, so it waits: an `IntersectionObserver` sets `data-past` on `.ask__field` once the field's bottom edge is above the Ko-fi's room (104 px from the bottom), and `site.css` hides `.kofi-fab` until then; without JavaScript only the footer's Ko-fi remains there.

`hero-search-strings.ts` (the field and option ids) is small on purpose and rides with the island; the result strings stay in the lazy chunk.

## Art

`src/components/home/art.ts` lists the home page art: static files in `public/img/inicio` (the games card's challenge map comes from `public/img/juegos`), already in AVIF and WebP at the widths the layout asks for, with `srcSet` lists per format. Icons and eggs come from `public/img/game`.

`scripts/build-home-images.ts` generates those files once from the approved prototype's art, which is not in the repo: the Krosmoz island, the Astrub square map from DofusDB cropped to remove its mark, five NPC renders from `renderer.dofusdb.fr` facing both ways, the last room of the Crocantería and its boss, the step 1 screenshot of "Seis pies bajo tierra", DofusDB item icons and Torre's avatar. A width larger than the source is an error, because the file name and its `w` descriptor would lie. Usage: `node scripts/build-home-images.ts <prototype img folder>`.

## Budget

The home page sits close to its 150 KB JavaScript budget (about 149,700 bytes of script on 2026-11-07, per AGENTS.md), so it keeps work out of the initial load:

- The search rows and engine load on first focus, as above.
- `GuideTour` draws its own static coordinates chip instead of importing `CoordinatesChip`, which would bring `game.css` in as a render-blocking stylesheet.
- `Amount`, used in the counts, takes its styles from `globals.css` rather than `ui.css`.
- The Krosmoz island is the main image on phones: it is sized `85vw` below 64rem (it is drawn at 112% with masked edges), and the six orbs load with `fetchPriority="low"` so they do not compete with it.

Lighthouse CI measures `/`; see [Performance budgets](../testing/performance-budgets.md).

## Tests

- `tests/unit/home-hero.test.tsx`: the hero (the name one word per line) and its search island markup, `HeroOptions` with one group (no titles) and several (titled groups, option ids continuing across them), and the live strip: Torre's decorative face, the «Ver directo» button with the Twitch icon, the stream title as written or no title line without one, and the Twitch channel from «Ajustes del sitio»; Torre's notice: no bubble without one, the bubble above the question and outside the form with its text, link and close button, the rule that hides a closed notice, an external link opening in a new tab, and the close island carrying only React and the storage key.
- `tests/unit/home-notice.test.ts`: when the notice shows (active, inside its dates, with text), the «Ver más» default and rejected links, a new text giving a new id, the hiding rule, and the panel's link and end-date validation.
- `tests/unit/home-sections.test.tsx`: the other sections, including each card going where the menu goes, no planner card without accounts, Comunidad linking its places and Torre's Discord in a new tab, Classes and Dungeons left out while «Próximamente» and placed before Comunidad once open, the cards following a «Navegación» with a hidden section and an opened one, and the checklists in the collection's order, only the first three, keyed by slug, without figures, with the legacy note or no link when in preparation.
- `tests/unit/site-live.test.ts`: the worker's answer (not live, live with or without a title, a non-boolean `live`), the read (non-2xx, broken JSON, a network error, a timeout, no URL with `off`), and the worker URL.
- `tests/integration/site-counts.test.ts`: the counts as a visitor.
- `tests/e2e/inicio.spec.ts`: the hero; no index request on load, only on focus; one letter versus two; no layout shift; arrows and Enter, including a key pressed while a new list arrives; «Buscar» as the filled, capitalized 3rem button; the veil under the field while the panel is open; the whole placeholder fitting at 1024px; Esc and outside clicks; a click opening a quest; the load error and retry; the status line counting the menu's «Misiones» section and Novedades among the pages; published achievements found in their own titled group, a preparing one not found, and the arrows crossing from one group to the next; the header button stepping aside; axe (WCAG 2.2 AA) in every search state; Torre not moving on focus; the field and panel on mobile; no horizontal overflow; the missions card counting the guides and their achievements; each card going where the menu goes and Comunidad to its places; the cards filling their rows at every width whichever appear; the guide tour framing; only the first three of the menu's checklists from their collection, without figures, and never a single one alone on the last row; the painted hero already in place on first paint; the author; the compact footer; every image loading; axe on the whole page in both modes; the cards two by two on mobile with Comunidad on its own row.
