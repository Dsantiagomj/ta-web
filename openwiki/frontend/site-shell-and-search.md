---
type: feature
title: Site header, footer and search
description: The header and footer every public page renders, what they link (the app's own pages and the legacy Squarespace site), the footer's live card, the header client island with its menu panels, phone sheet and search dialog, the shared search engine for quests, achievements, metalogros and menu entries, and the /api/search/guides index that both searches load on first use.
tags: [frontend, layout, navigation, search, islands, performance]
sources:
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-803782f80e96170da42df0a4
    resource: repo://src/app/(frontend)/buscar/page.tsx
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
  - id: openwiki-source-8d7561f0048965bae272d02d
    resource: repo://src/components/home/home.css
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
  - id: openwiki-source-46dd74b36a0234facf9d5720
    resource: repo://src/components/site/HeaderIsland.tsx
  - id: openwiki-source-3e36cac6a97a79b10253cdb1
    resource: repo://src/components/site/Kofi.tsx
  - id: openwiki-source-c14e2eaf43bf9b58d0d2bc3e
    resource: repo://src/components/site/menu-sections.ts
  - id: openwiki-source-2cc8eb0a6e64c06ca79b4ada
    resource: repo://src/components/site/MenuContent.tsx
  - id: openwiki-source-045fed3a1ba016ea0c5e122a
    resource: repo://src/components/site/MenuPanel.tsx
  - id: openwiki-source-1a24f5908053023f7e5f7ec1
    resource: repo://src/components/site/MenuSheet.tsx
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-ed6f2837045a2d9739d3eb8d
    resource: repo://src/components/site/NewTab.tsx
  - id: openwiki-source-6b6e580c1a038dee5598f21f
    resource: repo://src/components/site/own-pages.ts
  - id: openwiki-source-40132f51a6dc2ccf702e0a3e
    resource: repo://src/components/site/ResumeCard.tsx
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
generated: { by: "claude-code", at: "2026-12-29T09:00:17.992Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-29T09:00:17.992Z
---

# Site header, footer and search

The frontend layout (`src/app/(frontend)/layout.tsx`) wraps every public page in `SiteHeader` and `SiteFooter` from `src/components/site/` (DESIGN.md, Layout: Header and Footer). Both are server-rendered; one client island, `HeaderIsland`, adds the interactive parts. The layout reads no request data, so stored ISR pages can share it: the header is rendered with the default theme and mode (`initialTheme`, `initialMode`), and the pre-paint script switches them to the visitor's (see [Theme and mode](theme-and-mode.md)). The layout loads, in parallel, the header's counts through `loadSiteCounts()`, cached with the `guide-pages` tag (see [Home page](home-page.md#data)), the Dofus list (`loadDofusNav`), the checklists (`loadChecklistNav`), the standalone pages (`loadPageNav`, under the `pages` tag, passed to the header after the site's own pages, `ownPages`; see [Search](#search)), «Ajustes del sitio» (`loadSiteSettings`, under the `site-copy` tag), «Navegación» (`loadNavigation`, under the `site-copy` and `dofus-guides` tags; see [Site settings, index texts and navigation](../cms/site-copy.md)) and the published class and dungeon pages (`loadSectionNav`, under the `section-pages` tag; see [Class and dungeon pages](../pages/class-and-dungeon-pages.md)). The layout passes the navigation's `sections` to the header and the footer, its `featured` eggs to the header, and to both the community places (`communityPlaces(process.env)`) and whether the planner is linked (`plannerOpen(process.env)`, true only when member accounts are open to everyone), and turns the class and dungeon pages into the menu lists with `classLinks` and `dungeonLinks`; for now the header only shows how many there are. After the footer it renders the ambience particles (`Ambience`, see [Styles, tokens and site shell](styles-and-shell.md)). When `ADS_ENABLED` allows ads and «Publicidad» has live networks (`liveNetworks(await loadAdsSettings())`), the `<head>` also gets the ads loader script (`adsScript`), told whether member accounts are on so it can ask `/api/me` whether the visitor is premium when the session hint cookie says a session may exist (see [Advertising](../operations/advertising.md)); otherwise no ad code is rendered. Its `metadataBase` is `SITE_URL` (`src/lib/site/origin.ts`). It puts the `arriba` anchor (`TOP_ANCHOR`) on `<body>` for "Volver arriba".

## What they link

`src/components/site/nav.ts` holds everything the header and footer link:

- Seven sections by default: Misiones, Dofus, Checklists, Comunidad, Juegos, Clases and Mazmorras (Comunidad since 2026-12-25, added before Juegos by a migration that keeps the texts Torre changed). Juegos (since 2026-12-24) links to `/juegos` (`GAMES_PATH`) with a DofusDB token as its icon (`public/img/juegos/ficha.webp`) and its own accent, `--color-sec-juegos` (see [Games and ladder](../members/games-and-ladder.md)). What Torre edits about them (order, short and full name, the phrase under the name, shown or hidden, «Próximamente») comes from the «Navegación» global, resolved into a `Section[]` by `resolveNavigation`; what stays in code is each section's address, icon and accent color (`SECTION_CODE`), merged in by `navSection`. `SECTIONS` is the built-in result, used when no navigation is passed (tests, the `/sistema` catalog). Misiones links to the app's own `/metalogros`. Comunidad is the only section without a page of its own (`href` is optional in `Section`): it gathers the community places (`communityPlaces` in `own-pages.ts`: the notice board and the soul trades, each only while its flag is on and member accounts are open to everyone, never in the beta) and Torre's Discord. `openSections` gives the sections that open somewhere: with a page and without «Próximamente». Quests and achievements already live in the app, so no quest or achievement link goes to the old site.
- **Próximamente.** Clases and Mazmorras have no pages yet, so their sections start with «Próximamente» ticked (`soon`). A «Próximamente» section stays out of the header nav and the phone sheet (`menuSections`), the footer (since 2026-12-25) and every search, since it only adds noise while it has no page; the home page dropped its disabled cards too. When Torre unticks it, the section comes back to the header as a plain link to its address (Clases to Torre's `clases-1` page, Mazmorras to the Crocantería page), since only Misiones, Dofus, Checklists and Comunidad have a dropdown panel (`hasPanel`). A section unticked from «Sale en la web» disappears everywhere.
- **Dofus.** The Dofus section links to the app's own index, `/guias-dofus` (`DOFUS_INDEX_PATH`). The list of Dofus is not in `nav.ts`: it comes from the `dofus-guides` collection. The layout loads it with `loadDofusNav` (`src/app/(frontend)/site-data.ts`, cached under the `dofus-guides` tag) and passes it to `SiteHeader` as `dofus`, a list of `DofusNavItem` (name, the egg at 128 px when the Dofus item has an image, and `href` only when the guide's state is `published`). A Dofus Torre adds or publishes in the panel appears without a code change. The Dofus panel's «Planificador» card shows the three eggs of the guides Torre features in «Navegación»; `nav.ts` keeps `DOFUS_FEATURED`, the built-in Turquesa, Esmeralda and Ocre eggs from `public/img/game/dofus/`, as the fallback. No text counts the Dofus, because Torre adds them over time. See [Dofus guides index and menu](../dofus-guides/dofus-guides-index.md).
- **Checklists.** The Checklists section links to the app's own index, `/checklists` (`CHECKLISTS_INDEX_PATH`). The list of checklists is not in `nav.ts` either: `loadChecklists` (`site-data.ts`) is one `cachedList` read of the `checklists` collection (see [Cache revalidation](../architecture/cache-revalidation.md)), under the `checklists` tag, shared by the index, the menu, the footer, the search and the home page, and `loadChecklistNav` turns it into `ChecklistNavItem`s (`checklistNavItems`, `src/lib/checklists/list.ts`): name, slug, egg, sentence, and an `href` to its page when published, or to its Squarespace page when in preparation and it has one (`legacy`). See [Checklists index](../checklists/checklists-index.md).
- Pages the app does not have yet link to Torre's current Squarespace site, through `legacyHref(slug)` (`src/lib/site/legacy.ts`, origin `https://www.torrentearcano.com`), with the same slug except where his page is named differently. `CLASSES` and `DUNGEONS` are the built-in class and dungeon links of that kind (Feca and Yopuka carry `-1` in their legacy slugs). `classLinks(docs)` and `dungeonLinks(docs)` put the published `class-pages` and `dungeon-pages` on top through `sectionNavLinks`: a page Torre publishes links to `/<slug>`, one «En preparación» to its «Enlace en Squarespace» or else the built-in link, one taken out of the menu disappears, and new ones join, everything sorted by name. With no documents the built-in lists stay as they are. See [Class and dungeon pages](../pages/class-and-dungeon-pages.md).
- **Legal links.** `legalLinks(pages)` takes the legal pages (`LEGAL_PAGES`, by slug) from the `pages` collection: a published page links to `/<slug>`, one «En preparación» to its Squarespace page, and one missing from the collection to Squarespace with the same slug, as before. «Términos de uso» (`TERMS_SLUG`, `terminos`) goes right after the legal notice, and only while its page has a link: it never existed on Squarespace, so it has no legacy fallback. `signUpLegalLinks` gives the sign-up form the terms and privacy links the same way. `LEGAL_LINKS` is the same list without reading the collection, for the `/sistema` catalog. See [Standalone pages](../pages/standalone-pages.md).
- **Socials.** `socialLinks(socials)` builds Torre's links (Twitch, Kick, YouTube, Discord, Ko-fi) in the footer's order from «Ajustes del sitio», falling back to the built-in ones (`SOCIALS`, `KOFI_URL`) when no settings are passed.
- The game art is drawn at its file size or smaller: Dofus item icons (128 px), the Silvestre Dofus of the Checklists section, class heads from the Dofus 3 client export (64 px) and the Crunchidor.

## Header

`SiteHeader` (`src/components/site/SiteHeader.tsx`) is only the bar; the menu lives in smaller modules: `menu-sections.ts` decides what the menu shows (`menuSections`, `hasPanel`, the section color `accent`, the `SiteCounts` type and `MenuData`, what the panels need: the Dofus, the checklists, the community places, `planner`, the socials and the featured eggs), `MenuPanel.tsx` draws the dropdown panels (`Panel`, the Dofus tile's `PlannerCard`, and `MenuPanelPreview` for the catalog), `MenuSheet.tsx` the phone sheet (`Sheet`), and `MenuContent.tsx` what both share (`EggGrid`, `ChecklistCards`, `AllLink`, `DofusActions`, `MisionesBody`, `ChecklistsBody`, `CommunityBody` and the section phrase `sectionBlurb`). The egg and checklist cells are `Card`s (`bare` and `row`) whose `off` drops the link and sets `aria-disabled` (see [Design system components](design-system-components.md)). `SiteHeader` renders three columns: on the left the Sello lockup and the nav (the sections without «Próximamente», `menuSections`); in the centre the search pill with its Ctrl K hint (hidden on a touch screen, `pointer: coarse`, as in the phone sheet's search button); on the right a search icon button for narrow widths, «Apariencia» (`ThemePicker`, a gear that opens the mode switch and the theme swatches, see [Theme and mode](theme-and-mode.md)), the account slot, and below 1200 px the phone menu. The Ko-fi button left the header: the floating one and the footer card remain. With a member signed in, «Apariencia» is hidden (`.site-hdr__act:has(.acct) .tp`): the mode switch moves into the account menu and the theme lives in the Perfil tab of `/cuenta`. The header is a flat bar: 64px (56px on phones), sticky at the top, `--color-bar` from edge to edge with a `--color-line` rule under it, opaque from the top of the page, without corners or shadow; its content sits in the page frame (`--frame-pad`), so the logo starts where the content starts and the buttons end where it ends. The emblem's hat glyph is cut in the bar color (`--emblem-cut`). The nav items are Lexend 600 in ink and take the section color on hover. Each `.site-nav__item` carries `data-section`, and a page marks its own section on its `<main>` with `pageSection` (`src/components/site/nav.ts`): quest guides, achievement pages and the metalogros index say `misiones`, Dofus guides, the `/guias-dofus` index and the planner say `dofus`, checklists and the `/checklists` index say `checklists`, the notice board and the soul trades say `comunidad` (their client pages write the attribute), the games pages say `juegos` (`data-section` on their `<main>`), and `body:has(main[data-section=…])` paints that section's button in its color.

The search sits in the exact centre of the bar up to 1199 px. From 768 px `.site-hdr__in` is a three-column grid whose sides are `minmax(max-content, 1fr)`, so both sides weigh the same and the pill stays centred; when not even 20rem fit centred, the wider side wins and the pill moves just enough not to overlap. The pill (`.spill`, 44px high) measures `clamp(20rem, 100cqw - 2 × (--hdr-side + --hdr-gap), 30rem)`, where `--hdr-side` is the measured width of the wider side (12rem from 768 px, the actions). From 1200 px the five sections leave no room to centre it: the grid becomes `max-content minmax(0, 1fr) max-content` with a 0.875rem gap, and the pill sits next to the actions and takes what is left, up to 30rem; the nav buttons carry their game icons only from 1400 px, so from 1200 to 1399 px the icons yield before the search. The pill is its own inline-size container, so its hint («misiones, logros, Dofus») hides when it would not fit next to «Ctrl K» and the text is never cut. `tests/e2e/cabecera.spec.ts` checks the pill's height and width, the icons yielding from 1200 to 1399 px, the buttons ending at the gutter and nothing overlapping at every width.

The floating Ko-fi (`KofiFloat`, rendered by the layout right before the footer) is a zero-height `.kofi-dock`, sticky to the bottom of the viewport and padded by `--frame-pad`, so the button (`KofiFab`, the footer's Ko-fi title; the cup alone under 40rem) rides at the bottom right of every page and stops over the footer when it arrives. The dock is a `container-type: scroll-state` container: once it is no longer stuck at the bottom it fades out (`@container not scroll-state(stuck: bottom)`). Browsers without those queries leave it parked over the footer. It is pure CSS, with no JavaScript. Its bottom margin adds `--ads-bottom`, the height of a fixed ad at the bottom of the screen that the ads script writes on `<html>`, so the button rises above that ad instead of being covered (see [Advertising](../operations/advertising.md)). It hides while the home search results are open, and on the tool pages at every width (a checklist or the souls list, `main.ck`; the planner, `main.plan`; the compact guide, `main.quest--compact`) and, since 2026-12-26, on `/entrar` and its account forms (`main.mb-auth`), where it covered fields and buttons on phones, where it covered the ticks and controls on the right and, on a desktop checklist, the diary window's footer; there only the footer's Ko-fi card remains (UX-10). The nav follows the sections of «Navegación» in Torre's order, with their short names. By default it has four dropdown buttons, Misiones, Dofus, Checklists and Comunidad, then Juegos as a plain `a.np` link with no panel; Clases and Mazmorras, «Próximamente» by default, are not in the nav at all, and without «Próximamente» they are plain `a.np` links. Each panel is a section tile on the left (the icon in a well, the full name and the section's phrase from «Navegación», or its figure when the phrase is empty) and the section's content on the right; the phone sheet repeats the same content. The Misiones panel has the search button (its hint offers a Dofus or a checklist) and one link, "Ver todo", to `/metalogros`; no section tile carries a separate "all" link, and the phone sheet repeats the same two.

Clases and Mazmorras count their menu lists (`counts.classes` and `counts.dungeons`, from `classLinks` and `dungeonLinks`, falling back to the built-in lists); the counts show in their phrases once they leave «Próximamente».

The Dofus panel's tile also holds the «Planificador» card (`PlannerCard`: the three featured eggs of «Navegación», or `DOFUS_FEATURED`, and one sentence, linking to `/planificador`, `PLANNER_HREF`, see [Dofus planner](../members/dofus-planner.md)) only when `planner` is true, and then «Ver todas las guías de Dofus», the filled `AllLink` to `/guias-dofus`, in a `.panel__foot` that sticks to the bottom of the panel, so on a short screen it stays in view while the rest scrolls inside the panel and `scroll-padding-bottom` keeps a focused egg from hiding under it. On the right, «Todos los Dofus» with every Dofus of the `dofus` list in the collection's order (`EggGrid`). In the phone sheet the Dofus tile shows the eggs and then a `.dofus-actions` row (`DofusActions`) that sticks to the bottom of the open tile: «Ver todas las guías de Dofus» as underlined accent text (`.dofus-actions__guides`, 44px high) and, only with `planner`, «Planificador» as the filled `all-link` button. A Dofus without a published guide is a `span.egg-soon` with `aria-disabled`, its egg greyed out, and " (en preparación)" for screen readers; a Dofus whose item has no image gets an empty `egg-none` placeholder. The Checklists panel (`ChecklistsBody`) lists the first three checklists of the collection in its order (`ChecklistCards`, fed by `featuredChecklists` in `nav.ts`, `FEATURED_CHECKLISTS = 3`, decided 2026-11-30 so the panel stays short; Torre picks which ones by ordering them) and the filled «Ver todas las checklists», linking to `/checklists`, where the rest are; with no checklists only the link stays. A checklist in preparation that links to Squarespace says so to screen readers; one without a link is a `span.chk__off` with `aria-disabled` and «En preparación» for screen readers. Each checklist row is keyed by its slug. The Comunidad panel (`CommunityBody`) has a row per community place, with its game icon and a sentence, and Torre's Discord from «Ajustes del sitio» in a new tab, with its logo on `--color-discord`. In the phone sheet a section without a panel is an `a.stile__b` link, and Comunidad starts open, or the first section with a panel when Torre hides it; «Próximamente» sections are not there. `MenuPanelPreview` renders one panel open and static for the `/sistema` catalog. Game icons in the menu sit in a `Well` that draws them at their size in rem through `--icon` (`iconSize`), so they grow with the root font.

### Account slot

The layout passes `membersMode(process.env)` (`src/lib/members/flags.ts`) to `SiteHeader` as `accounts`: `off` unless `MEMBERS_ENABLED` is `1`, `beta` when `MEMBERS_BETA` is `1` or `MEMBERS_BETA_EMAILS` holds anything, `on` otherwise. With `off` the header renders nothing and never asks for the session. Otherwise it renders `AccountSlot` (`src/components/site/AccountSlot.tsx`) between «Apariencia» and the phone menu. The slot sits in the JavaScript every page loads, so it is minimal on purpose: no `next/dynamic`, no `next/link` (together about 4.6 KB, over the budget, then 150 KB) and no Better Auth client. On mount it asks who is looking through `getMe` (`src/lib/site/me.ts`, the browser's single source of the session since SA-41): one `/api/me` request per page load (`no-store`, same origin), kept on `window.__taMe` (`SHARED_ME_KEY`) so the ads script, which may start it in the `<head>`, and the slot share it. `getMe` only asks when a cookie says a session may exist (`MAY_HAVE_SESSION` in `src/lib/site/session-hint.ts`: the `ta-member=1` hint the server sets at sign-in, the `ta-premium=1` Premium hint, or, during the transition, `ta-last-method` unless `ta-member=0` overrides it) or on `/cuenta`; otherwise it answers `null` without a request. A failed request is not kept, so the next caller retries, and when the server says for certain that there is no session (`ended`) and no hint cookie appeared meanwhile, it writes `ta-member=0` for a day. Only when the answer says `signedIn: true` does the slot load `AccountButton` in its own chunk and pass it the member, so a visitor who never signed in never downloads it. Before that answer, `on` renders a plain «Entrar» link to `/entrar` (the same for everyone, since the pages are ISR), and `beta` renders nothing, so visitors and search engines see no way in. Every answer, signed in or not, is also handed to the theme picker (`applyPremium` in `picker-ui.ts`, loaded with `import()`), which leaves the theme the plan allows (see [Theme and mode](theme-and-mode.md)); a failed request changes nothing. `/cuenta` calls `accountChanged` (also in `me.ts`) when the account picture or the character changes: it forgets the stored answer and dispatches `ta:cuenta`, and the slot, subscribed with `subscribe`, asks `getMe` again to redraw the button.

`AccountButton` (`src/components/site/AccountButton.tsx`) draws the member's avatar (`Avatar`: the picture `/api/me` gives, the uploaded one, the character's class head or the provider's image; without one, the simple emblem) with a chevron, named «Tu cuenta: <name>». It imports nothing from `src/lib/members`: the `Member` type, `isMember` (the shape check), `isPremium` and `mainCharacter` live in `account-member.ts` and only know the shape of the answer. Without an uploaded picture the avatar is the active character's class head. With Premium the header avatar carries a ring (`acct-av--ring`), and a dot (`acct-dot`) marks it when Torre changed a saved guide after the last visit (the saved list arrives with `OFFLINE_CHANGED_EVENT`), when the notice board has unread replies (`useUnread`) or when a soul trade waits (`useDue`); the button's accessible name adds each reason. The open menu is its own chunk (`AccountMenu.tsx`, through `onDemand`), since almost no visit opens it: it starts loading when the pointer enters or the button gets focus, and if it cannot load, the menu closes and a toast says «No pudimos abrir tu menú…». The button prepares the shared toast region on mount, so every signed-in island can use it.

The menu (decided on 2026-12-12 with the account menu prototype, extended for Premium on 2026-12-17 and grouped on 2026-12-25) holds, in order: the picture, the name and, with a single character, the active or main character with its server («Kiwi · Draconiros»), or «Aún sin personaje»; the name and the character line wrap to two lines before they are cut, with the whole text in their `title`, as do the character names in «Personaje activo» (UX-13); with two or more characters, the «Personaje activo» row (`ActiveCharacterRow` in `src/components/site/CharacterPicker.tsx`) showing only the active character with «Cambiar»; for Premium, the «Seguir donde ibas» card (`ResumeCard`), read from `ta-web:resume` for the active character each time the menu opens and linking to that page at `#paso-N` (see [Characters](../members/characters.md)); without a character, a «Crea tu personaje» link to `/cuenta/bienvenida`. Then the rows go in groups, each a `role="group"` labelled by its title: «Tu actividad», only when the answer carries the board or the trades, with «Tablero» (to `/tablero`, or `/tablero?ver=mios` with «Te respondieron» and a dot when there are unread replies; see [Notice board](../members/notice-board.md)) and «Intercambio de almas» (to `/intercambios`, or `/intercambios?ver=mios` with «Te toca» when an offer waits for the member's answer or «Algo nuevo» otherwise, and a dot; see [Soul trades](../members/soul-trades.md)); «Tus herramientas», with «Planificador» (`/planificador`) and «Guías guardadas» (`/guardadas`, with the same dot when a saved guide changed), each carrying a lock and «Premium» without Premium while still opening its page; and «Mi cuenta», with «Resumen y ajustes» (`/cuenta`), the plan row linking to `/cuenta/suscripcion` that says «Cuenta Premium», or «Cuenta gratis» with «Ver Premium» (named «Cuenta gratis. Ver Premium» for screen readers), the «Modo» row (`ModeRow`) with the current mode's name and the header's egg switch (`ModeToggle`), following `data-mode` on `<html>` through a `MutationObserver`, and «Cerrar sesión». The open menu's strings live in `account-menu-strings.ts`, which loads with the menu, while `account-strings.ts` travels on every page. Pressing the «Personaje activo» row slides `CharacterPicker` into the same panel instead of the menu (since 2026-12-22, so the menu is the same size with two characters or a hundred): a back button, a radio group (arrow keys, Home and End) that asks the button to switch whose progress this browser shows through `switchCharacter` and shows a short notice, a lock and tooltip on a read-only character, and «Tus personajes», a link to `/cuenta/personaje`. From five characters it adds a name-or-server search field and, with no query, puts the active and the most recent ones (up to three, from `ta-web:recent-characters`) under «Recientes» and the rest under «Los demás» (`characterGroups`); Esc first clears the query, then goes back to the menu. A checklist that asks to switch characters dispatches `PICK_CHARACTER_EVENT`, and the button handles it, since it owns the sync. The theme lives in the Perfil tab. Every link in the menu is a plain `<a>`, a full navigation on purpose: `/cuenta` carries no ads, and a client-side `next/link` navigation would keep the current page's ad scripts running. A click outside closes it, and Esc closes it and returns focus to the button.

Because the button lives in the layout and exists only with a session, it also brings the member layers to the ISR pages through three hooks: `useAccountStart` (`use-account-start.ts`) loads and starts the progress sync and, for Premium (or when this device still holds offline copies), the offline guides, then the Premium islands and the live channel; `usePageSlots` (`use-page-slots.tsx`) fills the page's notes, save, overlay and board slots on each route; and `useNotices` (`use-notices.tsx`) loads the «te respondió» notice of the board and the trade notice on any page except their own and «Resumen» (`/cuenta`), which already shows what is pending (see [Quest guide page](guide-page.md#member-layers)). Signing out goes through `prepareSignOut`: `beforeSignOut` sends the planners and the browser's progress and clears it, asking with a dialog when there is unimported progress; if the progress could not be sent it stays signed in and says so; otherwise `forgetAccountTraces` removes the resume record, the checklist settings, the Almanax offerings list, the overlay's and the board's keys, the pending verification email and this device's offline copies. If that code cannot load, it only forgets the traces and signs out anyway. The button then posts to `/api/auth/sign-out` and reloads the page. See [Accounts and sign-in](../members/accounts-and-auth.md) and [Progress sync](../members/progress-sync.md).

## Footer

`SiteFooter` takes the year, the legal links, the site settings, the sections of «Navegación», the community places and whether the planner is linked. Its texts (bio, live, Discord and Ko-fi titles and texts, disclaimer), the name in the © line and the social links come from «Ajustes del sitio». It has three columns on top: Torre with his streams; Explorar (`exploreLinks`), with the sections that have a page (`openSections`) in Torre's order and with their full names (by default Misiones y logros, Dofus, Checklists and Juegos), «Planificador» right after the last of Dofus and Checklists when the planner is linked, and always «Almanax» (`ALMANAX_PATH`, see [Almanax](../pages/almanax.md)), «Premium» and «Novedades» (`NEWS_PATH`, see [News page](../pages/news-page.md)) last, since they are pages of the repo rather than sections of the panel; the header has no Almanax entry, so the footer and the search are its links in the shell; and Comunidad, under the same eyebrow title as Explorar (`.ft-eyebrow`), with the community places as a list (none while Torre hides Comunidad in «Navegación»), Discord and Ko-fi as filled cards (`--color-discord`, `--color-kofi`) and his channels in inventory slots; below, the legal band. The legal band ends, after the © line and the disclaimer, with the game data credit (`gameDataCredit` in `src/components/site/strings.ts`, kept apart from the header strings so the header does not download it): «Datos e iconos del juego, a través de dofusdude.», with dofusdude linking its GitHub (`SiteOrWebLink`, so it opens in a new tab), underlined in `--color-ink-2` (`.ft-credit`). The footer sits on `--color-bar` with a rule above in dark mode and on `--color-raised` without the rule in light mode. Each link appears once.

### Torre's live card

The pages are stored for a day, so the server always draws Torre's card as «Ajustes del sitio» says: where he streams, without a link (`liveCardHtml` in `src/components/site/footer-live.ts`, which escapes the panel's texts). The card sits in a `div.ft-live` through `dangerouslySetInnerHTML`, so React never compares or touches what is inside while hydrating, and the live title, «Míralo en Twitch.», the Twitch address and the new-tab note travel in its `data-live-*` attributes. Right after it comes an inline script (`footerLiveScript`, ES5 like the mode script) that finds the card as its previous sibling. When the footer comes within 600px of the screen (an `IntersectionObserver`), it asks `GET /api/directo` once; that route answers the same one-minute cached live state the home page reads (see [Home page](home-page.md)). Only `live: true` counts: the script then replaces the card (a `card live-card`) with `live-card--on`, a lit dot and a link to his Twitch that covers the card and opens in a new tab with its hidden note, reading «Torre está en directo» over the stream title in «», or «Míralo en Twitch.» without one; the link is described by that line (`aria-describedby`). An error or no stream leaves the card as it was, and a browser without `IntersectionObserver` or `fetch` never asks. It is an inline script, not an island, because the guide pages and `/metalogros` sit a few bytes under the script budget (155 KB, `lighthouserc.cjs`) and an island or an `import()` from the header pushed them over (see [Performance budgets](../testing/performance-budgets.md)). On the home page the footer hides Torre's column (`body:has(main.home) .ft-torre`), since the author section right above already shows him.

Torre's face in the footer gets its shadow from a radial gradient behind the image (`.ft-torre::before`), not from a CSS `filter`. With a `filter` on the image or an ancestor, Chrome counts the image as a larger box than it draws, and on a short page such as `/checklists` the lazy footer face became the phone LCP element. `tests/e2e/checklists-index.spec.ts` checks it is not.

## The header island

`HeaderIsland` (`"use client"`) listens with delegation and adds:

- **Menu panels.** Open and close the section panels. A panel enters by fading in and sliding 6 px down with a slight scale (`@starting-style`), and leaves in 150 ms, about 70 percent of its entry, with `display` held until the end (`allow-discrete`) so the exit is visible; switching panels closes one and opens the other at once. With reduced motion there is no transition; only a `button.np` toggles, so a section rendered as a plain `a.np` link just navigates. Esc, a click outside, or focus leaving closes them. From a panel's button, Down enters the first link; inside, the arrows, Home and End move through its links and buttons (DESIGN.md, Dropdown panel).
- **Mode on error pages.** The layout's mode script is marked `data-mode-script`; on mount the island runs `runModeScript` (`src/lib/theme/mode-shell.ts`) in a layout effect, which runs that script again when it never ran (no `data-js` on `<html>`), so an error page takes the visitor's mode before its first paint.
- **Phone sheet.** The hamburger opens the menu with the sections, which open one at a time; only `button.stile__b` folds, so a section rendered as an `a.stile__b` link just navigates (and any link in the sheet closes it).
- **Search dialog.** A `dialog.dlg.sdlg`, sharing the base dialog styles (see [Design system components](design-system-components.md)). Ctrl K or `/` opens it, except while typing in a field or when another dialog is open. Closing returns focus to whatever opened it (the Misiones panel button, the hamburger).
- **Apariencia.** A click on `.tp-btn` closes any panel and loads `picker-ui.ts` with `import()` on first use to toggle the menu; Down or Up on the button opens it on the checked theme or the last one. On mount, if the picker's `data-current` differs from `<html data-theme>`, it loads the module to sync the button. The header no longer listens to scroll: the bar is opaque from the start.

## Search

The dialog finds what the menu links (`searchIndex(dofus, checklists, pages, sections)` in `nav.ts`: the sections of «Navegación» that have a page (`openSections`, so neither a «Próximamente» section nor Comunidad, whose places come with the site's own pages), the Dofus of the list that have a link, the checklists that have a link and the standalone pages that open here; never a «Próximamente» section, the classes and dungeons, a Dofus in preparation, or a page that only links to Squarespace), every published quest guide, every published achievement page in the Publicada state and every metalogro that opens on `/metalogros`. The layout passes the header the site's own pages before Torre's (`ownPages(process.env)` in `src/components/site/own-pages.ts`): the Almanax, the two games, Premium and Novedades, plus the planner, the board and the trades only when accounts are open to everyone (`membersMode` `on`, never in the beta) and their flag is on, because the search is public. The search on the home page and `/buscar` uses the same engine and index without the menu groups, and takes the Dofus guides, checklists and pages from the index's `content` rows, since it has no menu props; there the pages also hold the visible sections not marked «Próximamente» (`sectionPages`) and the same own pages (see [Home page](home-page.md#hero-search)).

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
- `searchPageView` ranks with the home search's `heroResults` over `siteEntries`, so the groups, their order and the status line are the home search's; `SearchPage` renders `SearchForm` (`src/components/site/SearchForm.tsx`, the form that posts to `/buscar`, also used by the 404 page) with the text, the status in a `role="status"` line, and the results with the header dialog's rows (`SearchList`), matches marked.
- `SearchList` derives its group heading ids from `useId`, because `/buscar` and the 404 show the page's list and the header dialog's at once. `SearchForm`'s field id is `buscar-pagina`, not `buscar-q`, which belongs to the header dialog's field on every page. The page is `noindex, follow`: each `?q=` would be a page of its own with no content. `buscar` is a reserved slug.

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
- `tests/unit/search-page.test.tsx`: `/buscar`'s query (the first `q`, trimmed and capped), the empty and one-letter states, the home search's groups and order, the no-results line, the form that posts back with the text and the marked results.
- `tests/unit/external-links.test.tsx`: every link to another site in the header, the footer and the home sections opens in a new tab with its note, and `isExternalHref`.
- `tests/integration/achievement-page-queries.test.ts` (`readSearchIndex`): published achievements with their metalogro and quest count, and the metalogros that open, alongside the guides.
- `tests/integration/guide-search-index.test.ts`: published guides with achievement and level, the level Torre corrected on the quest or wrote on the guide winning; never a draft or unpublished guide; the published version of a guide with pending changes; each guide once, sorted by title.
- `tests/integration/site-search-content.test.ts`: the `content` rows: a published Dofus guide with the egg Torre corrected, no Dofus guide in preparation, checklists as the menu links them, and only the published standalone pages that open here.
- `tests/unit/site-shell.test.tsx`: the nav data (the Dofus section linking to `/guias-dofus` and Checklists to `/checklists`, the Dofus and the checklists coming from their collections, only the first three checklists in the Checklists panel and the phone sheet with «Ver todas las checklists», the legacy note or no link when in preparation, rows keyed by slug, `Well` icons in rem, Clases and Mazmorras marked soon, the search index with only the Dofus that have a published guide), the account slot in each accounts mode, and the header and footer markup: the dropdowns of Misiones, Dofus, Checklists and Comunidad with Juegos a plain link, Clases and Mazmorras («Próximamente») left out of the header, the phone sheet and the footer, the Dofus panel with the collection's Dofus in order, the Planificador card only with `planner`, the preparing eggs without a link, the Misiones panel with the search button and one "Ver todo" to `/metalogros`, the Comunidad places and Discord, and Explorar with the Planificador, Premium and Novedades, and the footer naming and linking dofusdude for the game data. An «Apariencia» block checks the gear button named with the theme and mode, the mode switch inside the dropdown and the search pill between the menu and the actions, and a Ko-fi block the floating link with the footer's title and no Ko-fi in the header. A «Navegación» block checks the same header and footer with no navigation saved, Torre's order, names and hidden sections, a section without «Próximamente» linking its page and counting its list, Comunidad open first on the phone, the three chosen eggs, and the footer and search following the same navigation.
- `tests/unit/footer-live.test.tsx`: the server card says where Torre streams, without a link, with the script right after it; panel texts escaped; nothing asked until the footer comes near; live with a title links his Twitch with it, live without one invites to watch; one request only, even when the footer comes near again; nothing without `IntersectionObserver`.
- `tests/e2e/pie-directo.spec.ts`: `/api/directo` answers not live with the worker off, cached a minute; the card without a stream says where he streams and has no link; with a stream (the request intercepted) the card links his Twitch in a new tab with the stream title.
- `tests/e2e/kofi.spec.ts`: no Ko-fi button in the header bar at any width, without anything overflowing, while the phone menu still links Ko-fi among the socials; the floating button's text at 4.5:1 and its border at 3:1 over the page in every theme and mode; the floating button at the bottom right mid-page, opening Ko-fi in a new tab, placed before the footer and under the header, leaving at the footer without covering it, the cup alone on phones, covered by the open phone menu, stepping aside for the home search, waiting on a phone until the home search field is above it, visible mid-guide away from the footer, absent on a checklist at desktop and phone widths, not printed, entering without animation under reduced motion and keeping its border in forced colors; axe in both Amakna modes.
- `tests/e2e/cabecera.spec.ts`: one dropdown per section with Juegos a link, the Dofus panel's filled button to every guide, Comunidad opening the Discord in a new tab and passing axe, the filled «Ver todo» of Misiones and flat panel tiles, keyboard entry and exit, arrow navigation, Ctrl K with accent-insensitive search, published guides, achievements and open metalogros found in their groups and opened from the keyboard, the index requested on open, the loading and error states with retry, the public cacheable index, the search pill 44px high and up to 30rem with «Ctrl K» from 1200 px, the menu icons yielding from 1200 to 1399 px, focus return, shortcuts blocked under another dialog, the flat opaque bar from the top of the page, pinned and edge to edge without corners or shadow, the current section in its color, the menu in Lexend 600 and ink, axe on the open header, footer and «Apariencia» in both Amakna modes, the search and icon wells' colors, panels within the viewport and scrolling inside on a short screen, the right-hand buttons ending at the gutter and nothing overlapping at each width, the gear and mode switch at 3:1 on the bar in every theme and mode, the open phone menu keeping the header bar so the logo does not jump, the phone sheet opening one section at a time, no keyboard shortcut on a touch screen, no horizontal overflow down to 320 px, 44px buttons, the footer columns without repeated links or Instagram, Explorar and Comunidad as equal titles at the same height, the footer on the bar (dark) or `--color-raised` (light) with Discord and Ko-fi filled, game icons never drawn larger than their files, Torre's image loading, and "Volver arriba" with smooth scroll (instant with reduced motion) and step anchors landing below the header.
