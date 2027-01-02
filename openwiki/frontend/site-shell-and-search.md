---
type: feature
title: Site header, footer and search
description: The header and footer every public page renders, what they link (the app's own pages and the legacy Squarespace site), the header's section scenes (Herramientas, Almanax), phone menu and account scene, the footer's hand of cards and live card, the header client island with its search dialog, the shared search engine for quests, achievements, metalogros and menu entries, and the /api/search/guides index that both searches load on first use.
tags: [frontend, layout, navigation, search, islands, performance, scenes]
sources:
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-f70711b23a212cba1d388553
    resource: repo://scripts/build-page-scenes.ts
  - id: openwiki-source-803782f80e96170da42df0a4
    resource: repo://src/app/(frontend)/buscar/page.tsx
  - id: openwiki-source-57f8bec0258d7f32b9cf331b
    resource: repo://src/app/(frontend)/ErrorView.tsx
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-280e1af53644023b19557c17
    resource: repo://src/app/(frontend)/not-found.tsx
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-6f2b6c6972cd935c18eb34ec
    resource: repo://src/components/games/GamesPage.tsx
  - id: openwiki-source-6a1ab48c9a917538efadee26
    resource: repo://src/components/home/base.css
  - id: openwiki-source-b8f6ecf766a964b87aa7b131
    resource: repo://src/components/news/seen-script.ts
  - id: openwiki-source-7b84bed9921ce13073986ad4
    resource: repo://src/components/progress-sync/prepareSignOut.tsx
  - id: openwiki-source-83bbc7ff25a94dd2414a8ca9
    resource: repo://src/components/site/account-links.ts
  - id: openwiki-source-96716c5008fb39497c77690a
    resource: repo://src/components/site/account-menu-strings.ts
  - id: openwiki-source-f52037858244a4ab914cef69
    resource: repo://src/components/site/account-strings.ts
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-738b01d429ce8e1ea56b00df
    resource: repo://src/components/site/AccountMenu.tsx
  - id: openwiki-source-07f81967fe216b5934ba29f8
    resource: repo://src/components/site/AccountSlot.tsx
  - id: openwiki-source-1962ae01331aa43d73ac0ce3
    resource: repo://src/components/site/CharacterPicker.tsx
  - id: openwiki-source-edbfee0f40059a478c25ab03
    resource: repo://src/components/site/footer-live.ts
  - id: openwiki-source-caaf345cd13c00f9a2532e10
    resource: repo://src/components/site/hand/cards.ts
  - id: openwiki-source-0b82696d32a27e55f0b809a0
    resource: repo://src/components/site/hand/hand-script.ts
  - id: openwiki-source-919a909a3675036d13ea3e9a
    resource: repo://src/components/site/hand/Hand.tsx
  - id: openwiki-source-46dd74b36a0234facf9d5720
    resource: repo://src/components/site/HeaderIsland.tsx
  - id: openwiki-source-b084bc90de64a1173cc18163
    resource: repo://src/components/site/IndexPills.tsx
  - id: openwiki-source-3e36cac6a97a79b10253cdb1
    resource: repo://src/components/site/Kofi.tsx
  - id: openwiki-source-c14e2eaf43bf9b58d0d2bc3e
    resource: repo://src/components/site/menu-sections.ts
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-ed6f2837045a2d9739d3eb8d
    resource: repo://src/components/site/NewTab.tsx
  - id: openwiki-source-6b6e580c1a038dee5598f21f
    resource: repo://src/components/site/own-pages.ts
  - id: openwiki-source-40132f51a6dc2ccf702e0a3e
    resource: repo://src/components/site/ResumeCard.tsx
  - id: openwiki-source-7d6829844efd89d5af9cd7ce
    resource: repo://src/components/site/scenes/account.css
  - id: openwiki-source-3df5174bdabf55f7c9d56144
    resource: repo://src/components/site/scenes/AlmanaxDays.tsx
  - id: openwiki-source-445afc119faf222f31bf1861
    resource: repo://src/components/site/scenes/AlmanaxSlot.tsx
  - id: openwiki-source-a6c0632ee78318fda2b289a2
    resource: repo://src/components/site/scenes/load.ts
  - id: openwiki-source-98d8505c9dd00bf383d6af4f
    resource: repo://src/components/site/scenes/News.tsx
  - id: openwiki-source-9b9a05d07654112ee6b231f9
    resource: repo://src/components/site/scenes/Scene.tsx
  - id: openwiki-source-78e23d928a9d3aabf4c3efc3
    resource: repo://src/components/site/scenes/SceneBody.tsx
  - id: openwiki-source-0631876278deed9a290620b9
    resource: repo://src/components/site/scenes/scenes-ui.ts
  - id: openwiki-source-47f5a6dea5cc1783d9da5d4b
    resource: repo://src/components/site/scenes/scenes.css
  - id: openwiki-source-de5201a33246d52868eff7d9
    resource: repo://src/components/site/scenes/sheet.css
  - id: openwiki-source-6997260167650fe7de064bc9
    resource: repo://src/components/site/scenes/Sheet.tsx
  - id: openwiki-source-247f639590d3c7120b93783a
    resource: repo://src/components/site/scenes/Strip.tsx
  - id: openwiki-source-e952915f4bac344af2529a33
    resource: repo://src/components/site/search-page.ts
  - id: openwiki-source-35e0edba1c840a0b44fa75b7
    resource: repo://src/components/site/search-query.ts
  - id: openwiki-source-f374fdb676d18bc70e50086f
    resource: repo://src/components/site/search-result-strings.ts
  - id: openwiki-source-66bf87151b29d7c77f7b681f
    resource: repo://src/components/site/search.ts
  - id: openwiki-source-8bb896989ab4f53cc3266c46
    resource: repo://src/components/site/SearchForm.tsx
  - id: openwiki-source-075d5a9814c6470de1894aac
    resource: repo://src/components/site/SearchList.tsx
  - id: openwiki-source-44f4951c750c542dfe5f6fb6
    resource: repo://src/components/site/SearchPage.tsx
  - id: openwiki-source-b9e6221dc4ec2b9c8447b5d4
    resource: repo://src/components/site/side/side.css
  - id: openwiki-source-bdb3de23dc2c1e967a7b0706
    resource: repo://src/components/site/side/SideScene.tsx
  - id: openwiki-source-2527b990816180ac80987e20
    resource: repo://src/components/site/site.css
  - id: openwiki-source-4bd6fa799b0febbb9c8f133d
    resource: repo://src/components/site/SiteFooter.tsx
  - id: openwiki-source-f25b5fdf49e0879a6c35a45e
    resource: repo://src/components/site/SiteHeader.tsx
  - id: openwiki-source-f20acaf1f371f6f428f98758
    resource: repo://src/components/site/strings.ts
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-50fa60fe55129a88aa8de8a2
    resource: repo://src/components/site/use-notices.tsx
  - id: openwiki-source-def7d1eb211fec2407ad644c
    resource: repo://src/endpoints/search-index.ts
  - id: openwiki-source-2dcb4ef15a24888e2bf6e8b3
    resource: repo://src/instrumentation.ts
  - id: openwiki-source-765af2a447d91c2278b95582
    resource: repo://src/lib/checklists/list.ts
  - id: openwiki-source-c72e801621a7966af1951ce2
    resource: repo://src/lib/checklists/progress/character-list.ts
  - id: openwiki-source-423248a3a9612f01d4a80a72
    resource: repo://src/lib/dofus-guides/nav.ts
  - id: openwiki-source-e6036bd3951b645f5c24a4c3
    resource: repo://src/lib/members/flags.ts
  - id: openwiki-source-4681e029674bd3ce07fd51bd
    resource: repo://src/lib/progress-sync/account-traces.ts
  - id: openwiki-source-289975f309a2b4fcdac3cfe3
    resource: repo://src/lib/progress-sync/signout.ts
  - id: openwiki-source-1bc2292bfe1ad05c1926dfc9
    resource: repo://src/lib/resume/record.ts
  - id: openwiki-source-5b1eb6bf9683fe15e163ade6
    resource: repo://src/lib/search/cached-index.ts
  - id: openwiki-source-6f1014e367f65576c0cc5a42
    resource: repo://src/lib/search/guide-index.ts
  - id: openwiki-source-74617dd61aed35536e30e4de
    resource: repo://src/lib/search/read-index.ts
  - id: openwiki-source-cb3dbcfdf661be407e9f170b
    resource: repo://src/lib/site-copy/defaults.ts
  - id: openwiki-source-01f990e0303471b855257171
    resource: repo://src/lib/site/data-cache.ts
  - id: openwiki-source-2637012080c19560cf6fc4aa
    resource: repo://src/lib/site/edge-cache.ts
  - id: openwiki-source-e8fe0911f29b967231536931
    resource: repo://src/lib/site/error-cache.ts
  - id: openwiki-source-62dc5b50379820e3ad89ab28
    resource: repo://src/lib/site/external.ts
  - id: openwiki-source-fb8279296835a1a58ec3f427
    resource: repo://src/lib/site/legacy.ts
  - id: openwiki-source-3c45f2c1d9f1867911bfdd04
    resource: repo://src/lib/site/me.ts
  - id: openwiki-source-6aa047c38321e106df3a1b31
    resource: repo://src/lib/site/session-hint.ts
  - id: openwiki-source-f03c1a7afbbc8b1ed1ad719c
    resource: repo://src/lib/site/shared-read.ts
  - id: openwiki-source-eed451b6642cfc850b6252bb
    resource: repo://src/lib/theme/mode-shell.ts
  - id: openwiki-source-13697ff46e81b49dcb27ba68
    resource: repo://src/styles/globals.css
  - id: openwiki-source-427eacf7850519fc2b6f8403
    resource: repo://tests/e2e/cabecera.spec.ts
  - id: openwiki-source-3bd66ce842612aa5530166a6
    resource: repo://tests/e2e/checklists-index.spec.ts
  - id: openwiki-source-8bcbc659355faf213b5d4f98
    resource: repo://tests/e2e/kofi.spec.ts
  - id: openwiki-source-cf5b98e1bd3f88dc420e4679
    resource: repo://tests/e2e/pie-directo.spec.ts
  - id: openwiki-source-e57aa8deceed5152aa47af8a
    resource: repo://tests/integration/achievement-page-queries.test.ts
  - id: openwiki-source-1c14916aa5d794dc90f1b2c7
    resource: repo://tests/integration/guide-search-index.test.ts
  - id: openwiki-source-9178b049d09c8cfe168c4db4
    resource: repo://tests/integration/site-search-content.test.ts
  - id: openwiki-source-ab3110e2e8728dd1793c06a1
    resource: repo://tests/unit/account-button-characters.test.tsx
  - id: openwiki-source-d7fc5bb3aea27bbbbf82cf35
    resource: repo://tests/unit/external-links.test.tsx
  - id: openwiki-source-1858bf80cc470a797126e487
    resource: repo://tests/unit/footer-live.test.tsx
  - id: openwiki-source-21de0bd4829e588aea5b4ac9
    resource: repo://tests/unit/me.test.ts
  - id: openwiki-source-a647d56d0524407fbeb77bd2
    resource: repo://tests/unit/search-index-endpoint.test.ts
  - id: openwiki-source-3a7ddecf759a660746d6b2b7
    resource: repo://tests/unit/search-page.test.tsx
  - id: openwiki-source-bcfda738f2b44be0563b6b07
    resource: repo://tests/unit/site-search.test.ts
  - id: openwiki-source-252aed3da80ab24fac288bb7
    resource: repo://tests/unit/site-shell.test.tsx
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Site header, footer and search

The frontend layout (`src/app/(frontend)/layout.tsx`) wraps every public page in `SiteHeader` and `SiteFooter` from `src/components/site/` (DESIGN.md, Layout: Header and Footer; `docs/agents/design/shell.md`). Both are server-rendered; one client island, `HeaderIsland`, adds the search and the phone menu, and the header's section scenes get their behaviour from a module that loads the first time someone reaches the bar. The layout reads no request data, so stored ISR pages can share it: the header is rendered with the default theme and mode (`initialTheme`, `initialMode`), and the pre-paint script switches them to the visitor's (see [Theme and mode](theme-and-mode.md)). The layout loads, in parallel, the Dofus list (`loadDofusNav`), the checklists (`loadChecklistNav`), the standalone pages (`loadPageNav`, under the `pages` tag, passed to the header after the site's own pages, `ownPages`; see [Search](#search)), «Ajustes del sitio» (`loadSiteSettings`, under the `site-copy` tag) and «Navegación» (`loadNavigation`, under the `site-copy` and `dofus-guides` tags; see [Site settings, index texts and navigation](../cms/site-copy.md)). It passes the navigation's `sections` to the header and the footer, its `featured` eggs to the header, and to both the community places (`communityPlaces(process.env)`) and whether the planner is linked (`plannerOpen(process.env)`, true only when member accounts are open to everyone). After the footer it renders the ambience particles (`Ambience`, see [Styles, tokens and site shell](styles-and-shell.md)). When `ADS_ENABLED` allows ads and «Publicidad» has live networks (`liveNetworks(await loadAdsSettings())`), the `<head>` also gets the ads loader script (`adsScript`), told whether member accounts are on so it can ask `/api/me` whether the visitor is premium when the session hint cookie says a session may exist (see [Advertising](../operations/advertising.md)); otherwise no ad code is rendered. Its `metadataBase` is `SITE_URL` (`src/lib/site/origin.ts`). It puts the `arriba` anchor (`TOP_ANCHOR`) on `<body>` for "Volver arriba".

## What they link

`src/components/site/nav.ts` holds everything the header and footer link:

- Eight sections by default: Misiones, Dofus, Checklists, Herramientas, Juegos, Almanax, Clases and Mazmorras. Herramientas keeps the key `comunidad`, saved when it only gathered the notice board and the soul trades. Juegos links to `/juegos` (`GAMES_PATH`) with a DofusDB token as its icon (`public/img/juegos/ficha.webp`) and its own accent, `--color-sec-juegos` (see [Games and ladder](../members/games-and-ladder.md)); Almanax links to `/almanax` (`ALMANAX_PATH`) with the Dolmanax egg (see [Almanax](../pages/almanax.md)). What Torre edits about them (order, short and full name, the phrase under the name, shown or hidden, «Próximamente») comes from the «Navegación» global, resolved into a `Section[]` by `resolveNavigation`; what stays in code is each section's address and icon (`SECTION_CODE`), merged in by `navSection`. `SECTIONS` is the built-in result, used when no navigation is passed (tests, the `/sistema` catalog). Misiones links to the app's own `/metalogros`. Herramientas is the only section without a page of its own (`href` is optional in `Section`): it gathers the planner, the games, the community places (`communityPlaces` in `own-pages.ts`: the notice board and the soul trades, each only while its flag is on and member accounts are open to everyone, never in the beta), the overlay and the progress import, and its scene's link goes to Torre's Discord. `openSections` gives the sections that open somewhere: with a page and without «Próximamente». Quests and achievements already live in the app, so no quest or achievement link goes to the old site.
- **Próximamente.** Clases and Mazmorras have no pages yet, so their sections start with «Próximamente» ticked (`soon`). A «Próximamente» section stays out of the header nav and the phone sheet (`menuSections`), the footer and every search, since it only adds noise while it has no page. When Torre unticks it, the section comes back to the header as a plain link to its address (Clases to Torre's `clases-1` page, Mazmorras to the Crocantería page), since only Misiones, Dofus, Checklists, Herramientas and Almanax open a scene (`hasPanel`). A section unticked from «Sale en la web» disappears everywhere.
- **Dofus.** The Dofus section links to the app's own index, `/guias-dofus` (`DOFUS_INDEX_PATH`). The list of Dofus is not in `nav.ts`: it comes from the `dofus-guides` collection. The layout loads it with `loadDofusNav` (`src/app/(frontend)/site-data.ts`, cached under the `dofus-guides` tag) and passes it to `SiteHeader` as `dofus`, a list of `DofusNavItem` (name, the egg at 128 px when the Dofus item has an image, and `href` only when the guide's state is `published`). A Dofus Torre adds or publishes in the panel appears without a code change. The Planificador card of Herramientas shows the three eggs of the guides Torre features in «Navegación»; `nav.ts` keeps `DOFUS_FEATURED`, the built-in Turquesa, Esmeralda and Ocre eggs from `public/img/game/dofus/`, as the fallback. No text counts the Dofus, because Torre adds them over time. See [Dofus guides index and menu](../dofus-guides/dofus-guides-index.md).
- **Checklists.** The Checklists section links to the app's own index, `/checklists` (`CHECKLISTS_INDEX_PATH`). The list of checklists is not in `nav.ts` either: `loadChecklists` (`site-data.ts`) is one `cachedList` read of the `checklists` collection (see [Cache revalidation](../architecture/cache-revalidation.md)), under the `checklists` tag, shared by the index, the menu, the footer, the search and the home page, and `loadChecklistNav` turns it into `ChecklistNavItem`s (`checklistNavItems`, `src/lib/checklists/list.ts`): name, slug, egg, sentence, and an `href` to its page when published, or to its Squarespace page when in preparation and it has one (`legacy`). See [Checklists index](../checklists/checklists-index.md).
- Pages the app does not have yet link to Torre's current Squarespace site, through `legacyHref(slug)` (`src/lib/site/legacy.ts`, origin `https://www.torrentearcano.com`), with the same slug except where his page is named differently. `CLASSES` and `DUNGEONS` are the built-in class and dungeon links of that kind (Feca and Yopuka carry `-1` in their legacy slugs), and `classLinks(docs)` and `dungeonLinks(docs)` still put the published `class-pages` and `dungeon-pages` on top of them, but since the scenes redesign the layout no longer loads those pages and nothing in the header or footer lists classes or dungeons. See [Class and dungeon pages](../pages/class-and-dungeon-pages.md).
- **Legal links.** `legalLinks(pages)` takes the legal pages (`LEGAL_PAGES`, by slug) from the `pages` collection: a published page links to `/<slug>`, one «En preparación» to its Squarespace page, and one missing from the collection to Squarespace with the same slug, as before. «Términos de uso» (`TERMS_SLUG`, `terminos`) goes right after the legal notice, and only while its page has a link: it never existed on Squarespace, so it has no legacy fallback. `signUpLegalLinks` gives the sign-up form the terms and privacy links the same way. `LEGAL_LINKS` is the same list without reading the collection, for the `/sistema` catalog. See [Standalone pages](../pages/standalone-pages.md).
- **Socials.** `socialLinks(socials)` builds Torre's links (Twitch, Kick, YouTube, Discord) from «Ajustes del sitio», falling back to the built-in ones (`SOCIALS`, `KOFI_URL`) when no settings are passed. `MORE_PAGES` holds Premium and «Novedades» (`NEWS_PATH`, see [News page](../pages/news-page.md)), linked from the footer; the phone menu links only Premium from that list, since «Novedades» has its own strip there.
- The game art is drawn at its file size or smaller: Dofus item icons (128 px), the Silvestre Dofus of the Checklists section, class heads from the Dofus 3 client export (64 px) and the Crunchidor.

## Header

`SiteHeader` (`src/components/site/SiteHeader.tsx`) renders, in a flex row, the skip link, the Sello lockup, the nav, and the actions: the search pill (`.spill`, with its Ctrl K hint), the news speaker (`NewsButton`, see [News in the header](#news-in-the-header)), «Apariencia» (`ThemePicker`, a gear that opens the mode switch and the theme swatches, see [Theme and mode](theme-and-mode.md)), the account slot and the phone menu button (`.burger`, `data-open-sheet`), which carries the same news dot as the speaker. The nav lists `menuSections(sections)`: the sections without «Próximamente», minus Juegos while Herramientas shows, since Juegos is then one of its cards (`menu-sections.ts`); if Torre hides Herramientas, Juegos comes back to the bar as a plain link. A section that opens a scene (`hasPanel`: Misiones, Dofus, Checklists, Herramientas and Almanax) is a `button.np[data-opens]` followed by its server-rendered `Scene`, hidden; any other is a plain `a.np` link to its page. After the row come `.site-hdr__mark`, `ScenePlaces` (one background layer per scene, the news scene's included, plus the account's when accounts are on, whose art is not requested until the scene opens), the `.site-veil` that darkens the page under an open scene, the phone menu (`Sheet`) and `HeaderIsland`, which receives the menu's search index.

The header is a flat bar, sticky at the top, `--color-bar` from edge to edge with a `--color-line` rule under it, opaque from the top of the page, without corners or shadow; its content sits in the page frame (`--frame-pad`). Each `.site-nav__item` carries `data-section`, and a page marks its own section on its `<main>` with `pageSection` (`src/components/site/nav.ts`): quest guides, achievement pages and the metalogros index say `misiones`, Dofus guides, the `/guias-dofus` index and the planner say `dofus`, checklists and the `/checklists` index say `checklists`, the notice board and the soul trades say `comunidad`, and the games pages say `juegos`; `body:has(main[data-section=…])` paints that section's button and mark in its color (`scenes.css`, with Juegos taking the Herramientas color). The nav shows from 75rem, and the burger hides from there (`site.css`). The search pill is an icon button until 87.5rem (1400px), where it shows its label, and from 90rem (1440px) it adds the «Ctrl K» hint, which a touch screen (`pointer: coarse`) never shows. With a member signed in, «Apariencia» is hidden (`.site-hdr__act:has(.acct) .tp`, `scenes/account.css`): the mode switch moves into the account scene and the theme lives in the Perfil tab of `/cuenta`. The Ko-fi button left the header: the floating one and the footer's button remain.

### Scenes

Each scene (`scenes/Scene.tsx`) opens under the bar: on the left the section's full name, its phrase from «Navegación» and its link (`SceneGo`), on the right its body (`SceneBody`, shared with the phone menu):

- **Misiones**: the zones of the home page's world map, each linking to `/metalogros#<anchor>`.
- **Dofus**: every Dofus of the `dofus` list in the collection's order, as `Card`s; one without a published guide is an `off` card (`egg-soon`, `aria-disabled`, greyed out) with «en preparación» for screen readers, and one whose item has no image gets an empty `egg-none` placeholder.
- **Checklists**: the home page's lineup cast (`LINEUP`), each checklist with its NPC, only those that have a link; one in preparation that links to Squarespace says so to screen readers. With no cast, only the scene's link to `/checklists` remains.
- **Herramientas**: the tool cards (`toolCards` in `hand/cards.ts`, shared with the footer): the Planificador with the featured eggs, only with `planner`; Juegos while it is open in «Navegación»; the notice board and the soul trades only when they are among the community places and Herramientas is not «Próximamente»; the overlay (`/#t-overlay`) and the progress import (`/#t-import`), only with `planner`, each with a small window (`CardWindow`). Each card carries its tag (free, account or Premium). Its scene link, «Entrar al Discord», opens Torre's Discord in a new tab.
- **Almanax**: `AlmanaxSlot`, which waits for the slot to come into view (`IntersectionObserver`) and then imports `AlmanaxDays`: today's offering with its bonus, type and time left, and the next four days, by the game day in Paris (`use-days`), with loading, failed and retry states.

The scenes' behaviour is its own chunk, `scenes/scenes-ui.ts`, loaded through `onDemand` (`scenes/load.ts`) the first time the pointer or focus reaches the header (`pointerover` or `focusin`), or on a click, the burger or the account button, so it weighs nothing on page load. A click opens a scene; with one open, hovering another section switches to it after 90 ms. Opening the news scene marks the latest news as seen (`seeLatestNews`). Focus leaving, a click outside or a link click closes it, Esc closes it and returns focus to its button, and the arrow keys move between sections. A scene enters and leaves with `@starting-style` (`scenes.css`), without transition under reduced motion. `ScenePreview` renders one scene open and static for the `/sistema` catalog.

### News in the header

`NewsButton` (`scenes/News.tsx`) is a megaphone icon button (`button.np.np--icon[data-opens="novedades"]`) that opens its own panel, `#menu-novedades`, exactly like a section's scene: on the left «Novedades», «Lo último que añadimos a la web.» and «Ver todas las novedades» (`NEWS_PATH`); on the right the latest four news items, one per place (`latestNews(newsDays(), 4)` from `src/lib/news/news.ts`), each a card with its art, title and date label. It renders even when Torre hides every section, and the news page itself is covered in [News page](../pages/news-page.md).

Whether there is something new is the browser's call, because the pages are the same for everyone (ISR). Right after the button an inline ES5 script (`newsNoticeScript` in `src/components/news/seen-script.ts`, outside the JavaScript budget) compares the newest news day with the last one seen, stored under `ta-web:novedades-vistas`: on a first visit it records that the reader is up to date, and when something was published since, it sets `data-news` on `<html>`, which lights the `.news-dot` on the speaker and on the burger and adds «(hay algo nuevo)» to the button's accessible name. Opening the scene or the phone strip calls `seeLatestNews` (`src/lib/news/seen.ts`) from the scenes module, and visiting `/novedades` clears it too.

### Phone menu

`Sheet` (`scenes/Sheet.tsx`) is a full-screen `dialog.sheet#site-sheet` that slides down with `@starting-style` (`scenes/sheet.css`). It has one strip per section of `menuSections`, each with its landscape and an NPC or object (`scenes/places.ts`): a strip with a scene folds open to show the same `SceneBody` and `SceneGo`, one at a time; any other strip is a link to its page. After the sections comes the «Novedades» strip (`NewsStrip`), the kwak over the guides' place, folding open to the same latest news and the link to all of them. Every strip is the shared `Strip` component (`scenes/Strip.tsx`). Below come the sign-up and sign-in links, only when accounts are open to everyone (`signUp`) and hidden once `html[data-member]` says a member is signed in, then `MORE_PAGES` without «Novedades» (so Premium), Torre's Discord and Ko-fi, and his socials.

The floating Ko-fi (`KofiFloat`, rendered by the layout right before the footer) is a zero-height `.kofi-dock`, sticky to the bottom of the viewport and padded by `--frame-pad`, so the button (`KofiFab`, the footer's Ko-fi title; the cup alone under 40rem) rides at the bottom right of every page and stops over the footer when it arrives, on the home page too. The dock is a `container-type: scroll-state` container: once it is no longer stuck at the bottom it fades out (`@container not scroll-state(stuck: bottom)`). Browsers without those queries leave it parked over the footer. It is pure CSS, with no JavaScript. Its bottom margin adds `--ads-bottom`, the height of a fixed ad at the bottom of the screen that the ads script writes on `<html>`, so the button rises above that ad instead of being covered (see [Advertising](../operations/advertising.md)). It hides while the home search results are open, and on the tool pages at every width (a checklist or the souls list, `main.ck`; the planner, `main.plan`; the compact guide, `main.quest--compact`) and on `/entrar` and its account forms (`main.mb-auth`), where it covered fields, ticks and controls (UX-10); there only the footer's Ko-fi button remains.

### Account slot

The layout passes `membersMode(process.env)` (`src/lib/members/flags.ts`) to `SiteHeader` as `accounts`: `off` unless `MEMBERS_ENABLED` is `1`, `beta` when `MEMBERS_BETA` is `1` or `MEMBERS_BETA_EMAILS` holds anything, `on` otherwise. With `off` the header renders nothing and never asks for the session. Otherwise it renders `AccountSlot` (`src/components/site/AccountSlot.tsx`) between «Apariencia» and the phone menu. The slot sits in the JavaScript every page loads, so it is minimal on purpose: no `next/dynamic`, no `next/link` and no Better Auth client. On mount it asks who is looking through `getMe` (`src/lib/site/me.ts`, the browser's single source of the session since SA-41): one `/api/me` request per page load (`no-store`, same origin), kept on `window.__taMe` (`SHARED_ME_KEY`) so the ads script, which may start it in the `<head>`, and the slot share it. `getMe` only asks when a cookie says a session may exist (`MAY_HAVE_SESSION` in `src/lib/site/session-hint.ts`: the `ta-member=1` hint the server sets at sign-in, the `ta-premium=1` Premium hint, or, during the transition, `ta-last-method` unless `ta-member=0` overrides it) or on `/cuenta`; otherwise it answers `null` without a request. A failed request is not kept, so the next caller retries, and when the server says for certain that there is no session (`ended`) and no hint cookie appeared meanwhile, it writes `ta-member=0` for a day. Only when the answer says `signedIn: true` does the slot load `AccountButton` in its own chunk and pass it the member, so a visitor who never signed in never downloads it. Before that answer, `on` renders a plain «Entrar» link to `/entrar` (the same for everyone, since the pages are ISR), and `beta` renders nothing, so visitors and search engines see no way in. Every answer, signed in or not, is also handed to the theme picker (`applyPremium` in `picker-ui.ts`, loaded with `import()`), which leaves the theme the plan allows (see [Theme and mode](theme-and-mode.md)); a failed request changes nothing. `/cuenta` calls `accountChanged` (also in `me.ts`) when the account picture or the character changes: it forgets the stored answer and dispatches `ta:cuenta`, and the slot, subscribed with `subscribe`, asks `getMe` again to redraw the button.

`AccountButton` (`src/components/site/AccountButton.tsx`) draws the member's avatar (`Avatar`: the picture `/api/me` gives, the uploaded one, the character's class head or the provider's image; without one, the simple emblem) with a chevron, named «Tu cuenta: <name>», as a `button[data-opens="cuenta"]`. It imports nothing from `src/lib/members`: the `Member` type, `isMember` (the shape check), `isPremium` and `mainCharacter` live in `account-member.ts` and only know the shape of the answer. Without an uploaded picture the avatar is the active character's class head. With Premium the header avatar carries a ring, and a dot (`acct-dot`) marks it when Torre changed a saved guide after the last visit (the saved list arrives with `OFFLINE_CHANGED_EVENT`), when the notice board has unread replies (`useUnread`) or when a soul trade waits (`useDue`); the button's accessible name adds each reason. The open menu is its own chunk (`AccountMenu.tsx`, through `onDemand`), since almost no visit opens it: it starts loading when the pointer enters or the button gets focus, and a click loads the scenes module and the menu together and lets `scenes-ui` toggle it like any scene; if they cannot load, a toast says «No pudimos abrir tu menú…». The button prepares the shared toast region on mount, so every signed-in island can use it.

The menu is the account's scene (`.panel.acct-menu`, a `role="dialog"` named after the member), mirrored: who the member is and the rows sit under the active character's figure, and the button mounts a fresh one each time it opens, so it always starts on the menu. It holds the name and, with a single character, the active or main character with its server («Kiwi · Draconiros»), or «Aún sin personaje»; with two or more characters, the «Personaje activo» row (`ActiveCharacterRow` in `src/components/site/CharacterPicker.tsx`) with «Cambiar», and `CharacterFaces`, up to five faces to switch in one tap, or four and a «+N» that opens the list. The name and the character line wrap to two lines before they are cut, with the whole text in their `title`, as do the character names in the picker (UX-13). In the middle: for Premium, the «Seguir donde ibas» card (`ResumeCard`), read from `ta-web:resume` for the active character each time the menu opens and linking to that page at `#paso-N` (see [Characters](../members/characters.md)); without a character, a «Crea tu personaje» link to `/cuenta/bienvenida`; then the member's places, each with its art: «Tablero» (to `/tablero`, or `/tablero?ver=mios` with «Te respondieron» when there are unread replies; see [Notice board](../members/notice-board.md)) and «Intercambio de almas» (to `/intercambios`, or `/intercambios?ver=mios` with «Te toca» when an offer waits for the member's answer or «Algo nuevo» otherwise; see [Soul trades](../members/soul-trades.md)), each only when the answer carries the board or the trades; «Planificador» (`/planificador`) and «Guías guardadas» (`/guardadas`, with «Hay cambios» when a saved guide changed), each with a lock and «Premium» without Premium while still opening its page. At the bottom, the rows: «Resumen y ajustes» (`/cuenta`), the plan row linking to `/cuenta/suscripcion` that says «Cuenta Premium», or «Cuenta gratis» with «Ver Premium» (named «Cuenta gratis. Ver Premium» for screen readers), the «Modo» row (`ModeRow`) with the current mode's name and the header's egg switch (`ModeToggle`), following `data-mode` on `<html>` through a `MutationObserver`, and «Cerrar sesión». The open menu's strings live in `account-menu-strings.ts` and `character-strings.ts`, which load with the menu, while `account-strings.ts` travels on every page.

Pressing «Cambiar» slides `CharacterPicker` into the middle of the same scene instead of the places (since 2026-12-22, so the menu is the same size with two characters or a hundred): a back button, a radio group (arrow keys, Home and End) that asks the button to switch whose progress this browser shows through `switchCharacter` and shows a short notice, a lock and tooltip on a read-only character, and a link to `/cuenta/personaje`. With many characters it adds a name-or-server search field and, with no query, keeps the active and the most recent ones (from `ta-web:recent-characters`) under «Recientes» and folds the rest by server, one fold open at a time (`characterGroups`, `serverGroups`); Esc first clears the query, then goes back to the menu. A checklist that asks to switch characters dispatches `PICK_CHARACTER_EVENT`, and the button handles it, since it owns the sync. Every link in the menu is a plain `<a>`, a full navigation on purpose: `/cuenta` carries no ads, and a client-side `next/link` navigation would keep the current page's ad scripts running.

Because the button lives in the layout and exists only with a session, it also brings the member layers to the ISR pages through three hooks: `useAccountStart` (`use-account-start.ts`) loads and starts the progress sync and, for Premium (or when this device still holds offline copies), the offline guides, then the Premium islands (`premium-start.ts`) and the live channel, and for Premium the team progress; `usePageSlots` (`use-page-slots.tsx`) fills the page's notes, save, overlay and board slots on each route; and `useNotices` (`use-notices.tsx`) loads the «te respondió» notice of the board and the trade notice on any page except their own and «Resumen» (`/cuenta`), which already shows what is pending (see [Quest guide page](guide-page.md#member-layers)). Signing out goes through `prepareSignOut`: `beforeSignOut` sends the planners and the browser's progress and clears it, asking with a dialog when there is unimported progress; if the progress could not be sent it stays signed in and says so; otherwise `forgetAccountTraces` removes the resume record, the checklist settings, the Almanax offerings list, the overlay's and the board's keys, the pending verification email and this device's offline copies. If that code cannot load, it only forgets the traces and signs out anyway. The button then posts to `/api/auth/sign-out` and reloads the page. See [Accounts and sign-in](../members/accounts-and-auth.md) and [Progress sync](../members/progress-sync.md).

## Footer

`SiteFooter` takes the year, the legal links, the site settings, the sections of «Navegación», the community places and whether the planner is linked. Its texts (bio, live, Discord and Ko-fi titles, disclaimer), the name in the © line and the social links come from «Ajustes del sitio». Each link appears once. From the top:

- **The hand of cards** (`hand/Hand.tsx`): under a zaap sky with two crossfading landscapes and the title «¿A dónde vas ahora?», one `<a data-land>` card per place of the site. The cards (`handCards`) are the open sections in Torre's order, except Juegos and Herramientas, followed by the same tool cards as the Herramientas scene (`toolCards`), so they follow «Navegación» and what is switched on in this environment; with no cards the hand renders nothing. An inline ES5 script (`hand-script.ts`) deals the cards as they scroll into view, pulses the portal, and crossfades a card's landscape into the sky on hover or focus, without motion under reduced motion; the landscapes are not requested until a card is pointed at. From a container width of 66rem the cards fan out (`hand.css`).
- **Torre**: his face, bio and live card (below) and his channels (Twitch, Kick, YouTube). On the home page the footer hides this block (`body:has(main.home) .ft-torre` in `src/components/home/base.css`), since the author section right above already shows him.
- Premium and «Novedades» (`MORE_PAGES`), and the Discord and Ko-fi buttons (`--color-discord`, `--color-kofi`).
- **The legal band**: the lockup, the legal links, «Volver arriba», the © line, the disclaimer and the game data credit (`gameDataCredit` in `src/components/site/strings.ts`, kept apart from the header strings so the header does not download it): «Datos e iconos del juego, a través de dofusdude.», with dofusdude linking its GitHub (`SiteOrWebLink`, so it opens in a new tab).

The footer has no Explorar column any more: the hand of cards took its place, and the header nav and the phone menu are the Almanax's links in the shell.

### Torre's live card

The pages are stored for a day, so the server always draws Torre's card as «Ajustes del sitio» says: where he streams, without a link (`liveCardHtml` in `src/components/site/footer-live.ts`, which escapes the panel's texts). The card sits in a `div.ft-live` through `dangerouslySetInnerHTML`, so React never compares or touches what is inside while hydrating, and the live title, «Míralo en Twitch.», the Twitch address and the new-tab note travel in its `data-live-*` attributes. Right after it comes an inline script (`footerLiveScript`, ES5 like the mode script) that finds the card as its previous sibling. When the footer comes within 600px of the screen (an `IntersectionObserver`), it asks `GET /api/directo` once; that route answers the same one-minute cached live state the home page reads (see [Home page](home-page.md)). Only `live: true` counts: the script then replaces the card (a `card live-card`) with `live-card--on`, a lit dot and a link to his Twitch that covers the card and opens in a new tab with its hidden note, reading «Torre está en directo» over the stream title in «», or «Míralo en Twitch.» without one; the link is described by that line (`aria-describedby`). An error or no stream leaves the card as it was, and a browser without `IntersectionObserver` or `fetch` never asks. It is an inline script, not an island, because the guide pages and `/metalogros` sit a few bytes under the script budget (155 KB, `lighthouserc.cjs`) and an island or an `import()` from the header pushed them over (see [Performance budgets](../testing/performance-budgets.md)).

Torre's face in the footer gets its shadow from a radial gradient behind the image (`.ft-torre::before`), not from a CSS `filter`. With a `filter` on the image or an ancestor, Chrome counts the image as a larger box than it draws, and on a short page such as `/checklists` the lazy footer face became the phone LCP element. `tests/e2e/checklists-index.spec.ts` checks it is not.

## The header island

`HeaderIsland` (`"use client"`) listens with delegation and adds:

- **Scenes on demand.** The first `pointerover` or `focusin` on the header loads `scenes-ui.ts` (see [Scenes](#scenes)); the island itself no longer opens or closes panels.
- **Mode on error pages.** The layout's mode script is marked `data-mode-script`; on mount the island runs `runModeScript` (`src/lib/theme/mode-shell.ts`) in a layout effect, which runs that script again when it never ran (no `data-js` on `<html>`), so an error page takes the visitor's mode before its first paint.
- **Phone menu.** The burger opens the `Sheet` dialog; its strips fold through the scenes module, and any link in the sheet closes it.
- **Search dialog.** A `dialog.dlg.sdlg#buscar`, sharing the base dialog styles (see [Design system components](design-system-components.md)), with an icon button «Cerrar la búsqueda». Ctrl K, Cmd K or `/` opens it, except while typing in a field or when another dialog is open; opening it closes any open scene and the phone menu. Closing returns focus to whatever opened it. Before the first query the list shows «Lo más leído» and «Ir a» shortcuts.
- **Apariencia.** A click on `.tp-btn` loads `picker-ui.ts` with `import()` on first use to toggle the menu; Down or Up on the button opens it on the checked theme or the last one. On mount, if the picker's `data-current` differs from `<html data-theme>`, it loads the module to sync the button. The header does not listen to scroll: the bar is opaque from the start.

## Search

The dialog finds what the menu links (`searchIndex(dofus, checklists, pages, sections)` in `nav.ts`: the sections of «Navegación» that have a page (`openSections`, so neither a «Próximamente» section nor Herramientas, whose places come with the site's own pages; the Almanax is one of these sections), the Dofus of the list that have a link, the checklists that have a link and the standalone pages that open here; never a «Próximamente» section, Herramientas, the classes and dungeons, a Dofus in preparation, or a page that only links to Squarespace), every published quest guide, every published achievement page in the Publicada state and every metalogro that opens on `/metalogros`. The layout passes the header the site's own pages before Torre's (`ownPages(process.env)` in `src/components/site/own-pages.ts`): the two games, Premium and Novedades, plus the planner, the board and the trades only when accounts are open to everyone (`membersMode` `on`, never in the beta) and their flag is on, because the search is public. The search on the home page and `/buscar` uses the same engine and index without the menu groups, and takes the Dofus guides, checklists and pages from the index's `content` rows, since it has no menu props; there the pages also hold the visible sections not marked «Próximamente» (`sectionPages`) and the same own pages (see [Home page](home-page.md#hero-search)).

### The index

`GET /api/search/guides` (`src/endpoints/search-index.ts`) returns a `SearchIndex` of compact tuples to keep the JSON small. The types and the URL live in `src/lib/search/guide-index.ts`, which the browser engine also imports; the server read lives in `src/lib/search/read-index.ts`.

| Key | Row | Source |
|---|---|---|
| `guides` | `[title, slug, achievement, level]` | Published quest guides, sorted by title with a Spanish collator |
| `achievements` | `[name, slug, metalogro, quests]` | Achievement pages the metalogros index links (published and in state `published`) |
| `metalogros` | `[name, anchor, counts]` | Metalogros the index does not dim |
| `content` | `[type, name, href, image]` | `dofus`, `checklist` and `pagina` entries (`CONTENT_TYPES`), built by `contentRows` from the same `searchIndex` the header uses, read as a visitor: the Dofus and checklists the menu links, then as pages Torre's standalone pages, the sections of «Navegación» without «Próximamente» and the site's own pages; the image is the 128 px egg |

`readSearchIndex` reads as an anonymous visitor (`overrideAccess: false`, no user, `draft: false`). The guide rows come from `quest-guides`; a published guide with unpublished changes contributes its published version. The achievement and metalogro rows come from `achievementSearchRows`, which builds the [metalogros index](../achievements/metalogros-index.md) view and drops every row it marks off, so the search shows exactly what `/metalogros` opens: an achievement «En preparación» has no page and is not searchable. `achievements`, `metalogros` and `content` are optional in the type, so an older cached response without them still works. Guide rows show the quest's name and level with Torre's correction (`corrected`). The endpoint reads with `req.payload`, not `req`, so the index never takes the requester's permissions.

- **Cache.** `cachedSearchIndex` (`src/lib/search/cached-index.ts`) caches the read with `unstable_cache` for the one-day data cache lifetime (`DATA_CACHE_REVALIDATE`), wrapped in `keyedRead` and `sharedRead('site-search-index', …)` so concurrent misses share one read (see [Cache revalidation](../architecture/cache-revalidation.md#reading-once-under-load)), and not through `cachedList`, which opens its own Payload, while here the caller passes it, keyed `['site-search-index', 'own-pages']`, under the `guide-pages`, `achievement-pages`, `dofus-guides`, `checklists` and `pages` collection tags, which now mark only the lists, and the `site-copy` tag, for the section names: publishing, unpublishing, deleting or changing a field the lists read (a title, slug, level or state) in those collections expires it, so the change appears on the next request, while an edit to a page's own content leaves it cached (see [Cache revalidation](../architecture/cache-revalidation.md)). The endpoint and `/buscar` share it, always reading with `payload` and never with the requester's permissions. The response carries `Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=300`: publishing only purges the CDN's HTML and Railway does not say whether that reaches JSON, so the browser and the CDN keep it five minutes and something published is found within ten at most.
- **Compression.** The endpoint returns plain `Response.json` and Next compresses it, adding `Vary: Accept-Encoding`. Up to Next 16.4.5 route handler headers were stored as arrays and Next skipped compressing them, so the endpoint gzipped its own JSON; since 16.4.6 Next does it and a `Content-Encoding` set by the handler would be dropped (see [Request pipeline](../architecture/request-pipeline.md)).

### `/buscar`: results without JavaScript

The home search form posts to `/buscar` (`src/app/(frontend)/buscar/page.tsx`), so a reader whose island has not loaded still gets results. The page is `force-dynamic`, because every `?q=` is a different request and the layout, which no longer reads the request, would otherwise be rendered at build time without a database. `next.config.ts` adds `Cache-Control: public, max-age=0, s-maxage=300` to `/buscar` (`searchPageHeaders` and `SEARCH_PAGE_CACHE_CONTROL` in `src/lib/site/edge-cache.ts`), so the CDN keeps each query five minutes, and publishing purges it like any HTML. A failing render would carry the same header, so `neverCacheErrors` (`src/lib/site/error-cache.ts`, started from `instrumentation.ts`) swaps it for `no-store` on any server error. It is a server component that ships no JavaScript of its own:

- `searchPageQuery` takes the first `q`, trims it and caps it at 100 characters (`MAX_QUERY_LENGTH`).
- With no text it asks what to search; with one letter it asks for another (`queryKind`, the same rule as the islands). Only when there is something to search does it read the index, through the same `cachedSearchIndex` as the endpoint (`needsIndex`).
- `searchPageView` ranks with the home search's `heroResults` over `siteEntries`, so the groups, their order and the status line are the home search's. The page reads the navigation (`loadNavigation`) in parallel with the index, for the index pills.
- `SearchPage` sets the search in the Dofus temple of the home page (`/img/inicio/templo-*.avif` as a full-width background): Torre's cutout asks the question over `SearchForm` (`src/components/site/SearchForm.tsx`, the form that posts to `/buscar`, also used by the 404 page) with the text, and below, on a paper, the status in a `role="status"` line and the results with the header dialog's rows (`SearchList`), matches marked. With no results, no text or one letter, the status line invites to the indexes and `IndexPills` (`src/components/site/IndexPills.tsx`) lists them: `searchIndex([], [], [], sections)`, the «Navegación» sections that have a page, each a pill with its icon (lazy, because Next sends the 404's markup with every page) or a door. Without any index to offer, the line ends without that invitation.
- `SearchList` derives its group heading ids from `useId`, because `/buscar` and the 404 show the page's list and the header dialog's at once. `SearchForm`'s field id is `buscar-pagina`, not `buscar-q`, which belongs to the header dialog's field on every page. The page is `noindex, follow`: each `?q=` would be a page of its own with no content. `buscar` is a reserved slug.

### The 404 and error pages

Both are "side" pages (`main.side`, `src/components/site/side/side.css`, DESIGN.md and `docs/agents/design/shell.md`, Side scene), like `/sin-conexion` and the group invitation: the text on the page background and, beside it, a game place cut diagonally, on top on a phone. `SideScene` (`src/components/site/side/SideScene.tsx`) draws the place (`cave`, `zaap` or `island`) with an optional character and speech line; the maps and figures come from the stylesheet, not the markup, downloaded from DofusDB into `public/img/paginas` by `scripts/build-page-scenes.ts`.

- **404** (`src/app/(frontend)/not-found.tsx`): the title, the lead, `SearchForm`, the same `IndexPills` as `/buscar` and a button home, beside a lost traveler in a cave who says «Las coordenadas que me dieron no eran correctas.». Next puts this content in the data of every page in case it ends in a 404, so it stays short and without islands.
- **Error** (`ErrorView.tsx`): a retry button and, when known, a link to saved guides or home (none offline), beside a broken messenger in a machine room saying «Bzzt… ¡Cruiiic!». It writes the side-scene markup by hand instead of importing `SideScene`, because Next loads the error boundary's code on every page (see [Request pipeline](../architecture/request-pipeline.md)).

### Links to other sites

Every link to another site (Discord, Twitch, YouTube, Ko-fi, Kick) opens in a new tab with `rel="noopener"` and a visually hidden «(se abre en otra pestaña)» at the end of its text: the header, the footer, the home page's live strip and author section, and links Torre writes in rich text or in a Dofus guide. `isExternalHref` (`src/lib/site/external.ts`) decides it: an `http` or `https` URL whose host is not Torre's domain or one of its subdomains, so this site's paths, its anchors, his Squarespace site and `mailto:` or `tel:` links stay in the same tab. `NEW_TAB`, `NewTabNote` and `SiteOrWebLink` (`src/components/site/NewTab.tsx`) apply it; `SiteOrWebLink` is for a link whose destination is not known in advance. The embedded YouTube player is not a link and stays out of the rule.

### The engine

`src/components/site/search.ts` has no React or DOM:

- `siteEntries` turns the index into search entries: quests, achievements, metalogros and, from `content`, Dofus guides, checklists and pages (`contentEntries`, with the egg as image). A quest links to `/<slug>` with "Nivel N · achievement" as its second line; an achievement links to its page `/<slug>` with "metalogro · N misiones"; a metalogro links to its panel, `/metalogros#<anchor>`, with its counts. A malformed index or row throws.
- `fold` and `words` compare without accents or case ("ebano" finds "Dofus Ébano").
- Ranking requires every word. A name that starts with the query ranks first (ignoring leading `¡` or `¿`), then one where every word starts a word, then one that only contains them; ties go to the shorter name, then alphabetical. Each of quests, achievements and metalogros is ranked separately: up to `MANY_QUESTS` (50) matches all show; with more, the best `SHOWN_WHEN_MANY` (20) show.
- `searchSite` returns groups for the dialog: «Misiones», «Logros», «Metalogros» and the menu groups. Groups go from the best match to the worst; on a tie, quests come first, then achievements, metalogros and the menu in menu order. With fewer than two letters or digits (`queryKind` in `search-query.ts`) it does not search and asks for another letter. `heroResults` does the same for the home page without the menu sections but with the Dofus guides, checklists and pages of `content` (`HERO_FOUND`), plus a flat list of the options in display order for the keyboard.
- The status line counts each found group ("12 misiones · 1 logro · 2 metalogros") and adds the menu and page matches ("· 2 resultados más"). A group with more than 50 matches reads "más de 50 logros", and the found part then ends with ": sigue escribiendo". With no quest, achievement or metalogro it says "N resultados" when the menu or the pages match, or "No encontramos nada con «…». Prueba con otra palabra." when nothing does.
- `highlight` splits a name into parts with every occurrence of every word marked; the components render them as text and `<mark>`, never `innerHTML`.
- `loadEntries` fetches the index once per page: if the home page already asked for it, the dialog reuses the same promise, and the other way round. A failure is forgotten so the next use asks again.

### Keeping it out of the initial JavaScript

Neither search adds to a page's initial JavaScript or RSC payload. The first time the dialog opens (or the home search field gets focus), never on page load, the island loads the engine and its results (`SearchList.tsx`) with `import()` and fetches the index. Strings are split the same way: `search-strings.ts` holds what the islands show before the engine arrives, `search-result-strings.ts` the lazy part, so neither chunk pulls in `strings.ts`. `search-query.ts`, the two-letter check, is small on purpose and rides with the islands.

The guide page sits close to its script budget, now 155 KB (it carried 149,716 bytes of script against the old 150 KB on 2026-11-07, per AGENTS.md). Turbopack ships a whole module with the island when both the island and the lazy chunk import it, so search and result code must stay out of the island, and no module except the small ones above may be imported from both sides. See [Performance budgets](../testing/performance-budgets.md).

## Tests

- `tests/unit/site-search.test.ts`: guide, achievement and metalogro entries and their second lines, rejecting a malformed index or row, an index without achievements still valid, folding, all words in any order, ranking and ties, the 50 and 20 limits, the one-letter hint, groups ordered by best match with quests, achievements, metalogros and the menu on ties, the home search without the menu, highlighting, one index request shared by both searches and a retry after failure, the status line with achievements and metalogros and its "más de 50" per group, and that the search arrives by `import()` and shares no string or icon modules with the island.
- `tests/unit/search-index-endpoint.test.ts`: the index as plain JSON, not compressed by hand, and public cacheable headers that never keep it older than ten minutes.
- `tests/unit/me.test.ts`: `getMe` asking nothing without a session hint, asking once with it and reusing the ads script's request, always asking on `/cuenta`, not keeping a failure, writing `ta-member=0` only after a certain «no session» with no new hint, and `accountChanged` making every subscriber ask once more.
- `tests/unit/account-button-characters.test.tsx`: «Personaje activo» with one, two, four and five characters, the menu showing only the active one and «Cambiar» opening the list in the same panel, switching (and ignoring the current one), the checklist's request, a switch in another tab, Esc going back then closing, the search and «Recientes» from five, and the lock on a read-only active character.
- `tests/unit/search-page.test.tsx`: `/buscar`'s query (the first `q`, trimmed and capped), the empty and one-letter states, the home search's groups and order, the no-results line, the form that posts back with the text and the marked results, the index pills offered when there is nothing to show and no invitation without indexes.
- `tests/unit/external-links.test.tsx`: every link to another site in the header, the footer and the home sections opens in a new tab with its note, and `isExternalHref`.
- `tests/integration/achievement-page-queries.test.ts` (`readSearchIndex`): published achievements with their metalogro and quest count, and the metalogros that open, alongside the guides.
- `tests/integration/guide-search-index.test.ts`: published guides with achievement and level, the level Torre corrected on the quest or wrote on the guide winning; never a draft or unpublished guide; the published version of a guide with pending changes; each guide once, sorted by title.
- `tests/integration/site-search-content.test.ts`: the `content` rows: a published Dofus guide with the egg Torre corrected, no Dofus guide in preparation, checklists as the menu links them, and only the published standalone pages that open here.
- `tests/unit/site-shell.test.tsx`: the nav data (the Dofus section linking to `/guias-dofus`, Checklists to `/checklists` and Misiones to `/metalogros`, the Dofus and the checklists coming from their collections, Clases and Mazmorras marked soon, Herramientas the only section without a page, Juegos and the Almanax in the header, the phone menu and the footer, the search index with only the sections that have a page, the Dofus with a published guide and the checklists with a link), the account slot in each accounts mode and the phone menu's sign-up only with accounts open to everyone, the news speaker (the latest news with their dates and the link to all, its place lazy, a strip in the phone menu instead of a second link, present even with every section hidden), and the header markup: one closed scene per section, each scene's background not requested until it opens, `data-section` on each item and `pageSection`, nothing linking classes or dungeons, the Dofus scene with the collection's Dofus in order and the preparing eggs without a link, the Checklists scene with the lineup cast (and only the index link without one), Herramientas with each tool and its tag and the Discord, what is switched off in this environment left out, each scene's phrase without counts, the Misiones zones linking their achievements, and the phone menu as a separate dialog with the same sections, all closed, linking Premium, Novedades, the Discord and the Ko-fi once each. A `SiteFooter` block checks the hand (one card per open place with its name and phrase, no account cards with accounts off, following «Navegación», no lone title without cards, each card's landscape not requested until pointed at, every image lazy), Clases and Mazmorras left out, Premium and Novedades linked once, «Volver arriba», no repeated link or Instagram and the dofusdude credit; the site settings block, the «Navegación» block (Torre's order, names and hidden sections, a section without «Próximamente» linking its page, Juegos back in the bar when Herramientas is hidden, the three chosen eggs, the footer and search following the same navigation), «Apariencia», the search pill and the floating Ko-fi.
- `tests/unit/footer-live.test.tsx`: the server card says where Torre streams, without a link, with the script right after it; panel texts escaped; nothing asked until the footer comes near; live with a title links his Twitch with it, live without one invites to watch; one request only, even when the footer comes near again; nothing without `IntersectionObserver`.
- `tests/e2e/pie-directo.spec.ts`: `/api/directo` answers not live with the worker off, cached a minute; the card without a stream says where he streams and has no link; with a stream (the request intercepted) the card links his Twitch in a new tab with the stream title.
- `tests/e2e/kofi.spec.ts`: no Ko-fi button in the header bar at any width, without anything overflowing, while the phone menu still links Ko-fi among the socials; the floating button's text at 4.5:1 and its border at 3:1 over the page in every theme and mode; the floating button at the bottom right mid-page, opening Ko-fi in a new tab, placed before the footer and under the header, leaving at the footer without covering it (on the home page too), the cup alone on phones, covered by the open phone menu, stepping aside for the home search, waiting on a phone until the home search field is above it, visible mid-guide away from the footer, absent on a checklist at desktop and phone widths, not printed, entering without animation under reduced motion and keeping its border in forced colors; axe in both Amakna modes.
- `tests/e2e/cabecera.spec.ts`: on desktop, the scenes opening and closing (click, hover switching, Esc, outside click, keyboard), Herramientas, the news speaker and the Almanax scene, the search pill's label from 1400px and its shortcut from 1440px, the search (Ctrl K with accent-insensitive search, published guides, achievements and open metalogros found in their groups and opened from the keyboard, the index requested on open, loading and error states with retry, the public cacheable index, focus return, shortcuts blocked under another dialog), the flat opaque bar, the current section in its color and axe on the open header; at 1200px and on phones the layout and the phone menu (strips one at a time, no horizontal overflow, 44px buttons); no keyboard shortcut on a touch screen; the footer's hand of cards, the zaap and the footer without JavaScript; and "Volver arriba" with smooth scroll (instant with reduced motion) and step anchors landing below the header.
