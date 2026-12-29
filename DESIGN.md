# Design language

The visual rules for the new torrentearcano.com. Structure, density and motion follow the study of duffus.fr in `docs/research/duffus-visual.md`. Color, art and the theme switch are our own. The tokens ship in `src/styles/theme.css`; when it and this file disagree, the CSS wins and this file gets fixed.

## Principles

1. **The game art carries the page.** Real Dofus art only: zone landscapes, NPC renders, monster images, class symbols, item, job and achievement icons. No emoji, stock illustration or hand-drawn generic icons. The interface stays quiet around the art.
2. **Reading first.** Most visits are a player with the game open beside the browser, following one quest. Body text stays at 1rem (16px, 17.6px from 1024px), steps are easy to scan, coordinates copy in one click.
3. **Dense, not cramped.** Lists of 50 quests and checklists of 100 steps must fit on a screen without feeling like a spreadsheet. Small gaps inside components, generous gaps between sections.
4. **Fast by default.** Guide pages are server-rendered with no client JavaScript beyond the shell and one small island that copies coordinates, loads videos on click and opens guide images fullscreen. Motion is CSS unless it lives inside a client island.
5. **One job per color.** `accent` marks progress, links, coordinates and eyebrows; `btn` fills the primary action; `accent-2` marks featured numbers and tags; the section accent marks details. Until 2026-11-16 no color filled a button; Torre's color design (option D) made the primary action a flat fill.
6. **Amakna, dark, by default.** Five themes, each with a dark and a light mode. Amakna and Torrente Arcano are free; Bonta, Brâkmar and Ocre are Premium (ENT-4, 2026-12-17). Every text pair passes WCAG AA in every theme and mode.

## Where each section is

This file has what every interface change needs. The rest is in `docs/agents/design/`, and it binds just as much: before you touch a screen or a component, read its file. A reference such as «`DESIGN.md`, Notice board», in a code comment or in a doc, points to the section with that name in the file of this table.

| If you touch | Read | Sections |
|---|---|---|
| Themes, a color, an icon well | `docs/agents/design/color.md` | Themes, Color, Shared colors, Footer brand colors, Section accents, Item hues, City lists, Icon wells |
| Fonts, sizes, weights | `docs/agents/design/typography.md` | Typography |
| The emblem, share cards, particles, zone backgrounds, any image | `docs/agents/design/brand-imagery.md` | Brand, Share card, Ambience, Zone background, Imagery |
| Header, menus, search, footer, Ko-fi, 404 and errors, `/novedades`, site pages, loading | `docs/agents/design/shell.md` | Layout: Header, Search, Footer, Ko-fi, Not found page, Error pages, News page, Site page, Loading, List pages |
| The home page | `docs/agents/design/home.md` | Layout: Home |
| `/checklists` and every checklist | `docs/agents/design/checklists.md` | Layout: Checklists index, Dofus checklist, Souls checklist |
| A quest guide, its blocks, compact mode, the game overlay, notes, comments | `docs/agents/design/guide-page.md` | Layout: Quest guide; Updated date, Quest guide components (Quest header, Steps, Quest route, Table block, Item chip…), Compact mode, Game overlay, Quest notes, Quest comments |
| Achievement pages, `/metalogros`, `/guias-dofus`, a Dofus guide | `docs/agents/design/achievements-dofus.md` | Layout: Achievement page, Metalogros index, Dofus guides index, Dofus guide page; their components |
| `/tablero`, `/intercambios`, `/juegos` | `docs/agents/design/community.md` | Notice board, Soul trades, Community landings, Games |
| `/almanax` | `docs/agents/design/almanax.md` | Almanax |
| `/entrar`, `/cuenta`, the account button, characters, the import dialog | `docs/agents/design/accounts.md` | First sign-in import dialog; Account and Premium components: Shared rules, Header account button, Character switcher, Privacidad… |
| Quests done, team, groups, planner, Dofus import, locks, `/guardadas`, `/premium`, checkout | `docs/agents/design/premium.md` | Account and Premium components: Quest done control, Team, Who you play with, Checklists en grupo, Dofus planner, Dofus import, Premium lock, Saved guides, `/premium` |
| The panel | `docs/agents/design/panel.md` | Panel components |

A new rule goes in the file of its screen. It goes in this file only if it applies to several.

## Tokens

Tokens are CSS custom properties declared in a Tailwind v4 `@theme` block in `src/styles/theme.css`. Why Tailwind v4 names:

- `@theme` emits every token as a plain CSS variable on `:root`, so the same names work as utilities (`bg-surface`, `text-ink-2`, `rounded-card`) and in hand-written CSS (`var(--color-surface)`). The checklist app we lift in phase 2a has 3 400 lines of plain CSS; it can switch to these variables without adopting utilities.
- The namespaces (`--color-*`, `--font-*`, `--text-*`, `--radius-*`, `--shadow-*`, `--ease-*`, `--breakpoint-*`, `--spacing`) are Tailwind's, so utilities are generated without config.
- Tokens Tailwind has no namespace for (z-index, durations, containers for content width) are plain variables with the same naming style: `--z-*`, `--duration-*`, `--width-*`.

**Units (decided 2026-11-12).** This file writes sizes in px at the 16px root because px are easier to read. The code writes them in rem, px ÷ 16 (24px is `1.5rem`, 13px is `0.8125rem`), so raising the root font size scales the whole interface. That covers hand-written CSS, Tailwind arbitrary values (`size-[42px]` becomes `size-10.5`, or `rounded-[0.875rem]` when no scale step matches), container query conditions and keyframe offsets. Hairlines under 3px stay in px so they stay sharp: 1px and 1.5px borders, 2px outlines and their offsets, 1px shadow offsets. An image or icon whose only size is its `width` and `height` attributes renders at that many px, so its CSS also sets the size in rem; the attributes stay, because they reserve the space before the file loads. `tests/unit/css-units.test.ts` fails on a px value of 3 or more in `src/**/*.css` or in a Tailwind arbitrary class. The `sizes` attribute of responsive images stays in px: it only picks which file to download.

