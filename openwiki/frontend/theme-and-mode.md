---
type: concept
title: Theme and mode
description: The two appearance settings, the theme (five free themes with Amakna as default) and the dark or light mode, both kept in a cookie and localStorage and applied before first paint by the head script over a server render in the defaults, plus the pre-paint script, the header theme picker, the ModeToggle island and the browser bar color.
tags: [frontend, theming, entitlements, client-island, accessibility]
sources:
  - id: openwiki-source-baf8ef0ad43916de8d10e9b0
    resource: repo://scripts/build-mode-eggs.ts
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-09c2bfa24e5ac15be5d30d29
    resource: repo://src/components/mode-toggle/mode-toggle.css
  - id: openwiki-source-3c5ad46d7eaeabd20ff4b64b
    resource: repo://src/components/mode-toggle/ModeToggle.tsx
  - id: openwiki-source-494435f3df1838e49db8671d
    resource: repo://src/components/mode-toggle/strings.ts
  - id: openwiki-source-f25b5fdf49e0879a6c35a45e
    resource: repo://src/components/site/SiteHeader.tsx
  - id: openwiki-source-940dac82d13ef3427d7d3428
    resource: repo://src/components/theme-picker/picker-ui.ts
  - id: openwiki-source-abe877511930df88e446352d
    resource: repo://src/components/theme-picker/ThemePicker.tsx
  - id: openwiki-source-755be5e180b5a1d98afeee35
    resource: repo://src/lib/theme/mode-script.ts
  - id: openwiki-source-6015a61e55e497f6fbe0cb23
    resource: repo://src/lib/theme/theme-color.ts
  - id: openwiki-source-aa3c4bb3373afa113c60c023
    resource: repo://src/lib/theme/theme.ts
  - id: openwiki-source-9c65b52c433aba335735dff5
    resource: repo://tests/e2e/temas.spec.ts
  - id: openwiki-source-4f0e0d6a1deeec15cf728d65
    resource: repo://tests/unit/mode-script.test.ts
  - id: openwiki-source-19a6e7362e85a326eb212853
    resource: repo://tests/unit/theme-picker.test.tsx
  - id: openwiki-source-ca22a46c7864184d49dc01b8
    resource: repo://tests/unit/theme.test.ts
