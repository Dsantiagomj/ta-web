---
type: component
title: Styles, tokens and site shell
description: The Tailwind v4 token system in src/styles/theme.css, how theme and mode variables cascade, the self-hosted fonts, global base styles, and the current frontend layout, home page and Spanish string modules.
tags: [frontend, styles, tailwind, design-tokens, fonts]
sources:
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-05e2b0767246ac84ffc965a9
    resource: repo://postcss.config.mjs
  - id: openwiki-source-5d69c4cb9b57f0cabb257677
    resource: repo://scripts/build-icons.ts
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-7cf9751cbe5893cfea0a2538
    resource: repo://src/components/achievement/metalogros-find.ts
  - id: openwiki-source-cac9211d39e6194d353344a6
    resource: repo://src/components/achievement/metalogros-zones.ts
  - id: openwiki-source-854ba8cd60446f2c7aceb5f0
    resource: repo://src/components/checklist/checklist-access.css
  - id: openwiki-source-9491a82d406f14a4574f8c9d
    resource: repo://src/components/dofus/dofus-index.css
  - id: openwiki-source-9082f56bfbaa6429b25d2661
    resource: repo://src/components/dofus/DofusExplorer.tsx
  - id: openwiki-source-6651d07fec4817ae225a3b09
    resource: repo://src/components/dofus/DofusShared.tsx
  - id: openwiki-source-7ba3e6f5057719fdf70c6941
    resource: repo://src/components/game/game.css
  - id: openwiki-source-065acfa3714ec36824e97f6e
    resource: repo://src/components/news/news.css
  - id: openwiki-source-ff969cbe7dbd2b4725e09a96
    resource: repo://src/components/site/ambience-data.ts
  - id: openwiki-source-fdb8507841c70256a18047a2
    resource: repo://src/components/site/ambience.css
  - id: openwiki-source-8de9a16d715677f858df8f3f
    resource: repo://src/components/site/Ambience.tsx
  - id: openwiki-source-2a67994ef743619f0decb35a
    resource: repo://src/components/site/Breadcrumb.tsx
  - id: openwiki-source-3ec0c21a52a4ba36ab9e19ab
    resource: repo://src/components/site/search-page.css
  - id: openwiki-source-2527b990816180ac80987e20
    resource: repo://src/components/site/site.css
  - id: openwiki-source-f25b5fdf49e0879a6c35a45e
    resource: repo://src/components/site/SiteHeader.tsx
  - id: openwiki-source-fe1bd8873af1f9d4d4f79523
    resource: repo://src/components/ui/toast.ts
  - id: openwiki-source-8f0ef4d5ed917e5396cdb8e2
    resource: repo://src/components/ui/ui.css
  - id: openwiki-source-2f580cf8b5193905cc52f99b
    resource: repo://src/components/ui/view-transition.ts
  - id: openwiki-source-5984a331e92c34aa479ce9c5
    resource: repo://src/lib/site/fresh-script.ts
  - id: openwiki-source-5245f62daa0b2d5ef97bce2b
    resource: repo://src/lib/site/inline-css.ts
  - id: openwiki-source-ebaecf0b9cf2bccc008459f4
    resource: repo://src/lib/theme/palette.ts
  - id: openwiki-source-00e98c80a081b2d7e398f66d
    resource: repo://src/styles/fonts-fallback.css
  - id: openwiki-source-f08bc745a5a8ab8a9a69907f
    resource: repo://src/styles/fonts.ts
  - id: openwiki-source-13697ff46e81b49dcb27ba68
    resource: repo://src/styles/globals.css
  - id: openwiki-source-8728a958dd5a79ae9c3ca846
    resource: repo://src/styles/theme.css
  - id: openwiki-source-af25dd8eebdd9233b223bd95
    resource: repo://tests/e2e/ambiente.spec.ts
  - id: openwiki-source-521a6f9330c660134b3f506f
    resource: repo://tests/e2e/colores-forzados.spec.ts
  - id: openwiki-source-29d77f6ec30639b62aac4359
    resource: repo://tests/e2e/fonts.spec.ts
  - id: openwiki-source-f2beaf80b1decf5de1f10e4c
    resource: repo://tests/e2e/hojas-de-estilo.spec.ts
  - id: openwiki-source-9484de14d1905b6558564507
    resource: repo://tests/e2e/maquetacion.spec.ts
  - id: openwiki-source-0d3ca97f277fd81c10735a75
    resource: repo://tests/e2e/movimiento.spec.ts
  - id: openwiki-source-3406b948c35715146f1380ae
    resource: repo://tests/unit/css-units.test.ts
  - id: openwiki-source-82f08a433a1f3b4a0e0ee9bb
    resource: repo://tests/unit/emblem.test.tsx
  - id: openwiki-source-a43a9e5ed45afaa192ecca23
    resource: repo://tests/unit/fonts.test.ts
  - id: openwiki-source-ae95a44d13d5389ffb191459
    resource: repo://tests/unit/print-css.test.ts
  - id: openwiki-source-2ea90095def9c179163fb3d5
    resource: repo://tests/unit/skip-link-target.test.ts
  - id: openwiki-source-058129a0b4275cdaafea29f9
    resource: repo://tests/unit/theme-css.test.ts
  - id: openwiki-source-a6bbe9fe2145f44825758407
    resource: repo://tests/unit/view-transition.test.ts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Styles, tokens and site shell

