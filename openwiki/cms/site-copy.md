---
type: data model
title: Site settings, index texts and navigation
description: The «Ajustes del sitio», «Portada e índices» and «Navegación» globals that let Torre edit the site name, description, share image, footer, social links, the home and index copy and the menu sections and featured Dofus, retired texts the panel hides, how empty fields fall back to the built-in text, how pages read them through a cache tag, and pnpm seed:site-copy.
tags: [site-copy, globals, payload, metadata, cache, seed, navigation]
sources:
  - id: openwiki-source-92731ee12f8edc4d50be198e
    resource: repo://scripts/seed-site-copy.ts
  - id: openwiki-source-8b054a832ae70e24221792f3
    resource: repo://src/app/(frontend)/%5B%5B...inicio%5D%5D/page.tsx
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-153285322f1fa0bfb7572570
    resource: repo://src/collections/delete-guard.ts
  - id: openwiki-source-677095b92435a5eb2c7e3b19
    resource: repo://src/components/page-admin/CopyDefaultDescription.tsx
  - id: openwiki-source-39afe86b52965c905da37bef
    resource: repo://src/components/site/nav.ts
  - id: openwiki-source-235314341fcbbcc37ee21742
    resource: repo://src/globals/IndexTexts.ts
  - id: openwiki-source-66dbb4d960232b7c95cf77e8
    resource: repo://src/globals/Navigation.ts
  - id: openwiki-source-67b6d2da80f2712a983f21b4
    resource: repo://src/globals/site-copy-fields.ts
  - id: openwiki-source-d1de97b311dc05e8b68ee137
    resource: repo://src/globals/SiteSettings.ts
  - id: openwiki-source-47d03de2f800a9862b140ec2
    resource: repo://src/lib/site-copy/cache.ts
  - id: openwiki-source-cb3dbcfdf661be407e9f170b
    resource: repo://src/lib/site-copy/defaults.ts
  - id: openwiki-source-7fbcaf4df1ea92f8b9b24efd
    resource: repo://src/lib/site-copy/link.ts
  - id: openwiki-source-70a68757393f697687fb55e0
    resource: repo://src/lib/site-copy/metadata.ts
  - id: openwiki-source-811b90631e6a253e11b290ca
    resource: repo://src/lib/site-copy/navigation.ts
  - id: openwiki-source-8c168032ac363c3936a309f8
    resource: repo://src/lib/site-copy/notice.ts
  - id: openwiki-source-30cca9aed1f14e366d9d50fa
    resource: repo://src/lib/site-copy/queries.ts
  - id: openwiki-source-d5fbbaf4ab99dbf225277e84
    resource: repo://src/lib/site-copy/resolve.ts
  - id: openwiki-source-4cd5acba535d7e293dbbf2dd
    resource: repo://src/lib/site-copy/seed.ts
  - id: openwiki-source-c6f871d2b26d6b93ac1d6d39
    resource: repo://src/lib/site-copy/strings.ts
  - id: openwiki-source-fab989e861c1d7f1b4d790cd
    resource: repo://src/lib/site/cached-read.ts
  - id: openwiki-source-01f990e0303471b855257171
    resource: repo://src/lib/site/data-cache.ts
  - id: openwiki-source-63e66eb6851e06d87751a13b
    resource: repo://src/migrations/20261209_191407_home_notice.ts
  - id: openwiki-source-5d236399122d426024c3c919
    resource: repo://src/migrations/20261224_180000_navegacion_juegos.ts
  - id: openwiki-source-952f6415ff61932455a88a64
    resource: repo://src/migrations/20261224_180100_navegacion_juegos_fila.ts
  - id: openwiki-source-2c52f2852bd8ee553aeace46
    resource: repo://src/migrations/20261225_033107_textos_por_defecto_indices.ts
  - id: openwiki-source-9abf411fee941bfaae1c2e94
    resource: repo://src/migrations/20261225_084755_navegacion_comunidad.ts
  - id: openwiki-source-67c618e7108362294a9a4ec9
    resource: repo://src/migrations/20261225_084800_navegacion_comunidad_fila.ts
  - id: openwiki-source-7357cd664cef0145a7a9ff54
    resource: repo://src/migrations/20261229_042754_navegacion_almanax.ts
  - id: openwiki-source-10c0c31926633ca3468a512a
    resource: repo://src/migrations/20261229_042800_navegacion_almanax_fila.ts
  - id: openwiki-source-84bc16220238d551a6b73ae7
    resource: repo://src/migrations/20261229_160000_navegacion_herramientas.ts
  - id: openwiki-source-45d3a3fa020aa956d217eed4
    resource: repo://tests/e2e/panel-textos.spec.ts
  - id: openwiki-source-6d5181f8350df174de7a3fa0
    resource: repo://tests/integration/navigation.test.ts
  - id: openwiki-source-62728e600bb10c5c92b06a27
    resource: repo://tests/integration/site-copy.test.ts
  - id: openwiki-source-c5fecf663ba0b41d5e883593
    resource: repo://tests/unit/home-notice.test.ts
  - id: openwiki-source-03885279a3ff378ba0ce7104
    resource: repo://tests/unit/navigation.test.ts
  - id: openwiki-source-e143e77e4afab8ee1384b59a
    resource: repo://tests/unit/site-copy-globals.test.ts
  - id: openwiki-source-86595b9ce8f4f0db42624896
    resource: repo://tests/unit/site-copy-seed.test.ts
  - id: openwiki-source-a725082c4dfc2b9a4d985fd5
    resource: repo://tests/unit/site-copy.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Site settings, index texts and navigation

