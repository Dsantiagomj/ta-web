---
type: concept
title: Theme and mode
description: The two appearance settings, the theme (Amakna and Arcano free, Bonta, Brâkmar and Ocre for Premium, Amakna as default) and the mode (dark, light or System, which follows the device), both kept in a cookie and localStorage and applied before first paint by the head script over a server render in the defaults, plus the header «Apariencia» gear menu, the ModeToggle island, the account's Apariencia card and the browser bar color.
tags: [frontend, theming, entitlements, client-island, accessibility]
sources:
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-baf8ef0ad43916de8d10e9b0
    resource: repo://scripts/build-mode-eggs.ts
  - id: openwiki-source-479aa96a55ae0e1b0d2a193e
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/perfil/page.tsx
  - id: openwiki-source-7a2845694b67f1018000b585
    resource: repo://src/app/(frontend)/layout.tsx
  - id: openwiki-source-d622899b4a386bcb78708a5f
    resource: repo://src/components/members/perfil/AppearanceCard.tsx
  - id: openwiki-source-09c2bfa24e5ac15be5d30d29
    resource: repo://src/components/mode-toggle/mode-toggle.css
  - id: openwiki-source-3c5ad46d7eaeabd20ff4b64b
    resource: repo://src/components/mode-toggle/ModeToggle.tsx
  - id: openwiki-source-494435f3df1838e49db8671d
    resource: repo://src/components/mode-toggle/strings.ts
  - id: openwiki-source-170fa2f906d0899a3adc46d8
    resource: repo://src/components/premium/premium-page.css
  - id: openwiki-source-a7f9524df4d6d73cb0557551
    resource: repo://src/components/premium/PremiumPage.tsx
  - id: openwiki-source-07f81967fe216b5934ba29f8
    resource: repo://src/components/site/AccountSlot.tsx
  - id: openwiki-source-46dd74b36a0234facf9d5720
    resource: repo://src/components/site/HeaderIsland.tsx
  - id: openwiki-source-7d6829844efd89d5af9cd7ce
    resource: repo://src/components/site/scenes/account.css
  - id: openwiki-source-2527b990816180ac80987e20
    resource: repo://src/components/site/site.css
  - id: openwiki-source-f25b5fdf49e0879a6c35a45e
    resource: repo://src/components/site/SiteHeader.tsx
  - id: openwiki-source-940dac82d13ef3427d7d3428
    resource: repo://src/components/theme-picker/picker-ui.ts
  - id: openwiki-source-9abc13279e8949234f852e95
    resource: repo://src/components/theme-picker/strings.ts
  - id: openwiki-source-abe877511930df88e446352d
    resource: repo://src/components/theme-picker/ThemePicker.tsx
  - id: openwiki-source-7bbd7fdf5fb5b6cce5ab17b3
    resource: repo://src/components/theme-picker/use-appearance.ts
  - id: openwiki-source-4546b5f9c31ca4295866e12f
    resource: repo://src/lib/browser-storage/keys.ts
  - id: openwiki-source-7528eac9cc1f3b976f1d49dc
    resource: repo://src/lib/site/panel-theme-hints.ts
  - id: openwiki-source-26cbb90573b94d9f318a007f
    resource: repo://src/lib/theme/mode-client.ts
  - id: openwiki-source-755be5e180b5a1d98afeee35
    resource: repo://src/lib/theme/mode-script.ts
  - id: openwiki-source-eed451b6642cfc850b6252bb
    resource: repo://src/lib/theme/mode-shell.ts
  - id: openwiki-source-50de3ef84ed8f70e008a2b8e
    resource: repo://src/lib/theme/mode-system.ts
  - id: openwiki-source-b494b075edb5673a1273c652
    resource: repo://src/lib/theme/premium-themes.ts
  - id: openwiki-source-f822e65861c2a1e1741b9456
    resource: repo://src/lib/theme/theme-client.ts
  - id: openwiki-source-6015a61e55e497f6fbe0cb23
    resource: repo://src/lib/theme/theme-color.ts
  - id: openwiki-source-aa3c4bb3373afa113c60c023
    resource: repo://src/lib/theme/theme.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
  - id: openwiki-source-8728a958dd5a79ae9c3ca846
    resource: repo://src/styles/theme.css
  - id: openwiki-source-9c65b52c433aba335735dff5
    resource: repo://tests/e2e/temas.spec.ts
  - id: openwiki-source-7e3a3c0be206dffc99119eaf
    resource: repo://tests/unit/appearance-card.test.tsx
  - id: openwiki-source-4f0e0d6a1deeec15cf728d65
    resource: repo://tests/unit/mode-script.test.ts
  - id: openwiki-source-7d2c67da48ce2e6f5892a1a1
    resource: repo://tests/unit/mode-system.test.ts
  - id: openwiki-source-19a6e7362e85a326eb212853
    resource: repo://tests/unit/theme-picker.test.tsx
  - id: openwiki-source-ca22a46c7864184d49dc01b8
    resource: repo://tests/unit/theme.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Theme and mode