Visual rules live in `DESIGN.md`. The tokens ship in `src/styles/theme.css`, and when the two disagree the CSS wins and `DESIGN.md` gets fixed. This page explains how the CSS is wired; read `DESIGN.md` for what to use when.

## Pipeline

PostCSS runs only `@tailwindcss/postcss` (`postcss.config.mjs`). `src/styles/globals.css` imports `tailwindcss`, then `theme.css` and `fonts-fallback.css`, and the frontend layout imports `globals.css`. There is no `tailwind.config` file: Tailwind v4 reads everything from the `@theme` blocks.

## Units and root size

Sizes are written in rem, px ÷ 16 (24px is `1.5rem`), in `theme.css`, in every hand-written stylesheet and in Tailwind arbitrary values (`size-10.5`, not `size-[42px]`), so the whole interface scales with the root font size. Only hairlines under 3px (borders, outlines, their offsets and 1px shadow offsets) stay in px so they stay sharp. From 1024px `globals.css` sets `html { font-size: 110% }` (`@media (min-width: 64rem)`), so text and interface, header and footer included, render 10 percent bigger; phones and tablets keep the 16px root.

Inline styles only pass data: a `style={…}` sets custom properties that carry data into the CSS (a section's `--color-section`, a progress bar's `--ratio`, an icon's size in `--icon`) and nothing else.

`tests/unit/css-units.test.ts` enforces both rules: it reads every `.css`, `.pcss` and `.tsx` file under `src` and fails on a px value of 3 or more in hand-written CSS or a Tailwind arbitrary class, on an SVG part's `transform-origin` in rem instead of viewBox percentages, and on an inline style key that is not a custom property.

## Stylesheets per page

A page loads at most three stylesheets. Each one blocks the first paint, and over HTTP/1.1 Chrome opens six connections per origin; the preloaded font (Rowdies) and the LCP image take two (three while Montserrat was also preloaded, until 2026-12-20). With a fourth stylesheet the home page's LCP image waited for a free connection, about 450 ms on the slow 4G of `pnpm test:lhci`, and its LCP sat at the edge of the 2.5 s budget. Shared rules therefore join an existing stylesheet instead of adding one: `ui.css` (callouts, checkbox, progress bar, empty state, fold, hit target, dialog, fullscreen viewer, skeleton) and `card.css` (the `Card` component) are imported by `site.css`, which every page loads, rather than by each UI component, as are the ambience, the theme picker, the mode switch, the footer's hand of cards (`hand/hand.css`), the side scene of the 404, error and offline pages with the `/buscar` page (`side/side.css`, `search-page.css`) and the header's scenes, phone menu and account scene (`scenes/scenes.css`, `sheet.css`, `account.css`), and the breadcrumb's styles live in `game.css`, which the guide, achievement and Dofus guide pages already load. `tests/e2e/hojas-de-estilo.spec.ts` requests every page in `lighthouserc.cjs` and fails when its HTML links more than three stylesheets, so a page added to Lighthouse CI is checked too (see [Performance budgets](../testing/performance-budgets.md)).

### Inline sheets (`.pcss`)

Next joins all the CSS of a route into one file, so a piece that only some pages of a route render would either bloat that file or add a stylesheet. Such pieces keep their CSS in a `.pcss` file and put it inside the HTML instead: `next.config.ts` adds a Turbopack rule that loads `*.pcss` imported with `?raw` as text (the extension is not `.css` because Next handles those itself), and `inlineCss` (`src/lib/site/inline-css.ts`) strips its comments and whitespace before a component renders it in a `<style>` element. The quest route map (`quest-route.pcss`), the guide ending (`quest-end.pcss`) and the overlay promo (`overlay-promo.pcss`) of the quest guide, the Dofus guide page, its travel scene and its bar (`dofus-guide.pcss`, `dofus-travel.pcss`, `dofus-bar.pcss`), and the achievement page and its map (`achievement-page.pcss`, `achievement-map.pcss`) work this way. `tests/unit/css-units.test.ts` reads the `.pcss` files with the `.css` ones.

## Token layers in theme.css

`theme.css` has four token layers and one rule for nested themes.

1. **`@theme static`: scales.** It first resets Tailwind's defaults (`--color-*: initial`, `--font-*`, `--text-*`, `--radius-*`, `--shadow-*`, `--ease-*`, `--breakpoint-*`), so only our tokens exist and a stray `bg-blue-500` does not compile to anything. Then it defines `--spacing`, the type scale (`--text-hero` down to `--text-micro`, with line height, weight and tracking per step; the display steps are weight 600 with no extra tracking), radii (`--radius-xs` … `--radius-pill`, including `--radius-card`), easings (`--ease-out`, `--ease-in`, `--ease-standard` and `--ease-in-out`) and breakpoints (`sm` 40rem, `md` 48rem, `lg` 64rem, `xl` 80rem). `--color-section` defaults to the theme accent; each section root will set it to its own accent.
2. **`@theme static inline`: semantic tokens.** `--color-bg`, `--color-surface`, `--color-ink`, `--color-accent` and the rest point at raw `--t-*` variables. Option D of the color design added roles: `--color-btn`, `--color-btn-hi` and `--color-btn-ink` (the filled primary button, its hover and its text), `--color-chip` and `--color-chip-hi` (pills such as the header search), `--color-bar` (the header and footer bar), the footer brand colors `--color-discord*` and `--color-kofi*` (the same in every theme), the live strip's `--color-twitch`, `--color-twitch-hi` and `--color-twitch-ink` (Twitch violet with white text at 4.64:1, a deeper violet on hover at 6.34:1) and `--color-live` (the red of its ring and dot, with no text on it), the same in both modes, the city colors `--color-city-bonta` (blue) and `--color-city-brakmar` (red) for the Bonta and Brâkmar mission list panels (the same in every theme, per mode, each at 4.5:1 on `bg`, `surface` and `raised` of every theme in its mode), and eight item hues, `--color-hue-1` to `--color-hue-8`, with `--color-on-hue` for text on a hue fill. Each list item, tile or header part takes one hue through `--v`; the hues are vivid in dark mode and deep in light mode, each at 4.5:1 on `bg`, `surface` and `raised` of every theme in its mode (`tests/unit/theme-css.test.ts`). Checklists never use them. Fonts (`--font-display`, `--font-body`, `--font-title`, `--font-ui`, `--font-accent`) point at the `next/font` variables (`--font-montserrat` for display and body, `--font-rowdies` for page titles, `--font-lexend` for the interface, `--font-lilita-one` for the accent), then the Linux fallback faces, then the family names. The icon well and slot colors (`--color-well`, `--color-slot` and their lines) point at `--t-well` and `--t-slot`. `--color-scrim`, the veil behind dialogs and sheets, is the theme background at 78 percent. Shadows are built from per-mode alpha variables. Because these are `inline`, utilities like `bg-surface` resolve to `var(--t-surface)` at use time, so switching a palette is just changing which `--t-*` values apply.
3. **`:root` plain variables** for things Tailwind has no namespace for: `--z-*` layers, `--focus-width` (2px, the focus ring's width; its color stays out of `:root`, where it would keep Amakna's inside another theme), the `--duration-*` steps (`--duration-press` 100 ms, `--duration-exit` 150 ms for exits, `--duration-fast` 160 ms, `--duration-base` 220 ms, `--duration-slow` 320 ms, `--duration-enter` 400 ms and `--duration-art` 600 ms), the widths and the page frame. Pages use the full width, left aligned (DESIGN.md, Layout), so the widths are measures for what sits inside a page: `--measure` (75ch, running text), `--width-prose` (50rem), `--width-shot` (36rem, a lone step screenshot, 634px with the 110 percent root), `--width-shot-max` (40rem, the widest step screenshot), `--width-guide` (two shots and a gap, 73rem: where checklist quest rows and the previous and next cards stop), `--width-video` (two widest shots and a gap) and `--width-media` (55rem, loose prose screenshots). The paper and back of the hero's hypermage cards (`--deal-paper`, `--deal-ink`, `--deal-gold`, `--deal-magic`, `--deal-text`, `--deal-text-2` and the `--deal-back` gradient) are plain variables too, the same in every theme and mode with their own ink, so the home cards, the news page and the `/buscar` paper share them. The frame: `--gutter` is the side margin, 1rem on phones, 1.5rem from 40rem and from 64rem `clamp(3rem, 5vw, 8rem)` (72px at 1440px, 128px at 2560px); `--frame-max` (110rem, 1936px with the 110 percent root) caps the content, which is centered beyond it; `--frame-pad`, `max(var(--gutter), (100% - var(--frame-max)) / 2)`, is the side padding of every full-width box (the header bar, the footer, each page's `<main>`, the Ko-fi dock), so its background still runs edge to edge. `--frame-pad` resolves against the box it pads, so only edge-to-edge boxes use it; anything that bleeds inside a page uses `--gutter`.
4. **Palettes.** One selector per theme and mode, `[data-theme='…'][data-mode='…']`, for the five themes `amakna`, `arcano`, `bonta`, `brakmar` and `ocre`. Amakna, Arcano, Bonta and Brâkmar carry option D's colors; Ocre, free since 2026-12-02, keeps its earlier palette. Amakna dark, the default theme, is also the `:root` value, so a page with missing or unknown attributes still renders correctly. Status colors, the nine section accents (`misiones`, `logros`, `dofus`, `checklists`, `comunidad`, `juegos`, `almanax`, `clases`, `mazmorras`; `juegos` since 2026-12-24, pink, `#f29ac0` dark and `#9c2f68` light, and `almanax`, violet, `#dd9cf0` dark and `#872f9b` light, the light ones also forced in print), the brand colors, the city colors and the hues depend only on the mode. Shadow alphas are halved in light mode. The game icon wells also depend only on the mode: in dark mode a well is a mix of background and surface; in light mode the well is the raised color. The slot behind a game icon takes the well's colors in both modes (`--t-slot: var(--t-well)`), so it is light in light mode: the game's icons carry an outline and read on a light background.

