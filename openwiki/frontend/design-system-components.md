---
type: architecture
title: Design system components
description: The generic UI components in src/components/ui and the quest guide components in src/components/game, how they are styled, the single PageEnhancements client island that copies coordinates, plays videos and opens images fullscreen, and the pure helpers in src/lib/guides they rely on.
tags: [design-system, components, frontend, accessibility, client-island]
sources:
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-c52df5f823635a204ba6237f
    resource: repo://src/app/(frontend)/planificador/loading.tsx
  - id: openwiki-source-102ac9d3e731f9c02830d89f
    resource: repo://src/app/(frontend)/sistema/page.tsx
  - id: openwiki-source-33609ec7ab0a180d5beb3400
    resource: repo://src/components/achievement/page/AchievementAside.tsx
  - id: openwiki-source-33ad69e2807a127e73d52945
    resource: repo://src/components/achievement/page/city-memory.ts
  - id: openwiki-source-626e733ccc8c70f927f8771a
    resource: repo://src/components/board/Thread.tsx
  - id: openwiki-source-df5293cef721793cede8497d
    resource: repo://src/components/brand/Emblem.tsx
  - id: openwiki-source-c05a919766447a21a1f351a7
    resource: repo://src/components/checklist/step-loader.ts
  - id: openwiki-source-ca5efea95346e3987f75d0c9
    resource: repo://src/components/checklist/totals-loader.ts
  - id: openwiki-source-2eb0999cc1d17838f97d190b
    resource: repo://src/components/game/AchievementChain.tsx
  - id: openwiki-source-2fa74cd3e882733bdca12955
    resource: repo://src/components/game/CityList.tsx
  - id: openwiki-source-42f32ed6466207e9bcb33d9e
    resource: repo://src/components/game/comments/CommentItem.tsx
  - id: openwiki-source-cf3fb6a3e2124aa6edb72c22
    resource: repo://src/components/game/Coordinates.tsx
  - id: openwiki-source-67d48c8698cfca33bf6e3867
    resource: repo://src/components/game/copy-buttons.ts
  - id: openwiki-source-50ca1ca5ab53b47fd9c6cb08
    resource: repo://src/components/game/FightBlock.tsx
  - id: openwiki-source-2b96a3b7e01c32a9b8203dd0
    resource: repo://src/components/game/game-icons.ts
  - id: openwiki-source-7ba3e6f5057719fdf70c6941
    resource: repo://src/components/game/game.css
  - id: openwiki-source-14a42937e4b81401fbe9cbee
    resource: repo://src/components/game/GuideBody.tsx
  - id: openwiki-source-9f8d7f132d35b6a713f94e20
    resource: repo://src/components/game/GuideRichText.tsx
  - id: openwiki-source-92d3a40706dee422b9828270
    resource: repo://src/components/game/IconWell.tsx
  - id: openwiki-source-eb356202ae7ff75d85912c83
    resource: repo://src/components/game/ImageViewer.tsx
  - id: openwiki-source-6cff2d4708de0764643bcffe
    resource: repo://src/components/game/Item.tsx
  - id: openwiki-source-7210dc2eb7a672fb3927dcaa
    resource: repo://src/components/game/NextQuestCard.tsx
  - id: openwiki-source-d0808b8e72f7e6a407fcdcc6
    resource: repo://src/components/game/OptionsMenu.tsx
  - id: openwiki-source-2c139f34b50dd107e988159d
    resource: repo://src/components/game/PageEnhancements.tsx
  - id: openwiki-source-a19416c9f54c24ae8460b19b
    resource: repo://src/components/game/QuestDone.tsx
  - id: openwiki-source-2d3e36cf8ee8b40828b8bacd
    resource: repo://src/components/game/QuestEnd.tsx
  - id: openwiki-source-0fefd458c48e12ce07e2db27
    resource: repo://src/components/game/QuestFacts.tsx
  - id: openwiki-source-231761ea7db75e92c98c9a96
    resource: repo://src/components/game/QuestHeader.tsx
  - id: openwiki-source-2af618ad6444b669e5dc63fd
    resource: repo://src/components/game/QuestSteps.tsx
  - id: openwiki-source-fa5e19158960e876b0c64eba
    resource: repo://src/components/game/strings.ts
  - id: openwiki-source-d891aa09eb5a87160767f088
    resource: repo://src/components/game/types.ts
  - id: openwiki-source-b7873b6b1a7bfb135bc0f569
    resource: repo://src/components/game/VideoFacade.tsx
  - id: openwiki-source-ac86eb3d84c76972b31bcf62
    resource: repo://src/components/members/AccountTabsFrame.tsx
  - id: openwiki-source-ed6f2837045a2d9739d3eb8d
    resource: repo://src/components/site/NewTab.tsx
  - id: openwiki-source-2527b990816180ac80987e20
    resource: repo://src/components/site/site.css
  - id: openwiki-source-331597871b0120059a553705
    resource: repo://src/components/ui/Amount.tsx
  - id: openwiki-source-05c9a42e142e8a8796dbb308
    resource: repo://src/components/ui/Button.tsx
  - id: openwiki-source-ebd8e5116da4505aad0851bd
    resource: repo://src/components/ui/Callout.tsx
  - id: openwiki-source-8ee08d6dad2de50091dcaa78
    resource: repo://src/components/ui/card.css
  - id: openwiki-source-b2bb35a5eb3d849914b2f137
    resource: repo://src/components/ui/Card.tsx
  - id: openwiki-source-5a93f606f735d1df6d429aa5
    resource: repo://src/components/ui/copy-text.ts
  - id: openwiki-source-8722635535bd7ea8cbc6f3f0
    resource: repo://src/components/ui/Dialog.tsx
  - id: openwiki-source-91df58c3e09a4d64694be495
    resource: repo://src/components/ui/Disclosure.tsx
  - id: openwiki-source-221f002fb3c48050da7c2d40
    resource: repo://src/components/ui/EmptyState.tsx
  - id: openwiki-source-8463c54295dc5c710d9c0338
    resource: repo://src/components/ui/Figure.tsx
  - id: openwiki-source-f73e21dac630e0cc973bed2f
    resource: repo://src/components/ui/icon-size.ts
  - id: openwiki-source-f3fa63035efb10bac212f3f4
    resource: repo://src/components/ui/image-sizes.ts
  - id: openwiki-source-c06f260af2030542bb0982bd
    resource: repo://src/components/ui/MetaParts.tsx
  - id: openwiki-source-3a6767de24ae05e5e9b82503
    resource: repo://src/components/ui/PageSkeletons.tsx
  - id: openwiki-source-da1687298e4439edac4a41be
    resource: repo://src/components/ui/Picture.tsx
  - id: openwiki-source-89790c7cd1fc9a4655ef8fb7
    resource: repo://src/components/ui/ProgressBar.tsx
  - id: openwiki-source-4a0f4c1d42cde82e480af25d
    resource: repo://src/components/ui/Skeleton.tsx
  - id: openwiki-source-e9c7a3c0dbc8cf950008da76
    resource: repo://src/components/ui/strings.ts
  - id: openwiki-source-fe1bd8873af1f9d4d4f79523
    resource: repo://src/components/ui/toast.ts
  - id: openwiki-source-8f0ef4d5ed917e5396cdb8e2
    resource: repo://src/components/ui/ui.css
  - id: openwiki-source-cb54348c19015ee5658b61f6
    resource: repo://src/components/ui/UpdatedDate.tsx
  - id: openwiki-source-c43128b24d5dc6f69daf233e
    resource: repo://src/components/ui/wire-dialog.ts
  - id: openwiki-source-daa850ca403027d161345dae
    resource: repo://src/lib/achievements/chain-window.ts
  - id: openwiki-source-f9cb4541526ba053bc7295a8
    resource: repo://src/lib/ads/ads.ts
  - id: openwiki-source-d1b725890b402ce8d265c55b
    resource: repo://src/lib/browser-storage/metalogros-keys.ts
  - id: openwiki-source-af2465572edd8138ad48c4b8
    resource: repo://src/lib/dofus-guides/page.ts
  - id: openwiki-source-0794c35754e9ab1d3aaa60be
    resource: repo://src/lib/guides/city-lists.ts
  - id: openwiki-source-ceae51c9393b901fd8fffc80
    resource: repo://src/lib/guides/coordinates.ts
  - id: openwiki-source-c2c770807aee2aa0cc927079
    resource: repo://src/lib/guides/display.ts
  - id: openwiki-source-4513ebda7e77dd9e187db81b
    resource: repo://src/lib/guides/rich-links.ts
  - id: openwiki-source-5d625b6c9ec96bb42f058c48
    resource: repo://src/lib/guides/video.ts
  - id: openwiki-source-0d7ee8b23c7e115457b05c3b
    resource: repo://src/lib/site/site-links.ts
  - id: openwiki-source-13697ff46e81b49dcb27ba68
    resource: repo://src/styles/globals.css
  - id: openwiki-source-8728a958dd5a79ae9c3ca846
    resource: repo://src/styles/theme.css
  - id: openwiki-source-ca961b69ada3867df34f3d58
    resource: repo://tests/unit/achievement-chain.test.ts
  - id: openwiki-source-6afa3e8bb087a9d88b87786d
    resource: repo://tests/unit/amount.test.tsx
  - id: openwiki-source-6da1dc6084491f36a7252e5d
    resource: repo://tests/unit/coordinates.test.ts
  - id: openwiki-source-3406b948c35715146f1380ae
    resource: repo://tests/unit/css-units.test.ts
  - id: openwiki-source-606ffdd80bc08b7948b6125a
    resource: repo://tests/unit/display-format.test.ts
  - id: openwiki-source-82f08a433a1f3b4a0e0ee9bb
    resource: repo://tests/unit/emblem.test.tsx
  - id: openwiki-source-0dce08d52a9be6f19ead446b
    resource: repo://tests/unit/game-components.test.tsx
  - id: openwiki-source-40683541093829b688fc32ef
    resource: repo://tests/unit/guide-body.test.tsx
  - id: openwiki-source-85290f7a396a3d6b6f3a7026
    resource: repo://tests/unit/guide-rich-text-cities.test.tsx
  - id: openwiki-source-dd5291a4982829f40c5ff8af
    resource: repo://tests/unit/guide-rich-text-lists.test.tsx
  - id: openwiki-source-9fa106f577cdf6d6f6136b57
    resource: repo://tests/unit/image-viewer.test.tsx
  - id: openwiki-source-d4cc16140c9b35fc1d1cf8e0
    resource: repo://tests/unit/page-skeletons.test.tsx
  - id: openwiki-source-5815398aa3da583fb2cbd8e8
    resource: repo://tests/unit/rich-links.test.ts
  - id: openwiki-source-ec6f86966a8f8c08cdb73603
    resource: repo://tests/unit/ui-components.test.tsx
  - id: openwiki-source-b9522a9c110c2c21b207af32
    resource: repo://tests/unit/updated-date.test.tsx
  - id: openwiki-source-b58f839a189d87a7e1f37d39
    resource: repo://vitest.config.mts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Design system components

