# Design: typography

Families, scale, weights and where each one goes. A reference that names a section and not its file («Components: Toast») is in the table of `DESIGN.md`, Where each section is.

### Typography

Families (decided 2026-11-06 with guide v5, after Torre's review; Montserrat replaced Fredoka and Nunito, which had replaced Barlow and Barlow Condensed with guide v4; Rowdies and Lexend added on 2026-11-16 with Torre's color design, option D of `tmp/mockups/color/`), self-hosted from `src/styles/fonts/` through `next/font/local` (since 2026-11-18; before, `next/font/google` downloaded the same files on every build, and a failed download broke the build), with fallback metrics that prevent layout shift:

| Token | Family | Weights | Fallback stack | Use |
|---|---|---|---|---|
| `--font-title` | Rowdies | 700 | `'Rowdies Fallback Linux', 'Rowdies', Montserrat, system-ui, sans-serif` | page titles (`h1`) and the home section titles, uppercase |
| `--font-ui` | Lexend | 500, 600, 700 | `'Lexend Fallback Linux', 'Lexend', Montserrat, system-ui, sans-serif` | the interface: nav items, buttons, card names, part headings (Prerrequisitos, Necesitarás, Recompensas, section `h2`s), eyebrows |
| `--font-display` | Montserrat | 600, 700 | `'Montserrat Fallback Linux', 'Montserrat', system-ui, sans-serif` | the wordmark, labels and the titles that have not moved to `--font-title` or `--font-ui` yet |
| `--font-body` | Montserrat | 400, 500, 600, 700, 800 | `'Montserrat Fallback Linux', 'Montserrat', system-ui, -apple-system, sans-serif` | body, controls, tables; 800 for amounts and coordinates |
| `--font-accent` | Lilita One | 400 | `'Lilita One Fallback Linux', 'Lilita One', 'Montserrat', system-ui, sans-serif` | featured numbers in the catalog components that still use it (stat tile, item slot quantity, progress bar). Never titles |

Montserrat is a variable font. One latin file (35,508 bytes) holds every weight, so `src/styles/fonts.ts` loads it as a single `next/font/local` instance with one face per weight, 400 to 800, all on that file. Lexend is variable too: one file for 500, 600 and 700. Rowdies is static and only its 700 loads. The files are the latin subset Google Fonts serves, byte for byte, with Google's latin `unicode-range`; `src/styles/fonts/README.md` lists their sources and how to update one.

One file is preloaded: Rowdies, the `h1` of every page. The title is the first thing read and, on pages without an image at the top, the LCP; Rowdies' wide capitals differ from the fallback enough that a late swap could change the title's line breaks (CLS). Montserrat, the body text, is not preloaded (since 2026-12-20): its 35 KB downloaded together with the CSS and held back the first paint, and a guide's LCP is often body text (the «Necesitarás» list). Without the preload the seeded guide's LCP went from about 2380 to 2280 ms in local Lighthouse CI, the text paints in «Montserrat Fallback» and the swap moves nothing (CLS 0.0057 with and without). Montserrat, Lexend and Lilita One load when the page first uses them and show the metric-adjusted fallback until then (`display: swap`): Lexend sets short interface text, where the swap barely moves anything. Keep it that way: a preloaded font always downloads and competes with the CSS and the LCP image. With six Nunito and Fredoka files preloaded, a guide's first screenshot took 1.8 s to arrive on slow 4G. `tests/e2e/fonts.spec.ts` checks the single preload, Montserrat's single family, the title in Rowdies 700 and that bold text uses the font file instead of a synthesized bold.

Each family's metric-adjusted fallback (`Montserrat Fallback`) is a face on `local(Arial)` in `src/styles/fonts-fallback.css`, with the values `next/font/google` generated. `next/font/local` would compute others from the font file (Montserrat's size-adjust 110.19 percent instead of 112.83), so `fonts.ts` turns its computed fallback off and names these faces instead. Arial is missing on Linux and Android. There the browser paints the system sans, which has other metrics, and with the old fonts the guide header changed line breaks when the web fonts arrived (CLS 0.19 in Lighthouse CI, decided 2026-11-05). `src/styles/fonts-fallback.css` adds one `<Family> Fallback Linux` face per family (Montserrat, Rowdies, Lexend, Lilita One): the same overrides on Liberation Sans and Arimo, which share Arial's metrics, and on Roboto, the closest on Android. The values are the ones `next/font` computes (`calculateSizeAdjustValues` in `next/dist/server/font-utils`); `tests/unit/fonts.test.ts` fails when a family has no face or its values differ. Lexend, which is not preloaded and sets the 600 and 700 headings, also has bold faces, on Arial Bold for `Lexend Fallback` and on Liberation Sans, Arimo and Roboto Bold for `Lexend Fallback Linux`, sized to Lexend's width at each weight: bold is never synthesized, so without them those headings painted in Arial's regular face, 3 percent narrower, and changed line breaks when Lexend arrived (CLS 0.12 on `/metalogros` in Lighthouse CI, 2026-11-17).

The scale and rhythm come from duffus.fr (study, typography). Sizes are rem on a 16px root, 110 percent from 1024px (Tokens, Root size). Page titles are Rowdies 700 in uppercase; the other display sizes use 600.