Three Payload globals hold the copy that used to be hard-coded in the frontend's string modules, so Torre can change it in the panel without a deploy:

| Global | Panel label | Slug | What it holds |
|---|---|---|---|
| `SiteSettings` (`src/globals/SiteSettings.ts`) | «Ajustes del sitio» | `site-settings` | What every page shows: the site name and description, the share image, the footer copy and the social links |
| `IndexTexts` (`src/globals/IndexTexts.ts`) | «Portada e índices» | `index-texts` | The home page copy and the title, lead and SEO text of `/metalogros`, `/guias-dofus` and `/checklists` |
| `Navigation` (`src/globals/Navigation.ts`) | «Navegación» | `navigation` | The menu sections (order, names, short phrase, shown or hidden, «Próximamente») and the three featured Dofus of the Planificador card in the header's Herramientas scene |

All three sit in the panel's «Ajustes» group, which the panel menu shows as the «Ajustes» fold in its footer (see [Admin panel](admin-panel.md#the-menu-by-task)). Anyone reads them, because the site reads them as a visitor; a panel account updates them. Each one's `afterChange` hook (`revalidateSiteCopyAfterChange` in `src/globals/site-copy-fields.ts`) expires the `site-copy` cache tag, so the next visit reads the new text.

## The fields

Every text field comes from `copyField(name, label, default)`: a localized `text` or, for long copy, `textarea`, whose `defaultValue` is the built-in text from `src/lib/site-copy/defaults.ts`. A new document therefore opens with the text the site already shows, and Torre edits it in place. `copyField(…, { retired: true })` marks a text the site no longer shows: the panel hides the field (`admin.hidden`) and what Torre wrote stays stored. Under each field, `CopyDefaultDescription` (`src/components/page-admin/CopyDefaultDescription.tsx`) repeats the field's help and says which text the site shows: «Por defecto: «…»» when the field is empty, «Es el texto por defecto.» when it matches, or «Cambiado.» with a «Volver al texto por defecto» button that empties the field.

«Ajustes del sitio» has four unnamed tabs:

- **General**: `name`, `description` and `ogImage`, an upload to Media used as the share image of the home page and the indexes; when it is empty they use the brand card `/og`.
- **Pie**: the `footer` group with the bio, the live, Discord and Ko-fi titles, the live text and the disclaimer. The Discord and Ko-fi texts are retired: the footer shows only their titles.
- **Redes**: the `socials` group with one group per network (`twitch`, `kick`, `youtube`, `discord`, `kofi`), each with a `url` and, where the default has one, a `handle`. The `url` is validated by `validateLinkUrl` (`src/lib/site-copy/link.ts`): empty is fine, otherwise it must be a complete `http://` or `https://` address. The panel field is `LinkUrlField`, which shows that message under the field before saving (see [Panel dashboard and editing aids](panel-editing-aids.md)).

