---
type: subsystem
title: Admin panel for editors
description: How the Payload panel is shaped for Torre, a non-technical editor - plain Spanish labels, branding and look, the menu by task with its Ctrl K search, list columns, custom admin components, admin and editor roles with a last-admin guard, refusal to delete anything a guide still references or any game art, and fields that lock once saved.
tags: [payload, admin, access-control, roles, panel, editors]
sources:
  - id: openwiki-source-750b3203ca7354c8d81efdbc
    resource: repo://src/app/(payload)/_panel-look.scss
  - id: openwiki-source-54dc13df301cba186b948930
    resource: repo://src/app/(payload)/custom.scss
  - id: openwiki-source-05f379ec302676e4aba3f51c
    resource: repo://src/collections/AchievementGroups.ts
  - id: openwiki-source-931b952fdbc6f599d8c88e75
    resource: repo://src/collections/AchievementPages.ts
  - id: openwiki-source-af1b36147b93bb86b523cca5
    resource: repo://src/collections/BetaTesters.ts
  - id: openwiki-source-bace80e7330972a9373885ea
    resource: repo://src/collections/bulk-delete.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-153285322f1fa0bfb7572570
    resource: repo://src/collections/delete-guard.ts
  - id: openwiki-source-708be0163b21a8d064e79c3c
    resource: repo://src/collections/DofusGuides.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-14b74cda6fb31c51d7062a0d
    resource: repo://src/collections/locked-once-saved.ts
  - id: openwiki-source-d58a4d3cf178bb2fa2e94831
    resource: repo://src/collections/Media.ts
  - id: openwiki-source-85b41a41ce498767de963f3a
    resource: repo://src/collections/Pages.ts
  - id: openwiki-source-24de97f928cdb5ae90f176b5
    resource: repo://src/collections/published-collection.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-899ad2bd146eda3e8bb742c7
    resource: repo://src/collections/section-pages.ts
  - id: openwiki-source-4563c6781f32461806ff9616
    resource: repo://src/collections/SubAreas.ts
  - id: openwiki-source-e6cb636dcd28fbd601425b03
    resource: repo://src/collections/text-images.ts
  - id: openwiki-source-c46dfd6e94656494b7d9df7b
    resource: repo://src/collections/Users.ts
  - id: openwiki-source-7834544f2cfc329896de2899
    resource: repo://src/components/admin/comments/CommentsView.tsx
  - id: openwiki-source-1181840c401cb36b31684d1e
    resource: repo://src/components/admin/comments/moderation.ts
  - id: openwiki-source-47d09a9f7525a846c6ab8325
    resource: repo://src/components/admin/devices/DevicesView.tsx
  - id: openwiki-source-9c29df45aa57f79a56b28bed
    resource: repo://src/components/admin/DocContext.tsx
  - id: openwiki-source-3b7148382a5bade845ffc38f
    resource: repo://src/components/admin/list-cells/ListCells.tsx
  - id: openwiki-source-003d0ad6953797a2a52dad58
    resource: repo://src/components/admin/members/actions.ts
  - id: openwiki-source-14fe6c265924f898b78b553d
    resource: repo://src/components/admin/members/MembersView.tsx
  - id: openwiki-source-31e54893ff7bbbb49a9ad595
    resource: repo://src/components/admin/OptionCards.tsx
  - id: openwiki-source-a6f7850bb05f459dc71c9f8e
    resource: repo://src/components/admin/panel-nav/PanelNav.tsx
  - id: openwiki-source-7c0b810221c83d2a75751bdf
    resource: repo://src/components/admin/panel-nav/PanelSearch.tsx
  - id: openwiki-source-ae94d93f6d25a1bfb52dac16
    resource: repo://src/components/admin/PanelNote.tsx
  - id: openwiki-source-b3e5a101dc3bb27b242618da
    resource: repo://src/endpoints/panel-search.ts
  - id: openwiki-source-0dfc60e4771d54c856d97933
    resource: repo://src/globals/ChecklistsIndex.ts
  - id: openwiki-source-66dbb4d960232b7c95cf77e8
    resource: repo://src/globals/Navigation.ts
  - id: openwiki-source-67c797ddc290945d656fe38f
    resource: repo://src/lib/achievements/list-columns.ts
  - id: openwiki-source-0fab52c266af4d550e1f149b
    resource: repo://src/lib/admin/item-picker.ts
  - id: openwiki-source-94e2f9e375bd23f24e192e98
    resource: repo://src/lib/admin/locked-row.ts
  - id: openwiki-source-8a09c0e8de4b986116a79a15
    resource: repo://src/lib/admin/nav-strings.ts
  - id: openwiki-source-6cc84e4f65d081d12bad77c7
    resource: repo://src/lib/admin/panel-nav.ts
  - id: openwiki-source-c897d8a6cca367ca33b21b76
    resource: repo://src/lib/admin/panel-search.ts
  - id: openwiki-source-9d056b50271cc5d3275bd3d9
    resource: repo://src/lib/admin/references.ts
  - id: openwiki-source-589bfa7373a4546b25115691
    resource: repo://src/lib/admin/strings.ts
  - id: openwiki-source-b6a9a06fb0255bcec12f7a27
    resource: repo://src/lib/members/grants.ts
  - id: openwiki-source-3adf5daf916797fac221f9d0
    resource: repo://src/lib/site/panel-host.ts
  - id: openwiki-source-eef382014dab05eebcc3a76a
    resource: repo://src/lib/support/panel.ts
  - id: openwiki-source-283eae30e65b21a6738bd616
    resource: repo://src/migrations/20261114_011851_users_roles.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-7da6adea234eeecb4f217f67
    resource: repo://tests/integration/delete-references.test.ts
  - id: openwiki-source-af04d6dd2bdf9fdf9c68bf97
    resource: repo://tests/integration/panel-roles.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Admin panel for editors