The components specified in `DESIGN.md` (Components, Quest guide components) live in two folders:

- `src/components/ui/`: generic parts any page can use (button, icon button, chip, tag pill, callout, stat tile, progress bar, checkbox, card, dialog, toast, picture, figure, amount).
- `src/components/game/`: the quest guide parts (quest header with the quest giver, the three fact columns with the rewards bag, icon wells and the fixed game icons, item chip and slot, fight block, coordinates chip, steps, the guide ending and the next quest card, Torre's tips, achievement chain, video facade, the Bonta and Brâkmar city panels, and `GuideBody`/`GuideRichText`, which render a guide's blocks) plus `PageEnhancements`, the one client island.
- `src/components/brand/`: the Torrente Arcano emblem and the Sello lockup.

The achievement page parts live in `src/components/achievement/` (see [Achievement page](../achievements/achievement-page.md)) and the site header and footer in `src/components/site/` (see [Site header, footer and search](site-shell-and-search.md)). The achievement page reuses `QuestFacts`'s rows (`PrerequisiteRows`, `RewardRows`, `hasRewards`) in its side sheet, the Dofus guide sheet reuses `RewardItemRow`, and `PageEnhancements` from here.

All of them except `PageEnhancements` are server components with no state. The [public quest guide page](guide-page.md) renders the game components with a real guide; the [component catalog at `/sistema`](component-catalog.md) shows every component and state side by side.

## Styling conventions