**Root size (decided 2026-11-12, Torre's second review of the guide pages: "como si zoomearas un 10 %").** From 1024px (`@media (min-width: 64rem)` in `globals.css`) the root is `font-size: 110%`, so text and interface, header and footer included, render 10 percent bigger: a 16px value draws at 17.6px and the 880px reading column at 968px. Phones and tablets keep the 16px root. Media and container query conditions in rem still count 16px, so breakpoints do not move. A game icon drawn at its file size (the XP arrow, the bag, the trophy) is capped at that size in px (`iconSize` in `src/components/ui/icon-size.ts`), so it is never upscaled.

### Spacing

Tailwind v4's single `--spacing: 0.25rem` base, so `p-4` is 16px. The steps in use:

| Step | px | Typical use |
|---|---|---|
| 0.5, 1, 1.5 | 2, 4, 6 | icon to label, chip padding |
| 2, 2.5, 3 | 8, 10, 12 | gaps inside rows and cards, grid gaps on phones |
| 4, 5, 6 | 16, 20, 24 | card padding, grid gaps on desktop, side gutter (16px phone, 24px tablet) |
| 8, 10, 12 | 32, 40, 48 | between blocks in a guide (the desktop side gutter is fluid, see Layout) |
| 16, 20 | 64, 80 | between page sections |

Torre's tips bubble uses `18px 22px 20px` padding, its 2px transparent border included; everything else stays on the scale.

### Radii

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 4px | progress track, tiny thumbnails |
| `--radius-sm` | 8px | item chip icons, table rows and metalogros panel rows on hover, checkboxes (7 to 8px); the flat cards of option D (metalogros tiles, Dofus index cards, next and previous cards, checklist quest cards) and Torre's bubble; the guide's icon slots and the rewards bag use 10px (Icon slots and game icons) |
| `--radius-md` | 12px | list rows, inputs that are not pills, tooltips, secondary buttons |
| `--radius-card` | 16px | panels, dropdowns |
| `--radius-lg` | 20px | dungeon and class cards |
| `--radius-pill` | 999px | buttons, chips, search, nav items, tabs |

### Shadows

The interface is mostly flat; depth comes from surface steps. Shadows go under game art and floating layers.

| Token | Value | Use |
|---|---|---|
| `--shadow-art` | `0 2px 6px rgb(0 0 0 / .3), 0 14px 32px rgb(0 0 0 / .35)` | map and step screenshots |
| `--shadow-float` | `0 12px 32px rgb(0 0 0 / .45)` | dropdowns, popovers, the search dialog |
| `--shadow-dialog` | `0 24px 64px rgb(0 0 0 / .55)` | modal dialogs |

In light mode, shadows drop to half their alpha.

### Z-index

| Token | Value | Use |
|---|---|---|
| (none) | -2 | the zone background of quest guides and achievement pages, under the ambience (Zone background) |
| (none) | -1 | the ambience layer, under everything in the page (Ambience) |
| `--z-base` | 0 | content |
| `--z-raised` | 10 | sticky table heads, sticky side column |
| `--z-float` | 40 | the floating Ko-fi button, under the header and its panels |
| `--z-header` | 50 | site header |
| `--z-menu` | 60 | dropdowns, popovers, tooltips |
| `--z-toast` | 90 | the skip link, and toasts in browsers without popovers (elsewhere the toast is in the top layer) |

### Breakpoints and containers

| Token | Value | What changes |
|---|---|---|
| `--breakpoint-sm` | 40rem (640px) | two-column card grids |
| `--breakpoint-md` | 48rem (768px) | desktop header replaces the mobile bar |
| `--breakpoint-lg` | 64rem (1024px) | sticky side column appears next to guides and checklists |
| `--breakpoint-xl` | 80rem (1280px) | full grids (6 to 7 cards per row) |

Components that can sit in different widths (cards in a side column, the checklist in a panel) use container queries (`@container`), not viewport breakpoints.

| Token | Value | Use |
|---|---|---|
| `--width-shot` | 576px (633.6px with the 110 percent root) | a step screenshot on its own, and each of a pair |
| `--width-shot-max` | 640px (704px) | a step screenshot in a group of three or more |
| `--width-guide` | 1168px (1284.8px): two shots and the 16px gap | the quest rows of an open checklist step and the previous and next cards; no page column stops at it |
| `--width-media` | 880px (968px) | screenshots outside steps |
| `--width-video` | 1296px (1425.6px): two `--width-shot-max` and the gap | the video |
| `--measure` | 75ch | step text and the text of callouts and Torre's tips |
| `--width-prose` | 800px | catalog prose |

**Full width, left aligned** (Torre, 2026-11-16; no column stops short since 2026-11-17; fluid gutters and a 110rem frame since 2026-11-17). Every page uses the whole viewport minus the side gutters, up to a frame of `--frame-max`, and its content starts at the left gutter. No page is a narrow centered column: the header and footer rows, the guides, the achievement pages, the indexes, the checklists and the home all run from gutter to gutter, so the header, the content and the footer share their left and right edges at every width: the header's logo starts where the page title and the footer content start, and the header's last button and the floating Ko-fi button end where the content ends. Page columns reach the right gutter at any width: a 1920px screen shows no empty band at the right of the page. Until 2026-11-17 the column of quest guides, site pages, achievement pages and Dofus guides stopped at `--width-guide`, which left a band hundreds of pixels wide on Torre's 1728px screen. Inside the column, what would grow without bound stops instead and leaves the rest of its row empty:

- Running text keeps a measure: step text and the text inside callouts and Torre's tips stop at 75ch (`--measure`), prose outside steps at 72ch. The boxes of callouts and Torre's tips stop at 50rem; headings, the rules between steps, the quest header's facts, image grids, cards and the achievement sheet use the full width.
- Step screenshots fill the row (Steps): a group of three or more in columns of at most `--width-shot-max`, two per row at 1440px, three at 1728, 1920 and 2560px (the 110rem frame never reaches the 122rem row of a fourth); a single one, and each of a pair, at `--width-shot`. The video grows up to `--width-video`, two screenshot columns; loose prose images stay at `--width-media`.
- On the achievement page the sheet is pinned to the right gutter and the quest column takes the rest. The previous and next cards stop at `--width-guide`.
- Index grids gain columns instead of stretching cards. The metalogros tiles and the Dofus cards fill the row with `auto-fill` (Dofus cards at least 208px from 1280px, five per row at 1440px as before), and the checklist posters (216px at most) start at the left gutter.
- An open checklist step fills its panel; only its quest rows and its text stop at `--width-guide`, so a quest row keeps its coordinates next to its name.
- From 1600px the home's hero and tour stop at the widths they had when pages were 1400px wide, and spread with `justify-content: space-between`. Their right column meets the right gutter, like the header's buttons.
- Hero and intro paragraphs keep their reading measure (62ch, or 760px) at the left.

Side gutters (`--gutter`, `src/styles/theme.css`): 16px under 640px, 24px up to 1024px, and from 1024px 5 percent of the viewport between 3rem and 8rem (`clamp(3rem, 5vw, 8rem)`, 52.8px to 140.8px with the 110 percent root): 52.8px at 1024px, 72px at 1440px, 86.4px at 1728px, 96px at 1920px, 128px at 2560px. Until 2026-11-17 they stayed at 52.8px on every desktop, and wide screens looked glued to the edges.

The page frame stops at `--frame-max`, 110rem (1936px with the 110 percent root), reached at a 2151px viewport. Wider, the content is centered: at 2560px it runs from 312px to 2248px, more than the 128px gutter on each side. Every full-width box (`.site-hdr__in`, `.site-ft__in`, `.site-ft__legal`, the phone sheet's top bar, each page's `<main>` or wrapper, the floating Ko-fi dock) pads its sides with `--frame-pad`, `max(var(--gutter), (100% - var(--frame-max)) / 2)`, so its own background still runs edge to edge: the header bar, the footer, the page background, the zone background and the particles are never constrained. `--frame-pad` resolves against the box it pads, so only boxes as wide as the viewport use it; a row that bleeds inside a page (the checklist posters, the home's island) bleeds by `--gutter`, which is the same below the frame width. The image `sizes` follow the frame (Imagery).

## Components

Every interactive component has these states: default, hover (mouse only), focus-visible, pressed, disabled, and where it applies selected or done. Hover never moves layout; it changes fill, color or a transform.

| Component | Anatomy | States |
|---|---|---|
| Button, primary | decided 2026-11-16 with Torre's color design (option D), replacing the accent outline: a flat `--color-btn` fill with `--color-btn-ink` text (at least 4.5:1 in every theme and mode, `tests/unit/theme-css.test.ts`), Lexend 700, 10px radius, no border, no shadow; 44px high with 24px side padding (`Button`), or the size of its place: the home «Buscar» is 48px and uppercase, «Ver todo» 44px, the checklist's «Siguiente» and «Completar» 40 to 44px; the 404's «Volver a la portada» and the 410 page's are the 44px `ButtonLink`. One per view | hover: `--color-btn-hi` fill; pressed: `scale(.97)` over `--duration-press`, none under reduced motion; focus: the 2px `--color-ink` ring; disabled: 40 percent opacity, no pointer. «Completar» on a done step drops to a `--color-line` outline with `--color-ink-2` text and its tick |
| Button, secondary | pill, 40px, `--color-raised` fill, `--color-ink` text, Lexend 600, optional leading icon. «Ver directo» in «Las guías son de Torre», the checklist's «Marcar todo», backup and reset buttons use it (until 2026-11-17 they kept the accent outline of before option D); reset keeps its text in `--color-danger`, which turns ink on hover (danger on line drops to 3.6:1) | hover: `--color-line` fill (ink on line at least 9.43); pressed: scale |
| Button, ghost | pill, 36px, no fill, `--color-ink-2` text, Lexend 600 | hover: `--color-raised` fill |
| Icon button | 40px circle (44px under `pointer: coarse`), `aria-label` required | as secondary |
| Nav link | pill, 36px, `6px 14px` padding, Lexend 600 in `--color-ink` | hover: `--color-raised` fill and the section color; current section: the section color (Layout, Header) |
| Dropdown panel | 16px radius, opaque `--color-surface` with no blur, 12px padding, rows of 40px with a 24px game icon | enter and exit per the motion table; Esc and outside click close; arrow keys move |
| Search dialog | native `<dialog>` under the bar across the whole width (`shell.md`, Header), input at top, results grouped by type (misión, logro, Dofus, clase) with icons, keyboard selection. The clear × of this and every other search field (checklist, Ocre, Dofus index) is a 16px cross in `--color-muted`, `--color-ink` on hover, never the browser's blue (`globals.css`) | opens on `Ctrl K` or `/`; empty state with recent searches; no-results state with a suggestion |
| Card | one component, `Card` (`src/components/ui/Card.tsx`, styles in `card.css`), which picks the element (the whole card is one `<a>` with `href`; a plain box; or, `off`, an `aria-disabled` box without a link) and the look: `panel` (`--color-surface`, 1px `--color-line`, `--radius-card`: account cards, `/premium`, the planner's stops), `link` (a row that leads to another page: next quest, previous and next, a guide's checklist), `tile` (index cards with the 2px edge of their color, `--card-edge`, and the glow that follows the mouse, `CardFoil` in `--card-glow`: Dofus, metalogros, planner), `poster` (`/checklists`) and `bare` (no box: the eggs of the header's Dofus scene). A page's stylesheet only adds its sizes, art and texts. An island that builds its HTML by hand writes the same classes (`card plan-stop`) | focus: the site's ring, 4px out (2px on the metalogros tiles); tile: `--color-raised` on hover and `scale(.98)` pressed, none under reduced motion; off: `--color-ink-2` text and a dashed edge on `link` and `tile` |
| Card, collection (Dofus, class, dungeon) | the whole card is one `<a>`; art layer, shade, name in display 600, one line of meta; 1px border in `--color-section`; optional progress ring top right in `--color-accent` with the percentage in Lilita One and `--color-accent-2`. Light-mode treatment below | hover: a soft glow in `--color-section` around the border, art settles from `scale(1.04)` to 1; done: success ring; locked premium: lock badge and the meta says why |
| Stat tile | 14px radius, `--color-raised` fill, optional game icon, number in Lilita One at `--text-figure` in `--color-accent-2` (`white-space: nowrap`), micro label in `--color-ink-2`. The guide page no longer uses it (the XP and kamas rows of Recompensas replaced the Botín tiles); it stays in the catalog for the achievement and checklist pages | static |
| Chip | 22 to 26px pill, `--text-xs`, `--color-raised` fill, `--color-ink-2` text, optional 16px game icon | static; the coordinates chip is its own component (Quest guide components) |
| Segmented tabs | pill track in `--color-raised`; active segment `--color-surface` with `--color-accent` text. The Dofus index filter follows option D instead: a `--color-surface` track with a 1px `--color-line` inset ring and a 12px radius, segments in Lexend 600, and the sliding indicator in `--color-btn` (8px radius, no drop shadow) with the pressed segment's text in `--color-btn-ink`. The fill alone gives 1.67:1 on the track in Amakna light, so the indicator carries an inset 1.5px ring in `--color-btn-ink`: where that ink fades into the track (white on white), the fill itself passes 3:1, so the selected segment always has a 3:1 edge | selected uses `aria-selected` (`aria-pressed` on the filter); arrow keys move between tabs |
| Checkbox | `Checkbox` in `ui/`, with its label or bare; no component draws its own. 22px, `--radius-sm`, `--color-muted` border | checked: `--color-accent` fill with a `--color-bg` check mark (at least 5.43:1); pressed: `scale(.9)` for 100ms |
| Progress bar | `ProgressBar`, or `ProgressTrack` for the bar alone; its maximum is the real one (souls), or 100 where steps weigh differently. 10 to 14px track in `--color-bg` (dark) or `--color-raised` with a hairline (light), `--color-accent` fill (at least 4.84:1 against raised, over the 3:1 a fill needs), optional chapter ticks, percentage beside it in Lilita One and `--color-accent-2` | animates `transform: scaleX()` on the fill, never `width` |
| Callout | A solid box in its color, no visible border, 16px radius, `--shadow-float`, as wide as what it says up to 50rem (decided 2026-12-29 with the guide page prototype; until then a 2px border and a tinted fill from edge to edge). Warning: `#f2c14e` with `#17120c` in both modes, because the light mode's `--color-warning` is a brown made for text; stop: `--color-danger`; tip: `--color-info`; the last two with `--color-bg` text. The text takes `--callout-ink` and passes 4.5:1 on its fill in every theme (`tests/unit/callout-fill.test.ts`). `role="note"` named by its title, a plain heading inside the box (Lexend 800, 1.375rem), no ribbon, tab or glyph; body at 600. Its 2px transparent border shows only in forced colors. On paper it goes with the page's ink and a line, since browsers do not print backgrounds. In guides, the tip variant renders as Torre's tips instead (Quest guide components) | warning («¡Importante!»), stop («¡Alto!», only for what cannot be undone), tip («Consejo», outside guides) |
| Table | 44px rows, 1px `--color-line` between rows, sticky head row in micro labels, checkbox column first, numbers right-aligned. Torre's tables in guide bodies follow it without the checkbox column and the sticky head (Quest guide components, Table block) | row hover: `--color-raised`; done rows keep their place and tick |
| Tooltip | `--color-raised`, 12px radius, `--text-xs`, 8px offset | shows on hover after 300ms and on focus; never holds the only copy of information |
| Dialog | native `<dialog>` with `showModal()`: `Dialog` in `ui/` for React, `wireDialog` for one the server renders, both on the `dlg` box of `ui.css` (32rem, or `--dlg-w`; 16px radius, `--shadow-dialog`, `--color-scrim`). Named by its title in display 600, actions bottom right. Escape and a click outside close it, except while a request is in flight; it leaves with motion before it is unmounted | confirm destructive actions with a dialog, never `confirm()`; offer «Deshacer» in a toast for 8 seconds after |
| Toast | bottom center, 12px radius, `--color-raised`, at most 40rem wide | one for the whole site: `showToast()` in `src/components/ui/toast.ts`. Auto-dismiss 4 seconds (8 with an undo action; a long one stays 60 ms per character); a new one replaces the last; `role="status"`. It is a popover in the top layer, above every dialog and the anchor ad; with a dialog open it goes inside it, and back to the page if the dialog closes. Copying goes through `copyText()` (`src/components/ui/copy-text.ts`), which returns whether it worked; a refused copy always says so, with what to do instead |
| Mode switch | the egg medallion from Dofus Tools, now the dark and light toggle within the chosen theme. The ivory and ebony egg art stay as its two icons; the medallion takes `--color-surface` with a 1px border of `--color-muted` at 70 percent over `--color-line` (at least 3:1 on the bar; `--color-line` gave 1.6:1), so it is light in light mode and dark in dark mode (changed 2026-11-12: a fixed dark fill looked out of place in light mode; until 2026-11-16 it matched the search pill, which now takes `--color-chip`). The knob ring is `--color-accent`. Flat: the eggs carry no glow, and the sparks of a switch are plain dots in `--color-accent` and `--color-accent-2` | `role="switch"` with `aria-checked`; the mode change uses the corner reveal of the old site where View Transitions exist, a plain swap otherwise. Since 2026-12-11 it lives in the «Modo» row of the «Apariencia» dropdown (Theme picker), unchanged: the egg arc and hatch, the sparks, its own `view-transition-name` and the diagonal reveal of the page work as before. It stays mounted while the dropdown is closed |
| Theme picker («Apariencia») | the header's one appearance dropdown (decided 2026-12-11, prototype `tmp/prototipos-site/cabecera/`, variant `engranaje` + `grid`; before, a hat button with a chevron next to the mode switch). The trigger is an icon button like search and the menu (`.ib`: 2.75rem, `--color-ink-2`, hover `--color-raised` fill) holding a stroke gear (`GearIcon`, 1.6 stroke, 20px grid, the same line weight as the other header icons): no border and no chevron. The gear turns 45° on hover and 90° while the dropdown is open (a `transform` transition of `--duration-slow`; none under reduced motion); open, the button keeps the hover fill. A theme thumbnail was rejected because it competed with the logo. The dropdown (`--color-surface`, 1px `--color-line`, `--radius-md`, `--shadow-float`, 22rem wide under the button, right-aligned; under 768px a fixed panel 0.75rem from the sides and 4rem from the top, under the bar) opens with the «Modo» row: «Modo» in Lexend 600 over the current mode («Oscuro» or «Claro», `--color-muted`; the egg name was dropped 2026-12-14), and the mode switch (Components) on the right. A 1px `--color-line` separator, then the micro label «Tema» and the two free themes as **swatches**, then the micro label «Premium» and the three Premium themes on their own row (changed 2026-12-17, ENT-4). Tiles are equal: a square with the theme's `--color-bar`, its hat in that theme's accent, and a strip of its `--color-chip` along the bottom third (the tile carries its own `data-theme` and the page's `data-mode`, so the tokens resolve inside it), and the name below in Lexend 600 at 0.6875rem («Arcano» for Torrente Arcano). The current tile has a 2px `--color-accent` ring (with a 2px `--color-surface` gap); hover fills the tile with `--color-raised`. The markup is the same for everybody, so Premium tiles arrive locked: a 1.25rem round lock badge (`--color-surface`, 1px `--color-line`, the lock in `--color-accent-2`) on the top right corner, a dimmed tile, and under the row the Premium lock line «Estos temas son de Premium. Ver Premium» (Premium lock). `html[data-premium]` hides the badges and the line. `src/components/theme-picker/`: the markup is rendered on the server, styles in `theme-picker.css`, which `site.css` imports, and the header island loads its logic (`picker-ui.ts`) with `import()` on first use; the mode switch is its own island and stays out of that chunk | a dialog button (`aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`) named «Apariencia: <theme>, modo <claro u oscuro>», kept in sync with the theme and the mode; the popover is a non-modal `role="dialog"` named «Apariencia». The swatches are two `role="menu"`, named «Tema» and «Premium», of `menuitemradio` (a single choice with no sub-widgets; its full name is «Torrente Arcano» even though the tile shows «Arcano»), with a roving `tabindex` (the current one is `0`). Opening focuses the current theme; Left, Right, Up, Down, Home and End move across both menus; a locked Premium item has `aria-disabled="true"`, is described by the lock line (`aria-describedby`) and does nothing on Enter or a click; Enter or a click applies the theme and keeps the dropdown open; Escape (also with focus on the mode switch) and a click outside close it and return focus to the button; focus leaving the dropdown (Tab past the last swatch, Shift+Tab off the button) closes it, while Tab and Shift+Tab between the mode switch and the swatches stay inside. Applying sets `data-theme` on `<html>`, writes the `ta-theme` cookie and `localStorage`, and the new colors fade in over the old page with a View Transition (`vt-tema`, 400ms), a plain swap without View Transitions or under reduced motion |
| Tag pill | 22 to 26px pill, `--text-xs`, transparent fill, 1px `--color-accent-2` border and text. Option D fills the tags of the Dofus guides and the metalogros instead: the Dofus «Evento» tag in hue 6 and the primordial one in hue 2 (the guide page's tag pill too), both with `--color-on-hue` text, 6px radius; «En preparación» (`.ztag`, `.acard__prep`) in `--color-chip` with ink text | static, or a link with a hover fill of `--color-raised` |
| Skeleton | blocks in `--color-raised` matching the final layout, used only in client islands, `loading.tsx` and the account tabs' pending panel (`Skeleton` and `Bone` in `src/components/ui/Skeleton.tsx`; each page's shape in `PageSkeletons.tsx`, made of utilities only, since a page's own stylesheet arrives with the page). It says «Cargando…» once (`role="status"`, `aria-busy`) | enters after a 150ms pause with the page enter (`opacity` and 8px up over `--duration-enter`), so a quick answer never shows it; then a 1.2s opacity pulse; static under reduced motion |
| Empty state | `EmptyState` in `ui/` (the `empty` class where an island builds it): what happens in Lexend 700, what to do in `--color-ink-2`, one button at most | dashed `--color-line` border (`boxed`) when it stands in for a whole section; e.g. "Todavía no tienes conversaciones." |

### Art cards in light mode

Decided 2026-11-02: in light mode the art cards are lightened, not kept dark, in every theme.

- **Card**: `--color-surface` under the art, 1px border in `--color-section` (light value, at least 4.62:1 on any light surface, well over the 3:1 a border needs).
- **Art**: zone backgrounds at full color but 55 percent opacity, so they read as a light wash; NPC, boss and egg renders stay at full opacity on top.
- **Shade**: a gradient from transparent to `--color-surface` at 90 percent, covering the part where text sits (bottom on wide cards, left half on mid cards). It replaces the near-black shade of dark mode.
- **Egg and render glow**: `drop-shadow(0 0 10px color-mix(in srgb, var(--color-section) 35%, transparent))`, about half the dark-mode strength (`0 0 18px` at 55 percent). The renders also get `drop-shadow(0 4px 8px rgb(0 0 0 / .18))` so they sit on the card instead of floating.
- **Text on the card**: name in `--color-ink`, meta in `--color-ink-2`. Worst case, black art under a 90 percent surface shade: ink at least 13.23:1 and ink-2 at least 8.15:1 in every light theme. `--color-muted` falls to 4.89:1 there, so muted text is never used on art cards, and the shade never goes under 90 percent. In dark mode the same rule holds: with white art under an 85 percent bg shade, ink stays above 10.7:1 and ink-2 above 6.6:1, while muted drops under 4.5:1.
- **Pills over art** (kicker, level): `--color-surface` at 92 percent with `--color-ink` text, never a dark pill.

### Component catalog

Every component above, and the generic ones in the components table that already exist in code, render on `/sistema` with real content, in the five themes and both modes (each section carries its own `data-theme` and `data-mode`), left aligned like every page, each section up to `--width-guide`, with the page title in Rowdies and the section and group titles in Lexend. Since 2026-11-17 it also shows the floating Ko-fi button (the header one left on 2026-12-11), the «Apariencia» dropdown (its trigger; the header island opens it), the metalogros tiles (with a representative, with only an achievement icon, and off), the achievement rows of a metalogro's panel (one «En preparación») and its folded «Otras guías», the previous and next achievement cards, the checklist header egg in its three states and the zone background under its veil. Since 2026-12-07 it shows the Bonta and Brâkmar mission lists (City lists). The page answers 404 in production: it renders only in development (`NODE_ENV=development`), on the dev environment (`APP_ENV=dev`, public but not indexed) and in the E2E run (`E2E_DESIGN_CATALOG=1`, set only by `playwright.config.ts`). `?tema=` and `?modo=` keep a single section, for screenshots. Its last group, «Bloques del panel», renders every panel block in a 3:2 frame, the source of the block picker thumbnails (`AGENTS.md`, Payload rules). It is not in the Lighthouse list. A new component, or a new state, is added there in the same PR.

## Motion

Motion is CSS on server-rendered pages. The Motion library (Framer Motion) is allowed only inside client islands (the checklist app, dialogs with shared-element moves), never on guide pages.

### Tokens

| Token | Value | Use |
|---|---|---|
| `--duration-press` | 100ms | press scale, checkbox tick |
| `--duration-exit` | 150ms | dropdowns, popovers and cards leaving, a tilted card settling back |
| `--duration-fast` | 160ms | hover color and fill, tabs, chips |
| `--duration-base` | 220ms | dropdowns, popovers, tooltips, toasts |
| `--duration-slow` | 320ms | dialogs, the mobile sheet, progress fill |
| `--duration-enter` | 400ms | hero and section entrance |
| `--duration-art` | 600ms | card art settling on hover, a checklist egg lighting up |
| `--ease-out` | `cubic-bezier(.23, 1, .32, 1)` | everything that enters or responds to input |
| `--ease-in` | `cubic-bezier(.5, 0, .75, 0)` | exits |
| `--ease-standard` | `cubic-bezier(.25, .1, .25, 1)` | color and fill changes |
| `--ease-in-out` | `cubic-bezier(.65, 0, .35, 1)` | the mode switch: the egg's arc and the page reveal |

Exits run at about 70 percent of the enter duration (a 220ms dropdown closes in `--duration-exit`, 150ms). Component CSS uses the tokens instead of repeating their values; `tests/unit/motion-css.test.ts` fails on a repeated one. A one-off length (the 550ms sparks of the mode switch) stays a literal.

### Rules

- Animate `transform` and `opacity` only. Color and fill transitions on hover are the one exception; no animation of `width`, `height`, `top`, `left`, `margin`, `filter` or `box-shadow` size. A fold is the one height that moves: `Disclosure` in `ui/`, a native `<details>` with the shared `ChevronIcon` that turns when it opens, whose `::details-content` slides in `--duration-slow` with `interpolate-size: allow-keywords` where supported, never under reduced motion. Every `<details>` of the site uses it, or its `fold` classes in the game overlay, which keeps its own bundle. Outside the page's flow, on the reader's gesture and because a `transform` would distort them, these also change size: the pill of the account tabs (`width`) and the header's scenes (the landscape's `height`, the mark's `width` and the phone sheet's strips). `tests/unit/motion-css.test.ts` lists them; nothing else joins.
- No layout animation on content pages. Nothing on a guide page moves after it renders, except in response to the reader. The one exception is the ambience (below), which sits behind the content and moves none of it.
- Enter: from `opacity: 0; transform: translateY(8px)` to rest, `--duration-enter`, `--ease-out`. Stagger siblings by 40ms, at most 6 items; the rest appear with the last one.
- Never animate the LCP element (the hero image or title) in from zero opacity.
- Everything that opens also closes with motion, never by vanishing. Elements toggled with `hidden` and native `<dialog>`s do it in CSS alone: `@starting-style` gives the enter its first frame, and `display` (plus `overlay` for dialogs) transitions with `transition-behavior: allow-discrete`, so the element stays painted until its exit ends. While leaving it takes no pointer events. Browsers without discrete transitions still get the enter and close at once.
- Dropdowns and popovers («Apariencia», the home page's result panel): from `opacity: 0; transform: translateY(-6px) scale(.97)` with `transform-origin` at the trigger, `--duration-base` in, 150ms out. Switching panels runs both at once. A list attached to its field (the metalogros search) only fades, so it never detaches from the field.
- Dialogs: one rule in `ui.css` for every `<dialog>`; the scrim fades in and out over `--duration-base`; panel from `translateY(12px) scale(.98)` over `--duration-slow`, and back over `--duration-base` with `--ease-in`. The image viewer is the exception: its image grows from its place on the page and goes back to it (Figure and fullscreen viewer).
- Mobile sheet: slides from the top with `translateY(-100%)` to 0 over `--duration-slow` and back up over `--duration-base`. A strip unfolds its height in 320ms while the one that was open folds.
- Header scenes: the landscape grows from the bar and the next one crossfades over it; what the scene holds enters staggered.
- Search results: each new row fades in over `--duration-fast`; rows that stay while typing do not move.
- Hover and press: every link, button and `summary` changes color, fill, border and underline color over `--duration-fast` with `--ease-standard` (a zero-specificity `:where()` rule in `globals.css`); a component that declares its own `transition` replaces it.
- Card hover: art settles from `scale(1.04)` to 1 over 600ms, border tint over `--duration-fast`. Mouse pointers only, via `@media (hover: hover) and (pointer: fine)`.
- Tilt: the checklist posters, the published Dofus index cards and the metalogros tiles that open a zone tilt toward the mouse, up to 9 degrees per axis (`perspective(800px)`), and return over 150ms with `--ease-out` when it leaves. One module does it for all of them, `startTilt` in `src/components/ui/tilt.ts`, started by each page's island on the elements with `data-tilt`: it writes the inline `transform`, the pointer position as `--fx` and `--fy`, and the class `is-tilted`, which the CSS uses for the shine and the glow (opacity only). Mouse only: touch and pen never tilt. Under reduced motion nothing tilts and nothing transitions. A press on a tilting element scales with the `scale` property, or scales an inner element, because a `transform` in CSS loses to the inline one.
- Scroll reveals: CSS scroll-driven animations (`animation-timeline: view()`) inside `@supports`, on the home, the hubs and, since 2026-12-29, the quest guide (Torre leaning over his tips and the callouts, `transform` only, so nothing on the page moves out of its place; the camera of the quest route, inside its own frame; and the landscape and the giver at the end of the guide). Content is visible without them.
- Page transitions (decided 2026-11-09, replacing "none at first"): every link of the site is a plain `<a>` and loads the whole page, so the browser crosses pages with a cross-document view transition (`@view-transition { navigation: auto; types: pagina }` in `globals.css`). The header and footer get a `view-transition-name` only while a «pagina» transition runs and do not move; the new page sits under the old one at full opacity and rises 8px over `--duration-base` while the old one fades out on top over 160ms with `--ease-in`, so the LCP element never enters from zero opacity. The lockup and the 404 link use `<a>` too (`next/link`'s client navigation would skip the transition). Browsers without cross-document view transitions (Firefox today) load the page as before. The mode switch is another view transition without that type, so the header is revealed with the rest of the page.
- Same-document view transitions run from an island through `smoothUpdate` (`src/components/ui/view-transition.ts`), with a type the page's CSS keys on through `:active-view-transition-type()`. Without support or under reduced motion the change applies at once.
- Reduced motion: under `prefers-reduced-motion: reduce` one rule in `globals.css` drops every transition and animation to 0.01ms, and components never repeat it. A component's own reduced-motion block only removes what is not a duration: a press scale, a decorative delay, the ambience layer. The same unit test enforces it. Besides, scroll reveals are off, smooth scrolling becomes `auto`, page transitions are off (the `@view-transition` rule only exists without reduced motion) and the islands skip their view transitions. Progress fills jump to their value.

## Print

A printed guide is readable on paper whatever the screen's theme or mode (`@media print` at the end of `globals.css`, no extra stylesheet). The page takes Amakna's light tokens with the page, surface and bar in white, and `color-scheme: light`. The header (with «Apariencia»), the footer, the floating Ko-fi button, the ambience, the zone background, the skip link, the draft preview notice and AdSense's ads (`ins.adsbygoogle`) are not printed. Shadows go, and a figure, a callout, Torre's tips or the next quest card is not split across two sheets, nor a heading left at the bottom of one. A table prints whole: no scrolling box, no sticky column, at the sheet's width and with no row split across two sheets. `tests/unit/print-css.test.ts` checks the tokens against `theme.css` and the hidden parts.

## Accessibility

- WCAG 2.2 AA in every theme and mode. The color tables above list every text pair; new pairs get a ratio before they ship.
- Focus: one ring for the whole site, `outline: var(--focus-width) solid var(--color-ink)` (2px) with a 2px offset, `:focus-visible` only, from one rule in `globals.css`. Components never repeat it. They may change the color to `--color-accent` (what copies: the coordinates chip, a copyable name; and the checkbox), move it 4px out on cards or 2px in where the edge would cut it, or draw it with `--focus-width` on a wrapper when the control is invisible. `tests/unit/focus-css.test.ts` fails on a width written by hand.
- Targets: 40px minimum, 44px under `pointer: coarse`. `tests/e2e/cuentas-toques.spec.ts` measures every visible control at 390px, signed out and signed in with the menus open, and fails on a page that scrolls sideways.
- A control drawn smaller than the target (linked tag, secondary or ghost button, checkbox row) carries the `hit-target` class: a transparent `::after` grows the hit area to the target height without changing what is drawn.
- One `h1` per page; headings in order. `lang="es"` on `<html>`.
- Never nest interactive elements: a card is one `<a>`; a checkbox next to a link is a sibling, not a child.
- Menus, tabs and the search dialog follow the WAI-ARIA patterns (arrow keys, Esc, focus return).
- **External links** (decided 2026-11-18, after «Únete al Discord» replaced the page). A link to another website (Discord, Twitch, Kick, YouTube, Ko-fi, DofusDB, any `http` or `https` address off `torrentearcano.com`) opens in a new tab with `target="_blank" rel="noopener"`, and its accessible name ends with « (se abre en otra pestaña)». The text is `siteShellStrings.newTab`; an `sr-only` span (`NewTabNote`) adds it after the visible text, or a link named by `aria-label` appends it there. `NEW_TAB` in `src/components/site/NewTab.tsx` holds the two attributes, `SiteOrWebLink` picks the tab for an address only known at runtime, and `isExternalHref` (`src/lib/site/external.ts`) decides what is another website. Links within the site, and Torre's old Squarespace pages on `torrentearcano.com`, open in the same tab. The exception is a quest's guide in a checklist step (`.ck-q__t`, decided 2026-12-02 at the user's request): it opens in a new tab with the same attributes and note, so the checklist keeps its open step. Guide rich text keeps Torre's «Abrir en nueva pestaña» for links within the site and opens every external link in a new tab. The YouTube video facade is the exception: it plays in place. `tests/unit/external-links.test.tsx` and `tests/e2e/enlaces-externos.spec.ts` check it.
- State is never color alone: done has a tick and text, premium has a lock and a sentence.
- **Forced colors** (Windows high contrast, `@media (forced-colors: active)`): the browser replaces palette fills and shadows with system colors, so what marks a state uses system colors on purpose: the Dofus index filter's indicator and the checked checkbox in `Highlight` with `HighlightText` on them, the progress fills (bars and the souls ring) in `Highlight`, the open checklist step a 2px `Highlight` outline instead of its inset accent ring, and the Ko-fi buttons a `LinkText` border (`forced-color-adjust: none` where a fill must stay). `tests/e2e/colores-forzados.spec.ts` covers them.
- Toasts use `role="status"`; errors use `role="alert"`.
- Browser storage goes through `src/lib/browser-storage/`, which never throws; the page works unsaved in strict private mode.

## Performance budgets

From `docs/legacy/plan.md` section 7, enforced by Lighthouse CI on every PR (`pnpm test:lhci`, assertions in `lighthouserc.cjs`):

| Budget | Limit |
|---|---|
| LCP, mobile on 4G | under 2.5 s |
| CLS | under 0.1 |
| JavaScript on guide pages, the home, the index pages and «Novedades» | under 155 KB compressed (150 KB until 2026-12-22) |
| JavaScript on checklist pages | under 180 KB compressed, the island about 25 KB |
| JavaScript on a signed-in page, free / Premium | the home 177 / 183 KB, a guide 190 / 207 KB, a checklist 215 / 225 KB compressed, just above what they measure (`cuentas-peso.spec.ts`) |
| JavaScript on `/tablero` or `/intercambios` signed out | under 155 KB compressed, with none of the members' code (`cuentas-comunidad.spec.ts`) |
| JavaScript `/tablero` or `/intercambios` adds to a signed-in page | under 20 KB compressed (approved by the owner 2026-12-23; Lighthouse has no account, so `cuentas-tablero.spec.ts` and `cuentas-intercambios.spec.ts` check them) |
| Images | every image has explicit size and an AVIF or WebP source |

Budgets are set per page type, compressed transfer bytes in KB of 1,000 bytes. Guides, the home and the indexes moved to 155 KB on 2026-12-22, approved by the owner, when the error view and the global error page (`error.tsx` and `global-error.tsx`, which Next loads on every page) left them about 2 KB over 150 KB. Raising a budget again needs the owner's explicit approval: lazy-load or move code first.

Signed-in pages load the account button and its parts on top, so they have their own limits (2026-12-24). What a member only sees after pressing a button loads when the pointer or the focus gets near it (`onDemand`, `src/lib/site/on-demand.ts`): the account menu, the group panel and the inside of the «Encima del juego» window. If the chunk cannot load, a toast says so and the button stays closed. «Misiones hechas» and «Mi equipo» load only on a page that has quests (`whenFound`), and «Mi equipo» only with two or more characters. The limits do not count the offline copy, which a new Premium device downloads once.

Measured on a phone emulated at 412px and 1.75 DPR, with a slow 4G network (150 ms RTT, 1.6 Mbps) and a 4x slower CPU applied through DevTools, not simulated (decided 2026-11-05). The simulated mode (Lantern) charges every main-thread script that runs before the LCP to the LCP image: a guide whose first screenshot paints at about 150 ms scored about 3 s. Applied throttling measures when it paints.

What keeps them: server components, fonts through `next/font/local` with fallback metrics, at most three stylesheets per page (`AGENTS.md`, Three stylesheets per page at most), CSS motion, no on-request image work, and the Motion library confined to client islands.

The home's LCP is the temple behind the cards of the hero (`templo-movil.avif` up to 30rem, 13 KB: the sides that never show are one flat color; 1,716 to 1,746 ms in three runs on 2026-12-29, about 200 ms more in CI; 2,229 to 2,314 ms earlier that day, while every page was requested twice, see `docs/agents/nextjs.md`, The system theme hint only on `/admin`), not text. Its request shares the first six HTTP/1.1 connections with the preloaded font (two until 2026-12-20, when Montserrat stopped being preloaded) and the stylesheets, so a fourth stylesheet delays it by a full round trip (for the same reason the header's icons and the Huppermage load lazily: React preloads every image that is not lazy, seen or not): on 2026-11-18 the home measured 2,436 to 2,475 ms with four sheets and 2,150 to 2,178 ms with three, in interleaved runs on the same machine.

## Design process

1. Mockups first: two or three options as static HTML or images in `tmp/` (git-ignored), built from these tokens and real game art. No placeholders.
2. The user picks. Nothing gets implemented before that.
3. A functional prototype outside `src/` when a flow is unclear (sticky behavior, a multi-step interaction).
4. Implementation, test first (see `AGENTS.md`).
5. Screenshots at 2560, 1440, 1024, 768 and 390 px, in Amakna dark and light (plus any theme the change touches), in `tmp/shots/`, each next to its approved mockup, before the PR opens.

## Anti-patterns

Carried over from Dofus Tools reviews, plus what the duffus study ruled out.

| Rejected | Do instead |
|---|---|
| A side border accent on the active item | a raised fill or a flat border in the accent |
| Gradient pill buttons, or a fill on secondary actions | a flat `--color-btn` fill for the primary action only |
| "Entrar →" text on a card that is already a link | the whole card is the link; the meta line says where it goes |
| Emoji or generic icons when a game asset exists | the game asset in an icon well |
| The same motif on two neighboring cards | one motif per card |
| A character on a background of its own hue | pick another zone |
| Low-alpha white for secondary text | `--color-ink-2` or `--color-muted` |
| A full-screen loader between pages | server rendering; a layout-shaped skeleton only in client islands |
| Animated blur or canvas effects behind content | a static image with a mask |

## Open questions

Answered on 2026-12-10: Torre approved the accounts prototype, so its defaults stand (Account and Premium components):

1. **Preselected duration**: 12 months comes preselected and carries «Mejor precio».
2. **Monthly equivalent**: «≈ X USD al mes» under the 3- and 12-month cards only.
3. **Founder copy**: «Quien se suscribe durante el primer mes del lanzamiento conserva este precio mientras no cancele.»
4. **Minimum age 14**: the sign-up line says 14 (Spain). The terms (LEGAL-2) still confirm it legally.
5. **Class symbol per profile**: optional on each character, so `member_profile` (PROG-2) carries an optional class.
6. **Principal profile**: it cannot be deleted.
7. **Sessions list**: no per-session revoke, only «Cerrar sesión en todos».
8. **Sign-out clears local progress**: for shared computers (PROG-7).

Answered earlier: the rush's road of Dofus was decided on 2026-11-15 (Dofus checklist, «Rush de todos los Dofus»).

Answered on 2026-11-05:

1. **Image widths**: flexible widths, generated at upload by Payload: 480, 800, 1200 and 1600 px in AVIF and WebP, served with `srcset` and `sizes` (Imagery). Guide images open fullscreen at the widest variant (Figure and fullscreen viewer); since 2026-11-12 the viewer opens the original upload instead.
2. **Hero art**: guide v4 (2026-11-05) has no hero art; the quest giver's render stands beside the title instead (Quest header). A per-zone image library is no longer needed for the guide page.
3. **Callout icons**: game art may replace the `i`, `!` and `×` glyphs only if it clearly conveys the same meaning (tip or info, warning, stop); otherwise the glyphs stay (Callout row).
4. **Start place**: from DofusDB, editable in the panel. Already implemented for the start NPC and position (`startNpc`, `startX`, `startY`, filled through `src/lib/guides/summary.ts` when the guide is created or its quest changes, and on demand with «Rellenar desde DofusDB»; a field Torre empties stays empty).
5. **Video hosts**: YouTube only. All 44 video embeds in the 1796 legacy Squarespace pages are YouTube (Video facade).