- **Aviso**: the `notice` group, Torre's temporary notice on the home page. It is not built-in copy, so it does not use `copyField`, and empty means no notice: `active` (a checkbox, off by default), `text` (localized, at most 140 characters), an optional `url` with its localized `label` (at most 40 characters) and the `startsAt` and `endsAt` dates with their time. `validateNoticeUrl` (`src/lib/site-copy/notice.ts`) accepts an empty link, a site path such as `/la-fuente` (not `//other.site`) or a complete web address, and the panel field is `NoticeUrlField`, which shows the message under the field; `validateNoticeEnd` refuses an end at or before the start. The `20261209_191407_home_notice` migration only adds columns.

«Portada e índices» has one named tab per page:

- `home`: eyebrow, title, lead and question of the hero; the `areas` group, labelled «Todas las guías», whose only live field is `dofusText`, the «Guías de Dofus» text under the zone map (its `title` and the quests, checklists, classes and dungeons texts belonged to the old areas section and are retired); the guided tour's title, lead, steps and «more» link; the `checklists` group, labelled «Las checklists», with the title and lead of the checklist characters under the hero (built-in «Checklists» and «Elige una, marca lo hecho y ve lo que falta. Sin cuenta, el progreso se guarda en tu navegador.»); and the author section (see [Home page](../frontend/home-page.md)). Each of the areas, tour, checklists and author groups carries a help line that says which part of the home page it writes. The `20261229_121139_home_texts` migration changed only the columns' defaults of the new home texts, so saved text stays.
- `metalogros`: title, lead and an `seo` group (title and description). The built-in title is «Misiones y logros» (SEO title «Misiones y logros de Dofus»); the `20261225_033107_textos_por_defecto_indices` migration changed only the columns' default, so text Torre already saved stays.
- `dofusGuides`: eyebrow, title and `seo`.
- `checklists`: title, lead (built-in «Marca lo hecho y ve lo que falta, de la primera misión al Dofus.»), the message shown with no checklist, and `seo`; the eyebrow is retired. The `20261229_221733_index_checklists_lead` migration changed only the lead's column default.

The delete guard counts `ogImage` as a use of its image, so an image set as the share image cannot be deleted (see [Admin panel](admin-panel.md)). The schema arrived in the `20261115_215951_site_copy` migration.

«Navegación» is described in its own section below.

## Reading them: written text wins, empty falls back

`readSiteSettings` and `readIndexTexts` (`src/lib/site-copy/queries.ts`) read each global as a visitor (`overrideAccess: false`), the share image populated at `depth: 1`, and pass it through `src/lib/site-copy/resolve.ts`:

- `withDefaults(defaults, stored)` walks the default tree and takes, field by field, the stored text when it is non-blank and the default otherwise. Only keys present in the defaults count, so the site never renders a field it does not know.
- `resolveSiteSettings` also drops a social link that is not a web address (a `javascript:` URL, a fragment) back to its default, and turns `ogImage` into `{ url, width, height, alt }` from the original upload, which crawlers and social networks read better than the WebP variants, or `null` without a file.

- `resolveSiteSettings` returns the notice as stored, cleaned by `resolveNotice` (trimmed texts, dates that parse or `null`). Whether it shows is decided at render time by `visibleNotice(notice, now)`: only when `active` is on, the text is not empty and `now` is between `startsAt` and `endsAt` (the end is exclusive). The link is kept only when it is still a valid notice address, with `defaultLinkLabel` when Torre left the label empty. The notice gets an `id`, an FNV-1a hash of its text and link, so a new text shows again to a visitor who closed the previous one; `noticeClosedStyle(id)` is the rule that hides it for whoever closed that `id`.

So clearing a field in the panel brings back the built-in text rather than an empty heading.

`src/app/(frontend)/site-data.ts` caches both reads with `cachedList` (`src/lib/site/cached-read.ts`) under the `site-copy` tag (`SITE_COPY_TAG`, `src/lib/site-copy/cache.ts`) for `DATA_CACHE_REVALIDATE`, one day, as `loadSiteSettings` and `loadIndexTexts`; `loadNavigation` does the same for «Navegación» (see below). Writes made outside the server, such as the seed script, show within a day or at the next deploy.

