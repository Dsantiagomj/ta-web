---
type: feature
title: Component catalog (/sistema)
description: The /sistema page that renders every DESIGN.md component with real content in the five themes and both modes, the per-request gate that keeps it out of production, and the Playwright and axe checks that run against it.
tags: [design-system, catalog, frontend, accessibility, e2e]
sources:
  - id: openwiki-source-7382aecd8b46a81ca66efc96
    resource: repo://lighthouserc.cjs
  - id: openwiki-source-5e753d9d77984cb67aae1517
    resource: repo://playwright.config.ts
  - id: openwiki-source-62cfb129a9a78e5a47fc0238
    resource: repo://src/app/(frontend)/sistema/BlockThumbs.tsx
  - id: openwiki-source-a4f1ed9909db897cc87e2198
    resource: repo://src/app/(frontend)/sistema/catalog-data.tsx
  - id: openwiki-source-fbd21844e7a1a5ca44748d2c
    resource: repo://src/app/(frontend)/sistema/CatalogSection.tsx
  - id: openwiki-source-102ac9d3e731f9c02830d89f
    resource: repo://src/app/(frontend)/sistema/page.tsx
  - id: openwiki-source-41e82f500347ce2f813e76e6
    resource: repo://src/app/(frontend)/sistema/strings.ts
  - id: openwiki-source-b8e52bc64cf2890509532ce9
    resource: repo://src/components/achievement/MetalogrosIndex.tsx
  - id: openwiki-source-abe877511930df88e446352d
    resource: repo://src/components/theme-picker/ThemePicker.tsx
  - id: openwiki-source-cbc6ab52e896365649760a9f
    resource: repo://src/lib/dev-gate/design-catalog.ts
  - id: openwiki-source-8b0b9cc5ebf1012175c3d759
    resource: repo://tests/e2e/sistema.spec.ts
  - id: openwiki-source-6da55c25d9257d55461d50ff
    resource: repo://tests/unit/design-catalog.test.ts