- **Utilities first.** Most styling is Tailwind utility classes on the design tokens from `src/styles/theme.css` (`bg-raised`, `text-ink-2`, `rounded-pill`, `duration-(--duration-fast)`). See [Styles, tokens and site shell](styles-and-shell.md).
- **Hand-written CSS for what utilities express badly.** `ui.css` holds the callout box, the checkbox, the progress bar, the empty state, the fold (`Disclosure`), the hit-target rule, the shared dialog box and backdrop (`.dlg`) and the skeleton; the fullscreen viewer has its own `image-viewer.css`, imported by its chunk; `card.css` holds the shared card. `game.css` holds the single reading column of the guide page, the quest header with the NPC and its three columns, the rewards bag, the icon wells, the coordinates chip, the fight block, the steps, the compact guide's next quest card, the quest done button and the phone dock, Torre's speech bubble, the city panels and the video facade, while the guide ending and the achievement chain live in `quest-end.pcss`, inlined by `QuestEnd` on the pages that use it; the "Copiado" toast is the shared `.toast` in `globals.css`, the one toast of the whole site (`toast.ts`). The page loads three stylesheets: `ui.css` and `card.css` are now part of `site.css`, which every page loads, so the UI components no longer import them themselves; the game components import `game.css`. Both files use only tokens, and animate only `transform`, `opacity` and colors, so the global reduced-motion rule in `globals.css` turns all motion off.
- **Mode-dependent values come from variables.** `game.css` reads values that change with the mode, such as the icon well colors, from variables `theme.css` sets on `[data-mode]` instead of from an ancestor selector, so a light section inside a dark page gets the light values.
- **Sizes in rem.** Code writes sizes in rem (px ÷ 16), so raising the root font, 110 % from 64rem in `globals.css`, scales the whole interface; that covers hand-written CSS and Tailwind values (`size-10.5`, not `size-[42px]`). Only hairlines under 3px stay in px. `tests/unit/css-units.test.ts` fails on any other px value.
- **Inline styles only pass data.** A `style={…}` only sets custom properties that carry data into the CSS, such as an icon's size in `--icon`, the emblem's size in `--emblem` or the viewer image's `--w` and `--h`. `css-units.test.ts` fails on a `style` with any other key, except in `src/lib/seo/share-card-image.tsx`: what `next/og` draws on the server has no stylesheets and never reaches the browser as HTML.
- **`cx()`** (`ui/cx.ts`) joins class names and drops empty ones.
- **Text lives in string modules.** `ui/strings.ts` (`uiStrings`) and `game/strings.ts` (`gameStrings`) hold every Spanish label, so a second language would translate those modules.
- **Images are already converted.** `ImageAsset` (`ui/types.ts`) is a WebP `src`, an optional `avif`, the file's `width` and `height`, and optional `srcSet`/`avifSrcSet` lists of narrower widths. The app never optimizes images on request; `IMAGE_SIZES` (`ui/image-sizes.ts`) holds the `sizes` value for each slot, such as `prose`, the reading column (880 px from 58rem, the viewport minus its margins below), and `card`, the next quest card's art (280 px from 40rem). A single step screenshot (`single`) and each of a pair (`pair`) share one value since 2026-11-23: half the row minus half the gap, up to 634 px from an 89.3rem viewport.

### Hit targets

Controls drawn smaller than 40px carry the `hit-target` class together with Tailwind's `relative`. In `ui.css`, `.hit-target::after` is a transparent box, centered vertically, `max(100%, 40px)` tall, and `max(100%, 44px)` under `pointer: coarse`. It enlarges the area that receives clicks and taps without changing the drawing or the line height. `Button`, `ButtonLink`, the linked `TagPill` and `Checkbox` use it; a `TagPill` without a link does not. The coordinates chip (drawn 32px high) has its own `::after` rule in `game.css` for the same purpose.

## Generic components (`src/components/ui/`)

| Component | What it renders |
|---|---|
| `Button`, `ButtonLink`, `buttonClass()` | A `<button type="button">` or `<a>` with `data-variant`, its labels in Lexend (`font-ui`). Primary (option D of the color design) is filled with `--color-btn` and its text is `--color-btn-ink`, bold, with a 0.625rem radius, 44px high (40px with `compact`), `--color-btn-hi` on hover, and it scales to 0.97 when pressed with motion allowed. Secondary is a semibold pill on `--color-raised` (`--color-line` on hover) and ghost a semibold pill without fill (`--color-raised` on hover); both scale to 0.96 when pressed. Disabled drops to 40 percent opacity |
| `IconButton` | A round button with only an icon; its `label` prop becomes the required accessible name |
| `Chip` | A 26px raised pill for short data, optionally with an icon |
| `TagPill` | An `--color-accent-2` outlined tag; with `href` it is a link and a hit target |
| `Callout` | A box filled with its variant's color (`tip`, `warning`, `stop`: `--callout-fill`, with its own ink `--callout-ink`), as wide as its text up to 50rem, and a plain heading inside it (`h3` by default, set by `headingLevel`) that labels the `role="note"` aside. No border, ribbon or glyph; a transparent 2px border only shows in forced colors, which drop backgrounds, and in print, where `globals.css` gives it the page ink and a line instead of the fill the browser would not print. The «¡Importante!» gold is the same in both modes, because light mode's `--color-warning` is a brown made for text (`tests/unit/callout-fill.test.ts` checks the contrast). The default title comes from `uiStrings.callout` ("Consejo", "¡Importante!", "¡Alto!") and a `title` prop can replace it |
| `StatTile` | A large figure with its label, using `formatAmount` so the number never wraps |
| `ProgressTrack`, `ProgressBar` | `ProgressTrack` is the bare `role="progressbar"` bar: it carries the ratio, clamped to 0–1, in `--ratio`, and the fill inherits it and moves with `transform`, never `width`, so an island that moves it only changes `aria-valuenow` and `--ratio`. `ProgressBar` is the server-rendered bar with its percentage beside it |
| `Checkbox` | A native checkbox inside its label, or the bare box without `label`, for a row that already names it (`aria-label`) |
| `Card` | The shared card (`card.css`, DESIGN.md, Components: Card), in four variants: `panel` (the surface box the account, `/premium` and notices use), `link` (a row that leads to another page, such as the compact guide's next quest card and a checklist), `tile` (an index card centered with a 2px border in its color, `--card-edge`: the planner) and `bare` (no box, only the link or the dimmed slot). With `href` the whole card is one link (never a link inside another); `off` renders it dimmed, without a link, with `aria-disabled`; `as` picks the element when it is not a link |
| `Dialog`, `wireDialog` | The site's dialog (DESIGN.md, Components: Dialog): a native `<dialog>` opened with `showModal()`, so the browser traps focus, makes the page inert, handles Escape and returns focus; `ui.css` (`.dlg`) draws the box, the one backdrop and the motion. The `open` prop rules and `onClose` reports a close. While `busy` neither Escape nor a click outside closes it (Chrome's second Escape is undone by reopening it), `keepOutside` never closes on an outside click, and `nested` stops its clicks and Escape from reaching a panel around it. `wireDialog` (`wire-dialog.ts`) does the same for a server-rendered `<dialog class="dlg">`: a click on the backdrop or on a `data-dlg-close` button closes it; `DIALOG_EXIT_MS` (240 ms) is how long it takes to leave |
| `Disclosure`, `ChevronIcon` | A fold: a native `<details class="fold">` with its chevron, at the end of the summary or before it with `chevron="start"`, that opens and closes sliding its height (`::details-content`) where the browser supports it. `ChevronIcon` is the shared down chevron the drawer turns when open |
| `EmptyState` | What reads where there is nothing to show: a bold `title`, the text and optionally an `action` button; `boxed` adds the dashed border for a state that takes a whole section's place, and an empty, `hidden` one is filled by an island |
| `showToast`, `prepareToast` (`toast.ts`), `copyText` (`copy-text.ts`) | The one short notice at the bottom of the page (DESIGN.md, Toast) for React and DOM islands alike: a `p.toast` with `role="status"` and `popover="manual"`, so it sits in the top layer above dialogs and the fixed ad. A new one replaces the old, and it stays `max(4000, 60 ms per character)`, at least 8 s with an action button such as «Deshacer», which returns focus where it was. With a dialog open it moves inside the dialog, where it can be announced and pressed, and back when the dialog closes. `prepareToast` leaves the empty region in the page at start, because some screen readers only announce changes in a region that already existed; a separate window («Encima del juego») passes its own `doc`. `copyText` writes to the clipboard (a promised text goes through `ClipboardItem`, so Safari keeps the click's permission), shows its copied or failed message and returns whether it worked |
| `Picture` | A `<picture>` with an AVIF `<source>` when present (an animated GIF has none, so the browser takes the animated WebP) and a WebP `<img>` with explicit `width` and `height`. With narrower widths it writes `srcset` and `sizes` in both formats. It is lazy by default; `priority` drops lazy loading and sets `fetchPriority="high"` |
| `Figure` | A guide screenshot with an optional caption, sized with `IMAGE_SIZES.prose` by default or a narrower `sizes` when it sits in a step's two-column grid. The image is wrapped in a link to the uploaded original (`image.original`, falling back to the widest WebP) with `data-image-viewer`, the original's `data-image-width` and `data-image-height` and a `zoom-in` cursor, named "Ver imagen a pantalla completa: {alt}" (only "Ver imagen a pantalla completa" when the alt is empty). `priority` marks the screenshot that may be the LCP. An optional `className` goes on the `<figure>`; `GuideBlocks` uses it to mark a tall screenshot |
| `MetaParts` | A run of figures such as "Misión de Astrub - Nivel 20 - Misión 2 de 3" or "7 logros - Nivel 180": each part is an `inline-block` with the separator at the end of the one before, so a line breaks between parts, never inside one while it fits, and never starts with the separator. Used by the quest header subtitle, the achievement page's header and the planner cards |
| `Amount` | A figure with its thousands separated by a narrow no-break space (U+202F): "1 272", never "1.272" and never split across lines (DESIGN.md, Typography: Numbers). Montserrat and Lilita One lack that character, so each separator sits in its own `span.amount__th`. Its styles are in `globals.css`, because the site header uses it on every page and `ui.css` would be one more render-blocking stylesheet |
| `Skeleton`, `Bone` (`Skeleton.tsx`) | The loading skeleton a `loading.tsx` paints while the page arrives (DESIGN.md, Components: Skeleton). `Skeleton` wraps the page shape with `aria-busy` and a visually hidden «Cargando…» status said once; it fades in after a 150 ms pause (`.skel-page`), so a fast answer never shows it. Each `Bone` is an `aria-hidden` block in `--color-raised` that pulses in opacity (`.skel`); the global reduced-motion rule keeps it still. Its text lives in `skeleton-strings.ts` rather than `strings.ts`, because the account tabs island imports it and `uiStrings` would otherwise ride along into the guide pages' 155 KB script budget. `PageSkeletons.tsx` has the two in use: `PlannerSkeleton` for `/planificador/loading.tsx` (the page's `main#contenido`) and `AccountPanelSkeleton`, which `AccountTabsFrame` paints while an account tab link is pending. There is no skeleton on `/<slug>`, `/buscar`, `/grupo/<código>`, `/cuenta` or `/guardadas`: a `loading.tsx` answers 200 before the page decides, so a `notFound()` or a redirect would arrive as a 200 and the content would need JavaScript to appear. |