The site has two appearance settings. Both live on `<html>` as attributes, and the palettes in `theme.css` are keyed by the pair (see [Styles, tokens and site shell](styles-and-shell.md)).

| | Theme (`data-theme`) | Mode (`data-mode`) |
|---|---|---|
| Values | `amakna`, `arcano`, `bonta`, `brakmar`, `ocre` | `dark`, `light`; the saved preference may also be `system` |
| Default | `amakna` | `dark` |
| Cost | Amakna and Arcano are free (`FREE_THEMES`); Bonta, Brâkmar and Ocre are Premium (`PREMIUM_THEMES`), decided on 2026-12-17 | Free for everyone |
| Who chooses | The visitor, in the header's «Apariencia» menu or the account's Apariencia card; the head script applies it | The visitor, with the mode switch inside «Apariencia» (dark or light) or the account's Apariencia card (dark, light or System) |
| Where it lives | Cookie `ta-theme` plus `localStorage` | Cookie `ta-mode` plus `localStorage` |

Both cookies carry the same attributes: `Path=/; Max-Age=31536000; SameSite=Lax` (one year, whole site), built by `themeCookie` and `modeCookie` in `src/lib/theme/theme.ts`.

### The System preference

`MODE_PREFERENCES` is `dark`, `light` and `system`: what the visitor chooses, as opposed to `MODES`, what the page paints. `data-mode` is always `dark` or `light`. With System, the `ta-mode` cookie holds `system`, `<html>` gets `data-mode-pref="system"`, and `data-mode` follows the device's `prefers-color-scheme` (light when the device asks for it, dark otherwise or without `matchMedia`), changing live while the page is open. Choosing an explicit mode removes `data-mode-pref`, so a later device change no longer touches the page.

## Server rendering

The server never reads the cookies: public pages are generated once and stored (ISR), so the layout renders every page with `data-theme="amakna"` and `data-mode="dark"` (`DEFAULT_THEME`, `DEFAULT_MODE`), and the head script applies the visitor's choice before first paint (see [Request pipeline](../architecture/request-pipeline.md)). Without JavaScript a visitor always sees Amakna dark.

`src/lib/theme/theme.ts` keeps the resolvers:

- `resolveMode(value)` accepts only `dark` or `light` and falls back to `dark`.
- `resolveModePreference(value)` accepts `dark`, `light` or `system` and falls back to `dark`; the account page uses it to read the saved preference from the cookie.
- `resolveTheme(saved, { premium })` returns `amakna` for a missing or unknown value, the saved theme when it is free or the caller has the premium entitlement, and `amakna` otherwise: a saved value from a cookie or the client never unlocks a Premium theme on its own.

`src/lib/theme/premium-themes.ts` holds `PREMIUM_THEMES`, `isPremiumTheme` and the hint cookie's name, `PREMIUM_HINT_COOKIE` (`ta-premium`). It is a separate module because every guide's header loads `theme.ts` and does not need them: only the server and the chunks that arrive with `import()` use it.

The proxy's 410 page is not rendered by Next, so it does read both cookies, with `isFreeTheme`, and draws its colors for Amakna or Arcano, falling back to Amakna for a Premium or unknown theme (see [Request pipeline](../architecture/request-pipeline.md)).

## Inline `<head>` script

`src/lib/theme/mode-script.ts` runs before first paint. The layout renders it marked `data-mode-script`. When a page throws or answers its 404, Next sends almost empty HTML and React paints the layout in the browser, where a `<script>` drawn that way never runs and the page stayed Amakna dark for everyone; `runModeScript` (`src/lib/theme/mode-shell.ts`), which the header island calls in a layout effect, runs the script again whenever `data-js`, its mark, is missing.

