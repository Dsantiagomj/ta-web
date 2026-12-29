# Design: themes and color

The five themes, section accents, item hues, city lists and icon wells. The tokens are in `src/styles/theme.css`. A reference that names a section and not its file («Components: Toast») is in the table of `DESIGN.md`, Where each section is.

### Themes

Decided 2026-11-02; changed 2026-11-16 with Torre's color design, and on 2026-12-02 Ocre became free (option D of the prototype `tmp/mockups/color/`, published at https://ta-prototipos.netlify.app/color/). On 2026-12-17 (ENT-4) Bonta, Brâkmar and Ocre moved to Premium; the three new palettes of the prototype `tmp/prototipos-site/tema-premium/` were rejected. Five themes named after Dofus places and the Dofus Ocre, each with a dark and a light mode:

| Theme | Access |
|---|---|
| Amakna | free, the default for everyone |
| Torrente Arcano (`arcano`) | free |
| Bonta, Brâkmar, Ocre | Premium (`PREMIUM_THEMES`) |

The **theme** and the **mode** are two separate settings.

- **Theme** lives on `<html data-theme="amakna|arcano|bonta|brakmar|ocre">`. Visitors pick a theme in the header's theme picker and members in «Mi cuenta», Apariencia (Components, Account). It is stored like the mode: a `ta-theme` cookie mirrored in `localStorage`. The server does not read it (pages are stored once for everybody), so it always renders Amakna and the inline `<head>` script applies the saved choice before first paint; with no choice, or an unknown value, the page stays Amakna. A Premium theme paints only with the `ta-premium=1` hint cookie, which the header island writes or clears after every `/api/me` (`applyPremium`, `src/components/theme-picker/picker-ui.ts`); it also sets `data-premium` on `<html>`, which unlocks the Premium swatches. Without Premium the page shows Amakna and the saved choice stays in the cookie, so it comes back with Premium.
- **Mode** lives on `<html data-mode="dark|light">` and is free for everyone. It is stored in a `ta-mode` cookie and mirrored in `localStorage`, and applied by the same script. Default `dark`, also what the server renders. The stored value can also be `system` («Sistema», chosen in /cuenta «Apariencia»): then `data-mode` is the system's (`prefers-color-scheme`), it follows a change while the page is open, and `<html data-mode-pref="system">` marks it. `data-mode` itself is never `system`. The header mode switch always picks an explicit mode, so using it leaves «Sistema». The browser helpers are in `src/lib/theme/mode-client.ts` (explicit modes, kept small because the header switch ships on every page) and `mode-system.ts` («Sistema», loaded only by «Apariencia»).
- **Browser bar**: `<meta name="theme-color">` is the header's `--color-bar` in the theme and mode of the page: the server renders Amakna dark (static `generateViewport` in the `(frontend)` layout, values in `src/lib/theme/theme-color.ts`, checked against `theme.css`), with `color-scheme` set to the mode. Once the page mounts, and whenever the theme or the mode changes, `ModeToggle` copies the new `--color-bar` into the meta, so the phone's bar and the header stay one color.
- A small inline `<head>` script sets both before first paint from the cookie or, when it is missing, from `localStorage` (for the theme, a Premium one only with the hint), and rewrites the cookie. The same script sets `data-js`, so CSS can tell when JavaScript runs (the rewards bag, Quest header).

Tokens are CSS custom properties under one selector per theme and mode. Semantic tokens point at them through `@theme inline`, so utilities and plain CSS read the same names:

```css
@theme inline {
  --color-bg: var(--t-bg);
  --color-surface: var(--t-surface);
  --color-accent: var(--t-accent);
  /* one line per semantic color */
}
[data-theme="amakna"][data-mode="dark"] { --t-bg: #14110e; --t-surface: #1f1a16; /* … */ }
[data-theme="amakna"][data-mode="light"] { --t-bg: #f5f0e6; --t-surface: #fffdf8; /* … */ }
/* the same two blocks for arcano, bonta, brakmar, ocre */
```

The Amakna dark block is also the fallback on `:root`, so a page with a missing or unknown attribute still renders correctly.

### Color