The same names work as Tailwind utilities and in hand-written CSS (`var(--color-surface)`), which the ModeToggle stylesheet, `ui.css`, `game.css`, `site.css`, `home.css`, the achievement, Dofus guide and checklist stylesheets rely on.

### Nested themes

A CSS variable that points at another variable is resolved where it is declared and inherited already resolved. The semantic tokens are declared on `:root`, so without help `var(--color-accent)` inside an element with `data-theme="bonta"` would still give Amakna dark's accent. Utilities are not affected, because they read the `--t-*` values directly; hand-written CSS is. The last block of `theme.css` therefore re-declares every semantic color token (the well and slot colors included), `--color-section` (back to the theme accent) and the four shadows on any `[data-theme]` or `[data-mode]` element. It sits in `@layer base`, so a utility that sets `--color-section` on the same element still wins. The `/sistema` sections and the fullscreen image viewer depend on it. `tests/unit/theme-css.test.ts` reads `theme.css` and checks that every `--color-*: var(--t-*)` token of the inline `@theme` block is re-declared there. See [Component catalog](component-catalog.md).

## Fonts

`src/styles/fonts.ts` loads four families through `next/font/local` (DESIGN.md, Typography; option D of the color design): Montserrat for body text, Rowdies for page titles, Lexend for the interface and Lilita One for accent figures in the catalog. The files live in the repo, in `src/styles/fonts/` with their OFL licenses and a README: the same latin-subset woff2 files Google served, so the build never reaches the network (with `next/font/google` every build downloaded them, and a Google outage broke the build). Each family keeps Google's latin `unicode-range`, so a character from another alphabet still uses the fallback. Turbopack names each family after its constant («Montserrat», «LilitaOne»), which the E2E tests read.

