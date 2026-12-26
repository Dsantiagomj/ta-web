# Repo layout in detail

What each folder of the table in `AGENTS.md` (Repo layout) holds, file by file. Read the part for the folder you are about to change, and keep it up to date in the same PR.

## `src/app/(frontend)/`

- The public site: home, guides, achievements, classes, checklists, account pages.
- Quest guides live at `/[slug]`; `vista-previa/` is the draft preview from the panel (`/vista-previa?slug=…` checks the session and redirects to `/vista-previa/<slug>`, the only dynamic page that reads it).
- The home and the three indexes are `[[...inicio]]` and `[[...ruta]]` routes, see Static pages

## `src/collections/`

- One file per collection (quest guides, achievements, Dofus guides, checklists, pages, class pages, dungeon pages, media, and the DofusDB game data: quests, items, monsters, NPCs, subareas, dungeons), with its fields, access and hooks.
- Class and dungeon pages share their fields through `section-pages.ts`.
- Every collection Torre publishes at `/<slug>` is built with `publishedCollection` (`published-collection.ts`, see Payload rules)

## `src/globals/`

- Payload globals.
- In «Contenido»: `DofusGuidesIndex` (`dofus-guides-index`: Torre's intro of `/guias-dofus`) and `ChecklistsIndex` (`checklists-index`: the «???» teaser of `/checklists`).
- In «Ajustes»: `SiteSettings` (`site-settings`, «Ajustes del sitio»: the site name and description, the image shared on social networks, the footer text, Torre's social links and the temporary home notice, `notice`, shown by `visibleNotice` in `src/lib/site-copy/notice.ts`) `IndexTexts` (`index-texts`, «Portada e índices»: the titles, intros and SEO of the home page and of `/metalogros`, `/guias-dofus` and `/checklists`, one tab per page) and `Navigation` (`navigation`, «Navegación»: one fixed row per menu section, which Torre drags to reorder, with its menu name, full name, short line (empty: today's text; for Clases and Mazmorras, their count), «Sale en la web» and «Próximamente»; and the three featured Dofus of the menu's «Planificador» card, picked from `dofus-guides`, three or none).
- Their fields start with today's text, which lives in `src/lib/site-copy/defaults.ts` (`navigationDefaults` for the menu); an empty field shows that text on the site (`resolveSiteSettings`, `resolveIndexTexts`, `resolveNavigation` in `navigation.ts`, which also drops unknown, repeated or missing rows back to today's menu).
- A section's key, address, icon and accent stay in code (`SECTION_CODE` in `src/components/site/nav.ts`).
- The order and visibility apply to the header, the phone menu, the footer and the header search; the home cards follow visibility and «Próximamente» but keep their designed order.
- A section flagged «Próximamente» shows nowhere on the site. Of the rest, Misiones, Dofus, Checklists and Comunidad open a panel and any other is a plain link to its page. Comunidad has no page: it gathers the notice board, the soul trades and Torre's Discord.
- Button labels, screen reader text and error pages stay in each feature's strings module

## `src/blocks/`

- Payload blocks for guide bodies: rich text, image, video, callout, fight ("Combate": monsters from the Monsters collection with quantities), table ("Tabla": an optional title, columns with a header and an alignment, rows of plain text cells, and whether the first column names each row; `DESIGN.md`, Table block) and step ("Paso": optional X and Y, and its own rich text, image, video, callout, fight and table blocks)
- Dialogue when the guide page design needs it.
- Quest guides, Dofus guides, site pages and class and dungeon pages offer the same list.
- A row may not have more cells than the table has columns (`validateTableRows` in `src/lib/guides/table.ts`, which also turns the stored block into what `GuideTable` renders)

## `src/endpoints/`

Payload custom endpoints, mounted under `/api` by Payload's catch-all route (`search-index.ts`: `GET /api/search/guides`, the header search index; `dofusdb-values.ts`: `GET /api/dofusdb-values/:source/:id`, what DofusDB gives for an achievement page or a metalogro, for the panel notes; `dofusdb-items.ts`: `GET /api/dofusdb-items/search?q=` and `POST /api/dofusdb-items/import`, the panel's item picker: the first search finds DofusDB items by their Spanish name (accent- and case-insensitive, at least 3 letters, at most 20 results, the exact name asked for apart) and says which are already in `items`; the second saves one with its icon in Media, through the same `gameItems` the import uses (`src/lib/dofusdb/game-items.ts`, shared with `scripts/import`), and returns its Payload id. An item already stored is reused, never duplicated, even with two clicks at once. 401 without a panel session, no-store; `checklist-poster-progress.ts`: `GET /api/checklists/poster-progress`, what the progress engine needs per published checklist, plus its Dofus egg (the one the menu shows; the rush's first crown egg) for the first sign-in import dialog, which the `/checklists` island and that dialog fetch only when the browser has saved progress; `game-data-refresh.ts`: `POST /api/game-data/refresh`, the «Traer ahora» button of «Refrescos de datos», admin only; `zone-background.ts`: `POST /api/subareas/:id/zone-background`, mounted on the `subareas` collection, the «Traer fondo de DofusDB» button of a subarea, admin only: with `{ mapId }` it brings that map's render, without it the saved «Mapa del fondo» or the one `pickBackgroundMap` picks; `panel-search.ts`: `GET /api/panel-search?q=`, the panel's «Buscar en el panel»: 401 without a panel session, then it reads with `overrideAccess: false` and the account's `user`, every word accent-insensitive, grouped by type, plus «Misiones sin guía» and «Crear» shortcuts the account may use; not cached)