Contrast ratios are WCAG 2.x. AA needs 4.5:1 for body text, 3:1 for large text (24px, or 18.66px bold) and for UI parts such as control borders, progress fills and check marks. All ten palettes below were checked as given and pass; no hex needed adjusting. `tests/unit/theme-css.test.ts` checks every text pair in the tables at 4.5:1 and the check mark at 3:1.

Roles:

| Token | Role |
|---|---|
| `--color-bg` | page background, under the art |
| `--color-surface` | cards, step cards, panels |
| `--color-raised` | hover fill, inputs, segmented track |
| `--color-line` | hairlines between rows (decorative, no ratio needed) |
| `--color-ink` | titles, body |
| `--color-ink-2` | lead text, secondary body |
| `--color-muted` | meta, counts, micro labels; also checkbox and input borders (at least 4.87:1 everywhere, well over 3:1) |
| `--color-accent` | progress fills, links and coordinates, the checked checkbox (with a check mark in `--color-bg`), the eyebrow, the theme switch knob, the current nav item, the active tab, focus rings on accent controls |
| `--color-accent-2` | Lilita One featured numbers, tag pills (outline) |
| `--color-btn`, `--color-btn-hi` | the fill of the primary button and its hover fill (option D): the home «Buscar», the header scenes' link, the Dofus index filter's indicator, the checklist's «Siguiente» and «Completar» |
| `--color-btn-ink` | text and icons on `btn` and `btn-hi` |
| `--color-chip`, `--color-chip-hi` | the fill of pills such as the header search, the strip of the theme picker's swatches, and its hover fill; text on them is `ink` |
| `--color-bar` | the header bar and the theme picker's swatch behind the hat: the page's background since 2026-12-29, so the bar and the page are one surface |

Focus rings use `--color-ink` (at least 13:1 on bg in every mode) unless the control copies something or is a checkbox, whose ring is `--color-accent` (Accessibility).

#### Amakna (`amakna`, free, the default for everyone)

| Token | Dark | Light |
|---|---|---|
| `--color-bg` | `#14110e` | `#f5f0e6` |
| `--color-surface` | `#1f1a16` | `#fffdf8` |
| `--color-raised` | `#2a241f` | `#ebe3d5` |
| `--color-line` | `#3a332c` | `#d5c9b5` |
| `--color-ink` | `#f6f2ea` | `#1d1813` |
| `--color-ink-2` | `#d6cdc0` | `#43392f` |
| `--color-muted` | `#ab9f90` | `#6b5f52` |
| `--color-accent` | `#b5e04a` | `#3f6d0c` |
| `--color-accent-2` | `#f2c14e` | `#8a5d00` |
| `--color-btn` | `#b5e04a` | `#a8d63c` |
| `--color-btn-hi` | `#c4ea62` | `#b7e24f` |
| `--color-btn-ink` | `#141a05` | `#172105` |
| `--color-chip` | `#4a413a` | `#ddd1bd` |
| `--color-chip-hi` | `#5a5048` | `#d2c4ad` |
| `--color-bar` | `#14110e` | `#f5f0e6` |


| Pair | Dark | Light |
|---|---|---|
| ink on bg | 16.85 | 15.51 |
| ink on surface | 15.45 | 17.33 |
| ink on raised | 13.72 | 13.82 |
| ink-2 on bg | 11.96 | 9.91 |
| ink-2 on surface | 10.97 | 11.08 |
| ink-2 on raised | 9.74 | 8.84 |
| muted on bg | 7.25 | 5.46 |
| muted on surface | 6.65 | 6.10 |
| muted on raised | 5.91 | 4.87 |
| accent on surface | 11.27 | 6.07 |
| accent on raised | 10.01 | 4.84 |
| accent-2 on surface | 10.28 | 5.67 |
| accent-2 on raised | 9.13 | 4.52 |
| btn-ink on btn | 11.64 | 9.83 |
| btn-ink on btn-hi | 12.96 | 11.15 |
| ink on chip | 8.92 | 11.68 |
| ink on chip-hi | 7.03 | 10.27 |
| ink on bar | 16.85 | 15.51 |
| accent on bar | 12.30 | 5.43 |
| accent as a border on surface (3:1) | 11.27 | 6.07 |
| bg check mark on an accent fill (3:1) | 12.30 | 5.43 |

#### Torrente Arcano (`arcano`, free)