| Family | Weights | Preloaded | Used for |
|---|---|---|---|
| Montserrat | 400, 500, 600, 700, 800 | no | 400 body text, 500 controls and chips, 600 column titles and the NPC name, 700 the title and bold text, 800 quantities and coordinates |
| Rowdies | 700 | yes | Each page's `h1`, in capitals. The title is read first and is the LCP on pages without an image at the top; arriving late, its wide capitals would rewrap the title (CLS) |
| Lexend | 500, 600, 700 | no | The interface: menu, buttons, card names and part headings. Variable, one file for the three weights; short texts that the adjusted fallback paints almost the same meanwhile |
| Lilita One | 400 | no | Accent figures in the catalog |

Montserrat is a variable font: one latin file (about 35 KB) with every weight, so the five weights the text uses come from it. Rowdies is the only preload. Montserrat stopped being preloaded on 2026-12-20: its file downloaded together with the CSS and held back the first paint, and a guide's LCP is often body text; DESIGN.md records the seeded guide's LCP going from about 2380 to 2280 ms in local Lighthouse CI with no change in CLS, since the text paints in «Montserrat Fallback» and the swap moves nothing. Being one family with all its weights, the browser never synthesizes a bold; `tests/e2e/fonts.spec.ts` checks that on the page. Montserrat, Lexend and Lilita One load on demand (`preload: false`) and paint with their adjusted fallbacks meanwhile. The four variables go on `<html>` through `fontVariables`. AGENTS.md forbids adding another preloaded instance. `tests/unit/fonts.test.ts` pins the families, weights, files and preload choice.