generated: { by: "claude-code", at: "2026-12-11T11:00:37.527Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-11T11:00:37.527Z
---

# Theme and mode

The site has two appearance settings. Both live on `<html>` as attributes, and the palettes in `theme.css` are keyed by the pair (see [Styles, tokens and site shell](styles-and-shell.md)).

| | Theme (`data-theme`) | Mode (`data-mode`) |
|---|---|---|
| Values | `amakna`, `arcano`, `bonta`, `brakmar`, `ocre` | `dark`, `light` |
| Default | `amakna` | `dark` |
| Cost | All five are free (`FREE_THEMES`, in the picker's order: Amakna, Arcano, Bonta, Brâkmar, Ocre); Ocre became free on 2026-12-02 | Free for everyone |
| Who chooses | The visitor, in the header's theme picker; the head script applies it | The visitor, with the mode switch |
| Where it lives | Cookie `ta-theme` plus `localStorage` | Cookie `ta-mode` plus `localStorage` |

Both cookies carry the same attributes: `Path=/; Max-Age=31536000; SameSite=Lax` (one year, whole site), built by `themeCookie` and `modeCookie` in `src/lib/theme/theme.ts`.

## Server rendering

The server never reads the cookies: public pages are generated once and stored (ISR), so the layout renders every page with `data-theme="amakna"` and `data-mode="dark"` (`DEFAULT_THEME`, `DEFAULT_MODE`), and the head script applies the visitor's choice before first paint (see [Request pipeline](../architecture/request-pipeline.md)). Without JavaScript a visitor always sees Amakna dark.

`src/lib/theme/theme.ts` keeps the resolvers:

- `resolveMode(value)` accepts only `dark` or `light` and falls back to `dark`.
- `resolveTheme(saved, { premium })` returns `amakna` for a missing or unknown value, the saved theme when it is free or the caller has the premium entitlement, and `amakna` otherwise. Every theme is free today; the entitlement stays for a future premium theme, because a saved value from a cookie or the client must never unlock one on its own.

The proxy's 410 page is not rendered by Next, so it does read both cookies, with `isFreeTheme`, and draws its colors for any of the five themes (see [Request pipeline](../architecture/request-pipeline.md)).

## Inline `<head>` script

`src/lib/theme/mode-script.ts` runs before first paint:

- It first sets `data-js` on `<html>`: JavaScript is running, so the guide's rewards bag starts closed from the first paint (without JavaScript its list shows open). See [Design system components](design-system-components.md#the-client-island-pageenhancements).
- For the mode and the theme in turn, `pick` takes a valid cookie; without one it reads `localStorage` under the same key (`ta-mode`, `ta-theme`), takes a valid value and writes it back to the cookie. The script then sets `data-mode` (the value or `dark`) and, when it found one, `data-theme`. `localStorage` access sits in `try/catch`, so strict private browsing does not break the page.
- The theme pattern lists only the free themes, now all five, so an unknown value is ignored and the server's theme (Amakna) stays.
- Last, it reads the home notice the visitor closed from `localStorage` (`ta-web:notice-closed`, `NOTICE_CLOSED_KEY` from `src/lib/site-copy/notice-key.ts`) and, when the value is a plain lowercase id, sets `data-notice-closed` on `<html>`; the rule rendered with the notice then hides it before paint (see [Home page](home-page.md#torres-notice)). A throwing `localStorage` is ignored here too.
- It does not touch `<meta name="theme-color">`: React compares the head's metas on hydration and, if the script changed one, would add a second. `ModeToggle` updates it on mount.

Because the script may change `data-mode`, `data-theme` and add `data-js` or `data-notice-closed` before React hydrates, `<html>` carries `suppressHydrationWarning`.

## Theme picker

`ThemePicker` (`src/components/theme-picker/ThemePicker.tsx`) sits in the site header before the mode switch. It is server markup, not an island: a `.tp-btn` menu button (`aria-haspopup="menu"`, its accessible name says the current theme) with the emblem's hat in the theme accent and a chevron, and a hidden popup with the title and one `menuitemradio` per free theme, the current one checked. Each option shows a swatch, a hat drawn inside a `data-theme`/`data-mode` element so its tokens resolve to that theme in the current mode. All five free themes appear, Ocre last. `idPrefix` lets the `/sistema` catalog render several without repeating ids.

The behavior lives in `picker-ui.ts`, which `HeaderIsland` loads with `import()` the first time the button is clicked or receives Down or Up, so it adds nothing to the initial JavaScript of guide pages (see [Site header, footer and search](site-shell-and-search.md)):

- `open` installs the listeners once, syncs the button and options with `<html>`, shows the popup and focuses the checked theme (Up focuses the last).
- In the menu, Down, Up, Home and End move the focus; Tab closes; Escape or a click outside closes and returns focus to the button unless the click moved it elsewhere.
- Choosing a theme calls `changeTheme`: with View Transitions and without reduced motion it adds `vt-tema` to `<html>` and applies the theme inside `document.startViewTransition`, so the colors cross-fade; otherwise it applies it at once. `applyTheme` sets `data-theme`, writes the `ta-theme` cookie and writes `localStorage` inside `try/catch`.
- A `MutationObserver` on `data-theme` and `data-mode` keeps the open menu in sync, so the swatches follow the mode switch.
- The server renders the picker with the default theme, so on mount the island loads the module only when the picker's `data-current` differs from `<html data-theme>` (the head script applied the visitor's theme), to fix the button and options.

Styles live in `theme-picker.css`, imported by `site.css`.

## Browser bar color

`src/lib/theme/theme-color.ts` maps each theme and mode to the header bar color (`BAR_COLORS`, the `--t-bar` of `theme.css`; `tests/unit/theme-color.test.ts` checks they match). The layout's `generateViewport` returns `themeViewport(DEFAULT_THEME, DEFAULT_MODE)`, the `themeColor` and `colorScheme` of the default theme and mode. On the client, `ModeToggle` keeps `<meta name="theme-color">` up to date: on mount and whenever a `MutationObserver` sees `data-theme` or `data-mode` change (the mode switch or the theme picker), it writes the computed `--color-bar`, so a phone browser's bar and the site header are one once the island mounts.

## ModeToggle island

`src/components/mode-toggle/ModeToggle.tsx` is a `"use client"` island rendered by the site header (`SiteHeader`), on every public page.

- It reads the mode from `<html data-mode>` through `useSyncExternalStore`, with the server value (`initialMode`, always the default) as the server snapshot, so the DOM attribute is the single source of truth.
- `applyMode` sets the attribute, writes the cookie, writes `localStorage` inside `try/catch` (the cookie is enough if storage throws) and notifies subscribers synchronously with `flushSync`.
- When View Transitions exist and the user has not asked for reduced motion, `changeMode` adds `vt-to-dark` or `vt-to-light` to `<html>` and runs `applyMode` inside `document.startViewTransition`; the CSS reveals the new mode diagonally. Otherwise the mode changes immediately.
- The button is a `role="switch"` with `aria-checked` true in light mode, a fixed Spanish accessible name ("Modo claro") and a `title` that names the current mode, its egg and the action.
- It shows two game item icons, Dofus Marfil for light and Dofus Ébano for dark, as `<picture>` elements with AVIF and WebP sources at 1x and 2x of the 28px display size. The variants were generated offline by `scripts/build-mode-eggs.ts` from the PNGs in `public/img/mode/`; nothing is optimized on request.
- Click animations (arc, hatch, sparks, pop) are restarted by removing and re-adding classes, and are skipped under reduced motion.
- The medallion is flat: `--color-surface` with a control border (`--color-muted` at 70 percent over `--color-line`, 3:1 on the header bar), so it is light in light mode and dark in dark mode, with no glow around the eggs or the sparks, which take the theme accents. Its sizes are in rem, and each spark's end offset passes to the CSS in rem as `--dx` and `--dy`, so the switch grows with the root font.

Copy and asset paths live in `src/components/mode-toggle/strings.ts`; styles and keyframes in `mode-toggle.css`.

## Tests

- `tests/unit/theme.test.ts`: mode fallback; Amakna for a visitor without a saved theme; the free themes Amakna, Arcano, Bonta, Brâkmar and Ocre in that order; a saved Ocre given to anyone like the other free themes; unknown themes ignored; both cookies kept a year for the whole site.
- `tests/unit/mode-script.test.ts`: `data-js` set before first paint; for the mode, the cookie respected, `localStorage` recovered and written back to the cookie, dark default, unknown values ignored and a throwing `localStorage` tolerated; for the theme, a free theme's cookie respected, `localStorage` recovered and written back, Amakna left without either, an unknown theme never applied, and a throwing `localStorage` tolerated; for the closed home notice, its id marked, nothing marked without one or with an odd value, and a throwing `localStorage` tolerated.
- `tests/unit/theme-picker.test.tsx`: a menu button named after the current theme; the five free themes in order with the current one checked; each swatch carrying its theme and the current mode; the emblem's hat; the menu closed at first; every theme named, Ocre included; server markup, not an island; the header island loading `picker-ui` only with `import()`.
- `tests/unit/theme-color.test.ts`: `BAR_COLORS` equal to each theme and mode's `--t-bar`, and `themeViewport`.
- `tests/unit/mode-toggle-strings.test.ts`: accessible name, egg per mode, `srcset` format, title text.
- `tests/e2e/temas.spec.ts`: the server rendering Amakna dark even with other cookies; each free theme's cookie applied before first paint and named by the picker; the light mode cookie applied; the `localStorage` theme applied and the cookie rewritten; the picker before the mode switch; the five free themes; swatches in their theme's accent and the current mode; arrows, Enter and saving; a click applying the theme and changing the page colors; Down opening on the current theme; Escape and an outside click closing and returning focus; swatches following the mode; the menu as a fixed panel under the header inside the viewport; and the browser bar color: Amakna dark from the server, even without JavaScript, updated to the cookies' theme and mode and following the mode switch.

## Related pages

- [Styles, tokens and site shell](styles-and-shell.md)
- [Site header, footer and search](site-shell-and-search.md)
- [Request pipeline](../architecture/request-pipeline.md)