| Token | Dark | Light |
|---|---|---|
| `--color-bg` | `#110f1b` | `#f3f1fa` |
| `--color-surface` | `#1b1828` | `#ffffff` |
| `--color-raised` | `#252136` | `#e7e3f5` |
| `--color-line` | `#383252` | `#cdc6e6` |
| `--color-ink` | `#f1eeff` | `#1b1630` |
| `--color-ink-2` | `#cdc6e8` | `#3f3763` |
| `--color-muted` | `#9d95bd` | `#5f5782` |
| `--color-accent` | `#6fe3ff` | `#0a6a85` |
| `--color-accent-2` | `#c79bff` | `#6b3fc0` |
| `--color-btn` | `#6fe3ff` | `#0a6a85` |
| `--color-btn-hi` | `#94ebff` | `#0d7c9b` |
| `--color-btn-ink` | `#06222b` | `#ffffff` |
| `--color-chip` | `#3b3456` | `#d9d2ee` |
| `--color-chip-hi` | `#4a4268` | `#cdc4e8` |
| `--color-bar` | `#110f1b` | `#f3f1fa` |


| Pair | Dark | Light |
|---|---|---|
| ink on bg | 16.62 | 15.59 |
| ink on surface | 15.24 | 17.44 |
| ink on raised | 13.65 | 13.87 |
| ink-2 on bg | 11.59 | 9.69 |
| ink-2 on surface | 10.63 | 10.84 |
| ink-2 on raised | 9.51 | 8.62 |
| muted on bg | 6.74 | 5.92 |
| muted on surface | 6.18 | 6.62 |
| muted on raised | 5.53 | 5.27 |
| accent on surface | 11.68 | 6.15 |
| accent on raised | 10.45 | 4.89 |
| accent-2 on surface | 7.92 | 6.78 |
| accent-2 on raised | 7.08 | 5.39 |
| btn-ink on btn | 11.10 | 6.15 |
| btn-ink on btn-hi | 12.26 | 4.80 |
| ink on chip | 10.16 | 11.96 |
| ink on chip-hi | 8.11 | 10.51 |
| ink on bar | 16.62 | 15.59 |
| accent on bar | 12.73 | 5.50 |
| accent as a border on surface (3:1) | 11.68 | 6.15 |
| bg check mark on an accent fill (3:1) | 12.73 | 5.50 |

#### Bonta (`bonta`, Premium)

| Token | Dark | Light |
|---|---|---|
| `--color-bg` | `#0e1320` | `#f2f5fb` |
| `--color-surface` | `#171f31` | `#ffffff` |
| `--color-raised` | `#20293f` | `#e3e9f5` |
| `--color-line` | `#323f5c` | `#c5cfe2` |
| `--color-ink` | `#eef3fc` | `#111a2c` |
| `--color-ink-2` | `#c4cde0` | `#33415c` |
| `--color-muted` | `#8f9bb6` | `#55627d` |
| `--color-accent` | `#8fb8ff` | `#1f4fa8` |
| `--color-accent-2` | `#f0c75e` | `#8a5d00` |
| `--color-btn` | `#8fb8ff` | `#1f4fa8` |
| `--color-btn-hi` | `#a8c8ff` | `#2a5ebf` |
| `--color-btn-ink` | `#0a1730` | `#ffffff` |
| `--color-chip` | `#2f3b57` | `#d3dcee` |
| `--color-chip-hi` | `#3b4969` | `#c6d1e8` |
| `--color-bar` | `#0e1320` | `#f2f5fb` |


| Pair | Dark | Light |
|---|---|---|
| ink on bg | 16.65 | 15.92 |
| ink on surface | 14.77 | 17.38 |
| ink on raised | 13.00 | 14.27 |
| ink-2 on bg | 11.61 | 9.37 |
| ink-2 on surface | 10.30 | 10.24 |
| ink-2 on raised | 9.07 | 8.40 |
| muted on bg | 6.65 | 5.61 |
| muted on surface | 5.90 | 6.12 |
| muted on raised | 5.19 | 5.03 |
| accent on surface | 8.20 | 7.66 |
| accent on raised | 7.22 | 6.29 |
| accent-2 on surface | 10.21 | 5.76 |
| accent-2 on raised | 8.99 | 4.73 |
| btn-ink on btn | 8.89 | 7.66 |
| btn-ink on btn-hi | 10.50 | 6.08 |
| ink on chip | 10.01 | 12.62 |
| ink on chip-hi | 8.05 | 11.33 |
| ink on bar | 16.65 | 15.92 |
| accent on bar | 9.24 | 7.01 |
| accent as a border on surface (3:1) | 8.20 | 7.66 |
| bg check mark on an accent fill (3:1) | 9.24 | 7.01 |