## `src/lib/`

- Server code shared across routes: `<feature>/published.ts` in `guides/`, `achievements/`, `dofus-guides/`, `pages/`, `checklists/` and `redirects/` (the cached read behind a `/<slug>` page and its once-per-request `load…`, gathered in `[slug]/slug-source.ts`; the draft preview calls the same uncached reads from `vista-previa/[slug]/preview-data.ts`)
- `db/` (database URL)
- `dev-gate/` (the dev environment check, the `noindex` header and `robots.txt` per environment, used by `src/proxy.ts`)
- `redirects/` (the table of old Squarespace URLs and the 410 page, applied by `src/proxy.ts`; see Redirects)
- `seo/` (what `/sitemap.xml` lists, served by `src/app/sitemap.xml/route.ts`; the share card and the Article JSON-LD, see SEO)
- `content-date/` (the «Actualizado el» date, see SEO)
- `analytics/` (the cookieless Umami page view tracker, see Analytics)
- `legal-texts/` (the frozen texts and shared code of the migrations that publish the legal texts)
- `deploy/` (the deployed commit and version, and what `GET /api/health`, liveness only, and `GET /api/ready`, the database check, answer)
- `http/` (what every route handler uses: `reply`, a JSON answer nobody caches; `originIsOurs`, the Origin check of a write; `readJsonBody`, a JSON body with its checks; `readTextLimited` and `readBytesLimited`, a body read with a byte cap, counted while reading; `sameSecret`, a constant-time comparison of a request secret)
- `monitoring/` (Sentry options and `scrub.ts`, the `beforeSend` filter that drops the user, cookies, request headers and env, the bodies of member and payment routes and every email-shaped string, even URL-encoded; if scrubbing throws it sends only the exception types; used by `src/instrumentation.ts`)
- `theme/` (theme and mode)
- `site/` (the public origin, `origin.ts`; the security headers of `next.config.ts`, `security-headers.ts`, and the enforced Content-Security-Policy, `csp.ts`, which `src/proxy.ts` puts on every document, see Analytics and Secrets and environment; what the proxy does with a page request that brings account form fields, `form-fields.ts`; the inline script that updates a tab from an earlier version, `fresh-script.ts`, see Static pages; Torre's Twitch live state, `live.ts`; the Squarespace origin for pages not migrated yet and `legacyRoute`, what `/<slug>` does with a checklist or page that is «En preparación», in `legacy.ts`; Torre's links to his own site in `site-links.ts` and the slugs this site serves in `live-slugs.ts`, see Redirects; what the cached reads keep, `compact-value.ts` for Media and `linked-pages.ts` for the pages a text links; the header counts)
- `site-copy/` (the text of «Ajustes del sitio», «Portada e índices» and «Navegación»: today's text in `defaults.ts`, what the site shows in `resolve.ts` and `navigation.ts`, the reads, the cache tag, the metadata helpers and `pnpm seed:site-copy`)
- `pages/` (the site pages: their cache tag, queries, route, SEO, breadcrumb and the links the footer and the search take from them)
- `section-pages/` (class and dungeon pages: their panel strings, the menu lists' merge in `nav.ts`, their read and cache tag)
- `achievements/` (what DofusDB gives for achievement pages and metalogros, the panel notes, the pages the refresh creates)
- `dofus-guides/` (the Dofus guides' cache tag and panel strings)
- `guides/` (quest guide pages, and what quest guides, achievement pages and Dofus guides share: the Necesitarás notes in `need-notes.ts`, the dungeon a note names in `dungeons.ts` and its boss image in `dungeon-bosses.ts`; `page-entry.ts` is what the cache keeps of a guide page)
- `media/` (storage, image sizes, media to `ImageAsset`, size regeneration; animated images get no AVIF, see Media)
- `search/` (the index of the header and home searches, and `cached-index.ts`, its cached read, shared by the endpoint and `/buscar`)
- `derive/` (checklist derived data: parent and child quests, the prerequisites each quest needs, the progress weights)
- `admin/` (the panel's own strings, Payload words we override, row label logic)
- `zones/` (the zone background of quest guides and achievement pages, `DESIGN.md`, Zone background: the subarea of a quest and of an achievement page, the map pick and the watermark crop in `background.ts`, the DofusDB fetch and the Media upload in `fill.ts`, the page's image in `read.ts`, and `pnpm zones:backgrounds` in `backfill.ts`)
- `browser-storage/` (every `localStorage` and `sessionStorage` key name and the only code that touches them, see Members and progress)
- `checklists/` (the checklist page data, cache and queries; `progress/` holds the browser progress store `ta-web:progress` and its pure engine: quest locks, stop quests, weighted percentage)
- `ads/` (the ad networks of «Publicidad»: their validation, the cached read, the client loader and `/ads.txt`, see Ads)
- `billing/` (the payment adapter: `getBilling`, Paddle and Polar behind one interface, see Members and progress)
- `board/` (the notice board: flag, rules, limits, places, reads in `store.ts`, transactions in `write.ts`, reports and blocks in `safety.ts`, the panel queue in `moderation.ts`)
- `trades/` (the soul trades, with the same split as `board/`: offers, messages, settling and cancelling each have their file)
- `games/` (the games of `/juegos`: rules, map geometry, the round picker, the pools as JSON, the sealed game token, the stored daily challenge, the monthly ladder and the route handlers; see AGENTS.md, Games)
- `conversations/` (what the board and the soul trades share: message rules, limits, SQL conditions and route helpers)
- `comments/` (the quest guide comments: rules, database reads and writes, handlers of `/api/comentarios`)
- `live/` (the Server-Sent Events channel of `GET /api/en-vivo`: `hub.ts` on the server, `client.ts` in the browser)
- `members/` (accounts and everything a member owns: Better Auth in `auth.ts`, the session read in `viewer.ts`, Premium and entitlements in `entitlements.ts` and `grants.ts`, characters, groups, notes, devices, member email, and the progress tables and merge in `progress.ts`)
- `progress-sync/` (the browser side of progress in the account: the queue, the import of a guest's progress, switching account and signing out)
- `saved-guides/` (the saved guides of an account and their alerts: the store and the handlers of `/api/guardadas`)
- `offline/` (the copies of saved guides in the browser and their sync with the account)
- `resume/` (the last place of each character, for the «Seguir donde ibas» card)
- `planner/` (the Dofus planner: its queries, its entries in the account and the logic of its island in `client/`)
- `news/` (`news.json`, what `/novedades` tells, and its types)
- `game-data/` (the panel side of the DofusDB data: Torre's corrections, the refresh runs and their status line; and `name-key.ts`: how an item name is normalized in SQL, with the catalog indexes that answer that search. The query and the index must use the same expression, so a change to it needs a migration)
- `site-pages/` (the panel editor and previews shared by site, class and dungeon pages)
- `text/` (text helpers with no dependencies: folding for search, edit distance, whether a member's text shows anything)

## `src/components/admin/`

- Custom Payload panel components: the row labels of arrays (`RowLabels.tsx`), the full address under «Dirección en la web» (`SlugDescription.tsx`), the copy button of a step's identifier (`CopyValueDescription.tsx`), the text field that locks once its row is saved (`LockedOnceSavedText.tsx`, a checklist prerequisite's `key`), the panel's logo, icon and login welcome (`PanelBrand.tsx`) and the «En la web» line at the top of an editorial sidebar, which says what a visitor sees from the published version (its `state`, and a checklist's `legacyHref`) and only mentions newer drafts as «cambios sin publicar» (`PublishStatus.tsx`, logic in `src/lib/admin/publish-status.ts`; the field and the shared preview config in `src/lib/admin/live-preview.ts`), and the «Pendiente» dashboard that replaces Payload's card grid (`Dashboard.tsx`, `admin.components.views.dashboard`): drafts not published, entries «En preparación», Dofus guides whose page has no checklist link, recent changes and shortcuts to create, read as the panel user by `src/lib/admin/dashboard.ts`
- The «Guía del panel» at `/admin/guia` (`PanelGuide.tsx`, a custom view that adds the panel template and the login check itself, linked at the end of the menu); the panel menu (`panel-nav/PanelNav.tsx`, `admin.components.Nav`, built on Payload's `NavWrapper`, hamburger and logout, with the emblem from `PanelBrand.tsx` on top): «Pendiente», «Escribir» with a folded «Más páginas», «Recursos» with a folded «Datos de DofusDB», and a folded «Ajustes» and «Guía del panel» at the foot, grouped by slug in `src/lib/admin/panel-nav.ts` (an entity it does not know lands in «Otros», so nothing disappears), and its «Buscar en el panel» dialog (`PanelSearch.tsx`, also Ctrl K, Cmd K and «/» outside a field; results from `GET /api/panel-search`, matching in `src/lib/admin/panel-search.ts`), strings in `src/lib/admin/nav-strings.ts`
- The achievement page's quest editor (`achievement-route/QuestRoute.tsx`, the `Field` of `quests`): the quests in order with their guide state, the «Vías» switch and names (`paths` keeps its own stored field, drawn by `HiddenField.tsx` as nothing), «Aquí el logro se divide» and a column per path with ⇄, over the pure model `src/lib/achievements/route-model.ts`, which reads rows exactly like `splitPaths`
- The quest picker (`quest-picker/QuestPicker.tsx`), which shows each quest's level, zone, achievement and guide state; and the item picker (`item-picker/ItemPicker.tsx`, opened by `ItemPickButton.tsx`, the `afterInput` of every item relationship Torre fills by hand: the Dofus guide's `needItem` block, every «Necesitarás» row of a checklist (`item` and its alternatives), the quest guide's Necesitarás, rewards and level tier items, and the achievement page's reward items; `itemPickerComponents` in `src/lib/admin/item-picker.ts`, strings in `item-picker-strings.ts`).
- Both pickers sit in the same dialog (`picker/PickerDialog.tsx`: `PickerDialog` and its `PickerSearch`); this one searches with `GET /api/dofusdb-items/search` and saves the choice with `POST /api/dofusdb-items/import`.
- A result's icon comes from Media when the item is stored, and otherwise straight from DofusDB (only the panel loads it; the Content-Security-Policy opens `api.dofusdb.fr` in `img-src` for it).
- The `dofus` link of a Dofus guide is not one of them: it is locked once set; on a quest guide, the card «Dónde va esta misión» above the form (`src/components/quest-guide-admin/QuestContext.tsx`, a `ui` field that stores nothing: the step and path of its quest in each achievement page, from `questPlaces` in `route-model.ts`) and «Buscar la misión» under «Misión de DofusDB» (`QuestPickButton.tsx`, its `afterInput`, hidden once the quest is locked), which also picks `?quest=<id>` when an achievement's «Crear guía» opens a new guide
- Two list columns, server cells in `list-cells/ListCells.tsx` on `ui` fields that store nothing (logic in `src/lib/achievements/list-columns.ts`, one read per request through React `cache`): «Misiones con guía» on achievement pages (its distinct quests with a published guide, «3 de 7») and «Logro» on quest guides («El monárquico · paso 4 · vía No traidor»)
- Its text and the one-line description of every collection live in `src/lib/admin/strings.ts` (`guide`, `collections`), applied by `withPanelDescriptions` in `src/lib/admin/panel-guide.ts`; the «Rellenar desde DofusDB» button under a DofusDB link (`DofusDbFillButton.tsx`, used by the quest guide's `QuestAutofill` and the achievement pages' and metalogros' `DofusDbFill`)
- The «Traer fondo de DofusDB» button under a subarea's «Mapa del fondo» (`ZoneBackgroundButton.tsx`, shown only to admins; it saves on the server and puts the new values in the form); «Pegar desde una hoja de cálculo» in the table block (`TablePaste.tsx`, a `ui` field, so nothing is stored: it parses what Torre pasted with `parseSpreadsheet` from `src/lib/guides/table-paste.ts` and replaces the block's columns and rows in the form with `addFieldRow`, without saving)
- The color picker of a hexadecimal field (`ColorField.tsx`, the glow color of a Dofus guide: Payload's own text field with the color check in the browser, and the picker in its `beforeInput` slot, which writes to the field when released), and `PanelA11y.tsx` (`admin.components.providers`), which names the Payload controls that ship without an accessible name (drag handles, icon menus, list checkboxes, the Lexical editor, react-select, date fields, the live preview) after each render, from `src/lib/admin/a11y-fixes.ts`.
- `tests/e2e/panel-a11y.spec.ts` runs axe WCAG 2.2 AA with no exceptions on the login, «Pendiente», a list, a quest guide, the panel guide and a subarea with its «Traer fondo de DofusDB» button, in light and dark: a Payload upgrade that changes that markup fails it.
- Long editorial forms use unnamed tabs (the Dofus guide: «Contenido», «Ficha y tarjeta», «Necesitarás», «Ajustes»; the checklist: «Pasos», «Antes de empezar», «Tarjeta del índice», «Ajustes»; site, class and dungeon pages: «Contenido», «Dónde va», «En Google»; the quest guide: «Contenido», «Resumen», «SEO»; the achievement page: «Misiones», «Texto», «Recompensas»), which arrange the form without changing where data is stored, so they need no migration.
- Each tab of the second-round forms carries a help line (`placeInTabs` with `description`, `src/collections/field-tabs.ts`), and their old links, raw DofusDB data and optional order go in a closed «Datos técnicos» (`foldTechnical`)
- A required field never goes there or in a later tab, so «Dirección en la web» stays in the sidebar.
- The shared pieces of those forms (DESIGN.md, Panel components) are `DocContext.tsx` (the «Se ve en» card, from `src/lib/admin/doc-context.ts`), `PanelNote.tsx` and `OptionCards.tsx`; each screen's own previews live in `src/components/checklist-admin/`, `dofus-admin/`, `metalogro-admin/`, `page-admin/` and `game-data-admin/`.
- Their strings and pure logic live in `src/lib/admin/`.
- After adding one, run `pnpm generate:importmap`

## `src/components/ui/`

- Generic components from `DESIGN.md` (button, chip, tag pill, callout, stat tile, progress bar and bare track, checkbox, disclosure, empty state, dialog, card, picture, figure), styled with the token utilities plus `ui.css` and `card.css` (every card on the site is `Card`, with its variants; `DESIGN.md`, Components), which `site.css` imports so it rides in the header's stylesheet instead of being one more (Next rules, Three stylesheets per page at most)
- `ScriptForm.tsx`: the form that JavaScript sends, its button and the `ref` that keeps what was typed before React arrives (`docs/agents/design/accounts.md`, Forms that JavaScript sends)
- The client helpers islands share: `wire-dialog.ts` (`wireDialog`, for a `<dialog className="dlg">` the server renders; React uses `Dialog`), `toast.ts` (`showToast`, the only toast; `prepareToast` leaves its region ready when an island starts), `copy-text.ts` (`copyText`, the only way to the clipboard), `view-transition.ts` (`smoothUpdate`) and `tilt.ts` (`startTilt`, the tilt toward the mouse of the checklist posters, the Dofus index cards and the metalogros tiles; `DESIGN.md`, Motion)

## `src/components/site/`

- The site header and footer (`DESIGN.md`, Layout): `SiteHeader` (its menu in `MenuPanel.tsx`, on desktop, and `MenuSheet.tsx`, on phones, with what both show in `MenuContent.tsx` and `menu-sections.ts`, and the icon wells in `Well.tsx`), the account button (`AccountButton.tsx`, its `AccountMenu.tsx`, `CharacterPicker.tsx` and `Avatar.tsx`, the member it receives in `account-member.ts`, its links in `account-links.ts`, and what it loads for a signed-in visitor in `use-account-start.ts`, `use-page-slots.tsx` and `use-notices.tsx`; see Members and progress), `SiteFooter`, what they link in `nav.ts` (the sections' code part and today's menu; the names, order and visibility come from «Navegación»), and `HeaderIsland`, the client island that opens the menu panels, the phone sheet and the search dialog, and loads the theme picker's logic.
- The theme picker (`src/components/theme-picker/`) is server markup (`ThemePicker.tsx`, styles in `theme-picker.css`, imported by `site.css`) plus `picker-ui.ts`, plain DOM code that `HeaderIsland` loads with `import()` on the first click or arrow key, so it adds about 330 bytes to every page instead of a client component (`tests/unit/theme-picker.test.tsx` checks it).
- The search engine (`search.ts`, shared with the home page's hero search; the dialog's results in `SearchList.tsx`) loads with `import()` when the dialog opens; its strings live in `search-strings.ts` (what the islands show before the engine arrives) and `search-result-strings.ts` (the lazy part), so neither chunk pulls in `strings.ts`.
- `place-seo.ts` holds what search engines show of `/tablero`, `/intercambios` and `/planificador`, apart from their strings because the browser downloads those.
- `search-query.ts` is the tiny check for "enough letters to search" that both sides use.
- `/buscar` (`src/app/(frontend)/buscar/page.tsx`) is the same search without JavaScript, where the home form sends its query: `SearchPage.tsx` renders it on the server with the dialog's rows (`SearchList`), from the view in `search-page.ts` and the strings in `search-page-strings.ts`.
- `Kofi.tsx` holds Torre's Ko-fi buttons besides the footer card (`DESIGN.md`, Layout: Ko-fi): `KofiFab`, the button, and `KofiFloat`, which holds it, floats over every page and hides at the footer in CSS alone (the layout renders it right before the footer).
- `footer-live.ts` holds the footer's Torre card: its offline HTML (`liveCardHtml`, panel texts escaped) and an inline ES5 script (`footerLiveScript`, like `modeScript`) that `SiteFooter` renders right after it.
- When the footer comes within 600px of the screen the script asks `/api/directo` once and, while Torre is live, builds the link to his Twitch with the stream title from the box's `data-live-*` attributes.
- The card sits in a `dangerouslySetInnerHTML` box, so React neither compares nor touches it when hydrating and the script may change it before hydration.
- It is inline because the guide pages and `/metalogros` sit close to their 155 KB script budget (on 2026-12-21, when it was 150 KB, `/metalogros` had 11 bytes left): a client component cost every page about 570 bytes and a lazy `import()` from `HeaderIsland` also went over.
- Never put a `<template>` with children in a server component: React does not hydrate it and re-renders the whole page.
- `NewTab.tsx` holds what every link to another website carries (`DESIGN.md`, Accessibility: External links): `NEW_TAB`, `NewTabNote` and `SiteOrWebLink`, with `isExternalHref` in `src/lib/site/external.ts`.
- `Ambience` is the particle layer at the top of every page (`DESIGN.md`, Ambience): markup and CSS only, its particles in `ambience-data.ts` and its styles in `ambience.css`, which `site.css` imports

## `src/components/game/`

Quest guide components from `DESIGN.md` (quest header with the quest giver, icon slots and the fixed game icons in `game-icons.ts`, item chip and slot, fight block, next quest card, coordinates chip, steps, Torre's tips, achievement chain, video facade), the end card of a guide (`QuestEnd` in `QuestDone.tsx`, `#fin`: «Marcar como hecha» with the active character for Premium, one Premium message for everyone else, the slot of the guide note and the next quest card) with its Premium-only mobile bar (`QuestDock`, hidden by `quest-dock.ts` at the end card or once done) and the «✓ Hecha» tag under the title, plus `PageEnhancements`, the one client island of guide pages: it copies coordinates, loads videos on click, opens guide images fullscreen, opens and closes the rewards bag and keeps the achievement sheet open from 64rem

Its folders hold what loads apart: `comments/` (the comments: `CommentsIsland.tsx` with its data in `use-comments.ts`, `CommentItem.tsx`, `Composer.tsx` and `ReportForm.tsx`), `notes/` (the step notes), `overlay/` («Encima del juego», the window of a guide or a checklist) and `compact/` (the Premium compact view)

## `src/components/achievement/`

- The achievement page parts from `DESIGN.md` (Achievement page components): header, the sheet (Prerrequisitos, «Necesitarás en total» in its groups, and the rewards last), the numbered quest list, «Cuenta para», previous and next
- The sheet reuses the rows of the guide's fact columns (`QuestFacts`) and the page its island, for the rewards bag and the sheet, and the breadcrumb is `src/components/site/Breadcrumb.tsx`.
- And the metalogros index (`MetalogrosIndex.tsx`, its island `MetalogrosIsland.tsx`, which also starts the tiles' tilt from `src/components/ui/tilt.ts`, and `metalogros.css`; the achievements a Premium member's character completed are painted by `metalogros-progress.ts` with its own lazy stylesheet; Metalogros index components)

## `src/components/checklists/`

- The checklists index (`ChecklistsIndex.tsx`, styled in `checklists-index.css`; `DESIGN.md`, Checklists index): its posters and their island (`ChecklistPostersIsland.tsx`: the tilt from `src/components/ui/tilt.ts`; the browser progress in `poster-progress-ui.ts`, loaded with `import()` only when `ta-web:progress` exists, which then fetches `GET /api/checklists/poster-progress` once and repaints when the progress changes, so neither the engine nor its data reach a visitor with no progress).
- What it and the menu show comes from `src/lib/checklists/list.ts` (`checklistEntries`, `checklistTeaser`, `checklistNavItems`), read by `queries.ts` (`readChecklists`, `readChecklistTeaser`); the progress data per checklist from `poster-models.ts` and `poster-progress.ts`, over `readPublishedChecklist` (`published.ts`), the cached read the checklist page uses too

## `src/components/dofus/`

The Dofus guides from `DESIGN.md` (Dofus guides components): the guide page parts (`DofusGuideParts.tsx`: header, the sheet with Prerrequisitos, Necesitarás and Recompensas, achievements and quests, checklist card, video, previous and next; the sheet's fold and the numbered quest list come from `AchievementParts.tsx`), the index (`DofusIndex.tsx`) and its island (`DofusIndexIsland.tsx`, search, filters and the cards' tilt from `src/components/ui/tilt.ts`; it imports only `src/lib/dofus-guides/index-search.ts` (`matchesDofus`, dependency-free) and its strings in `index-island-strings.ts`, which `dofusIndexStrings` reuses, so it never pulls in the Dofus guides' or achievements' strings or the media size config: `tests/unit/dofus-index-island.test.ts` checks its import graph. `/guias-dofus` sits close to its 155 KB budget, about 145 KB of script on 2026-11-15), styled in `src/components/achievement/achievement.css` (the guide page: the `/<slug>` route serves quest guides, achievement pages and Dofus guides, and every extra stylesheet is a render-blocking request) and `dofus-index.css` (the index, which imports neither `achievement.css` nor the guides' rich text, so `/guias-dofus` loads one stylesheet of its own)

## `src/components/checklist/`

- The checklist page from prototype A (one file per part: `ChecklistHeader.tsx`, `ProgressStrip.tsx`, `ChecklistTabs.tsx`, `StepList.tsx`, `StepDetail.tsx` with `QuestRow.tsx`, `Needs.tsx` and `Captures.tsx`, `Prerequisites.tsx`, `Totals.tsx`), its island (`ChecklistIsland.tsx`, which only loads `checklist-ui.ts` with `import()`, for the same reason as `progress-ui.ts` below; its strings are in `island-strings.ts` so it never pulls in the panel strings; `step-loader.ts` and `totals-loader.ts` bring the steps and the Objetos tab the page does not carry, see Checklist steps on demand; `progress-ui.ts`, with its strings in `progress-strings.ts`, paints the browser progress on the server HTML, including `data-ck-state` on `main.ck`, which lights the header egg only at 100 percent; the island loads it with `import()`, because the `/<slug>` route ships the island to quest guides, achievement pages and Dofus guides too, which sit close to their 155 KB budget; checklists have 180 KB) and `checklist.css`, which only imports its `checklist-*.css` slices in cascade order.
- The souls checklist (the Ocre) has its own parts (`SoulsParts.tsx`) and island (`SoulsIsland.tsx`, loading `souls-ui.ts`, whose stage and region navigation and URL hash live in `src/lib/checklists/souls-nav.ts`; the Premium soul counter, PREM-6, is painted by `souls-counter.ts` inside that same lazy chunk over the unchanged ISR markup, never in `SoulsParts.tsx` or a shared chunk, and writes only through `setSoulCount`)
- Both islands share the backup, reset and toast code in `progress-shared.ts`.
- The routes are `src/app/(frontend)/[slug]/ChecklistView.tsx` and `SoulsView.tsx`

## `scripts/`

- `db-dev.ts` (embedded Postgres for `pnpm db:dev`)
- `create-migration.ts` (`pnpm migrate:create <name>`: Payload's command, then deletes every schema snapshot but the newest) and `migration-snapshots.ts` (lists and deletes them)
- `hooks/` (git hook scripts run by `lefthook.yml`)
- `import/` (the checklist imports that are still in use; `checklists/` also turns the old checklist data in `tests/fixtures/silvestre-checklist/` into the drafts that the progress parity tests compare against. The Squarespace import, its one-off fixes, `pnpm urls:map` and `pnpm links:legacy` were retired in 2026-12, after the cutover: commit `f861d3e0` still has them)
  - `import-checklist-progression.ts` is `pnpm import:checklist-progresion [--from <file.md>] [--numbering <file.json>]`: the progression checklist from level 1 to 200 (`docs/research/checklist-progresion-1-200.md`) into `checklists` as `checklist-progresion`, a draft «En preparación» on its first import. Each `## Nivel …` heading opens a section on its first step, and each `- [ ] **NNN** · Niv. X · Zone. text` line is a step with its text verbatim (only the bold asterisks go), «Niv. X · Zone» as its `zone`, the Dofus of its «Dofus: …» and the steps of its «Cierra el N» in `closes`. There are no prerequisites: the route starts at level 1, each requirement sits in the step that needs it, and a `##` heading with no steps fails the parse. Each step is anchored to DofusDB quests from its text (`progression-anchors.ts`): the quests it names in «», the quests of the achievement it does («Logro «X»», «Termina el logro «X»»: what is left, only the named ones, «de «A» a «B»» or «salvo «C»»; a row with several quests is a generic row), the Bonta alignment quests by number («Bonta del 5 al 19», from the `Ps=1&Pa=N` criterion) and the quests of the two dungeon series (the vuelta al mundo and the tornado, `DUNGEON_SERIES` in `progression-game.ts`): each dungeon the text does advances the series quest that asks for it, in series order, and one out of order is reported. A quest goes whole in the last step that works on it; earlier it carries its stop («hasta el Director Grunob», «hasta que «X» pida el Nelwynn», ««X» pide la Cripta de Chadalid»), the objective where it stays, matched by the boss, dungeon, NPC or item the text names, and the step that closes it («Cierra el N») carries its row. A stop the text cannot name goes in `progression-stops.ts`, by step key, quest and objective. «Necesitarás» comes from the objectives of each step's part of its quests (`progression-needs.ts`): items delivered (added), shown (once, kept), souls (their «Alma capturada» item; dozens of them, the Ocre's, are one text row) and, where the quest ends, DofusDB's `need.items`; quest items (super type 14) and generic rows bring none. It links the bosses and the NPC of the text as before. Before writing it refuses, listing why, a step with no quest row, prerequisites, a stop that matches no objective, a «Cierra el N» that closes nothing, a stopped quest no later step finishes and a reference («X» (paso N), «Cierra el N («X»)») to a step that does not carry X (`progression-checks.ts`). Each step's `legacyNumber` is its stable key from `docs/research/checklist-progresion-numeracion.json` (its number at the first import, or 301 and up for the second half of a split step), so renumbering keeps its stepId. It gives the card an existing scene and the first six Dofus of its road on its first import; it follows the `importSnapshot` rule (Panel rules), keeps a published checklist published and fails after writing if the stored checklist still has prerequisites Torre kept; dry run unless `--apply`, `--remote` for a database off this machine
  - `import-checklist-captures.ts` is `pnpm import:checklist-captures`: the Ocre souls of the progression checklist (`captures`), from the step table in `import/checklists/progression-captures.ts`, after moving the saved steps to the route where the soul-capture spell comes first (`import/checklists/progression-route.ts`: order, four texts and one zone; everything else in each step stays, because `import:checklist-progresion` keeps the whole list once one step was edited). One save, so restoring the previous version in the panel undoes it. A step that already has souls is left alone; it writes nothing when a step no longer says what the table expects, a monster has no game data or the checklist has an unpublished draft; dry run unless `--apply`, `--remote` for a database off this machine and `--production` on production
- `lhci.ts` (`pnpm test:lhci`)
- `media-sizes.ts` (`pnpm media:sizes`)
- `stale-pages-notice.ts` (the closing notice of the scripts that write public content: stored pages need a restart; see Revalidate on publish)
- `dungeon-notes.ts` (`pnpm data:dungeon-notes`: the dungeon report of `pnpm data:quests`, read-only)
- `refresh-game-data.ts` (`pnpm data:refresh`: refreshes the game data from DofusDB, weekly from the `game-data` service). It starts Sentry first and loads the rest inside, so any failure is reported; the task is in `refresh-game-data-task.ts`
- `seed-site-copy.ts` (`pnpm seed:site-copy`: after the `site_copy` and `navigation` migrations, writes today's text from `src/lib/site-copy/defaults.ts` into every empty field of «Ajustes del sitio», «Portada e índices» and «Navegación», and saves a global nobody saved yet, so Torre owns the text from then on. For «Navegación» it keeps Torre's order and boxes, adds a missing section at the end and, while no featured Dofus is picked, picks the guides with today's three slugs (only if all three exist; otherwise it says which one is missing); never changes a field with a value; dry run unless `--apply`, and `--remote` for a database off this machine)
- `zone-backgrounds.ts` (`pnpm zones:backgrounds`: after the `zone_backgrounds` migration and a `pnpm data:refresh`, which saves the subarea of each quest's start maps, brings from DofusDB the background of every subarea that a published quest guide or achievement page uses and that has none yet, as the panel button does (`src/lib/zones/backfill.ts`); a page with its own background does not count. It lists each subarea with the pages that use it and the map it brought; a subarea DofusDB gives no map for, or a failed download, is listed and makes the run exit 1 after the rest. Idempotent: the renders are found by `media.gameAsset`; dry run unless `--apply`, and `--remote` for a database off this machine)
- `seed-e2e.ts` (`pnpm seed:e2e`: the test guides in `tests/e2e/seed/`, local databases only)
- `clear-data-cache.ts` (deletes the folders where Next would write its data cache and stored pages, after the test seed; the production server does it on every start, see Revalidate on publish)
- `build-icons.ts` (the favicon and iOS icon in `src/app/(frontend)/`, from the emblem and the default theme's colors, Amakna)
- `build-block-thumbnails.ts` (`pnpm panel:block-thumbs`: the block picker thumbnails, see Payload rules)
- `build-game-images.ts` (`pnpm games:images [--upload]`: refreshes the two pools in `src/lib/games/` from DofusDB and writes every game image to `tmp/juegos/`; `--upload` sends the missing ones to `juegos/` in the bucket of `S3_*`)
- `changelog.ts` (`pnpm changelog [<version>]`, see Deploys; its text logic in `changelog-plan.ts` and the merged PRs of a range in `changelog-prs.ts`, both also used by `review-release.ts`)
- `review-release.ts` (`pnpm review:release [--since <ref>] [--dry-run]`: the AI review of a release, with its batching, prompt and report logic in `review-release-plan.ts`)
- `redirects/` (`pnpm redirects:stubs [--from <origin>] [--dry-run] [--cutover]`: the `stubs` section of the redirect table; see Redirects)
- `links-audit.ts` (`pnpm links:audit [--base <url>] [--limit <n>] [--out <dir>] [--cache]`: crawls the sitemap of a live site (production by default) and writes `tmp/links-audit/enlaces.csv` with the «Prerrequisitos» rows, plain-text mentions and quoted «…» names that name a published page without linking it, and the on-site links that are broken, go through a redirect or gave no answer («sin comprobar»); read-only GETs, a report that always exits 0; logic in `links-audit/`)

## `.railway/railway.ts`

- Railway infrastructure as code: the `Postgres` database and the `web` service for the `dev` and `production` environments (build, start, pre-deploy migrations, health check, restart policy, region, variable names), plus production's `game-data` cron and the `db-backup` cron with its `db-backups` volume (daily `pg_dump`, also uploaded to the R2 bucket `ta-db-backups`, with a Sentry cron monitor that alerts on a failed or missed run; `docs/legacy/infra.md`).
- Applied by hand with `railway config apply`; Railway does not read it on deploy.
- Secrets stay in Railway (`preserve()`)

## `.claude/skills/`

- Third-party agent skills, pinned by hash in `skills-lock.json`: `neon` and `neon-postgres` (database work), `diagnosing-bugs` (hard bugs and regressions), `writing-for-agents` (editing skills, `AGENTS.md` or `CLAUDE.md`), `principle-make-operations-idempotent` (scripts and migrations that must survive reruns; user-invoked by name only, with its MIT notice in `principle-make-operations-idempotent.LICENSE`).
- Do not hand-edit; update them with `npx skills update`.
- Where a skill disagrees with this file (language, TDD, commits), this file wins

## `src/components/`

The folders without a row of their own in the table.

- `achievement-admin/`, `checklist-admin/`, `dofus-admin/`, `game-data-admin/`, `metalogro-admin/`, `page-admin/`, `quest-guide-admin/`: the panel components of one collection each (fills from DofusDB, previews, «Dónde se usa»). What several collections share is in `admin/`
- `board/`: the notice board, its page, its panel in the checklists and guides, and the lazy chunks they load
- `community/`: what `/tablero` and `/intercambios` show without an account, with an invented example
- `live/`: the browser side of the live channel shared by the board and the soul trades, downloaded as one chunk by `AccountButton`
- `members/`: the account pages, one folder per tab or page (`entrar/`, `resumen/`, `perfil/`, `personaje/`, `grupo/`, `premium/`, `privacidad/`, `suscripcion/`), and the member's identity in `identity/`
- `mode-toggle/` and `theme-picker/`: light or dark mode, and the class themes
- `offline/`: «Guardar» on a guide, the live part of `/guardadas` and the list of `/sin-conexion`
- `planner/`: the island of `/planificador` and the sample route of its locked view
- `premium/`: the page `/premium`
- `trades/`: the soul trades: the button and marks on the Ocre list (`TradeSlot.tsx`), the panel (`TradePanel.tsx`) and the page `/intercambios` (`TradesPage.tsx`), built from the pieces of `board/`
- `progress-sync/`: the import dialog and the sign-out step that keeps unsent progress