| Token | Size | Line height | Weight | Tracking | Family | Use |
|---|---|---|---|---|---|---|
| `--text-hero` | `clamp(3rem, 2rem + 4.2vw, 5.75rem)` | 1.02 | 700 | 0 | title, uppercase | home title only |
| `--text-4xl` | `clamp(2.25rem, 1.75rem + 2vw, 3rem)` | 1.02 | 700 | 0 | title, uppercase | page title (`h1`) where no clamp of its own is set (the metalogros index, the 404, the catalog); the guide, Dofus index, checklist and checklists index titles and the home section titles (`.home-h2`, `clamp(2rem, 1.45rem + 2.2vw, 3rem)`) have their own clamp of about the same range |
| `--text-2xl` | 1.875rem | 1.1 | 600 | 0 | display | list page title, `h2` in guide prose |
| `--text-xl` | 1.375rem | 1.2 | 600 | 0 | display | card and block title, `h3`, the wordmark |
| `--text-lg` | 1.125rem | 1.4 | 600 | 0 | body | lead paragraph |
| `--text-base` | 1rem | 1.5 | 400 | 0 | body | body text, never smaller in guide content |
| `--text-sm` | 0.875rem | 1.5 | 400 to 600 | 0 | body | secondary text, controls, table cells |
| `--text-xs` | 0.78rem | 1.45 | 500 to 600 | 0 | body | chips, meta, tab labels |
| `--text-eyebrow` | 0.8125rem | 1.4 | 600 | 0.16em | display, uppercase | eyebrow above a title |
| `--text-micro` | 0.6875rem | 1.4 | 600 | 0.12em | display, uppercase | section labels, table heads, stat labels |
| `--text-figure` | 1.375rem | 1 | 400 | 0 | accent | levels, percentages, stat tile numbers, "0/100" |

Rules:

- Page titles (decided 2026-11-16 with Torre's color design, option D): Rowdies 700 (`--font-title`) in uppercase, line height 1.02, no tracking, on every `h1` (`.hero__t`, `.qhead__title` on guides, achievement pages, Dofus guides and site pages, `.idx__t`, `.dg-h1`, `.ck-h1`, `.ck-head__t`, the 404) and the home section titles (`.home-h2`). Written in normal case in the source; CSS sets the capitals. Beside the achievement sheet (from 1024px) the title's column is narrow up to about 1150px, so there the achievement title also fits its header's width (`min(…, 8.2cqi)`, the header being an inline-size container) and never grows past the guide title's size: uppercase Rowdies is wider than Montserrat, and «La ocasión hace al ladrón» took a third line at 1024px. They replaced Montserrat 600 to 700 in normal case (guide v5, 2026-11-06), which had replaced uppercase Barlow Condensed (guide v4).
- Part headings (Prerrequisitos, Necesitarás, Recompensas, «Cuenta para», the section `h2`s of achievement pages, Dofus guides and the metalogros index, the checklist's `h3`s) are Lexend 700 (`--font-ui`) in sentence case, no tracking; the Necesitarás group names are Lexend 600. Card names (metalogros, Dofus index cards, next quest card, the header panels' tiles and checklist rows) and the home section cards are Lexend 600 to 700, and so are buttons, the footer's headings and links, the checklist tabs and the souls panel's headings. The wordmark stays Montserrat, and so do the micro labels, the achievement quest titles, the callout and Torre's tip headings, the poster names and the prose headings, as specified where each is described. The home's small copy of a guide has the real guide's title: Rowdies 700 in uppercase.
- Eyebrows and micro labels stay uppercase as in the table, written in normal case in the source.
- Eyebrows (`.hero__eyebrow`, `.dg-eyebrow`, `.ck-eyebrow`), breadcrumb links and the coordinates chip (1.5px border and text, 8px radius) are in `--color-accent`; the eyebrows are Lexend (decided 2026-11-16, option D; the Dofus and checklists index eyebrows were in the section color before).
- Guide pages set body text at 1rem with a 1.65 line height; elsewhere it stays at `--text-base`.
- The checklist page (`.ck`) sets its text one step smaller (decided 2026-12-02 after Torre's review): it redefines `--text-base` as 0.9375rem, `--text-sm` as 0.8125rem and `--text-xs` as 0.72rem, and its body text follows `--text-base`. Sizes written in rem keep their value.
- Lilita One is for featured numbers and the words that belong to them ("30 guías"), never for titles or labels. In tables and aligned columns, numbers stay in Montserrat with tabular figures.
- The last word of a list page title may go in `--color-accent` ("Todas las *misiones*").
- Measure: guide prose at most 72ch, the outro 68ch; step text and the text inside callouts and Torre's tips at most 75ch (`--measure`).
- Numbers in tables, counts and progress use `font-variant-numeric: tabular-nums`.
- **Figures** (decided 2026-11-07 with home v9): thousands split with a narrow no-break space (U+202F), never a dot: "1 272". Montserrat and Lilita One have no glyph for it, so `<Amount>` (`src/components/ui/Amount.tsx`) puts it in its own span 0.2em wide and keeps the figure on one line. The header counts, the home page and the `/sistema` catalog (Fichas y progreso) use it. Guide quantities in text strings (rewards, item quantities) still use a no-break space (U+00A0) until they move to `<Amount>`.
- Words never split mid-word: `overflow-wrap: normal; word-break: normal; hyphens: manual` on `body`.