#### Brâkmar (`brakmar`, Premium)

| Token | Dark | Light |
|---|---|---|
| `--color-bg` | `#150d0c` | `#f8f1ee` |
| `--color-surface` | `#211514` | `#ffffff` |
| `--color-raised` | `#2d1d1b` | `#f0e3df` |
| `--color-line` | `#48302d` | `#dbc5bf` |
| `--color-ink` | `#f8eeec` | `#22120f` |
| `--color-ink-2` | `#dac5c1` | `#4b2c27` |
| `--color-muted` | `#ad938e` | `#6e4f49` |
| `--color-accent` | `#ff6a52` | `#a8231a` |
| `--color-accent-2` | `#ffb347` | `#8a4f00` |
| `--color-btn` | `#ff6a52` | `#b3261c` |
| `--color-btn-hi` | `#ff8470` | `#c8342a` |
| `--color-btn-ink` | `#2a0703` | `#ffffff` |
| `--color-chip` | `#4a2f2b` | `#e8d2cc` |
| `--color-chip-hi` | `#5c3a35` | `#dfc4bd` |
| `--color-bar` | `#150d0c` | `#f8f1ee` |


| Pair | Dark | Light |
|---|---|---|
| ink on bg | 16.84 | 16.19 |
| ink on surface | 15.59 | 18.08 |
| ink on raised | 14.14 | 14.43 |
| ink-2 on bg | 11.64 | 11.14 |
| ink-2 on surface | 10.78 | 12.44 |
| ink-2 on raised | 9.77 | 9.92 |
| muted on bg | 6.71 | 6.54 |
| muted on surface | 6.21 | 7.30 |
| muted on raised | 5.63 | 5.82 |
| accent on surface | 6.29 | 7.19 |
| accent on raised | 5.71 | 5.74 |
| accent-2 on surface | 9.98 | 6.56 |
| accent-2 on raised | 9.05 | 5.24 |
| btn-ink on btn | 6.58 | 6.54 |
| btn-ink on btn-hi | 7.77 | 5.28 |
| ink on chip | 10.64 | 12.50 |
| ink on chip-hi | 8.73 | 10.99 |
| ink on bar | 16.84 | 16.19 |
| accent on bar | 6.79 | 6.44 |
| accent as a border on surface (3:1) | 6.29 | 7.19 |
| bg check mark on an accent fill (3:1) | 6.79 | 6.44 |

#### Ocre (`ocre`, Premium, after the Dofus Ocre)

| Token | Dark | Light |
|---|---|---|
| `--color-bg` | `#14100a` | `#f8f1e2` |
| `--color-surface` | `#1d170e` | `#fffaf0` |
| `--color-raised` | `#281f12` | `#efe2c6` |
| `--color-line` | `#43341d` | `#d4bf95` |
| `--color-ink` | `#f7efe0` | `#23190a` |
| `--color-ink-2` | `#d9c9a8` | `#4a3a1f` |
| `--color-muted` | `#a8977a` | `#6b5838` |
| `--color-accent` | `#ffb534` | `#8a5300` |
| `--color-accent-2` | `#ff8a5c` | `#a3410f` |
| `--color-btn` | `#ffb534` | `#8a5300` |
| `--color-btn-hi` | `#ffc35a` | `#a06200` |
| `--color-btn-ink` | `#2a1a00` | `#ffffff` |
| `--color-chip` | `#4a3b25` | `#e6d4ae` |
| `--color-chip-hi` | `#5a4830` | `#dcc79c` |
| `--color-bar` | `#14100a` | `#f8f1e2` |