The Payload panel at `/admin` is where Torre, who came from Squarespace and is not technical, writes every guide. The panel conventions come from the backlog items A-01 to A-23 in `docs/research/backlog.md`. They fall into four groups: how the panel speaks, who can do what, what cannot be deleted, and which fields lock. The dashboard, the panel guide, the publish status line, form tabs, step pickers and the accessibility fixes are covered in [Panel dashboard and editing aids](panel-editing-aids.md).

## How the panel speaks

- **Plain Spanish, with tú and no jargon.** Labels, descriptions and messages live in `src/lib/admin/strings.ts` (`panelStrings`) and collection strings files. The slug field is «Dirección en la web» (`SLUG_LABEL` in `src/collections/slug-field.ts`); Torre's `state` field is «Visible en la web». `panelStrings.translations` overrides some of Payload's own Spanish words, so the header's «Estado» only means Payload's publish status («Borrador, sin publicar», «Publicado en la web», «Con cambios sin publicar»).
- **Collection groups.** Each collection still names its Payload group through `panelStrings.groups`, in the order of the `collections` array in `src/payload.config.ts` (the dashboard and the tests rely on it), though the side menu now arranges entries by task (see [The menu by task](#the-menu-by-task)): «Contenido» (quest guides, achievement pages, metalogros, Dofus guides, checklists, standalone pages, class pages («Clases»), dungeon pages («Mazmorras»), and the «Índice de guías de Dofus» and «Índice de checklists» globals), «Imágenes» (media), «Datos del juego» (quests, items, monsters, dungeons, NPCs, subareas, achievement categories, achievements and «Refrescos de datos») and «Ajustes» (redirects, panel accounts, the «Testers de la beta» list, and the «Ajustes del sitio», «Portada e índices», «Navegación» and «Publicidad» globals). The game data group lost its «(solo lectura)» suffix when quests, items, monsters, dungeons, NPCs and achievements gained the editable «Corrección de Torre» group (see [Torre corrections to DofusDB data](../data/torre-corrections.md)); their DofusDB fields stay read-only. Subareas are the other exception: an admin edits only their zone background («Fondo de la zona» and «Mapa del fondo»), and `scopeSubAreaWrite` puts every other field back to its saved value on a panel update (see [Zone background](../frontend/zone-background.md)).
- **Hidden until it means something.** Every collection sets `hideAPIURL: true`. With one locale, `src/app/(payload)/custom.scss` hides the locale switch (`.localizer` and the header's `.localizer-button`, which pushed a guide form 76px past a phone screen) and the «— Español» suffix of localized fields; `tests/unit/admin-panel-config.test.ts` fails if a second locale is added without removing that rule. The header breadcrumb (`.app-header__step-nav-wrapper`) shrinks and clips on a phone instead of pushing the account button off screen.
- **Branding.** `PanelBrand.tsx` replaces Payload's logo and icon with the Torrente Arcano emblem and adds a welcome above the login form; the panel uses the site's icons and a title suffix.
- **No Gravatar.** `admin.avatar` is `'default'`, so the panel never asks gravatar.com for an avatar built from each account's email hash; an editor's email is personal data that stays out of a third party.
- **A line per collection.** `withPanelDescriptions` (`src/lib/admin/panel-guide.ts`) puts one plain sentence above each collection's list saying what it holds.
- **Look.** `src/app/(payload)/_panel-look.scss` (imported by `custom.scss`) sets Lexend, the site's UI font, on what is interface (titles, menu, buttons, labels, tabs and table headers) and rounder corners on buttons, fields and cards; the text Torre writes keeps Payload's system font. `_panel-nav.scss`, `_panel-route.scss` and `_panel-guide.scss` style the menu, the achievement route editor and the panel guide.

## The menu by task

`admin.components.Nav` in `src/payload.config.ts` replaces Payload's side menu with `PanelNav` (`src/components/admin/panel-nav/PanelNav.tsx`). It keeps Payload's pieces (`NavWrapper` for the phone drawer, `NavHamburger` and `Logout`) and shows the same entities Payload would: `pickNavEntities` keeps the visible collections and globals the account can read and drops those with `admin.group: false`, so hiding something still works. Only the arrangement changes, through the pure `buildPanelNav` (`src/lib/admin/panel-nav.ts`), which sorts by what Torre does:

| Section | Entries |
|---|---|
| (top) | «Pendiente», the dashboard, active only on `/admin` itself |
| «Escribir» | quest guides, achievement pages, metalogros, Dofus guides and checklists, each with its icon, then «Comentarios» for accounts that moderate comments (with the number waiting for review), then the fold «Más páginas» (class pages, dungeon pages, standalone pages and the two index globals) |
| «Recursos» | media, then the fold «Datos del juego» (quests, achievements, items, monsters, dungeons, NPCs, subareas, achievement categories and «Refrescos de datos») |
| «Otros» | anything in no list, with Payload's name and in config order, so nothing is lost |
| (footer) | the fold «Ajustes» (the three site globals, «Publicidad», redirects, panel accounts and «Testers de la beta», plus «Cuentas de la web» at `/admin/miembros` and «Cuentas por dispositivo» at `/admin/dispositivos` for admins only) and the panel guide at `/admin/guia` |

`PanelNav` passes `buildPanelNav` whether the signed-in account is an admin (`isAdminUser`); only then does «Ajustes» end with the «Cuentas de la web» (`NAV_MEMBERS_PATH`) and «Cuentas por dispositivo» (`NAV_DEVICES_PATH`) links. That page is a custom Payload view (`admin.components.views.members` in `src/payload.config.ts`, `MembersView`) that lists every member account with its Premium and until when it lasts. An admin searches by name or email, sorts (newest, oldest, last visit, Premium ending first), filters (all, with Premium, without, blocked) and pages through them, and from each row grants beta Premium, revokes a Premium given by hand or by a Ko-fi donation (`REVOCABLE_SOURCES`), and blocks or unblocks the account. Above the list, a folded «Apoyos sin cuenta» box shows, oldest first and at most 100, the Ko-fi payments still kept that no account claimed (`waitingPayments` in `src/lib/support/panel.ts`), with the payer's name, amount, date and reference; typing the email of an account and sending the form (`assignPaymentAction`, `assignPayment`) gives that payment's Premium to the account without asking it to verify, because an admin decides (see [Ko-fi support](../members/kofi-support.md)). It ships no JavaScript of its own: search and sort are a GET form, filters and pages are links, and every change is a server action. The view and its server actions check the admin role again on the server, and an editor who opens the address gets no database query. See [Premium entitlements and billing](../members/premium-and-billing.md). «Cuentas por dispositivo» (`admin.components.views.devices`, `DevicesView`) works the same way: it lists the browsers that created two or more member accounts and lets an admin block or unblock an account with server actions (see [Sign-up limits and blocks](../members/sign-up-limits-and-blocks.md)). The «Publicidad» global is described in [Advertising](../operations/advertising.md).

For an account that can moderate comments (`canModerateComments`: an admin, or an account with «Moderar comentarios»), `PanelNav` also counts what waits for review (`pendingFor`: the comments, plus the board's and soul trades' reports when those features are on; a database failure leaves the menu without a number) and `buildPanelNav` adds «Comentarios» (`NAV_COMMENTS_PATH`, `/admin/comentarios`) right after checklists, with that count as a badge. The page is the `comments` custom view (`CommentsView`), the moderation queue; its server actions check the permission again on every call. With the notice board (C1) or soul trades (C2) turned on, the same view adds their queue (`?ver=tablero`, `?ver=intercambios`) with only the reported and hidden tabs, because the rest are private conversations; turned off, they are not named. See [Quest guide comments and moderation](../members/quest-comments.md), [Notice board](../members/notice-board.md) and [Soul trades](../members/soul-trades.md).

«Testers de la beta» (`src/collections/BetaTesters.ts`) is the closed-beta email list Torre edits: every panel account can read and change it, and each change invalidates the server's cached copy. See [Member accounts and sign-in](../members/accounts-and-auth.md#modes).

A fold opens on its own only when the open page is inside it (`isActivePath`). Labels come from `navStrings` (`src/lib/admin/nav-strings.ts`), falling back to Payload's. `PanelNavClient` renders the folds and the active entry.

### The panel search

The menu's «Buscar en el panel» button (`PanelSearch.tsx`) opens a dialog (`PanelSearchDialog.tsx`), also with Ctrl K (⌘ K on a Mac) or «/» outside a field. The dialog waits briefly after typing, asks `GET /api/panel-search?q=` (`src/endpoints/panel-search.ts`) and moves through the results with the arrow keys.

The endpoint answers 401 without a panel account and otherwise reads as that account, so what it cannot read does not show, with `Cache-Control: no-store` because drafts change on every save. It keeps the first 80 characters of the query (`SEARCH_MAX_LENGTH`) and matches every word, ignoring accents and case, against achievement pages, quest guides, metalogros, Dofus guides, checklists, standalone pages, class pages and dungeon pages, drafts included, each result with its state («borrador», «en preparación», published). It also lists quests of achievement pages that have no guide yet («Misiones sin guía», up to `UNGUIDED_CAP`), «Crear» shortcuts to the create view of each collection the account can create, and an «Ir a» shortcut to the panel guide. Results come grouped in a fixed order, at most five per group (`SEARCH_LIMITS`). The collections are read whole: a cap per collection left out the guides past the first thousand in alphabetical order, whose quests then showed as without a guide. A group that fails is logged and comes back empty without breaking the others. Without a query only the shortcuts show.

### List columns

Two `ui` fields add columns to lists without storing anything, rendered by server cells in `src/components/admin/list-cells/ListCells.tsx` that read as the viewing account once per request (React `cache`) for every row; their pure logic is `src/lib/achievements/list-columns.ts`:

- `achievement-pages` → «Misiones con guía» (`GuideCoverageCell`): «3 de 7», the page's distinct quests with a published guide, with a bar.
- `quest-guides` → «Logro» (`GuidePlaceCell`): the first achievement page that holds the guide's quest and where, «El monárquico · paso 4 · vía No traidor», read from each page's latest draft, or «Sin logro».

AGENTS.md prefers admin config over custom components. The custom ones live in `src/components/admin/`, with their strings and pure logic in `src/lib/admin/`; adding one requires `pnpm generate:importmap`:

| Component | Where it shows | What it does |
|---|---|---|
| `RowLabels.tsx` | Array rows | Labels rows by their text instead of «Paso 17»: a checklist step by its first segment or its zone, a segment by its kind and text, other rows by a text or relationship field (`src/lib/admin/row-labels.ts`) |
| `SlugDescription.tsx` | Under «Dirección en la web» | Shows the full public address live, or the message saving would give when the slug cannot be saved (`src/lib/admin/slug.ts`) |
| `CopyValueDescription.tsx` | A checklist step's identifier | A copy button, so Torre can paste a stepId into «Pasos que termina» |
| `LockedOnceSavedText.tsx` | A checklist prerequisite's key | Editable in a new row, read-only once saved |
| `PanelBrand.tsx` | Login and navigation | Logo, icon and login welcome |
| `Dashboard.tsx`, `PanelGuide.tsx` | `/admin` and `/admin/guia` | The «Pendiente» dashboard and the panel guide |
| `panel-nav/` | The side menu | The menu by task and the panel search (above) |
| `list-cells/ListCells.tsx` | Achievement page and quest guide lists | «Misiones con guía» and «Logro» columns (above) |
| `achievement-route/`, `quest-picker/` | An achievement page's quests; a quest guide's quest | The route editor and the quest picker (see [Achievement data model](../achievements/achievement-data.md) and [Panel dashboard and editing aids](panel-editing-aids.md)) |
| `PublishStatus.tsx` | Sidebar of editorial documents | The one-line publish status |
| `StepOutline.tsx`, `StepRefField.tsx`, `StopObjectiveField.tsx` | A checklist's steps | Reorder steps; pick steps by name and stop objectives by text |
| `ColorField.tsx` | Color fields | A color picker in front of Payload's text field |
| `DocContext.tsx`, `PanelNote.tsx`, `OptionCards.tsx` | The top of metalogro, Dofus guide, checklist, page and class/dungeon forms; banners; select fields | The shared writing kit: what the document is and where it shows (with links to its public addresses), a one-time note instead of a note under every field, and a select drawn as cards with one line of help each (see [Panel dashboard and editing aids](panel-editing-aids.md#the-writing-kit)) |
| `PanelA11y.tsx` | Provider around the panel | Names for Payload controls that have none |
| `item-picker/` | Under item relationship fields (quest guide rewards and needs, Dofus guide items, achievement page rewards, checklist needs) | «Buscar un objeto»: find an item of the stored game catalog by name and pick it (see [DofusDB item picker](dofusdb-item-picker.md)) |

The dashboard, the panel guide, `PublishStatus`, the step fields, `ColorField` and `PanelA11y` are described in [Panel dashboard and editing aids](panel-editing-aids.md).

## Roles

Panel accounts (`src/collections/Users.ts`) have a `role`, `admin` or `editor` (`PANEL_ROLES` in `src/collections/editorial-access.ts`), and a `moderateComments` checkbox («Moderar comentarios», off by default) that only an admin can set, whose help text also names the board or the soul trades when those features are on; an admin moderates comments without it. Members of the site use Better Auth, not this collection.

| Action | Editor | Admin |
|---|---|---|
| Create, edit and publish content | Yes | Yes |
| Delete media, achievement pages, metalogros | No | Yes |
| Delete a quest guide with a non-empty `originalUrl`, or a Dofus guide or checklist with `importSnapshot` (made by an import) | No | Yes |
| Delete content made by hand | Yes | Yes |
| Change a locked field once saved | No | Yes |
| Read and edit accounts | Only their own, without changing their role | All |
| Create, delete and unlock accounts | No | Yes |
| Give the «Moderar comentarios» permission | No | Yes |
| Moderate comments | Only with «Moderar comentarios» | Yes |

`adminOrNotImported(marker)` builds the delete rule for collections whose documents can carry an import marker (written by the Squarespace imports, retired in commit `95a95917c`, and still by the checklist loader): an admin deletes anything; an editor gets a `where` that matches only documents whose marker is empty (a blank `originalUrl` counts as empty). A duplicate drops the marker (`clearOnDuplicate`, a `beforeDuplicate` field hook that returns `null`, so Payload does not keep the value), so the copy belongs to the editor who made it; the same hook clears a link field that only one document may hold (`unique`), which the copy could not save otherwise. An account without a role, such as a session from before roles, is not an admin (`isAdminUser`).

The markers themselves are guarded by `importMarkerAccess` (`{ read: isPanelUserField, update: isAdminField }`): only an admin can change `originalUrl` or `importSnapshot`, and only a panel account can read them, so the public API neither returns them to a visitor nor filters by them (the server still reads them without an account for the import and the hooks). An editor who emptied one through the API could otherwise delete what the import created, or make the next import treat the document as if it had no snapshot. Payload keeps the saved value when an editor sends another. The import writes without an account, and a copy still loses the marker through `clearOnDuplicate`. Quest guides, Dofus guides, checklists, achievement pages, standalone pages, class and dungeon pages and the checklists-index global all use it.

**Account rules.** A new account defaults to `editor`. `firstAccountIsAdmin`, a `beforeChange` hook, makes the first account (created in `/admin` on an empty database) an admin, or nobody could manage the others. `keepAnAdmin`, a `beforeOperation` hook, refuses any delete or role change, single or bulk, that would leave no admin. It runs once per operation because Payload runs a bulk operation's per-document hooks in parallel, where a per-document check could let every admin go. The role is saved to the JWT. The login locks an account for 10 minutes after 5 failed attempts, pinned explicitly because dev is public. The session cookie settings come from `panelAuth` (`src/lib/site/panel-host.ts`): a host-only cookie, Secure when the panel (or, without one, the site) runs on https, and SameSite Lax because Cloudflare Access sends the browser back to the panel with a cross-site navigation. When `PANEL_URL` is set, `payload.config.ts` also takes `serverURL` and `csrf` from it, so the panel's emails link to that host and a session only counts for requests from it (see [Panel host](../operations/panel-host.md)). Migration `20261114_011851_users_roles` made every account that existed then an admin.

## Nothing a guide points at can be deleted

Deleting something a guide uses used to leave a hole with no warning (A-17). `refuseReferencedDelete(target)` in `src/collections/delete-guard.ts` is a `beforeDelete` hook on media, achievement pages, metalogros, quest guides, Dofus guides and standalone pages. `REFERRERS` lists, for each target, the collections and exact field paths that hold a reference:

| Target | Referenced from |
|---|---|
| `media` | a quest guide's `background` and body images, an achievement page's `background`, a subarea's zone background (`subareas.background`), a Dofus guide's `videoPoster`, `egg` and body images, a standalone page's body images, a class page's PVM and PVP build images and body images, a dungeon page's body images, the `correction.image` of NPCs, monsters, items, achievements and dungeons, a checklist step's figure image, icon and banner, a checklist's index card scene and NPC, any image inside a rich text (below), the scene and egg of the checklists index teaser, and the «Ajustes del sitio» share image (`ogImage`) |
| `achievement-pages` | Dofus guide achievement parts |
| `quest-guides` | Dofus guide quest parts and the guides of their own quest rows (`parts.ownQuests.guides`, `parts.achievements.ownQuests.guides`), a metalogro's `guides`, an achievement page's `prerequisites.guide`, a checklist step segment's `guide` (`steps.segments.guide`) |
| `achievement-groups` | an achievement page's `group` |
| `dofus-guides` | a checklist's `dofusGuide`, its steps' `dofus` and its card's `crown`, and the featured Dofus of the «Navegación» global |
| `pages` | a standalone page's `parent` («Va dentro de») |

For every referrer it queries both the published documents and the latest drafts (a draft published later would leave the same hole), all at once, each limited to 10 names plus a total. In a collection with drafts the published query skips documents whose `_status` is still `draft`, because a never-published document's row keeps what it had when created and its later drafts live only in its versions. A guide in both lists counts once. When a page and the pages inside it are deleted in one bulk operation, the inner pages do not count against the outer one (`pagesDeletedTogether` in `src/collections/bulk-delete.ts`), and a refused page delete names the pages to move out first («Esta página tiene 2 páginas dentro: …»). Globals have no drafts and cannot be queried, so `GLOBAL_REFERRERS` lists their paths and the hook reads each global whole (today the `checklists-index` teaser's scene and egg, named «Índice de checklists», the `site-settings` share image, named «Ajustes del sitio», the `dofus-guides-index`, named «Índice de guías de Dofus», only through images in its texts, and the `navigation` featured Dofus guides, named «Navegación»). A path can hold a list, as `featuredDofus` does, and the hook compares every ID in it. If anything refers to the target, the hook throws a 409 with a message naming up to 10 guides or globals and the count («Esta imagen sale en 4 guías: …», `src/lib/admin/references.ts`).

Images inside rich text have no field path: Lexical JSON is a tree Payload cannot query, and in a blocks field Payload looks only at the first block that has the field. So for a media target `textImageUses` (`src/collections/text-images.ts`) asks Postgres directly. It finds every `jsonb` column of a `_locales` table (all editor texts are localized) and follows the foreign keys from a block up to its document or version, so a text column added later is found without changes; an integration test fails when a collection or global with texts is missing from `REFERRERS` or `GLOBAL_REFERRERS`, since only those are asked. One `jsonb_path_exists` query per column, joined with `union`, looks at any depth for an upload node pointing at the media id or a video block whose `poster` is it, in the document's own row or in its latest version, using the open transaction's connection when there is one. Each referrer then adds those document ids to its query (the row ids to the published query, the latest-version ids to the drafts query), a referrer with no paths (metalogros) is asked only about its texts, and a global counts when one of its texts holds the image. When no text column is found the hook fails rather than allowing the delete. A new relationship or upload field that points at one of these collections must add its path to `REFERRERS`.

**Game art.** `refuseGameAssetDelete` refuses, for any request with a user, to delete media with `gameAsset` set: item and achievement icons, monster images and NPC renders that the DofusDB refresh imported and game data links. Trusted jobs without a user can still delete it.

## Fields locked once saved

Some fields break data when edited (A-23). Each says why in its help text (`panelStrings.locks`).

**`lockedOnceSet(name)`** (`src/collections/editorial-access.ts`) is a field `access.update` rule: anyone fills the field while it is empty; once it holds a value only an admin can change it, and Payload silently keeps the saved value when an editor sends another. It guards `order` (quest guides do not have one; achievement pages, metalogros, Dofus guides and checklists do) and the DofusDB link of each editorial collection: `quest` on quest guides, `achievement` on achievement pages, `category` on metalogros, `dofus` on Dofus guides. `order` moves the page in lists and menus; the link feeds every autofilled field.

**`keepSavedValue`** (`src/collections/locked-once-saved.ts`) guards a checklist prerequisite's `key`, which holds every member's tick for that row, so it never changes once saved, for anyone. It finds the saved row by its id across every group, since dragging a row elsewhere does not make it new (`src/lib/admin/locked-row.ts`). Payload gives a fresh id to a row that arrives without one before any field hook runs, which would make it look new; `rememberRowsWithoutId`, a `beforeOperation` hook that sees the raw request, records those rows in `req.context` so they cannot replace a saved row's key.

## Tests

- `tests/integration/panel-roles.test.ts` and `tests/integration/users-access.test.ts`: who can do what, the first-account and last-admin rules, and imported content.
- `tests/integration/users-roles-migration.test.ts`: existing accounts become admins.
- `tests/integration/delete-references.test.ts`: the delete guard across collections and drafts, and images inside texts: a quest guide's steps and notices at any depth, a metalogro, the Dofus guides index, a draft that is not published, a list row id that is not an image, every collection with texts being searched, and only `_locales` tables.
- `tests/integration/field-locks.test.ts`: `lockedOnceSet` and the prerequisite key.
- `tests/unit/delete-guard.test.ts`, `admin-references.test.ts`, `admin-locked-row.test.ts`, `admin-row-labels.test.ts`, `admin-slug-problem.test.ts`, `admin-components.test.tsx` and `admin-panel-config.test.ts`: the pure pieces and the config.
- `tests/unit/panel-nav.test.ts`, `tests/unit/panel-search.test.ts`, `tests/integration/panel-search.test.ts`, `tests/unit/list-columns.test.ts` and `tests/unit/list-cells.test.tsx`: the menu model, the search (including odd queries) and the list columns.
- `tests/e2e/panel.spec.ts`, `tests/e2e/panel-papeles.spec.ts` and `tests/e2e/panel-navegacion.spec.ts`: the panel in a browser, including the roles and the menu with its search.
- `tests/integration/comment-moderators.test.ts`, `tests/unit/admin-comments-queue.test.ts`, `tests/unit/comments-view.test.tsx` and `tests/e2e/panel-comentarios.spec.ts`: who moderates, the queue and the «Comentarios» view.