## Where the site uses them

- The frontend layout's `generateMetadata` returns `metadataBase` plus `siteMetadata(settings)`: title, description, Open Graph with the site name and `es_ES`, and a `summary_large_image` Twitter card. Their image is Torre's `ogImage` when he uploaded one and otherwise the brand card `/og` (`siteShareImage`, see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)); `indexMetadata` gives the three indexes the same image (`src/lib/site-copy/metadata.ts`). The layout passes `settings.socials` to the header and the whole settings object to the footer (see [Site shell and search](../frontend/site-shell-and-search.md)).
- Every `/<slug>` page spreads `openGraphDefaults(settings)` into its Open Graph data, so guides, achievement pages, Dofus guides, standalone pages and checklists share the site name and locale. Their image is their own card (`/<slug>/og`), never the settings image.
- The three indexes build their metadata with `indexMetadata(path, texts.<index>.seo, settings)`: title, description, canonical path and Open Graph. Their components take the index texts as a prop and fall back to `indexTextDefaults` when rendered without them (in tests and the component catalog). See [Metalogros index](../achievements/metalogros-index.md), [Dofus guides index](../dofus-guides/dofus-guides-index.md) and [Checklists index](../checklists/checklists-index.md).
- The account pages that explain themselves without a session (`/tablero`, `/intercambios`, `/planificador`) build theirs with `placeMetadata`: `indexMetadata` plus `noindex, nofollow` unless member accounts are open to everyone (`membersMode` is `on`), as the sitemap lists them.
- The home page reads `texts.home` for its hero, the checklist characters (`home.checklists`), the zone map (`home.areas.dofusText`), the tour and the author section, and passes `visibleNotice(settings.notice, now)` to the hero, which shows it as Torre's speech bubble above his question (see [Home page](../frontend/home-page.md)).

## «Navegación»: the menu sections and the featured Dofus

«Navegación» decides what the header, the mobile sheet, the footer's «Explorar» column and the home page's map show of the eight site sections (`NAV_SECTION_KEYS`: `misiones`, `dofus`, `checklists`, `comunidad`, `juegos`, `almanax`, `clases`, `mazmorras`). It holds Torre's choices only; each section's address and icon stay in code (`SECTION_CODE` in `src/components/site/nav.ts`), because they depend on routes and on the game art. The `comunidad` key is shown as «Herramientas» (built-in phrase «Para planear, jugar y encontrar con quién.»); the key keeps the name it had when it only gathered the board and the soul trades. It has no page of its own: its header scene only gathers the tools (`src/components/site/hand/cards.ts`), so its `href` is unset, and `openSections` keeps only the sections with a page and without «Próximamente». Almanax links to `/almanax` with the Dolmanax egg as its icon.

- **`sections`**: an array with exactly one row per section (`minRows` and `maxRows` both equal to the number of sections, starting from `navigationDefaults.sections`). Each row has a read-only `key`, the localized `label` (the menu button), `title` (the full name, used in the footer, the menu panel, the mobile sheet and search) and `description` (the short phrase under the name in its header scene and the sheet), a «Sale en la web» checkbox (`visible`) and a «Próximamente» checkbox (`soon`). Every section, Checklists included, has its own menu button and phrase. A section with «Próximamente» does not show on the site until Torre unticks it. Dragging the rows sets the order. `validateNavSections` refuses a save with a section missing or repeated; a section is hidden by unticking «Sale en la web», not by deleting its row.
- **`featuredDofus`**: up to three Dofus guides (`relationTo: 'dofus-guides'`, no creating from the picker). `validateFeaturedDofus` accepts three or none.

`resolveNavigation(stored)` (`src/lib/site-copy/navigation.ts`, pure code) turns the stored global into what the site renders:

- Rows follow Torre's order; the first row of each key counts, unknown or repeated keys are ignored, and a missing section is appended in the usual order.
- An empty text or an unset checkbox takes the built-in value from `navigationDefaults`. Hidden sections are dropped, and each remaining row becomes a `Section` through `navSection`, which adds the code-owned address and icon.
- The featured eggs come from the chosen guides as a visitor sees them: an unpublished guide, or one without an egg (Torre's or its item's, with its correction), is dropped, and with none left the Planificador card of the Herramientas scene shows the three default eggs (`DOFUS_FEATURED`).