`next/font/local` would compute its own fallback metrics from each file (Montserrat's `size-adjust` would be 110.19 % instead of 112.83 %), so `adjustFontFallback` is off and each family names «<Family> Fallback» as its fallback. `src/styles/fonts-fallback.css` declares those faces over `local('Arial')` with the values `next/font/google` used to generate (from `calculateSizeAdjustValues` in Next's font utils, which `tests/unit/fonts.test.ts` compares), so the font swap moves the content exactly as before. Linux and Android ship no Arial, so there the text painted in the wider system sans until the web font arrived, and the line changes shifted the page (CLS 0.19 on the guide in CI with the previous fonts). `src/styles/fonts-fallback.css` adds "Montserrat Fallback Linux", "Lilita One Fallback Linux", "Rowdies Fallback Linux" and "Lexend Fallback Linux" with the same size and ascent/descent overrides over fonts with Arial's metrics (Liberation Sans, Arimo) and, on Android, Roboto. The values are copied from the CSS `next/font` compiles; changing a family means copying them again. Lexend gets two more sets of faces, «Lexend Fallback» over `local('Arial Bold')` and its Linux twin, at weights 600 and 700: without them, and without synthesized bold, its 600 and 700 headings painted in Arial regular, 3 percent narrower than Lexend 700, and when Lexend arrived «Misiones generales e historias» went to two lines and shifted `/metalogros` (CLS 0.12 in Lighthouse CI). Their `size-adjust` is Lexend's width over Arial Bold's for the interface texts.

These choices serve the LCP and CLS budgets in [Performance budgets](../testing/performance-budgets.md).

## Global base styles

`globals.css` sets, in `@layer base`:

- `font-size: 110%` on `html` from 64rem (see [Units and root size](#units-and-root-size)).
- `color-scheme: dark` on `html`, switched to `light` under `html[data-mode='light']`, with background and text from the tokens.
- Body font, size and line height from the tokens, no mid-word breaking or automatic hyphenation, and `font-synthesis: none`. The body's bottom padding is `--ads-bottom`, the height of a fixed ad at the bottom of the screen when there is one, so the ad never covers the last lines of the footer (see [Advertising](../operations/advertising.md)).
- A visible `:focus-visible` outline, `--focus-width` wide in the ink color: the site's only focus ring, which components only recolor (on accent controls) or move.
- Links in the accent color.
- Links, buttons, `summary` and `[role='button']` change color, background, border and underline color over `--duration-fast` (160 ms) with `--ease-standard`. The rule is wrapped in `:where()`, so a component that declares its own transition replaces it.
- Smooth scrolling for in-page anchors ("Volver arriba", a step link) under `prefers-reduced-motion: no-preference`; the layout sets `data-scroll-behavior="smooth"` on `<html>` so Next turns it off on route changes.
- Under `prefers-reduced-motion: reduce`, animation and transition durations collapse to near zero and scrolling is instant for every element, its `::before` and `::after`, and `::backdrop`, so the fullscreen viewer's backdrop fade is covered too. It is the only reduced-motion rule: components only remove what is not a duration, such as a press scale. A separate rule does the same for `::details-content`, because a browser that does not know that pseudo-element drops the whole rule it appears in.
- Search fields' cancel button (`::-webkit-search-cancel-button`, the × Chrome and Safari draw) as a mask in `--color-muted`, `--color-ink` on hover, instead of the browser's blue.
- `.amount` and `.amount__th` for `Amount` figures: never wrapped, with the narrow thousands space a fifth of an em wide in its own box, because the site's fonts lack U+202F. They live here and not in `ui.css` because the header uses `Amount` on every page.

Outside the base layer it holds the `sv-spin` keyframes (the turning ring of «Guardar» and «Descargando») and `.toast`, the site's single short notice at the bottom centre («Copiado», «Guardada»), shown by `src/components/ui/toast.ts` on any page (see [Design system components](design-system-components.md)). The toast is a popover, so it sits in the top layer above dialogs, with `--z-toast` for browsers without popovers. It is fixed above a fixed bottom ad (`--toast-bottom`, 1.5rem by default, plus `--ads-bottom`), as wide as its text up to `min(100vw - 2rem, 40rem)`, with `text-wrap: pretty`; it is hidden until `[data-visible]` fades and lifts it in over `--duration-base` (also from `@starting-style`), and has no padding while empty. With an action button (`.toast__act`, such as «Deshacer») the text and the button share a row and the toast takes clicks.

### Print

Under `@media print` (DESIGN.md, Print) `globals.css` prints any page light on white paper whatever the screen theme and mode: it sets Amakna light's tokens on `html[data-theme][data-mode]` and every nested `[data-theme]` or `[data-mode]`, with the background, surfaces and bar in white (`tests/unit/print-css.test.ts`), and hides what only serves the screen: the header (with the theme picker), the footer, the floating Ko-fi, the ambience particles, the zone background and its top band (`.zone-top`), the skip link, the preview notice and any ad (`ins.adsbygoogle`). Shadows are removed; figures, callouts, Torre's tips and the next-quest card do not split across pages, and headings do not end a page. Browsers do not print backgrounds, so a filled callout prints transparent, in the page's ink, with a line around it. `tests/e2e/impresion.spec.ts` checks it in a browser.

### Forced colors

In forced colors mode (Windows high contrast) the browser swaps backgrounds for `Canvas`, which left a checked checkbox and a progress fill blank. `ui.css`, `checklist-access.css` (one of the parts `checklist.css` imports), `dofus-index.css` and `site.css` each have a `@media (forced-colors: active)` block that paints those states with system colors (`Highlight`, `HighlightText`, `LinkText`) and `forced-color-adjust: none` where needed, so the state stays visible: the checkbox and progress bar, the checklist's open step, progress bars and souls ring, the chosen Dofus filter and the Ko-fi buttons' border. `tests/e2e/colores-forzados.spec.ts` checks it.

## Motion

DESIGN.md (Motion) asks for every tab, panel and page change to be animated. Under `prefers-reduced-motion: reduce` the base rule above collapses every duration, so all of it turns off.

### Between pages

Every link of the site loads the whole page (there is no client-side navigation between them), and the browser crosses the two documents with a cross-document view transition. `globals.css` opts in with `@view-transition { navigation: auto; types: pagina; }`, only under `prefers-reduced-motion: no-preference`. During a transition of type `pagina`:

- `.site-hdr` and `.site-ft` get a `view-transition-name`, their groups and new snapshots are not animated and their old snapshots are hidden, so the header and footer stay still. They carry the name only during this transition, so the mode switch (another view transition, without that type) still reveals them with the rest of the page.
- The old page sits on top (`z-index: 1`) and fades out over `--duration-fast` (160 ms, `--ease-in`), while the new page, underneath and never at opacity 0, rises 8 px (`0.5rem`) over `--duration-base` (`--ease-out`). `mix-blend-mode: normal` replaces the default `plus-lighter`, which would add the brightness of two opaque pages.

### Inside a page

`smoothUpdate(update, type)` (`src/components/ui/view-transition.ts`) is for client islands: it runs a DOM change inside `document.startViewTransition({ update, types: [type] })`, and each page's CSS decides what moves with `:active-view-transition-type(<type>)`. Without view transitions or with reduced motion it applies the change at once. Browsers that only accept a callback (Safari 18.0, Chrome before 125) get the callback without a type, so the whole page cross-fades. The metalogros index uses it when a zone opens or closes (types `zona-entra` and `zona-vuelve`, in `metalogros-zones.ts`) and when the search filters the zones (`zona-filtra`, in `metalogros-find.ts`), and the Dofus guides index uses type `guias-dofus` to move its eggs when the search or the picked Dofus changes (`DofusExplorer.tsx`, `DofusShared.tsx`).

Components animate their own entries and exits with CSS: the header scenes, the phone menu and the search results panel use `@starting-style` and a `display` transition with `allow-discrete` so the exit is visible (see [Site header, footer and search](site-shell-and-search.md)); the fullscreen viewer keeps its image while it closes and the video player fades in over its poster (see [Design system components](design-system-components.md)).

`tests/e2e/movimiento.spec.ts` checks all of this in Chromium: a link and the logo open the next page with a view transition and a still header; outside the transition the header has no name; with reduced motion the next page arrives without a transition; a header scene enters and leaves with opacity while its background changes height, the search dialog and its results, the phone menu and its sections enter and leave with opacity and transform, and do not take clicks while leaving; buttons and links change color with a transition; the fullscreen image closes with a transition and the video player fades in; and on `/metalogros` entering a zone, filtering and going back each run their view transition, the map flies to the zone and back without jumps, and with reduced motion the zone opens without a view transition. It reads each page's `pagereveal` by its path and waits for the new page's own record, because on a loaded CI machine the new page's URL and `h1` are ready before its first paint fires `pagereveal`. `tests/e2e/ambiente.spec.ts` checks the ambience: decorative, behind the content and at the top, each theme and mode with its own look, the half on phones, none with reduced motion, no layout shift or extra width, and the Hielos snow and the Nebuloso's egg-colored motes on their checklists. `tests/unit/view-transition.test.ts` covers `smoothUpdate` with a type, without view transitions, with reduced motion and with a callback-only browser.

## Site shell

`src/app/(frontend)/layout.tsx` is the root layout of the public site. It:

- builds its metadata in `generateMetadata`: `metadataBase` from `NEXT_PUBLIC_SITE_URL`, and the title, description and Open Graph share image from «Ajustes del sitio» (`siteMetadata`, see [Site settings and index texts](../cms/site-copy.md));
- builds its viewport in `generateViewport`: the `themeColor` of the header bar in the default theme and mode, which the mode script updates to the visitor's, so a phone browser's bar matches the header (see [Theme and mode](theme-and-mode.md)); the layout reads no cookies, so ISR pages can be stored once for everyone;
- renders `<html lang="es">` with `data-theme` and `data-mode` set to the defaults (Amakna, dark), `data-scroll-behavior`, the font variables and `suppressHydrationWarning` (the inline script sets the visitor's `data-theme` and `data-mode` and `data-js` before hydration);
- injects the mode script into `<head>`, marked `data-mode-script` so the header island can run it again on an error page, then the fresh-version script (`freshScript`, `src/lib/site/fresh-script.ts`, which reloads a tab left on an older deploy after asking `/api/health` for the deployed commit) when there is a commit to compare, the Umami script when analytics are configured, and the ads loader when ads are enabled and «Publicidad» has live networks;
- loads in parallel the Dofus of the menu (`loadDofusNav()`), the checklists (`loadChecklistNav()`), the standalone pages (`loadPageNav()`), the site settings (`loadSiteSettings()`), and «Navegación» (`loadNavigation()`), and renders `SiteHeader` (the Sello lockup, the sections with their scenes, the search, the theme picker with the mode switch, the account slot and the phone menu), the page, the floating Ko-fi (`KofiFloat`), `SiteFooter` and the site's `Ambience`, with the `arriba` anchor on `<body>`. See [Site header, footer and search](site-shell-and-search.md).

The header opens with «Saltar al contenido» (`a.skip-link`, `href="#contenido"`), so every page's `<main>` carries `id="contenido"`, also a component rendered `as="main"`. Since 2026-12-24 `tests/unit/skip-link-target.test.ts` parses every `.tsx` under `src/` with the TypeScript compiler and fails on a `<main>` without that id, so a new page cannot miss it, and `tests/e2e/maquetacion.spec.ts` checks each page it visits has exactly one `main#contenido` and one `#contenido`.

### Ambience

`Ambience` (`src/components/site/Ambience.tsx`, DESIGN.md, Ambience) draws particles that rise toward the header at the top of every page, as the old checklist hub's fireflies did. It is markup and CSS only, with no JavaScript: 14 `<i>` elements whose position, delay, duration and size come from the fixed list `AMBIENCE_PARTICLES` (`src/components/site/ambience-data.ts`), the same on every render. Its styles are in `ambience.css`, which `site.css` imports, so it adds no stylesheet to the page.

- **Layer.** `.amb` is absolute at the top of the page, one small viewport tall (`100svh`), behind the content (`z-index: -1`), `aria-hidden`, without pointer events, with `contain: strict` and a size container so its keyframes measure the layer. Only `transform` and `opacity` animate, so it causes no layout shift and never widens the page.
- **Theme.** Each theme and mode sets inherited variables (`--amb-anim`, `--amb-bg`, `--amb-glow`, `--amb-shape`, `--amb-pace`, `--amb-start` and others), so the nearest `data-theme` decides its look: Amakna's fireflies by night and falling leaves by day (also the `:root` default), Arcano's motes, and so on. Light mode lowers the layer's opacity.
- **Phones and reduced motion.** Below 40rem only the first half of the particles show (that half covers the full width). With `prefers-reduced-motion` there are none.
- **Checklists.** A checklist page renders its own `Ambience fx` (`snow`, `forest` or `egg`, from the checklist's «Ambiente» field through `checklistAmbience`, with `theme` keeping the site's) inside the page so it inherits the Dofus color; `body:has(.amb--page)` then hides the site's layer. See [Checklist page](../checklists/checklist-page.md).
- **Catalog.** `demo` boxes the layer inside its container for `/sistema`.

The favicon and the iOS icon are files in `src/app/(frontend)/` that Next links by name: `icon2.svg` (the simple emblem on a tile of the default theme, Amakna, dark, and light under a light color scheme), `icon1.png` (a 32 px fallback) and `apple-icon.png` (180 px, the full emblem on a square tile). `node scripts/build-icons.ts` generates them from the emblem drawing in `src/components/brand/emblem-art.ts` and the colors of `DEFAULT_THEME` (Amakna) read from `theme.css` by `readPalette` (`src/lib/theme/palette.ts`). The script also writes `public/favicon.ico` (the 32 px PNG behind a 22-byte icon header) and copies the iOS icon to `public/apple-touch-icon.png` and `public/apple-touch-icon-precomposed.png`, for clients that ask for those addresses without reading the `<head>` links. `tests/unit/emblem.test.tsx` checks that the committed `icon2.svg` matches what the script generates. See [Design system components](design-system-components.md#brand-srccomponentsbrand).

Quest guides render at `/<slug>`; see [Public quest guide page](guide-page.md). Achievement pages share that route and `/metalogros` lists them; see [Achievement page](../achievements/achievement-page.md). A missing page renders the Spanish 404 in `not-found.tsx`, and an error inside a page renders `error.tsx`; both are side pages with a game scene beside the text (see [Site header, footer and search](site-shell-and-search.md#the-404-and-error-pages)). `src/app/(frontend)/[[...inicio]]/page.tsx` is the home page, with the hero search and its sections; see [Home page](home-page.md).

## Copy lives in string modules

UI copy is Spanish and sits in `strings.ts` files next to what uses it (`src/app/(frontend)/strings.ts`, `src/components/mode-toggle/strings.ts`, `src/components/game/strings.ts`, `src/components/site/strings.ts`, `src/components/home/strings.ts`, `src/lib/guides/strings.ts`, `src/lib/achievements/strings.ts`), not inline in JSX. Components import an object such as `homeStrings` and read fields from it. Strings a client island needs before its lazy code arrives get their own small module (`search-strings.ts`, `hero-search-strings.ts`, `index-strings.ts`) so the island does not pull in the whole strings file. This keeps copy reviewable in one place and testable.

## Related pages

- [Theme and mode](theme-and-mode.md)
- [Project overview](../overview.md)
- [Design system components](design-system-components.md)
- [Site header, footer and search](site-shell-and-search.md)
- [Home page](home-page.md)
- [Component catalog (/sistema)](component-catalog.md)