| Pair | Dark | Light |
|---|---|---|
| ink on bg | 16.58 | 15.37 |
| ink on surface | 15.56 | 16.61 |
| ink on raised | 14.19 | 13.47 |
| ink-2 on bg | 11.61 | 9.74 |
| ink-2 on surface | 10.90 | 10.53 |
| ink-2 on raised | 9.94 | 8.54 |
| muted on bg | 6.65 | 6.07 |
| muted on surface | 6.24 | 6.56 |
| muted on raised | 5.69 | 5.32 |
| accent on surface | 10.08 | 6.08 |
| accent on raised | 9.20 | 4.93 |
| accent-2 on surface | 7.66 | 6.08 |
| accent-2 on raised | 6.98 | 4.93 |
| btn-ink on btn | 9.56 | 6.33 |
| btn-ink on btn-hi | 10.60 | 4.95 |
| ink on chip | 9.46 | 11.85 |
| ink on chip-hi | 7.64 | 10.45 |
| ink on bar | 16.58 | 15.37 |
| accent on bar | 10.75 | 5.63 |
| accent as a border on surface (3:1) | 10.08 | 6.08 |
| bg check mark on an accent fill (3:1) | 10.75 | 5.63 |

Rules that follow from the numbers:

- The lowest muted pair is Amakna light muted on raised at 4.87:1, so muted text works on every surface in every theme.
- Accent and accent-2 pass as text on surface and raised everywhere (lowest: Amakna light accent-2 on raised at 4.52:1), so the eyebrow, links, tags and numbers need no theme-specific exceptions.
- Text over game art always sits on a shade. Never put text straight on an image, and never use `--color-muted` on art cards (see Imagery).

### Shared colors

Status colors and section accents are fixed per mode and shared by all five themes. That is the simpler option, and it passes: each hex was checked against `bg`, `surface` and `raised` of every theme in its mode, and the table gives the worst case.

| Token | Dark | Worst case | Light | Worst case |
|---|---|---|---|---|
| `--color-success` | `#a9d266` | 8.34 (Bonta raised) | `#3d6914` | 5.07 (Ocre raised) |
| `--color-warning` | `#f2c14e` | 8.63 (Bonta raised) | `#7a5600` | 5.18 (Ocre raised) |
| `--color-danger` | `#f28466` | 5.70 (Bonta raised) | `#a8381f` | 5.03 (Ocre raised) |
| `--color-info` | `#8fc3e8` | 7.68 (Bonta raised) | `#1d5f86` | 5.39 (Ocre raised) |

### Footer brand colors

Decided 2026-11-16 with Torre's color design (option D): the footer's Discord and Ko-fi cards are flat fills in their brand colors, the same in every theme, per mode. They are tokens in `theme.css` (`[data-mode]` blocks), and `tests/unit/theme-css.test.ts` checks each text pair at 4.5:1, hover included.

| Token | Dark | Light | Text on it |
|---|---|---|---|
| `--color-discord` | `#7c52e8` | `#6a42d8` | `--color-discord-ink` `#ffffff`: 4.97 dark, 6.21 light |
| `--color-discord-hi` (hover) | `#8259ec` | `#7650e2` | 4.58 dark, 5.23 light |
| `--color-kofi` | `#f2c14e` | `#f2c14e` | `--color-kofi-ink` `#241a00`: 10.23 |
| `--color-kofi-hi` (hover) | `#f6cf6e` | `#f6cf6e` | 11.51 |
| `--color-kofi-line` | `#f2c14e` | `#9a6b00` | the 1px border of the floating Ko-fi button: at least 3:1 on every theme's bar, bg, surface and raised (gold on white is 1.3:1, so light mode takes a deep gold) |
| `--color-twitch` | `#9146ff` | `#9146ff` | `--color-twitch-ink` `#ffffff`: 4.64. The live strip's «Ver directo» (2026-11-30) |
| `--color-twitch-hi` (hover) | `#772ce8` | `#772ce8` | 6.34: Twitch's own deeper violet, since a lighter one drops under 4.5 |
| `--color-live` | `#e91916` | `#e91916` | no text on it: the live strip's ring around Torre's face and its dot |

The prototype's dark Discord hover, `#8a63f0`, gives white text 4.10:1; `#8259ec` is the lightest step of the same violet that keeps 4.5:1.

### Section accents

Decided 2026-11-02: each section gets a subtle accent of its own. It is used only for details: the card border, the ring of the icon well in the menu, and the section label. It never fills a button, never colors body text and never replaces `accent` or `accent-2` in their jobs. Pages set it once with `--color-section` on the section's root, so components read one variable.