`readNavigation` reads the global with `draft: false` and `overrideAccess: false`, populating only the guide's name, egg and item at `depth: 3`. `loadNavigation` caches it under both the `site-copy` tag (saving the global expires it) and the `dofus-guides` tag (a featured guide or its egg changing expires it). With the built-in values, the site renders the same menu as before the global existed, plus Herramientas, Juegos (the games under `/juegos`, see [Games and ladder](../members/games-and-ladder.md)) and Almanax (see [Almanax](../pages/almanax.md)) after Checklists; Clases and Mazmorras start as «Próximamente» and stay off the site. The delete guard refuses to delete a Dofus guide the global features. The schema arrived in the `20261116_115937_navigation` migration. The Juegos section came later in two migrations, because Postgres does not let a transaction use an enum value it just added: `20261224_180000_navegacion_juegos` adds `juegos` to the key enum before `clases`, and `20261224_180100_navegacion_juegos_fila` inserts its row, with the built-in texts, into a «Navegación» Torre already saved. The row goes before the first «Próximamente» section, or last when none is left, and only where no `juegos` row exists, so running it twice adds nothing. Without that row the site would still show Juegos (a missing section is appended), but the panel would refuse every save for a missing section. Comunidad followed the same way: `20261225_084755_navegacion_comunidad` adds the key, and `20261225_084800_navegacion_comunidad_fila` inserts its row before Juegos (or before the first «Próximamente» section, or last) and rewrites the built-in Dofus phrase, which no longer names the checklists, only where Torre had not changed it. Almanax came the same way (`20261229_042754_navegacion_almanax` adds the key before `clases`, `20261229_042800_navegacion_almanax_fila` inserts the row before the first «Próximamente» section, or last). `20261229_160000_navegacion_herramientas` then renames the saved Comunidad row to «Herramientas», changing its label, title and phrase only where they still hold the old built-in text, and its `down` restores them. How the shell uses the result is in [Site header, footer and search](../frontend/site-shell-and-search.md) and [Home page](../frontend/home-page.md).

## Seeding the built-in text

A global that nobody has saved has no row: Payload returns each field's `defaultValue`, but nothing is stored. `pnpm seed:site-copy [--apply] [--remote] [--production]` (`scripts/seed-site-copy.ts`, logic in `src/lib/site-copy/seed.ts`) writes the built-in text into every empty field of the three globals so Torre sees it in the panel.

- It refuses a remote database without `--remote` and production without `--production` before starting Payload (`databaseScriptRefusal`).
- `copyFills` lists the empty text fields with their path and default. A global never saved counts as all empty and is saved whole.
- Without `--apply` it only prints what it would fill. With it, it updates each global with `withDefaults(defaults, stored)`: written text stays as it is and non-text fields such as the share image are not sent, so Payload leaves them alone. A rerun fills nothing.
- «Navegación» goes through `navigationSeed` instead: it fills the empty names and phrases of each section, appends any missing section in the usual order, keeps Torre's order and checkboxes, and, when no featured Dofus is chosen, picks the guides of the three default eggs by slug, only if all three exist; otherwise the report notes the missing slugs.

## Tests

- `tests/unit/site-copy.test.ts`: `withDefaults`, `copyFills`, social link fallback, the share image and the metadata helpers.
- `tests/unit/site-copy-globals.test.ts`: the two globals' fields, defaults, access and hooks.
- `tests/unit/site-copy-seed.test.ts`: the seed plan and report, «Navegación» included.
- `tests/unit/navigation.test.ts`: `resolveNavigation`, the two validators and the global's config.
- `tests/integration/navigation.test.ts`: access, refused saves, what the site reads (order, names, checkboxes, featured eggs of published guides only) and the seed against a real database.
- `tests/e2e/panel-navegacion.spec.ts`: changing the Dofus phrase of the mobile menu in «Navegación».
- `tests/integration/site-copy.test.ts`: reading and seeding against a real database.
- `tests/e2e/panel-textos.spec.ts`: editing the copy in the panel and seeing it on the site.