- It first sets `data-js` on `<html>`: JavaScript is running, so the guide's rewards bag starts closed from the first paint (without JavaScript its list shows open). See [Design system components](design-system-components.md#the-client-island-pageenhancements).
- For the mode and the theme in turn, `pick` takes a valid cookie; without one it reads `localStorage` under the same key (`ta-mode`, `ta-theme`), takes a valid value and writes it back to the cookie. `localStorage` access sits in `try/catch`, so strict private browsing does not break the page.
- The mode pattern is `dark|light|system`, defaulting to `dark`. An explicit mode becomes `data-mode`. With `system` the script sets `data-mode-pref="system"`, sets `data-mode` from `(prefers-color-scheme: light)` (dark without `matchMedia`) and adds a `change` listener that updates `data-mode` while `data-mode-pref` still says `system`.
- It reads the Premium hint, the cookie `ta-premium=1` (only the exact value `1` counts), and with it sets `data-premium` on `<html>`.
- The theme pattern lists all five themes, so an unknown value is ignored and the server's theme (Amakna) stays. A free theme becomes `data-theme`; a Premium one only with the hint. Without the hint a saved Premium theme stays in the cookie (recovered from `localStorage` too) and the page keeps Amakna, so the visitor's choice comes back if they become Premium again.
- With the Premium hint or the session hint (`ta-member=1`, `SESSION_HINT_COOKIE`) it sets `data-member` on `<html>` (since 2026-12-29), so the guide keeps room for the account's buttons before `/api/me` answers and the header hides «Entrar» (`scenes/account.css`). It then reads the stored characters (`CHARACTER_KEY`): with Premium and two or more characters it sets `data-team`, so the guide keeps room for «¿Con quién juegas?»; and, unless the member uploaded a picture, it puts the active character's class head (only a path under `CHARACTER_HEADS` ending in `.webp`) in `--acct-face`, so the header shows that face in the account button's place while the account loads. A throwing `localStorage` or a malformed record is ignored.
- Last, it reads the home notice the visitor closed from `localStorage` (`ta-web:notice-closed`, `NOTICE_CLOSED_KEY` from `src/lib/browser-storage/keys.ts`) and, when the value is a plain lowercase id, sets `data-notice-closed` on `<html>`; the rule rendered with the notice then hides it before paint (see [Home page](home-page.md#torres-notice)). A throwing `localStorage` is ignored here too.
- It does not touch `<meta name="theme-color">`: React compares the head's metas on hydration and, if the script changed one, would add a second. `ModeToggle` updates it on mount.

Because the script may change `data-mode`, `data-theme` and add `data-js`, `data-mode-pref`, `data-premium`, `data-member`, `data-team`, `--acct-face` or `data-notice-closed` before React hydrates, `<html>` carries `suppressHydrationWarning`.

## Premium themes and the hint

Public pages are stored once for everyone and the server reads no cookies, so before first paint the head script only has the hint to decide whether a Premium theme may show. The hint is not a check. The check is `applyPremium` in `src/components/theme-picker/picker-ui.ts`: `AccountSlot` calls it with every `/api/me` answer `getMe` gives it, which exist only when a session hint cookie, such as this Premium hint, made the browser ask (see [Site header, footer and search](site-shell-and-search.md#account-slot)). An answer without a boolean `signedIn` (a failed or odd response) changes nothing. Otherwise it writes the hint for one year when the answer says `premium: true` or deletes it, toggles `data-premium` on `<html>`, toggles `data-member` with `signedIn` (since 2026-12-24, so `/premium` stops inviting someone who already has an account to create one and shows them its usual card instead, how to get Premium when Ko-fi donations are on and «Muy pronto» otherwise; see [Premium and billing](../members/premium-and-billing.md)), and sets `data-theme` to `resolveTheme` of the saved `ta-theme` cookie with that entitlement, syncing the gear's name even while the menu is closed. It never rewrites `ta-theme`. A signed-out answer also deletes this device's leftover offline copies, checked with the shared `OFFLINE_KEY` (see [Saved guides and offline](../members/saved-guides-and-offline.md)). An answer without Premium also removes the «Seguir donde ibas» record (`RESUME_KEY`), since the privacy policy says that key is used only with Premium, and dispatches `NO_PREMIUM_EVENT` so whatever the page still holds lets it go. Before toggling `data-premium` it also records until when the member's checklists were shared (`SHARED_UNTIL_KEY`, `ta-web:compartidas-hasta`): the answer's `sharedUntil` when signed in, or now when the session ended on a Premium page that still holds synced progress; a signed-in answer without it removes the key (see [Progress sync](../members/progress-sync.md)). `applyPremium` lives in `picker-ui.ts`, not in a module of its own, so `AccountSlot` reuses that chunk instead of adding another `import()` to the guide's JavaScript.

## Client modules: mode-client and mode-system

The browser-side mode code is split by cost, because the header ships on every page under the 155 KB guide budget:

- `src/lib/theme/mode-client.ts` is the minimal part, used by the header switch. `saveModePreference` writes the cookie and `localStorage` through the shared storage helpers (`localStore` and `writeText` from `src/lib/browser-storage/storage.ts`, which never throw; the cookie is enough if storage is blocked). `applyMode(mode)` removes `data-mode-pref`, sets `data-mode` and saves the mode, so pressing the switch leaves System.
- `src/lib/theme/mode-system.ts` adds System and is loaded only by the account's Apariencia card. `systemMode()` reads `prefers-color-scheme`; `currentModePreference()` reads `data-mode-pref` and `data-mode` from `<html>`; `applyModePreference(preference)` delegates explicit modes to `applyMode` and, for `system`, sets `data-mode-pref`, paints the device's mode, hooks a single `matchMedia` change listener and saves `system`.
- `src/lib/theme/theme-client.ts` holds `changeTheme`, shared by the header menu and the account card: with View Transitions and without reduced motion it adds `vt-tema` to `<html>` and applies the theme inside `document.startViewTransition`, so the colors cross-fade; otherwise it applies it at once. Applying sets `data-theme`, writes the `ta-theme` cookie and writes `localStorage` through the same storage helpers.

## «Apariencia» header menu

`ThemePicker` (`src/components/theme-picker/ThemePicker.tsx`) is the header's «Apariencia» control. It is server markup, not an island: a borderless gear button (`.tp-btn`, `aria-haspopup="dialog"`, its accessible name says the current theme and mode) and a hidden popup (`role="dialog"`, id `apariencia`) with two parts:

- a «Modo» row with the current mode's name, «Oscuro» or «Claro» (`modeName`; since 2026-12-14 without the egg's name), and the `ModeToggle` switch, which is its own island and stays mounted while the popup is closed, so its animation and the page's diagonal reveal do not change;
- two `role="menu"` rows of `menuitemradio` swatches: «Tema» with the free Amakna and Arcano, and «Premium» with Bonta, Brâkmar and Ocre. The current one is checked and the only one in the Tab order. Each option shows a swatch, the emblem on the theme's background with a strip of its chip color below, drawn inside a `data-theme`/`data-mode` element so its tokens resolve to that theme in the current mode, and a short name; the accessible name is the full one. The HTML is the same for everyone, so the Premium swatches arrive locked: `aria-disabled`, a lock icon and `aria-describedby` pointing at the line «Estos temas son de Premium.» with a «Ver Premium» link to `/premium`.

`idPrefix` lets the `/sistema` catalog render several without repeating ids. The header renders «Apariencia» for everyone, but signed-in members do not see it: the account scene sits there instead, with its own «Modo» row that reuses `modeName` and `ModeToggle`, while the theme moves to the Perfil tab (see [Site header, footer and search](site-shell-and-search.md)).

The behavior lives in `picker-ui.ts`, which `HeaderIsland` loads with `import()` the first time the gear is clicked or receives Down or Up, so it adds nothing to the initial JavaScript of guide pages:

- `open` installs the listeners once, syncs the button, the mode name and the swatches with `<html>`, shows the popup and focuses the checked theme (Up focuses the last).
- In the swatch row, the four arrows, Home and End move the focus.
- Focus leaving the popup (Tab, Shift+Tab or a click on another control) closes it; moving between the mode switch and the swatches does not. Escape or a click outside closes and returns focus to the gear unless the click moved it elsewhere.
- Clicking a swatch calls `changeTheme` from `theme-client.ts` only when the theme is choosable: a free one, or a Premium one while `<html>` has `data-premium`. `sync` sets each Premium swatch's `aria-disabled` from the same rule.
- A `MutationObserver` on `data-theme`, `data-mode` and `data-premium` keeps the popup in sync, so the swatches and the mode name follow the switch and the Premium row unlocks when `/api/me` answers.
- The server renders the picker with the default theme and mode, so on mount the island loads the module only when the picker's `data-current` or `data-current-mode` differs from `<html>` (the head script applied the visitor's choice), to fix the button and options.

Styles live in `theme-picker.css`, imported by `site.css`.

## Account Apariencia card

`AppearanceCard` (`src/components/members/perfil/AppearanceCard.tsx`, on the Perfil tab at `/cuenta/perfil`, since «Resumen» took `/cuenta` on 2026-12-25) offers the same two settings to a signed-in member, saved on the device with the same cookies. The themes come first, the free ones and then the Premium ones in the header's order, each as a picture of its merkasako room (`/img/cuenta/sala-<theme>-320.avif`) with the emblem swatch and its short name; then the mode, a radio group of Claro, Oscuro and Sistema, each with a thumbnail of the home page (Sistema shows both halves). The Premium themes always show, so a free member sees what they look like, but without Premium their radios are disabled with a lock and a `PremiumLock` line («Estos temas son de Premium.») linking to `/premium`. The page reads the saved cookies for the initial values: `resolveModePreference` for the mode and `resolveTheme` with the account's entitlement for the theme, so a free member's card starts on Amakna. `useAppearance` (`src/components/theme-picker/use-appearance.ts`) applies a choice with `applyModePreference` or `changeTheme` and watches `data-mode`, `data-mode-pref` and `data-theme` on `<html>`, so a change made elsewhere shows in the card; it reads a Premium theme on `<html>` as Amakna without the entitlement (a stale or forged hint), and the swatches paint in the mode actually shown. See [Member screens](../members/member-screens.md).

## Browser bar color

`src/lib/theme/theme-color.ts` maps each theme and mode to the header bar color (`BAR_COLORS`, the `--t-bar` of `theme.css`, since 2026-12-29 the page background's color, such as `#14110e` for Amakna dark and `#f5f0e6` for Amakna light; `tests/unit/theme-color.test.ts` checks they match). The layout's `generateViewport` returns `themeViewport(DEFAULT_THEME, DEFAULT_MODE)`, the `themeColor` and `colorScheme` of the default theme and mode. On the client, `ModeToggle` keeps `<meta name="theme-color">` up to date: on mount and whenever a `MutationObserver` sees `data-theme` or `data-mode` change (the mode switch, the theme menu, the account card or the device with System), it writes the computed `--color-bar`, so a phone browser's bar and the site header are one once the island mounts.

## System color hints only in the panel

Payload's `withPayload` adds `Accept-CH`, `Critical-CH` and `Vary` headers asking for `Sec-CH-Prefers-Color-Scheme` on every route, so its admin panel can paint light or dark from the first response. With `Critical-CH`, Chrome drops the first response and asks for the page again with the hint, a whole round trip before the first paint (about 570 ms on the budget's slow 4G), for a site that decides its mode with the head script and never reads the header. `panelThemeHints` (`src/lib/site/panel-theme-hints.ts`), wrapped around `withPayload` in `next.config.ts`, moves those three headers to `/admin/:path*` and keeps the other headers of each rule where they were.

## ModeToggle island

`src/components/mode-toggle/ModeToggle.tsx` is a `"use client"` island rendered inside «Apariencia» (`ThemePicker`), so it is on every public page.

- It reads the mode from `<html data-mode>` through `useSyncExternalStore`, with the server value (`initialMode`, always the default) as the server snapshot, so the DOM attribute is the single source of truth. Its `MutationObserver` also notifies subscribers, so a change made elsewhere (System, or the account card) updates the switch.
- `applyMode` calls `applyMode` from `mode-client.ts` (explicit mode, leaving System) and notifies subscribers synchronously with `flushSync`.
- When View Transitions exist and the user has not asked for reduced motion, `changeMode` adds `vt-to-dark` or `vt-to-light` to `<html>` and runs `applyMode` inside `document.startViewTransition`; the CSS reveals the new mode diagonally. Otherwise the mode changes immediately.
- The button is a `role="switch"` with `aria-checked` true in light mode, a fixed Spanish accessible name ("Modo claro") and a `title` that names the current mode, its egg and the action.
- It shows two game item icons, Dofus Marfil for light and Dofus Ébano for dark, as `<picture>` elements with AVIF and WebP sources at 1x and 2x of the 28px display size. The variants were generated offline by `scripts/build-mode-eggs.ts` from the PNGs in `public/img/mode/`; nothing is optimized on request.
- Click animations (arc, hatch, sparks, pop) are restarted by removing and re-adding classes, and are skipped under reduced motion.
- The medallion is flat: `--color-surface` with a control border (`--color-muted` at 70 percent over `--color-line`, 3:1 on the header bar), so it is light in light mode and dark in dark mode, with no glow around the eggs or the sparks, which take the theme accents. Its sizes are in rem, and each spark's end offset passes to the CSS in rem as `--dx` and `--dy`, so the switch grows with the root font.

Copy and asset paths live in `src/components/mode-toggle/strings.ts`; styles and keyframes in `mode-toggle.css`, which `site.css` imports so the stylesheet every page loads carries it (imported from `ModeToggle`, the lazily loaded account menu would have split it into one more stylesheet).

## Tests

- `tests/unit/theme.test.ts`: mode fallback; Amakna for a visitor without a saved theme; Amakna and Arcano free, in that order, with or without Premium; Bonta, Brâkmar and Ocre falling back to Amakna without the entitlement; unknown themes ignored; both cookies kept a year for the whole site; the Premium hint with its own cookie.
- `tests/unit/mode-script.test.ts`: `data-js` set before first paint; for the mode, the cookie respected, `localStorage` recovered and written back to the cookie, dark default, unknown values ignored and a throwing `localStorage` tolerated; for System, the device's mode painted and marked in `data-mode-pref`, followed while the page is open and no longer once an explicit mode is chosen, recovered from `localStorage`, dark without `matchMedia`, and no `data-mode-pref` for an explicit mode; the head metas untouched; for the theme, a free theme's cookie respected, `localStorage` recovered and written back, Amakna left without either, an unknown theme never applied, and a throwing `localStorage` tolerated; for a Premium theme, not painted but kept without the hint, painted before first paint with `data-premium` with it, the hint alone not changing a free or default theme, kept from `localStorage` without the hint, and only the exact hint «1» counting; for the session hint, `data-member` set; with Premium and several characters, `data-team`; with a session, the active character's head in `--acct-face` before the account answers; for the closed home notice, its id marked, nothing marked without one or with an odd value, and a throwing `localStorage` tolerated.
- `tests/unit/theme-picker.test.tsx`: a gear button named after the current theme and mode; the «Modo» row with the switch and the mode name; the themes in order with the current one checked, in two menus («Tema» with Amakna and Arcano, «Premium» with Bonta, Brâkmar and Ocre); the Premium ones locked with the lock icon and a sentence, never by color alone; Arcano's short label with the full accessible name; each swatch carrying its theme and the current mode; the emblem's hat; the popup closed at first; every theme named, Ocre included; server markup, not an island; the header island loading `picker-ui` only with `import()`.
- `tests/unit/mode-system.test.ts`: an explicit mode sets `data-mode`, the cookie and `localStorage` without `data-mode-pref`; System paints the device's mode, saves `system` and follows changes until an explicit mode is chosen; `systemMode`.
- `tests/unit/appearance-card.test.tsx`: the saved mode checked with a thumbnail per mode; Claro and Sistema applied and saved; a header change reflected; one swatch per theme in the shown mode; choosing a theme applies and saves it; without Premium the Premium themes disabled with the lock leading to `/premium`, and a Premium theme on `<html>` (a forged hint) not checking a locked radio; with Premium, chosen like the others without a lock.
- `tests/unit/theme-color.test.ts`: `BAR_COLORS` equal to each theme and mode's `--t-bar`, and `themeViewport`.
- `tests/unit/mode-toggle-strings.test.ts`: accessible name, egg per mode, `srcset` format, title text.
- `tests/e2e/temas.spec.ts`: the server rendering Amakna dark even with other cookies; a free theme's cookie applied before first paint and named by the picker; a Premium theme's cookie painting Amakna without the hint (the cookie kept) and the theme with it; the light mode cookie applied; the `localStorage` theme applied and the cookie rewritten; the gear without border or chevron, rotating on hover and while open (not under reduced motion); the popup's «Modo» and «Tema» parts; the switch changing the mode without closing the popup; «Tema» with the free themes and «Premium» with its locked ones; without Premium a click on a Premium swatch neither applying nor saving it, and with the hint its themes chosen without a lock; swatches in their theme's accent and the current mode; all four arrows, Enter and saving; a click applying the theme and changing the page colors; Down opening on the current theme; Escape (also from the switch) and an outside click closing and returning focus; Tab moving between the switch and the swatches without closing; the checked swatch's ring; swatches following the mode; the menu as a fixed panel under the header inside the viewport; and the browser bar color: Amakna dark from the server, even without JavaScript, updated to the cookies' theme and mode (Bonta light with the hint) and following the mode switch.

## Related pages

- [Styles, tokens and site shell](styles-and-shell.md)
- [Site header, footer and search](site-shell-and-search.md)
- [Request pipeline](../architecture/request-pipeline.md)
- [Member screens](../members/member-screens.md)