| Section | Token | Dark | Worst case | Light | Worst case |
|---|---|---|---|---|---|
| Misiones | `--color-sec-misiones` | `#e3c565` | 8.58 | `#77600f` | 4.72 |
| Logros | `--color-sec-logros` | `#f0b45a` | 7.85 | `#8f560a` | 4.67 |
| Guías de Dofus | `--color-sec-dofus` | `#b7dc69` | 9.28 | `#4b6e12` | 4.62 |
| Checklists | `--color-sec-checklists` | `#7fd6c2` | 8.48 | `#17695a` | 5.11 |
| Comunidad | `--color-sec-comunidad` | `#8fb8f5` | 7.13 | `#2a5ba8` | 5.17 |
| Juegos | `--color-sec-juegos` | `#f29ac0` | 7.00 | `#9c2f68` | 5.42 |
| Almanax | `--color-sec-almanax` | `#dd9cf0` | 6.96 | `#872f9b` | 5.62 |
| Clases | `--color-sec-clases` | `#ef8a6a` | 5.87 | `#a23c22` | 5.10 |
| Mazmorras | `--color-sec-mazmorras` | `#b99af2` | 6.18 | `#6a43b8` | 5.27 |

Worst cases are on `raised` of Bonta dark and Ocre light. Every value is at least 4.5:1, so the same hex works as label text and as a border (which needs 3:1). A new section, or a new theme, gets these pairs rechecked before it ships.

### Item hues

Decided 2026-11-16 with Torre's color design (option D). Eight hues give each item of a list its own color, the same in every theme, per mode: bright in dark mode, deep in light mode. They are tokens in `theme.css` (`[data-mode]` blocks), and `--color-on-hue` is the ink on a hue fill.

| Token | Dark | Light |
|---|---|---|
| `--color-hue-1` (coral) | `#ff6b5a` | `#c23a28` |
| `--color-hue-2` (gold) | `#f2c14e` | `#946400` |
| `--color-hue-3` (lime) | `#b5e04a` | `#4b7610` |
| `--color-hue-4` (sky) | `#5cb8ff` | `#1d68ae` |
| `--color-hue-5` (teal) | `#45cdb9` | `#0f7a6a` |
| `--color-hue-6` (violet) | `#b08bff` | `#6744c4` |
| `--color-hue-7` (orange) | `#ff9d47` | `#ad540c` |
| `--color-hue-8` (pink) | `#ff7fb6` | `#b23672` |
| `--color-on-hue` | `#14110e` | `#ffffff` |

`tests/unit/theme-css.test.ts` checks every hue as text at 4.5:1 on `bg` and `surface` of every theme in its mode, at 3:1 on `raised` (a border or frame), and `--color-on-hue` at 4.5:1 on each hue. The deep light hues drop to 4.01 on `raised` (Ocre), so a hue never sets text on `raised`: on hover the kicker of a previous or next card turns ink, and the home tour numbers sit on `surface` in light mode.

How they are handed out:

- **Per item.** Each item takes `--v`, the hues in order with `nth-child(8n + k)`: metalogros tiles (`.vd-cell`, counted `of .vd-cell` so the island's panel never shifts them) and the achievement rows of a metalogro's panel (`.alist > li`), the achievement page's numbered quests (`.lq__item`), Necesitarás rows (`.lneeds__list > li`), «Cuenta para» (`.metas > li`), the home tour steps, checklists and guide parts (`.tour__step`, `.trio > li`, `.spec__items > *`), the Dofus guide's quest list (`.dg-ql__i`) and the previous and next cards (`.lnav__card`). An item uses its hue for its border, the frame of its icon, its number or its kicker. Its name and body stay ink.
- **Fixed per part.** In the quest header, the achievement sheet and the Dofus guide header, Prerrequisitos is hue 5, Necesitarás hue 1 and Recompensas hue 2. The heading takes the hue as text, and the prerequisites' icons take it as their frame. The metalogros groups are hues 5, 2 and 8, and the Dofus guide's section headings cycle through 2, 5 and 8.
- **Never on checklist pages.** A checklist is one color, the accent (Layout, Dofus checklist).

The prototype also maps the «Necesitarás en total» groups (`-objetos` hue 6, `-tareas` hue 1, `-otros` hue 7), but its selector targets a `section` and those groups are lists, so it never painted. The approved look has ink group titles and one hue per row, and that is what ships.

### City lists

Decided 2026-12-07 for Torre's alignment pages (prototype «Ciudades + color», `ta-prototipos.netlify.app/bonta-brakmar/?v=mezcla`). Torre writes the missions of each city as a paragraph that only names it («Bonta:», «Brakmar:», with or without bold, colon or accent) and a list right under it. `GuideRichText` turns each pair into the panel of its city (`withCityLists`, `src/lib/guides/city-lists.ts`), and consecutive panels sit side by side when they fit (`.city-lists`, columns of at least 22rem, up to 60rem wide). Any other paragraph, or a city paragraph with no list right under it, stays as Torre wrote it.

Each panel (`CityList`, styles in `game.css`) is a `surface` card with `--radius-card`, washed with its city color in one corner (Bonta top left, Brâkmar bottom right: 16 percent in dark mode, 9 percent in light) and bordered with it (38 and 30 percent over `line`). Its heading is the city name as the game writes it, «Bonta» or «Brâkmar», in the display face at `text-xl`, after the city's shield: the game's Escudo bontariano and Escudo brakmariano item icons (DofusDB icons 82182 and 82183, `public/img/game/ciudades/`, 128px WebP), never drawn art. The same shield sits big and faded (10 percent, tilted) in a corner behind the list. The links take the city color and the numbers a softer mix of it with `muted`. Behind everything runs the city's ambience (`brand-imagery.md`, Ambience) in the panel's box: Bonta's light motes or Brâkmar's embers, from the city color and its theme's second color (Bonta gold, Brâkmar amber).

| Token | Dark | Light |
|---|---|---|
| `--color-city-bonta` | `#8fb8ff` | `#1f4fa8` |
| `--color-city-brakmar` | `#ff7a63` | `#b02a1e` |

Both are the same in every theme of a mode, so Bonta stays blue inside the Brâkmar theme. `tests/unit/theme-css.test.ts` checks each at 4.5:1 on `bg`, `surface` and `raised` of every theme in its mode.

### Icon wells

Decided 2026-11-05 with guide v4. Game icons sit in wells, like the slots of the game's inventory. Two pairs of tokens, set per mode in `theme.css` from the theme's own colors:

| Token | Dark | Light | Use |
|---|---|---|---|
| `--color-well` | `bg` 55 % over `surface` | `raised` | the coordinates chip |
| `--color-well-line` | `line` 80 % over `ink` | `line` | their 1px border, Torre's avatar ring, the default frame of an icon diamond |
| `--color-slot` | same as `--color-well` | same as `--color-well` | the well behind a full-colour game icon |
| `--color-scrim` | `--color-bg` at 78 % | same | what covers the page behind every dialog, sheet and modal panel; only the image viewer has its own (92 %) |
| `--color-slot-line` | same as `--color-well-line` | same as `--color-well-line` | its border |

**Diamonds** (decided 2026-11-16, option D). An icon well (`.well`, `IconWell`) is a rotated square drawn behind the icon with `::before`: inset 14 percent, 4px radius, the `--color-well` fill and a 2px border in the frame color `--dia`. The box of the well paints nothing and keeps its size, so the icons and the layout do not move. The default frame is `--color-well-line`. `IconWell` writes what it holds in `data-icon` (an image of a dungeon boss passes `kind="dungeon"`), and the frame follows it: XP hue 3, kamas hue 2, fights and dungeons hue 1, the rewards bag hue 4. Prerequisites take hue 5 and a well inside a list item with a hue takes that item's `--v`. Hover and focus on a copyable name, and hover on the bag, turn the frame `--color-accent`. A well that already sits in a slot box (a Dofus guide's achievement without an icon) drops its diamond. The metalogros index repeats the rule in `metalogros.css`, which loads no `game.css`.

Slots follow the mode (changed 2026-11-12): a dark slot looked out of place in light mode, and the game outlines its icons, so pale ones (the XP arrow, a gold coin, Frostizz, Grasa gelatinosa) still read on a light slot. Wells and slots are decorative (`aria-hidden`, icons with `alt=""`); the text next to them carries the meaning, so their edges need no ratio. Text on a well: ink at least 13.47:1 (Ocre light) and accent at least 4.84:1 (Amakna light, the coordinates chip).