## Quest guide components (`src/components/game/`)

| Component | What it renders |
|---|---|
| `QuestHeader` | The guide's header (DESIGN.md, Quest header; `qhead qhead--guide`, or `qhead--compact`): the title as the page's `h1` (or `h2` in the catalog), a subtitle such as "Misión de Astrub - Nivel 20 - Misión 2 de 3" (the achievement itself is in the breadcrumb, not linked here), rendered with `MetaParts` so on a phone it breaks between its parts, plus «Diaria» or «Semanal» (`qhead__repeat`) when the game data says the quest repeats (`meta.repeats`). On the full guide the subtitle and the «Actualizado el» date (`updated`) share one line (`qhead__line`). Then come `QuestDoneTag` when given a DofusDB quest ID (`questId`), a start line «Empieza con **{NPC}** [x,y]» with the quest giver's name and start coordinates chip, and the giver's render: one decorative image to the right of the title, facing left (toward the text) when there is a left-facing render, otherwise the only one there is. What is missing is not rendered: no subtitle part without data, no giver column without a render (the NPC's name still shows in «Empieza con»). With `save` a row of buttons (`qhead__acts`) holds empty slots the account islands fill: `data-overlay-guide` for «Encima del juego» (Premium, with `overlay`), `data-save-guide` for «Guardar» (see [Saved guides and offline copies](../members/saved-guides-and-offline.md)) and `data-board-guide` for «Buscar gente» when the notice board is on (with `board`, see [Notice board](../members/notice-board.md)), followed, when given a DofusDB quest ID, by `QuestMarkTop`, the header's «Marcar como hecha» button for that quest and the ones it explains together (`shared`). `views` places, on the compact guide only, the «Guía completa / Modo compacto» switch and «Encima del juego» under the start line. The three `QuestFacts` parts close it. `compact` drops the giver render, the date, the done tag and the button row (see [Compact mode and the in-game overlay](compact-mode-and-overlay.md)) |
| `QuestEnd` (`QuestEnd.tsx`) | The guide's ending (DESIGN.md, Guide ending): a `section.fin` (`id="fin"` by default), always dark in the Amakna theme like its landscape, with its own stylesheet (`quest-end.pcss`, inlined only on the pages that use it). Behind it the next quest's zone landscape (`fin__land`); then «¿Terminaste la misión?» with `QuestDoneControl` and an empty `data-notes-add` slot for the notes island; the next stop as one link (`fin__next`, with `data-next-quest` when it is a quest): its kicker, its title, its level and giver line (`NextQuestMeta`) and a «go» button; the next quest giver's render, decorative; and `AchievementChain`. Everyone gets the same markup (ISR): the button shows only to Premium, and `OverlayPromo`, rendered just below on the guide page, tells everyone else about it. An achievement page ends the same way through `achievement`: `DoneControl` marks all its quests at once and the next stop is the following achievement of its metalogro. Without a quest ID, an achievement, a next stop or a chain it renders nothing |
| `QuestDoneControl`, `DoneControl`, `QuestMarkTop`, `QuestDock`, `QuestDoneTag`, `DoneCheck` (`QuestDone.tsx`) | The server markup of «Marcar como hecha» (DESIGN.md, Quest done control), the same for everyone because the pages are ISR. `DoneControl` is a `div.qd` with `data-qdone` holding the quest IDs it marks (`questMarkAttr`), a disabled `qd__btn` toggle with the check (`DoneCheck`), a hidden slot for the active character and a `qd__note` saying why it shows done everywhere; the Premium quest-done island enables it. `QuestDoneControl` is that control for a guide's quest (and the quests the game asks together, `shared`). `QuestMarkTop` is the same toggle in the header's button row (`button.qhead__mark` with `data-qtop`, `aria-pressed` and disabled until the island enables it); CSS shows it only with `html[data-premium]` from 48rem, where it sits on its own line under the other buttons and keeps the width of «Marcar como hecha» so the character faces beside it do not move, and turns green when pressed. `QuestDock` is the phone bar (below 48rem, fixed at the bottom) with «Marcar hecha», the active character and «Ir al final» (a link to `#fin`); it starts with `data-off` and the island shows it. `QuestDoneTag` is the hidden «✓ Hecha» link to `#fin` next to the title, which the island shows when the quest is done; on a quest guide it only shows below 48rem, since from there the header button says it. `html[data-premium]` decides with CSS whether the button, its note and the dock show at all, without JavaScript. `PrerequisiteRows` carries `data-q` with the prerequisite quest's ID so the island can mark it (see [Checklist progress](../checklists/progress.md#quest-done-outside-a-checklist)) |
| `UpdatedDate` | «Actualizado el 18 de noviembre de 2026» in a page header (DESIGN.md, Updated date): the date Torre last changed the content, formatted by `formatContentDate` (`src/lib/content-date/format.ts`) inside a `<time datetime>`. Without a date it renders nothing. The quest, achievement, Dofus guide, standalone page and checklist headers use it |
| `QuestFacts` | The three parts, shared by the guide header and the achievement header, in one `.facts` band inside `.qhead__facts`, an inline-size container: under 34rem of band width they stack; from 34rem Prerrequisitos and Necesitarás sit side by side (`1fr` and `1.6fr`) with Recompensas in a strip below; from 72rem, a full-width column on a large screen, the three sit side by side. The parts are: "Prerrequisitos", "Necesitarás" and "Recompensas" (the achievement page does not render `QuestFacts`: its aside, `AchievementAside`, reuses the exported `RewardRows` and `hasRewards`; without a `bagId`, `RewardRows` lists the reward items in view instead of in a bag, see [Achievement page](../achievements/achievement-page.md)). "Necesitarás" is two lists: the items (`needs__items`), in columns of at least 15rem (three in the 880px column, one on a phone), each with «N ×» when it has a quantity and its name a `CopyName`, followed by what Torre's note said in parentheses (`needs__detail`) outside the copy control; a quest item (`quest`) keeps its icon and quantity but its name is plain text and its row is not a `copyhost`, since quest items cannot be searched in the game; then the notes (`needs__notes`), in at most two CSS columns of at least 15rem that read top to bottom, so a long note never sits in half a column, each row kept whole (`break-inside: avoid`) and, when any note has an icon well, every note's text aligned in the same grid column; each note gets `NoteSlot`: a dungeon note gets the boss of the dungeon it names or the generic dungeon icon, a fight note the combat icon, the rest no icon. A note's text and a prerequisite that is not a whole link render through `LinkedText` (exported): the whole label as a link when the row is the title of a published page (`href`), only the titles it names when it has `segments`, or plain text (see [Title links](title-links.md)). Each list is rendered only when it has rows; notes and the bag copy nothing. The Dofus guides' Necesitarás uses the same two lists. Each line has an icon well (a quest icon for a prerequisite quest, the item's icon, the combat icon for a fight note, XP and kamas). XP shows as a range ("9 800 a 16 380 XP") when the minimum is known. Each reward item is a `RewardItemRow` (exported): its icon well, «N ×» in bold only when it has a quantity, the name linked to the published page with that name when there is one (`href`), and its remark in parentheses (`rew__detail`); a reward item never copies. A reward note links to the page in `rewards.noteLinks` when it has one. Reward items go in the rewards bag: a disclosure button with the game's bag icon and "4 objetos" ("1 objeto") that opens their list. Without JavaScript the list shows below the button; with it (`data-js` on `<html>`) it starts closed and `PageEnhancements` opens and closes it. When the rewards come in level tiers, each tier (`LevelRewards`) is a row «Nivel 1 a 109» followed on the same line by its XP, kamas and items, without a bag; the visible range is hidden from screen readers and names the tier's list instead, so it is not read twice (see [Quest guide rewards](../data/guide-rewards.md)). A column without rows is not rendered |
| `IconWell`, `GAME_ICONS` | A 44px slot for a game icon, like an inventory cell (DESIGN.md, Icon wells). The slot is a diamond: a `::before` square rotated 45 degrees, inset 14 percent, filled with the mode's `--color-well` (light in light mode) and framed by a 2px border in `--dia`. The frame defaults to `--color-well-line` and takes a hue by what the well holds (`data-icon`, or `kind` for an image such as a dungeon boss): XP `--color-hue-3`, kamas `--color-hue-2`, combat and dungeon `--color-hue-1`, the bag `--color-hue-4`, the Prerrequisitos rows `--color-hue-5`, and a well inside a hued list item takes that item's `--v`; hovering or focusing a copyable name turns it to the accent. The icon itself is never recolored. `game-icons.ts` also maps the jobs and spells that checklist prerequisites name to their icons (`JOB_ICONS`, `SPELL_ICONS`). `GAME_ICONS` (`game-icons.ts`) lists the seven fixed icons (combat, kamas, quest, XP, achievement, bag, and the dungeon boss used for dungeons), original game files converted to lossless WebP under `public/img/game/`, with each file's size; `OBJECTIVE_ICONS` maps each quest objective kind of the checklists (NPC, bring, show, map, craft, free, fight) to its 64px icon, `show` reusing the bring icon as the old checklist did; icons are drawn at 34px or their file size if smaller (the XP arrow and the bag are 24px, the trophy 28px), never enlarged. The size reaches the CSS in rem through `--icon` (`src/components/ui/icon-size.ts`), so icons grow with the root font, 110 % from 64rem, without passing a file's own size. An item image goes in the same well, and `file` takes a game icon outside `GAME_ICONS` (a soul stone, a spell); `labelIcon` gives a text row of a checklist its icon (kamas, soul capture, the ink and paper resources, or the gigantic soul stone for any row in the souls category). Without an icon the well stays empty, never a substitute |
| `ItemChip`, `ItemSlot` | An item on one line (24px icon, name, quantity), or an inventory slot (48px icon in a 72px slot, the quantity in the corner, read as "1 × Pico de tofu"). Without an icon the slot stays empty. The name is a `CopyName` and the chip or slot is its `copyhost`, so clicking the icon copies too |
| `CopyName` | An item name that copies itself, without the quantity, to paste in the game's search (DESIGN.md, Item chip and item slot, Copy). It carries `data-copy` with the name, the label "Copiar {name}" and its own failure message ("No se pudo copiar. Busca «{name}» en el juego."). Its `::after` covers the enclosing `copyhost`. At rest it looks like plain text; the copy icon and the check appear only on hover or focus, and the chip variant never shows the icon. Without JavaScript it is text |
| `FightBlock` | A fight in the guide (DESIGN.md, Monster chip and fight block): one row per monster, its image in a 52px well (drawn at 42px, never enlarged) and "1 × Name". Without an imported image the well stays empty |
| `CoordinatesChip`, `CoordinatesText`, `TravelButton` | A pin icon and `[x,y]` as the game writes it, carrying `data-copy="/travel x,y"`. `CoordinatesText` turns every `[x,y]` in a prose string into a chip. `TravelButton` is the compact primary button that copies the start position |
| `QuestSteps` | The steps (DESIGN.md, Steps), one after another in the reading column, separated by a line: an `<ol>` of `li.qstep` with the step's anchor as `id`, its stable key (the Payload block id, never the position) in `data-step` for what is saved per step such as notes, and its content. No numbers, titles or checkboxes; the list is an `<ol>`, so a screen reader says the number, and a visually hidden "Pasos" heading labels the section. A step whose text does not name its coordinates starts with a coordinates chip; a first step with no text at the start coordinates gets a start sentence with the NPC's name and the chip (`startNpc`) |
| `NextQuestCard` | The next quest of the achievement at the end of the compact guide (DESIGN.md, Next quest card; the full guide uses `QuestEnd`): a `Card` of variant `link`, so the whole card is one link to its guide, with its first screenshot as art, "Siguiente misión", the title, and its level and giver with coordinates (`NextQuestMeta`). What is missing is not rendered |
| `TorreTips` | Torre's recommendations (DESIGN.md, Torre's tips): his decorative avatar and a speech bubble with the heading "Recomendaciones de Torre". A `tip` callout in a guide renders as this |
| `GuideBody`, `GuideSteps`, `GuideBlocks` | Render a guide's blocks on the server: rich text, `Figure`, `VideoFacade`, `FightBlock`, `GuideTable` for tables (see [Guide body blocks](../cms/blocks.md#table)), a `Callout` for warnings and `TorreTips` for tips. `GuideBody` wraps the introduction or closing; `GuideSteps` feeds `QuestSteps` with one anchor, pin and block list per step. Consecutive screenshots of a step go together in a `.figs` grid, two per row from 40rem (a single one too), each with the narrower `sizes`. `shotClass` picks how each grid screenshot shows: a very small one (the uploaded original fits under 480 × 282, the 17:10 box at 480px) or a very wide one (width at least twice the height) gets `figs__loose` and goes at its own size, never stretched or cropped; otherwise one narrower than 1.3 (width over height, `TALL_SHOT_RATIO`), such as an item tooltip, gets `figs__tall` and shows whole instead of cropped to the grid's 17:10 box. The loose rule wins, so a small tooltip is not blown up to the box height. Game screenshots (1.35 to 1.71) are still cropped. Before grouping, `coordinatesOverShots` moves coordinates the text above gives one per screenshot onto those screenshots; such a screenshot goes in a `.figs__cell` with its coordinates chip above it (see [Guide page](guide-page.md)). Headings inside a step start at `h3`, inside a callout at `h4`. With `figures="folded"` (compact mode, `foldShots` on `GuideSteps` and `GuideSections`) each grid goes inside a closed `<details data-shots>` whose summary reads «Ver capturas» / «Ocultar capturas» with the count, and no folded screenshot is requested with priority |
| `GuideRichText` | A Lexical state rendered with Payload's `RichText` and custom converters: every `[x,y]` in text becomes a coordinates chip except inside a link or code, where a link goes is decided by `linkHref` in `src/lib/guides/rich-links.ts` (pure code, so the Dofus guide view model reuses it to spot a prerequisite that is only a link): links keep only `http`, `https`, `mailto` and same-site URLs (`safeHref`, which first strips tabs and line breaks as the browser does and rejects a path starting with `//` or `/\`, since both point at another host), a link to Torre's own site that ends in an empty `#` (an imported coordinate that pointed at the guide itself, absolute or already made relative; `isPlaceholderHref`) is dropped so its text is plain prose again and its `[x,y]` becomes a chip, an internal link points at `/<slug>` when the linked document has a page there: always for a quest guide, and for an achievement page, Dofus guide, standalone page or checklist only when its `state` is `published` (otherwise `/<slug>` would 404 or redirect, so the link goes straight to the document's `legacyHref`, or nowhere); an internal link to anything else (a class page, an image) goes nowhere yet, a link to another site always opens in a new tab with `noopener noreferrer` and the screen reader note «(se abre en otra pestaña)» (`NewTabNote`) even when Torre did not tick «Abrir en nueva pestaña», a numbered list keeps its `start` number (the alignment quests run from 1 to 100) and sets `--ol-digits` to the digit count of its largest number, so `game.css` widens the list's left padding (`0.5em` plus `0.75em` per digit) and two- or three-digit numbers fit in the text column, while bullet lists use Payload's default converter, headings are clamped to at least the given level so the guide title stays the only `h1` and keep the `id` that `outlinePage` (`src/lib/pages/outline.ts`) gives them on a legal page with «En esta página» (see [Standalone pages](../pages/standalone-pages.md)), a paragraph that only names «Bonta» or «Brakmar» (with or without colon, accent or capitals) followed by a list becomes that city's panel (`withCityLists` in `src/lib/guides/city-lists.ts`, pure code that returns the same object when there is none and leaves a state without root as it is), consecutive panels grouped in one `city-lists` grid and drawn by `CityList`, an uploaded image renders as a `Figure` (only the first one gets priority when asked), a video block inside the text (`proseVideo`) renders as a `VideoFacade` with its optional poster, and unknown nodes render nothing |
| `CityList` | A city panel in Torre's text (DESIGN.md, City lists): the city's shield (the game's Escudo bontariano and Escudo brakmariano, DofusDB icons 82182 and 82183, from `/img/game/ciudades/`) next to its name as the game writes it («Bonta», «Brâkmar»), the mission list with its numbers and links in the city color (`--c`, from `--color-city-bonta` or `--color-city-brakmar`), the same shield large and dimmed in a corner, and behind it the city's ambience in a demo box (`Ambience demo`: Bonta's drifting light motes, Brâkmar's rising embers). The surface takes a wash of the city color in one corner and a tinted border. In `.city-lists` the panels sit side by side when each gets at least 22rem, up to 60rem wide |
| `AchievementChain` | The achievement chain (DESIGN.md, Achievement chain) inside the guide ending, its CSS in `quest-end.pcss`: a `nav` with the trophy icon and the achievement's name, linked when its page is published, then an `ol.chain__list` of its quests in order, joined by a line that advances when this guide's quest is marked done. Each quest has a mark (`chain__mark`); the current one is a `span` with `aria-current="page"` and the others are links when they have a guide. At the end of an achievement page it lists the achievements of its metalogro instead. Long chains arrive already trimmed by `chainWindow` (`src/lib/achievements/chain-window.ts`) |
| `OptionsMenu` | The «…» menu of a comment, a notice board ad or a soul trade: a button that opens a `role="menu"` list, focuses its first enabled item, moves with the arrow keys, Home and End, and closes with Escape, a click outside or focus leaving it. Each island dresses it with its `prefix` (`cmt-menu`, `tb-menu`); it imports nothing from `src/components/ui`, because it rides in chunks that load apart. An option can be `disabled` or `danger` |
| `VideoFacade` | See below |

## Brand (`src/components/brand/`)

`Lockup` (`lockup.css`) is the Sello lockup: the emblem with the wordmark, in a header size and a footer size (in rem), used by the site header and footer.

`Emblem` draws the Torrente Arcano emblem as an inline SVG (DESIGN.md, Brand): the hat in `--color-accent`, the glyph in the color of what sits under it (`--emblem-cut`, which the header bar, footer and phone sheet set to `--color-bar`; `--color-bg` elsewhere) and the face in `--color-ink`, so it follows the theme and mode it sits in. It is decorative (`aria-hidden`, not focusable) and reserves its size with `width` and `height`; the CSS draws it at that size in rem (`--emblem`), so it grows with the root font. The `simple` variant, for 16px, keeps only the hat and the grin. The drawing lives in `emblem-art.ts`, shared with `scripts/build-icons.ts`, which builds the favicon and the iOS icon (see [Styles, tokens and site shell](styles-and-shell.md#site-shell)).

### Video facade

`VideoFacade` loads no third-party code until the reader clicks. It resolves the stored URL with `youtubeId`. For a YouTube video it renders a link to `youtube.com/watch?v=…` carrying `data-video-embed` (the `youtube-nocookie.com/embed/…?autoplay=1` URL) and `data-video-title`, named "Ver el vídeo: {title}", over our own poster image or, without one, the title. The caption reads "{title} · YouTube, Torrente Arcano". If stored data holds a non-YouTube URL, it renders a plain link with the title instead of failing (`SiteOrWebLink`, so another site opens in a new tab); the panel's video block accepts only YouTube links (see [Guide body blocks](../cms/blocks.md)).

## The client island: `PageEnhancements`

`PageEnhancements` (`"use client"`) is the only client code these components need. A page renders it once. It listens with event delegation on `document`, so it needs no props and works for any number of chips, videos, figures and bags. Without it every feature still works in a plainer form: a chip is selectable text, a video is a link to YouTube, a figure is a link to its image file, the rewards bag's list shows open.

On mount it turns every `[data-copy]` element into a button through `copyButtons` (`copy-buttons.ts`: `role="button"`, `tabIndex=0`, and `aria-label` from `data-copy-label`, which starts with the visible text: "[1,-17], copiar /travel 1,-17"). The checklist's step and totals loaders call the same `copyButtons` on what they insert later; the click handler is delegated, so copying works there too. Then it handles:

- **Copy.** A click on a `[data-copy]` element, or Enter or Space on one, writes its value to the clipboard and shows "Copiado: {value}" in the `role="status"` toast; the toast sits above a fixed bottom ad when there is one (`--ads-bottom`). The element gets `data-copied` for 1.6 seconds, which turns an item's copy icon into a check. Copying goes through `copyText` and the notice through the shared `showToast`, so it stays `max(4000, 60 ms per character)`. If the clipboard write fails, the toast shows the element's `data-copy-failed` message when it has one (items) or "Escribe /travel x,y en el chat" (coordinates).
- **Video.** A click without a modifier key on `a[data-video-embed]` creates an iframe with that `src`, the video title, `allow="autoplay; encrypted-media; picture-in-picture"` and fullscreen allowed, makes the link `inert` (React owns the node, so it is not removed, and it stays under the player as its poster while the iframe fades in, out of the tab order and the accessibility tree), inserts the iframe after it and focuses it.
- **Fullscreen image.** A click without a modifier key on `a[data-image-viewer]` imports `ImageViewer` (`ImageViewer.tsx`, with `image-viewer.css` and `viewer-motion.ts`), a chunk of its own because most visits open no screenshot; if it cannot load, the link navigates to the image as it would without JavaScript. `readFigure` reads the link's URL (the uploaded original), the original's width and height (falling back to the thumbnail's, which has the same proportion), the image's alt, the figure's caption, and the `data-theme` and `data-mode` of the nearest themed ancestor. `ImageViewer` then opens a native `<dialog>` with `showModal()`, which makes the page inert. The dialog is named "Imagen a pantalla completa", copies that theme and mode so the viewer matches the image's section, and shows a "Cerrar" icon button, the original image and the caption. The image's size passes to `image-viewer.css` as `--w` and `--h`, which fit it to the screen and enlarge it up to twice its size. The image grows out of its thumbnail's place and shrinks back into it on close (`viewer-motion.ts`; nothing with reduced motion). The viewer steps through every visible screenshot of the page in order (folded ones do not count): «Imagen anterior» and «Imagen siguiente» buttons and the left and right arrow keys move to the neighbor, which slides in from its side, and the next image is preloaded while the current one is shown. Esc (native), the button, or a click on the dialog itself (outside the image, caption and buttons) closes it, and focus returns to the link of the image shown. The image stays inside the closed dialog so its exit animation is visible (DESIGN.md, Motion).

- **Rewards bag.** The bag's button is a disclosure: its state lives in its `aria-expanded`, and `game.css` shows the list from it when `data-js` is set. A click on the button toggles it; a click outside an open bag, focus leaving it, or Esc closes it. Esc also returns focus to the button when focus was inside. When it opens, the list starts at the bag's left edge and shifts left by whatever would overflow the window with a 16px margin (`--bag-shift`), so it never causes horizontal scroll; a window resize or rotation repositions any open bag.

- **Comments.** When the page has a `[data-comments]` mount (the quest comments section under a guide), it loads `CommentsIsland` with `import()` only when the section comes within 800px of the viewport (an `IntersectionObserver`, or at once without one), and renders it into the mount through a portal. In the closed beta the section arrives `hidden`; the island first imports `beta-reveal`, which asks `/api/me` and reveals the section only for a signed-in member, and only then starts watching. The comments code never weighs on a page load that does not reach it (see [Quest comments](../members/quest-comments.md)).

- **Travel focus.** A click on the guide ending's next stop (`.fin__next`) or a Dofus guide's quest link (`.lo__go`, `.lo-quest h3 a`) focuses it first, because Safari does not focus a clicked link and the view transition to the other guide depends on focus.

- **Dofus paths.** When `<html>` carries `data-dofus` (a quest opened from a Dofus guide's path), it imports `followWay` from `src/components/dofus/quest-way.ts`, which keeps the path in the quest's ending; when the page has a `[data-cities]` city picker (an alignment achievement), it imports `rememberCity` from `src/components/achievement/page/city-memory.ts`, which selects the city last chosen in Metalogros or another achievement (kept in session storage) and saves each city the reader picks; on a Dofus guide (`main.dguide`) it imports `startDofusPath` from `path-start.ts` and stops it on unmount (see [Dofus guide page](../dofus-guides/dofus-guide-page.md)).

All its document and window listeners share one `AbortController`, so unmounting removes them together.

With any modifier key held (Ctrl, Cmd, Shift, Alt), video and figure links behave as normal links. AGENTS.md allows exactly this one island on guide pages (the comments island and the image viewer are its lazy chunks, not more islands), inside the 150 KB JavaScript budget (see [Performance budgets](../testing/performance-budgets.md)).

## Helpers in `src/lib/guides/`

These are pure functions with no React or Payload dependency:

- **`coordinates.ts`**: `formatCoordinates` writes `[x,y]`; `travelCommand` writes `/travel x,y`, which starts the in-game autopilot from the chat; `parseCoordinates` reads a text that is only `[x,y]` (optional sign and spaces, at most three digits per number) or returns `null`; `splitCoordinates` splits prose into text and coordinates in order, leaving anything that does not match as text.
- **`display.ts`**: `formatThousands` separates thousands with a plain space (`24 316`), the form summaries are written in; `formatAmount` uses a narrow no-break space so a figure never splits across lines. The module has no dependencies so the island can import it through `gameStrings` without pulling in the summary code.
- **`src/lib/achievements/chain-window.ts`**: `chainWindow` returns the rows of a long chain that show, five at most: the previous one, the current one and the ones that follow (fewer before when the chain ends), with the current row's new index. The guide's quest chain and the achievement's metalogro chain use it.
- **`video.ts`**: `youtubeId` returns the 11-character video ID from `watch?v=`, `youtu.be/`, `/embed/` and `/shorts/` links on the YouTube and `youtube-nocookie.com` hosts, or `null`; `youtubeEmbedUrl` builds the `youtube-nocookie.com` embed URL with `autoplay=1`; `youtubeWatchUrl` builds the watch URL.

## Tests

- `tests/unit/ui-components.test.tsx` and `tests/unit/game-components.test.tsx` render each component with `renderToStaticMarkup` and check the markup: button types and variants, accessible names, `Picture` sources, lazy loading and priority, the `Figure` link and its name without alt, which controls are hit targets, the coordinates chip's pin, the fight block, the next quest card with and without art, the quest header (title, subtitle with "Misión 2 de 3" and no link, a repeating quest's «Diaria», the giver render facing the text or the only one there is, the row of empty button slots, the start line with its name and chip, the `.facts` band, the three columns with icons and the XP range, the rewards bag and its singular, nothing rendered without data), item chips, slots and Necesitarás items that copy their name without the quantity while notes and the bag copy nothing, Necesitarás items before notes in separate lists, an item without quantity without «×», an item's remark after its name outside the copy control, a quest item with icon and quantity whose name does not copy, the bag icon and icon wells at 34px at most drawn in rem, steps without numbers, Torre's tips, the chain's current quest, its links and the achievement's name with or without a page, the video facade with no iframe and its non-YouTube fallback, and the island's closed, named dialog and status region. `vitest.config.mts` includes `.test.tsx` files for these.
- `tests/unit/guide-rich-text-cities.test.tsx` checks that «Bonta:» and «Brakmar:» with a list right below become the city panels together, that the name is recognized without bold, colon or accent and in capitals, that a single city gets its panel with its decorative ambience, that a paragraph with more text or without a list below stays as Torre wrote it, and that a state without root does not break the page.
- `tests/unit/guide-rich-text-lists.test.tsx` checks that a numbered list keeps its start and the digit count of its largest number, that a list from 1 keeps one digit, and that bullet lists do not change.
- `tests/unit/guide-body.test.tsx` covers `GuideRichText` (chips in prose but not in links or code, unsafe links as text, empty old-site `#` links as text with their chip, `noopener` on new tabs, heading clamping, priority for the first image only, unknown nodes) and inline videos as facades, and `GuideBody`/`GuideSteps` (block order, step anchors, pins only when the text does not name the coordinates, step 1's start sentence, screenshots paired in a grid, warning and tip rendering).
- `tests/unit/page-skeletons.test.tsx` checks that the account tab skeleton says «Cargando…» once with its blocks hidden from screen readers, that the planner skeleton is the page's `main#contenido`, and that the planner layout answers 404 before the skeleton when accounts are off.
- `tests/unit/image-viewer.test.tsx` checks that the viewer is not in the page until a screenshot opens, that a modifier key leaves the link alone, stepping with the buttons and the arrow keys, the caption taken from the step text when the figure has none, and that the image grows out of its thumbnail.
- `tests/unit/callout-fill.test.ts` checks that each callout's text passes 4.5:1 on its fill in every theme and mode, that the «¡Importante!» gold is the same in both modes, and that in print it takes the page ink and a line without fill.
- `tests/unit/achievement-chain.test.ts` covers `chainWindow` (the previous row, the current one and the following ones, five at most; the last five at the end of a chain) together with the chain rows.
- `tests/unit/css-units.test.ts` scans the stylesheets (`.css` and `.pcss`) and components for px values of 3 or more and for inline styles that set anything but custom properties.
- `tests/unit/emblem.test.tsx` covers `Emblem` (decorative, sized, drawn in rem, theme colors, the simple variant) and the standalone SVG and favicon built from it.
- `tests/unit/amount.test.tsx` covers `Amount`'s U+202F separator in its own span; `tests/unit/coordinates.test.ts`, `tests/unit/display-format.test.ts` (`formatAmount`) and `tests/unit/video-url.test.ts` cover the helpers.
- `tests/e2e/sistema.spec.ts` checks the behavior in a browser, including axe WCAG 2.2 AA. See [Component catalog](component-catalog.md).

## Related pages

- [Component catalog (/sistema)](component-catalog.md)
- [Styles, tokens and site shell](styles-and-shell.md)
- [Theme and mode](theme-and-mode.md)
- [Public quest guide page](guide-page.md)
- [Guide body blocks](../cms/blocks.md)
- [Performance budgets](../testing/performance-budgets.md)