generated: { by: "claude-code", at: "2026-12-29T09:00:17.992Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-29T09:00:17.992Z
---

# Component catalog (/sistema)

`/sistema` is a page for the team and the tests, not for visitors. It renders every component in `src/components/ui/` and `src/components/game/`, plus the brand lockup and the site header menu panel and footer, with real content, once per theme and mode: five themes (`arcano`, `amakna`, `bonta`, `brakmar`, `ocre`) times two modes (`dark`, `light`), ten sections in all. DESIGN.md (Component catalog) asks that a new component, or a new state of one, is added there in the same PR.

It is the one place that shows every component and state side by side; the [public quest guide page](guide-page.md) renders the game components with a real guide. See [Design system components](design-system-components.md) for what each component does.

## Who can open it

`src/app/(frontend)/sistema/page.tsx` calls `isDesignCatalogEnabled(process.env)` (`src/lib/dev-gate/design-catalog.ts`) and answers `notFound()` when it returns false. The function returns true in exactly three cases:

| Case | Condition |
|---|---|
| Local development | `NODE_ENV=development` (`pnpm dev`) |
| The dev environment | `isDevEnvironment(env)`: `APP_ENV` or `RAILWAY_ENVIRONMENT_NAME` is `dev`. Dev is public but never indexed (see [Dev environment](../operations/dev-gate.md)), and the page itself is `noindex` |
| The E2E run | `E2E_DESIGN_CATALOG=1`, exactly `1`. `playwright.config.ts` passes it to the app server of `pnpm test:e2e`; no deployed environment sets it |

Anything else gets a 404, including production, `NODE_ENV=test`, and `E2E_DESIGN_CATALOG=true`. `tests/unit/design-catalog.test.ts` covers each case.

The page is `force-dynamic`, so it is never rendered at build time, and calls `await connection()` before reading the environment, so the decision is made on every request and never baked in at build time. That is what lets one `pnpm build` serve both the E2E run (catalog on) and a production start (catalog off). The page metadata also sets `robots: { index: false, follow: false }`.

`/sistema` is not in the Lighthouse CI page list (`lighthouserc.cjs` measures the home page, the seeded guide `/seis-pies-bajo-tierra`, the seeded achievement page `/la-ocasion-hace-al-ladron`, `/metalogros`, `/guias-dofus`, `/checklists`, the seeded Dofus guide `/dofus-ocre`, the seeded checklist `/checklist-nebuloso`, `/novedades`, `/juegos` and `/almanax`). See [Performance budgets](../testing/performance-budgets.md).

## Page structure

- The page header has the title "Sistema de diseño" in Rowdies (`font-title`, capitals), a lead paragraph and a jump list with one link per section (`#arcano-dark`, `#bonta-light`, …).
- `CatalogSection` renders one `<section>` per theme and mode with its own `id`, `data-theme`, `data-mode` and `aria-labelledby`. Every id inside a section carries the `theme-mode` key, so the ten copies never repeat an id. The section sets `--color-section` to the missions accent, as a guide page root would. Like every page it is left aligned: the section pads its sides with `--frame-pad` and its content stops at `--width-guide`; section and group titles are in Lexend (`font-ui`, bold). Each group cell has `min-width: 0`, and the desktop menu panel scrolls inside its own box, so the page never overflows at 390px.
- Inside, each component group is a `Group` with a `data-component` attribute (`brand`, `site`, `kofi`, `buttons`, `chips`, `premium`, `callouts`, `torre`, `figures`, `theme`, `skeleton`, `checkbox`, `cards`, `items`, `header`, `wells`, `fight`, `table`, `coordinates`, `cities`, `steps`, `next`, `chain`, `video`, `dofus`, `eggs`, `zone`, `ambience`, `checklists`, `achievement`, `image`, `blocks`) and a heading from `catalogStrings.groups`. Groups show several states side by side: the Torre emblem in its simple 16 px variant and at 30, 36 and 64 px, the Sello lockup in its header and footer sizes, a header menu panel (`MenuPanelPreview`; the Dofus panel gets a sample `dofusNav` list with one Dofus in preparation, as `loadDofusNav` would give it, and the Planificador card through `planner`), the site footer and a figure written with `Amount`, the floating Ko-fi button, disabled and compact buttons, the header's «Apariencia» picker (`ThemePicker`, a gear that opens the mode switch and the theme swatches, shown closed: the header island opens it), the loading skeleton a page paints while it arrives (`AccountPanelSkeleton`, the account tab and planner one, in an `aria-hidden` wrapper so its «Cargando…» is not announced), a checked and a disabled checkbox, the Premium lock in its inline and slot variants with the free, Premium and lapsed plan tags (`PremiumLock`, `PlanTag`; the section imports `members.css` for them, see [Premium entitlements and billing](../members/premium-and-billing.md)), the per-character lock line of the achievements (`CharacterLock`), the metalogros index tiles (with a representative, with only an achievement icon, and off) and a zone panel's achievements as rows, one in preparation, with its folded «Otras guías» that opens on click (`Tile`, `AchievementList` and `ZoneGuides`, exported from `MetalogrosIndex`; see [Metalogros index](../achievements/metalogros-index.md)), the previous and next achievement cards (`AchievementNav`), a quest header with the NPC and full data and one without (its sample prerequisites include a sentence that links only the title it names, and its items include one with Torre's remark in parentheses under the name and a quest item without copy), the Bonta and Brakmar mission lists as Torre writes them, «Bonta:» in bold over a numbered list of linked missions, rendered with `GuideRichText` (`cityLists`, see [Guide page](guide-page.md)), every fixed game icon well in its diamond, each frame in the hue of what it holds, plus an item icon and an empty well, the steps separated by a line, the next quest card with art and without it, a short and a trimmed achievement chain, a video with and without a poster, item chips whose name copies on click, and the Dofus guide parts: index cards (one tagged, one in preparation, dimmed and without a link), the guide's sheet (`DofusSheet`) at the 20rem width of its desktop column with a sentence and a quest in Prerrequisitos and Necesitarás by groups (combat notes with their icon and «3 ×», dungeon notes, a subtitle over its rows, items whose name copies) and Recompensas item rows (one linked to its page, one without quantity and with a remark), and an achievement with its quests in the achievement page's numbered list, in one column, followed by the step-by-step body (see [Dofus guide page](../dofus-guides/dofus-guide-page.md)); the checklist header egg in its three states (`data-ck-state` `todo`, `doing` and `done`: dim until done, see [Checklist progress engine](../checklists/progress.md)); a zone background (`ZoneBackground`) inside a box with a `transform`, which contains the fixed layer, under text in ink, muted and a hue (see [Zone background](zone-background.md)); the ambience particles in a demo box; the checklist index posters with the «???» teaser (`ChecklistPosters`, see [Checklists index](../checklists/checklists-index.md)); and the achievement page parts: two side sheets at the width of their desktop column, one with prerequisites (a one-word title linked only between framing words), every «Necesitarás en total» group (an item with its remark, a quest item, an «Otros» sentence linking a title) and rewards (an item linked to its page, one with a remark), one with items only, and the numbered quest list, short and long, plus an achievement that splits into paths (El monárquico: «Traidor» and «No traidor», `achievementPaths`), with the sheet's path selector over «Necesitarás en total» and the common quests followed by one card per path (see [Achievement page](../achievements/achievement-page.md)); and «Bloques del panel» (`BlockThumbs`), below.
- `<PageEnhancements />` is rendered once at the end, so coordinate copy, the video player and the fullscreen image viewer work on the page.

### «Bloques del panel»

`BlockThumbs` (`src/app/(frontend)/sistema/BlockThumbs.tsx`) draws each block the panel's block picker offers as the site renders it, one 3:2 frame per slug, up to 24rem wide and shrinking with the column, of `blockThumbnailSlugs` (`src/lib/admin/block-thumbnails.ts`), each frame marked `data-block-thumb="<slug>"` with the slug printed under it. The previews reuse the page components (the guide blocks, `DofusNeedGroup` and `DofusPart` for the Dofus guide blocks inside a `dg-page` wrapper; the two Necesitarás blocks sit inside `lsheet` and `lneeds` wrappers, so their thumbnails show the rows at the density of the Dofus guide's sheet) with the catalog's sample content. The frames are `inert` and `aria-hidden`, so their links and buttons stay out of the focus order and the accessibility tree and do not repeat the rest of the catalog's. `pnpm panel:block-thumbs` screenshots these frames from `/sistema?tema=arcano&modo=dark` into the picker thumbnails (see [Guide body blocks](../cms/blocks.md#picker-thumbnails)).

`?tema=` and `?modo=` filter the sections: `/sistema?tema=bonta&modo=light` keeps a single section, which is how screenshots and most E2E tests target one theme.

### Why sections can carry their own theme

Each section sets `data-theme` and `data-mode` on an element below `<html>`. Tailwind utilities read the raw `--t-*` tokens and follow that automatically, but hand-written CSS in `ui.css` and `game.css` uses semantic variables such as `var(--color-accent)`, which are resolved where they are declared (`:root`) and inherited already resolved. `src/styles/theme.css` therefore re-declares every semantic color and shadow token on any `[data-theme]` or `[data-mode]` element, in the base layer. See [Styles, tokens and site shell](styles-and-shell.md).

## Content

`src/app/(frontend)/sistema/catalog-data.tsx` holds the sample data: Torre's guide "Seis pies bajo tierra" (DofusDB quest 1976), "Entretanto, un renacer" (2420) and the video of "Intoxicación profunda" (1433), with game art taken from the guide mockups and the quest NPC's renders (NPC 4412, facing right and left, trimmed as the refresh trims them). The images under `public/img/sistema/` are AVIF and WebP pairs generated once from those mockups, described with their real width and height; screenshots also have narrower widths (`<name>-480.webp`, from `scripts/build-catalog-images.ts`) for `srcset`.

`src/app/(frontend)/sistema/strings.ts` (`catalogStrings`) holds the page's own Spanish text: titles, theme and mode names, group headings, notes and demo labels. Component text stays in the components' own string modules.

## Tests

`tests/e2e/sistema.spec.ts` runs against the production build of `pnpm test:e2e`:

- figures separate thousands with a narrow no-break space (U+202F), so they never wrap;
- every `data-component` group is visible in all ten sections;
- in each section, a Torre tips box's background equals that section's `--t-surface` and a coordinates chip's color equals its `--t-accent`, which proves the hand-written CSS follows the section theme;
- clicking a coordinates chip copies `/travel 1,-17` and the status toast says "Copiado: /travel 1,-17"; Enter on another chip does the same;
- an item name in the quest header copies the name without the quantity (a click on the icon well's center works too), the status says "Copiado: <name>", the copy icon is hidden at rest and shown on hover, an item chip never shows it, and Enter copies as well;
- every `.hit-target` element has an `::after` of at least 40px, and the 32px coordinates chip has a target of at least 40px;
- the icon wells are light in light mode, in every theme;
- the video facade makes no request to a YouTube, `ytimg` or `googlevideo` host until clicked, and the click inserts a `youtube-nocookie.com/embed/…?autoplay=1` iframe;
- a figure opens the viewer dialog with its image, which the test waits for with `decode()` because the viewer requests the original, and its caption, the dialog copies the section's `data-theme`, Esc closes it, and focus returns to the link; at 390px the image fits the viewport, and both the "Cerrar" button and a click on the backdrop close it;
- axe (`@axe-core/playwright`, tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) reports no violations for the open viewer and for each theme and mode, one test per pair through `?tema=` and `?modo=` (the whole catalog in one axe pass came close to a test's time limit on a loaded machine), after waiting for every finite animation to finish so contrast is measured at rest;
- at 390px wide, a screenshot loads its 480 px AVIF and the viewer opens the widest one;
- page titles in Rowdies, section and group titles in Lexend, and sections left aligned;
- the checklist egg dim (greyscale) in `todo` and `doing` and lit in `done`;
- no horizontal overflow at 390px;
- every panel block has its 3:2 frame with something inside, so no thumbnail comes out blank. The ambience particles' infinite animations are excluded when the tests wait for animations to finish.

See [Test suites](../testing/test-suites.md).

## Related pages

- [Design system components](design-system-components.md)
- [Theme and mode](theme-and-mode.md)
- [Styles, tokens and site shell](styles-and-shell.md)
- [Site header, footer and search](site-shell-and-search.md)
- [Public quest guide page](guide-page.md)
- [Dev environment gate](../operations/dev-gate.md)
- [Test suites](../testing/test-suites.md)
