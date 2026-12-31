---
type: feature
title: Compact mode and the in-game overlay
description: The Premium compact quest guide at /compacto/<slug>, no longer linked from the full guide - the view switch on the compact guide, the per-request route that decides on the server who sees the guide and sends everyone else to the full guide, folded screenshots with «Abrir todas las capturas», and «Encima del juego», the small window over the game - the guide one step at a time with the achievement's next quest and a guide search in the same window, the checklist one quest at a time, a Dofus guide's path one quest at a time with quest detours, and the Dofus Ocre souls by stage or region.
tags: [frontend, guides, premium, members, overlay, checklists]
sources:
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-fc629d38e6f401fc62548b21
    resource: repo://src/app/(frontend)/compacto/%5Bslug%5D/page.tsx
  - id: openwiki-source-d06f792e9c840e97e2654fa2
    resource: repo://src/app/(frontend)/compacto/layout.tsx
  - id: openwiki-source-ea96e8aa8083836e01ca0041
    resource: repo://src/components/checklist/SoulsParts.tsx
  - id: openwiki-source-c05a919766447a21a1f351a7
    resource: repo://src/components/checklist/step-loader.ts
  - id: openwiki-source-57eb92bce65769053b991b68
    resource: repo://src/components/dofus/DofusArrival.tsx
  - id: openwiki-source-ea933ab235df2da8348e53aa
    resource: repo://src/components/game/compact/ShotsToggleAll.tsx
  - id: openwiki-source-14a42937e4b81401fbe9cbee
    resource: repo://src/components/game/GuideBody.tsx
  - id: openwiki-source-520f9d6826534fa21bd94f64
    resource: repo://src/components/game/GuideViewSwitch.tsx
  - id: openwiki-source-3688eab3e7b83408d65a1fe3
    resource: repo://src/components/game/overlay/button-strings.ts
  - id: openwiki-source-2f1dd3b66405eb81991b80aa
    resource: repo://src/components/game/overlay/ChecklistOverlay.tsx
  - id: openwiki-source-20ca0e77a1b58754feaa7efd
    resource: repo://src/components/game/overlay/ChecklistWindow.tsx
  - id: openwiki-source-7c4e250df63cb53620df5196
    resource: repo://src/components/game/overlay/detour.tsx
  - id: openwiki-source-8d08cdead974e640ec801c89
    resource: repo://src/components/game/overlay/dofus-strings.ts
  - id: openwiki-source-351574fa500e2ba6d9a72573
    resource: repo://src/components/game/overlay/DofusWindow.tsx
  - id: openwiki-source-b232dafc1907f2e084f74588
    resource: repo://src/components/game/overlay/grown.ts
  - id: openwiki-source-2134dd326eba628da6713143
    resource: repo://src/components/game/overlay/guide-stack.ts
  - id: openwiki-source-1eb12599a72049973c194d9e
    resource: repo://src/components/game/overlay/guide-window.ts
  - id: openwiki-source-592108a27bbc000d15596e56
    resource: repo://src/components/game/overlay/GuideOverlay.tsx
  - id: openwiki-source-12b37fe8f48dc082f3eaeb03
    resource: repo://src/components/game/overlay/GuideStackWindow.tsx
  - id: openwiki-source-5ea536d41c579683488bb14f
    resource: repo://src/components/game/overlay/minimize.tsx
  - id: openwiki-source-73b4a9842e89d88665d1d713
    resource: repo://src/components/game/overlay/open-button.tsx
  - id: openwiki-source-25e69e844bb7c7a35d5ad881
    resource: repo://src/components/game/overlay/open-window.ts
  - id: openwiki-source-173924b31a42c302a863d395
    resource: repo://src/components/game/overlay/overlay.css
  - id: openwiki-source-a1c982adfb7be602c1115639
    resource: repo://src/components/game/overlay/OverlayPortal.tsx
  - id: openwiki-source-a6f8c27d8b8aabbac192e6bf
    resource: repo://src/components/game/overlay/OverlayWindow.tsx
  - id: openwiki-source-d0a05eda32c280e641103d86
    resource: repo://src/components/game/overlay/page-done.ts
  - id: openwiki-source-7cb59bd155a257441d4391ad
    resource: repo://src/components/game/overlay/quest-parts.tsx
  - id: openwiki-source-837766f558ee502bd365d9e3
    resource: repo://src/components/game/overlay/read-checklist.ts
  - id: openwiki-source-f9737b353abf608c78d6a416
    resource: repo://src/components/game/overlay/read-dofus.ts
  - id: openwiki-source-b6f1b6edbea8c1dd99c5a7ea
    resource: repo://src/components/game/overlay/read-guide.ts
  - id: openwiki-source-393eaf18cb4cf2a3ce4dd31f
    resource: repo://src/components/game/overlay/read-souls.ts
  - id: openwiki-source-ce6f9469fba725a9ec9827d5
    resource: repo://src/components/game/overlay/search-strings.ts
  - id: openwiki-source-070a0883cf7c2ff02de643de
    resource: repo://src/components/game/overlay/SearchPanel.tsx
  - id: openwiki-source-e0454cdff0402f86c413db55
    resource: repo://src/components/game/overlay/settings.ts
  - id: openwiki-source-7306c59737e307406067dc9e
    resource: repo://src/components/game/overlay/SettingsPanel.tsx
  - id: openwiki-source-8b67a4b480ea7fa22dd2d8ef
    resource: repo://src/components/game/overlay/shot-window.ts
  - id: openwiki-source-6d05050b9f979893f687769a
    resource: repo://src/components/game/overlay/SoulsOverlay.tsx
  - id: openwiki-source-61f09bc49673e34dc55dd350
    resource: repo://src/components/game/overlay/SoulsWindow.tsx
  - id: openwiki-source-04529c958a61e7a52b85d232
    resource: repo://src/components/game/overlay/stored-done.ts
  - id: openwiki-source-add5aee646eb8e0319ba6b3d
    resource: repo://src/components/game/overlay/strings.ts
  - id: openwiki-source-f385b8d3143c6ca64ba0377b
    resource: repo://src/components/game/overlay/use-overlay-window.tsx
  - id: openwiki-source-920b32ecf2062faaab44a311
    resource: repo://src/components/game/overlay/window-parts.tsx
  - id: openwiki-source-231761ea7db75e92c98c9a96
    resource: repo://src/components/game/QuestHeader.tsx
  - id: openwiki-source-66bf87151b29d7c77f7b681f
    resource: repo://src/components/site/search.ts
  - id: openwiki-source-89adbedeb13374903e7f2cfe
    resource: repo://src/components/site/use-page-slots.tsx
  - id: openwiki-source-4546b5f9c31ca4295866e12f
    resource: repo://src/lib/browser-storage/keys.ts
  - id: openwiki-source-266f19a9b67b641d0f589fb3
    resource: repo://src/lib/guides/compact.ts
  - id: openwiki-source-5305ce0c047c685b3c0168ef
    resource: repo://src/lib/site/on-demand.ts
  - id: openwiki-source-98c45f9bc9ba487cadc34dd6
    resource: repo://tests/e2e/cuentas-almas.spec.ts
  - id: openwiki-source-417e72e90ce562fb7b07c3ad
    resource: repo://tests/e2e/cuentas-compacto.spec.ts
  - id: openwiki-source-d65b74cb3a90dc935af54e43
    resource: repo://tests/e2e/cuentas-encima.spec.ts
  - id: openwiki-source-23b0194389ae97f53b5c35d3
    resource: repo://tests/unit/checklist-overlay.test.tsx
  - id: openwiki-source-8e4c77b6d5256824de086256
    resource: repo://tests/unit/dofus-overlay.test.tsx
  - id: openwiki-source-b7edf0af4f4ea6c94570e1ca
    resource: repo://tests/unit/guide-overlay-slot.test.tsx
  - id: openwiki-source-ae1f21cda3a3ab5155b7eb55
    resource: repo://tests/unit/guide-overlay.test.tsx
  - id: openwiki-source-ad1aae41bcb391b9cf3a47d9
    resource: repo://tests/unit/overlay-search.test.tsx
  - id: openwiki-source-3128ba7be166dbb5d4bb5ddd
    resource: repo://tests/unit/souls-overlay.test.tsx
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Compact mode and the in-game overlay

Compact mode (PREM-2) is a second way to read a quest guide, for Premium members: the same guide at `/compacto/<slug>`, without the zone background, the quest giver's render or the update date, with numbered steps and the screenshots folded. The route still works, but the site no longer links to it from the full guide. «Encima del juego» (PREM-5), a small window that shows the guide one step at a time and, in Chrome and Edge, stays on top of the game, now opens from the full guide's header for a Premium member, and still from the compact guide. Since 2026-12-21 it also opens on a checklist, where the window walks the checklist one quest at a time («Misión a misión»). Since 2026-12-26 both windows have a settings panel, the guide window's last step marks the quest done, and the checklist window shows what each step and quest needs. Since 2026-12-28 the guide window goes on to the achievement's next quest without closing, keeps one step per character, and has a search that opens another guide in the same window (also over a checklist), and the Dofus Ocre checklist has its own window. Since 2026-12-30 a Dofus guide's path opens in a window too, one quest at a time, and the button draws the game with the window over it. The Almanax planner reuses the same window plumbing for its offerings list (see [Almanax](../pages/almanax.md)).

## Two addresses, one guide

The full guide at `/<slug>` is ISR and the same HTML for everyone (see [Public quest guide page](guide-page.md)). It cannot know who is looking, so it never draws a lock, and it no longer shows the view switch or links to compact mode. `GuideViewSwitch` (two plain links, «Guía completa» and «Modo compacto» with a Premium tag, the current one marked with `aria-current="page"`) renders only on the compact guide, when accounts are on, so a reader there can go back to the full guide.

`/compacto/<slug>` (`src/app/(frontend)/compacto/[slug]/page.tsx`) is `force-dynamic`: it reads the session on every request, so the CDN never stores it. Its layout answers 404 while accounts are off (`membersEnabled`) and sets `noindex, nofollow`; the page's metadata adds a canonical pointing at `/<slug>`, which is also why it does not carry the structured data for paid content. The page loads the published guide with the same `loadQuestGuide(slug, publishedSource)` as `/<slug>` and the viewer with `getViewer(headers)` in parallel; an address that is not a quest guide is 404.

`seesCompact` (`src/lib/guides/compact.ts`) decides: only a signed-in member with Premium now sees the compact guide. `compact.ts` never reads the session itself, because the ISR pages import it for the switch; it takes the shape of the viewer as an argument.

## Everyone else goes to the full guide

Everyone else (no account, a free account, a Premium that ended) is redirected with a 307 to `/<slug>`, private and `no-store` like the rest of the route. The site no longer offers compact mode, so it does not sell it either: there is no lock page, and the redirect's body carries none of the guide's steps or screenshots. (Until 2026-12-24 a `CompactLock` page showed the title, «Ver Premium» and a sign-in link.)

## The compact guide

For a Premium member the page renders the same `QuestGuideView` with `compact`:

- no zone background, quest giver render or date in the header;
- the screenshots of each step folded in a closed `<details data-shots>` with «Ver capturas» and their count (`GuideSections` with `foldShots`, `figures="folded"` in `GuideBlocks`), and none of them requested with priority;
- the next quest card stays in compact mode: `compactNextHref` turns a site guide link `/<slug>` into `/compacto/<slug>` and leaves any other link alone;
- before the steps, when some step has screenshots (`questGuideHasShots`), `ShotsToggleAll`, a button that opens or folds every `details[data-shots]` at once and turns to «Plegar todas las capturas» only when all are open, following folds opened by hand;
- next to the switch, `GuideOverlay`.

`ShotsToggleAll` and `GuideOverlay` reach the view as props (`beforeSteps`, `viewTools`) from the compact route, so their JavaScript never enters the bundle of the ISR guide. Without JavaScript each fold still opens on its own.

## «Encima del juego»

On the full guide, `QuestHeader` renders an empty slot (`span.qhead__save[data-overlay-guide=<slug>]`) when the guide passes `overlay`, which `QuestGuideView` does outside compact mode. On a checklist the progress strip renders another, `span.ck-encima[data-overlay-checklist=<slug>]` (see [Checklist page](../checklists/checklist-page.md)), the Dofus Ocre's strip a third, `span.ck-encima[data-overlay-souls=<slug>]` (see [Dofus Ocre souls checklist](../checklists/souls-checklist.md)), and a Dofus guide's arrival a fourth, `div.darr__enc[data-overlay-dofus=<slug>]`, with a second one in its bar (`[data-overlay-bar]`, see [Dofus guide page](../dofus-guides/dofus-guide-page.md)). The header's account button, only for a Premium member, looks for a slot on each route after load (the guide's first, then the checklist's, the Ocre's and the Dofus guide's, in `usePageSlots`, `src/components/site/use-page-slots.tsx`, which fills every signed-in slot of the page) and imports `OverlayPortal`, which exports the four entries: `OverlayPortal` renders `GuideOverlay` into the guide's slot, `ChecklistOverlayPortal` renders `ChecklistOverlay` into the checklist's, `SoulsOverlayPortal` renders `SoulsOverlay` into the Ocre's and `DofusOverlayPortal` renders `DofusOverlay` (itself a `lazy` import, since only a Dofus guide needs it) into the Dofus arrival, each through a portal with the page's `h1` as the title. They live in one lazy chunk on purpose: a second `import()` from the account button slowed the loading of its own chunk on every signed-in page. A free account or an ended Premium gets nothing, and the ISR HTML stays the same for everyone. On the compact guide, `GuideOverlay` still arrives as `viewTools` next to the switch.

The two windows share their plumbing. `useOverlayWindow` (`use-overlay-window.tsx`) opens the window dressed like the page, or focuses it when already open; it shows the blocked message, follows theme and mode, forgets the window when it closes and closes it when the page unmounts. What the window draws is a separate chunk (`onDemand` in `src/lib/site/on-demand.ts`: `guide-window.ts` for a guide, `ChecklistWindow` for a checklist, `SoulsWindow` for the Ocre), because few visits ever open it: the button starts loading it when the pointer, focus or a finger comes near (`onNear`), and the window itself opens first, inside the click, so waiting for the network cannot get it blocked. If the chunk cannot load, the window closes and the page shows the toast «No pudimos abrir la ventana. Revisa tu conexión e inténtalo otra vez.». The button lives in `open-button.tsx` and its strings in `button-strings.ts`, apart from the window's `strings.ts`, because the button loads on every Premium visit and the window only when approached. `SmallOpenButton` is the one-line button with a drawing of a small window, used in a checklist's strip and a Dofus guide's bar. `OpenButton` takes a `scene` (a place and a quest giver, from images the page already loaded): with it, the button draws the game with the window over it, «Encima del juego» and «La guía en una ventana mientras juegas», or where the open window is; without it, it falls back to the one-line button. On the full guide the scene is the header's zone background and giver (`headerScene` in `OverlayPortal.tsx`). On the full guide's end, a reader without Premium sees instead `OverlayPromo`, a sample window over one of the guide's screenshots (see [Public quest guide page](guide-page.md)). `window-parts.tsx` holds what both windows draw: the folded screenshots and their large view, the step text, the ← and → keys (`useArrowKeys`), `useWindowTools` (the text size from the settings, `/travel` copy, the large screenshot, and the status messages, which use the site's shared toast placed in the window's own document) and `useSettingsPanel`, the gear and its panel (see [Window settings](#window-settings)).

A large screenshot opens in its own window next to the small one (`openShotWindow` in `shot-window.ts`), inside the click that asks for it, because the browser blocks a popup without a user gesture. The small window used to grow instead, but Picture-in-Picture cannot be moved, Chrome pushes it back on screen when it grows, and shrinking it needs a gesture that Escape is not; closing a window needs none. `bigSize` sizes the window to the thumbnail's proportion (16:9 until the thumbnail has loaded), up to 70% of the screen and 1280 × 860. `shotPlacement` puts it to the left of the small window, or to its right when it does not fit, or centred over it, level with its bottom edge and always inside the screen. The popup is named `ta-captura`, so another screenshot reuses it and is resized and moved there. Escape or a click in it closes it, and so do Escape in the small window, closing the small window and leaving the page (`pagehide`). If the browser will not open it, the screenshot shows inside the small window as before. Chrome remembers a Picture-in-Picture window's size, so a window closed while grown by v1.24.0 left a `ta-encima-agrandada` mark; `takeGrown` removes it and the next window opens once at its own size (`preferInitialWindowPlacement`).

`GuideOverlay` (`src/components/game/overlay/GuideOverlay.tsx`) is that button, hidden on narrow screens and touch pointers by CSS because the game runs on a computer. Pressing it:

1. Reads the guide from the page already painted (`readGuide` in `read-guide.ts`) instead of receiving it again as props: each `.qstep` body without its screenshots (those go apart with their full and thumbnail URLs; coordinates that sat on a screenshot move to a line at the end of the text so they still copy their `/travel`), each row of Necesitarás, the header's «Empieza con …» line, what its «Marcar como hecha» marks (`data-qdone`) and the next quest at the end of the guide (the end's `a[data-next-quest]`, or `a.nextq` in compact mode: slug, link, title and meta line; a link to the next achievement is not a guide and carries no mark). Relative image and link URLs become absolute, because the window is another document.
2. Opens the window (`openOverlayWindow` in `open-window.ts`), 320 × 440: a Document Picture-in-Picture window where the browser has it (Chrome and Edge on desktop), which stays above everything including the game; otherwise, or if that request fails, a normal popup named `ta-encima`, emptied first because a named window keeps its document. If the browser blocks both, the page shows a status line asking to allow popups.
3. Dresses the window like the page (`dressWindow`, through `useOverlayWindow`): the same stylesheets, theme, mode and font classes, and the title «<guide> · Encima del juego». `wearLook` then applies the mode chosen in the settings when it is not «Como la web». A `MutationObserver` keeps theme and mode in step while it is open, and `onSettingsChange` reapplies the look when the settings change.
4. Renders `GuideStackWindow` into the window's body through a portal, with the page's guide at the active character's saved step; it draws the guide with `OverlayWindow`.

The window shows «Paso N de M», one step at a time with «Anterior» and «Siguiente» (also the ← and → keys), the step's screenshots shown as the settings say (folded behind «Ver capturas», as thumbnails or full width) with a large view in its own window, Necesitarás folded (each row a `copyhost`, so the layer that makes the row copy its item stays inside it instead of covering the window), the settings gear and the minimize button, and coordinates that copy as `/travel` with the window's clipboard. A link in the text opens in a new tab so the guide stays underneath. A popup window says it does not stay on top and suggests Chrome or Edge.

**The last step marks the quest done.** On the page's own guide, when its quest can be marked, `usePageDone` (`page-done.ts`) watches the page's own «Marcar como hecha» button at the end of the guide (`.qd[data-qdone] .qd__btn--on`, painted and saved by the quest-done island with the active character). On the last step the window's big button becomes «Marcar como hecha», or «Hecha · deshacer» when the quest is done, disabled while the island does not yet know the character. Pressing it clicks the page's button, so the save goes through the page with the active character, and the window says «Misión hecha con <character>» (or «Misión sin hacer…», without a name when no character is synced). If the page's button did not change, it says «No se pudo marcar. Mira la guía.». While the quest is done the step line reads «Paso N de M · Hecha». On a guide without a quest to mark the last step keeps the disabled «Última» button. On a guide opened later in the window (the next quest or a searched one) there is no page button to press: `useStoredDone` (`stored-done.ts`) reads and writes the browser's quest progress with the active character, as the quest-done island does, and the progress reaches the account and the checklists from there.

The current step is saved per guide and per character in `localStorage` under `ta-encima:<slug>`, as JSON mapping each character's id to its step (`savedStep`, `saveStep`). A saved step is clamped to the guide's step count because a later version may have fewer steps. The single number saved before characters had their own step still counts for a character without one, except when it is the last step, since someone else may have finished the guide; the first character that moves takes it over. Storage errors in strict private mode fall back to step 1. Switching the active character with the window open moves it to that character's step (`onCharacterChange`). While the window shows the page's own guide, the page marks that step with `aria-current="step"` and an «En la ventana» label. Closing the window (`pagehide`, or a poll every 500 ms for a popup that does not announce it) clears the mark; leaving the page closes the window, since it would no longer have its guide; pressing the button again with the window open focuses it.

### The next quest in the same window

On the last step, when the guide's next quest card names a published guide, the window shows the same card («Siguiente misión», its title and meta) and a «Siguiente misión» button. Pressing either fetches that guide's page (`loadQuestGuide`, which parses the HTML with a `<base>` so its relative URLs resolve and reads it with `readGuide`) and puts it on top, at the active character's saved step; the page stays where it is, because changing page would close the window. `useGuideStack` (`guide-stack.ts`) keeps the guides that went through the window, each remembering the step it was left on. «Anterior» on step 1 of a guide goes back to the one below, at the step where it was left, so only the first step of the page's guide disables it. If the next guide does not load, the window says «No se pudo cargar la siguiente guía. Inténtalo otra vez.» and stays; a guide without steps says it is not a step-by-step guide. A guide that arrives after the window moved on (another step, another guide, or a closed and reopened window) is dropped.

### Searching another guide

A magnifier next to the gear opens `SearchPanel` (`SearchPanel.tsx`) over the window, like the settings. It loads the site's search index (`loadEntries`, the same one as the header's search, once per page, with «Reintentar» when it fails) and ranks only quest guides (`searchQuests`), with the level and achievement of each and the matched part marked. One letter asks for another; too many matches show the best ones and «Hay muchas más: sigue escribiendo.». With nothing typed it lists «En esta ventana», the guides already in the window, newest first, with the page's one marked «La de la página». ↑ and ↓ move through the list, Enter opens, Escape closes and gives the focus back to the magnifier. The chosen guide opens on top through the same stack, or, when it is already in the window, the window goes back to it at the step where it was left. While the panel is open the window under it is `inert`. Its strings live in `search-strings.ts`, apart from `strings.ts`, so they travel with the window's chunk and not with the button that every Premium page loads.

## Window settings

The gear in the window's header (`useSettingsPanel` in `window-parts.tsx`) opens `SettingsPanel` (`SettingsPanel.tsx`) over the window, a dialog that takes the focus and closes with its × or Escape. Each change applies at once. The settings (`settings.ts`) are the same for the guide and the checklist windows:

| Setting | Options | Default |
|---|---|---|
| «Capturas» (`shots`) | «Ocultas», «Miniaturas», «A lo ancho» | Ocultas |
| «Tamaño de letra» (`size`) | «Pequeña», «Mediana», «Grande» | Mediana |
| «Modo» (`mode`) | «Como la web», «Claro», «Oscuro» | Como la web |
| «Al marcar «Hecha»» (`after`, checklist window only) | «Ir a la siguiente», «Quedarme» | Ir a la siguiente |

They are saved together as JSON in `localStorage` under `ta-encima-ajustes` and go with the rest at sign-out. A value that is not recognised falls back to its default; without saved settings, the size picked with the old «Aa» button (`ta-encima:tamano`) is kept, and that key is removed after the first save. When storage fails the choice holds while the page is open. `useOverlaySettings` reads them with `useSyncExternalStore`, and a `storage` listener carries changes from another tab. A step's screenshots opened or hidden by hand stay so until the «Capturas» setting changes.

While the panel is open, the header, the steps, Necesitarás and the footer below it are `inert` and the arrow keys do not change step, so the keyboard cannot reach what the panel covers. They stop being inert as soon as the panel starts leaving (150 ms, `--duration-exit`), and the focus goes back to the gear.

### Minimizing the window

Both windows carry a «Minimizar la ventana» button next to the gear (`useMinimize`, `minimize.tsx`). It shrinks the window to its header, with the title (whole in a tooltip) and the step line, keeping its top-left corner, and the same button, now «Agrandar la ventana», gives it back the height it had. The window counts as minimized by its height, not by the button: below 120 px inside (`MIN_INNER_HEIGHT`) it is minimized, also when the player shrank it by hand, and «Agrandar» then opens it at the default 440 px. While minimized the gear is hidden and the root carries `data-min`, which hides everything but the header with `visibility: hidden`, so the keyboard cannot reach it and the text keeps its place; it fades back in when the window grows. `resizeTo` counts the window frame and only works inside a click; when the browser refuses, the window stays as it was.

## On a checklist

`ChecklistOverlay` (`ChecklistOverlay.tsx`) is the same button in the checklist's progress strip; it opens `ChecklistWindow` (`ChecklistWindow.tsx`) through `useOverlayWindow`. The window keeps no progress of its own. It reads the checklist from the page the island already painted (`readChecklist` in `read-checklist.ts`): every step from the step list (`.ck-row[data-n]`), with its number, name, zone and whether it is done (`data-done`), and each quest of a step the page already loaded with its progress key, name, guide link, level, giver, start coordinates, notes, lock, state (`done`, `wait`, `stop` or `todo`, from the row's `data-state`) and how it is marked (`quest` with its ✓, `stop` for one the step leaves halfway, `take` for one that is only picked up). A `MutationObserver` on the page reads it again whenever the island repaints, so done quests, locks, the percentage and newly loaded steps reach the window.

The page carries only the steps already opened (see [Checklist page](../checklists/checklist-page.md#steps-and-objetos-on-demand)), so a step the page lacks is `loading`, or `error` when its row says the load failed. `requestStep` asks the checklist island for a step with the `STEP_REQUEST` event; the window asks for the step it shows and, once that one is there, the next one, so moving on does not wait. While a step is coming the window says «Cargando el paso…» and the big button is disabled; when it fails it says «No se pudo cargar el paso.» with «Reintentar». A row marked `stale` (the checklist changed while the page was open) is never requested again: «Reintentar» closes the window and reloads the page at that step (`reloadAt`, which sets `#paso-<n>`), as the page's own retry does. When nothing on the page takes the request, the row is left marked failed rather than waiting forever. A position in a step that has not arrived keeps its intent (`pending`, or `last` when moving back), and `settle` fixes the quest when the step arrives. To mark, the window presses the page's own buttons, so locks, «Deshacer», read-only characters and the account sync work exactly as on the page.

The window opens on the step chosen on the page (the step row with `aria-current`), or else the first step not done, at its first quest that still asks for something (`startAt`). It shows one quest at a time: the step folded at the top with Torre's text (`readStepHtml`, links to other steps reduced to their text and URLs made absolute), one dot per quest of the step, «Misión N de M», the quest's name linking its guide in a new tab, its notes, giver and start, the lock reason, and Torre's lines for a quest the step stops halfway. Below come the quest's Torrente Arcano guide, never DofusDB's objectives: `QuestGuide` (`quest-parts.tsx`, shared with the Dofus window, like the quest dots and the 350 ms `ADVANCE_MS`) has `loadQuestGuide` fetch the guide's page once per window and read it with the same `readGuide`, with a `<base>` so its relative URLs resolve. The guide's own Necesitarás («Necesitarás», `ovm__needs`) comes before its steps. While loading it says «Cargando la guía…», on failure «No se pudo cargar la guía.», and a quest without a guide says so.

Above the quest, a step that needs items shows «Necesitarás en este paso» folded, with how many are owned («1 de 5»). The rows are the page's, so they include what the step stores and what the guides of its quests ask for (see [Needs from guides](../checklists/needs-from-guides.md)). `readChecklist` reads each of the step's `.ck-need` rows with its `data-own` checkbox (`ChecklistNeed`: id, label, icon and name as HTML with absolute URLs, owned, and locked when the step is done and the item spent). Ticking a box in the window clicks the page's own checkbox (`own`), so the page saves it; a spent item cannot be changed. A step that asks for nothing shows no Necesitarás.

The big button depends on the quest. «Hecha» clicks the quest's ✓ on the page and, 350 ms later, moves to the next quest of the step that is not settled, or back to the first one left unmarked (`nextInStep`); on a done quest it unmarks it and stays. With «Quedarme» in the settings, «Hecha» marks and stays, and the last one still completes the step («Paso N hecho.») without moving. «Llegué hasta aquí» on a quest the step leaves halfway, and «Siguiente misión» on one that is only picked up, move on without marking. On a step without quests it completes the step. A locked quest's button is disabled only when it would mark the quest; a locked quest the step leaves halfway or only picks up lets the button move on. A quest counts as locked only once the island has painted its row (`data-state`): before that every ✓ waits disabled, which is not a lock. When no quest is left to mark, the window presses the page's «Completar paso» unless the engine already completed it, says «Paso N hecho. Ahora el M.» and moves to the next undone step (`nextStep`); with none left it says «¡Checklist completa!». If the page did not change (a read-only character), it says «No se pudo marcar. Mira la checklist.» and stays. The arrow buttons and keys move quest by quest, across steps. While open, the page marks the window's step row and quest row with «En la ventana» (`data-overlay-here`), and closing the window clears the marks.

The checklist window has the same magnifier. A guide found there opens as a guide window layered over the checklist (`useDetour` in `detour.tsx`, shared with the Dofus window; `.ovd`), with «Volver a la checklist» at the top; the checklist stays underneath at its step and quest, and «Anterior» on step 1 of the first searched guide also returns to it. Searched guides never count as «La de la página», because there the page is the checklist, and they mark their quest through the browser's progress like the next quest of a guide window.

## On a Dofus guide

`DofusOverlay` (`DofusOverlay.tsx`) is the button in a Dofus guide's arrival, with the small one in its bar, both hidden on narrow screens and touch pointers. Its scene is the Dofus place and the giver of the first quest not done (`readScene`), and it follows the Premium marks; with the window open it says «Abierta en la misión N de M». It opens `DofusWindow` (`DofusWindow.tsx`), the path one quest at a time («Misión a misión»).

Like the checklist window it keeps no progress of its own. `readDofus` (`read-dofus.ts`) reads the path the page painted: each stop that has quests (`.dstop`, by its name), each quest row (`.dquest`, not a loose link row) with its id, name, facts, stop, its guides on this site, whether it can be marked (`data-q`) and whether it is done (`data-done`, painted by the Premium island, see [Dofus guide page](../dofus-guides/dofus-guide-page.md#your-characters-on-the-path)), and the rows of «Antes de salir»'s Necesitarás with absolute URLs. A `MutationObserver` on `.dpath` reads it again whenever a mark changes, also when the character changes.

The window opens at the first quest left to mark (`startQuest`). It shows the achievement, one dot per quest of it, «Misión N de M», the quest with its giver and its Torrente Arcano guides one after another (`QuestGuide`, with the guide's «Empieza con …» line), and «Necesitarás en todo el camino» folded, each item copying its name. «Hecha» clicks the row's own check on the page (`.dquest__ck`), so it marks for the character or the whole team picked there and syncs as on the page, and 350 ms later moves to the next quest not done, also into the next achievement («Ahora: <achievement>»), or back to the first one left unmarked (`nextQuest`); with all done it says «¡<Dofus> completo!». With «Quedarme» it marks and stays. A quest that is only read moves on without marking. If the page did not change, it says «No se pudo marcar. Mira la checklist.». The arrow buttons and keys move quest by quest. While open, the page marks the window's quest with «En la ventana» (`data-overlay-here`). The magnifier opens a searched guide over the path through `useDetour`, with «Volver al camino»; the path waits where it was left.

## On the Dofus Ocre

`SoulsOverlay` (`SoulsOverlay.tsx`) is the button in the Ocre's progress strip; it opens `SoulsWindow` (`SoulsWindow.tsx`), a list of the souls of one stage or region at a time, with ‹ › (and the arrow keys) between them. Like the checklist window it is a mirror of the page: `readSouls` (`read-souls.ts`) reads the soul cards the server painted and what the souls island put on them (owned, the counter, the view, the type filter and «Ocultar las que tengo»), and a `MutationObserver` reads them again when the island changes them. The window keeps nothing: its checkbox clicks the page's own `[data-sl-own]` box, «−» and «+» click the page's counter, and its settings («Ver» by stage or region, «Almas», «Ocultar las que tengo», shown over the usual window settings) click the page's controls, so the character, sync and storage work as on the page. When the page did not change it says «No se pudo marcar. Mira la checklist.». It opens on the stage or region the page shows, but moving in the window does not move the page. The region view is Premium and requested by the island the first time it is chosen, so the window shows regions once the page has them. With «Ocultar las que tengo» a soul just marked stays in view a moment before it leaves, and completing a stage, a region or the whole Ocre is announced. Its magnifier (`SoulsFinder.tsx`) searches the souls already read, by monster, dungeon, zone or level as the page's search does, and takes the window to the chosen soul's stage or region, highlighted and focused.

## Tests

- `tests/unit/compact-mode.test.tsx`: `compactHref`, `compactNextHref` and `seesCompact`; the switch's two links and current page; the compact header without render or date; folded screenshots without priority.
- `tests/unit/guide-overlay.test.tsx`: `readGuide` (steps without screenshots, absolute URLs, coordinates kept, Necesitarás), the saved step per character (the old shared step, the last step), the settings (defaults, applied at once and saved, the old «Aa» size, unreadable or unavailable storage, a fixed mode, the arrows and the covered window inert while open, focus back to the gear), minimizing to the header and back to the same height, a window shrunk by hand counting as minimized, and a browser that refuses to resize, the last step marking the quest on the page and undoing it, the next quest opening in the same window, «Anterior» going back to the guide left, the next quest marked through the browser's progress, a next guide that fails or has no steps or arrives late, and the window: opening on top with the first step, next and the arrow keys saving and marking the step, `/travel` copy, screenshots, closing and reopening at the same step, the popup fallback warning and the blocked message; `bigSize` and `shotPlacement`; the large screenshot in its own window, reused for another screenshot, closed by Escape, a click, closing the small window or leaving the page, shown inside when blocked; and a window closed grown opening once at its own size.
- `tests/unit/overlay-search.test.tsx`: the magnifier opening the search over the window with the focus in the field, one letter asking for another, matches with their level and achievement, the cap with «sigue escribiendo», no match, the arrows and Enter opening a guide in the same window, «Anterior» on step 1 going back to the previous guide at its step, «En esta ventana» returning to a guide, a guide that fails or has no steps, an index that fails with «Reintentar», and Escape giving the focus back to the magnifier.
- `tests/unit/souls-overlay.test.tsx`: the Ocre strip's empty slot, the button only for Premium, and the window: opening on the page's stage with its souls in rows, ‹ › and the arrows changing stage without moving the page, the checkbox and counter clicking the page, a read-only character, page changes reaching the window, the shared settings (type filter, «Ocultar las que tengo», all owned, «Por región» and a region view the island has to request) and the magnifier.
- `tests/unit/guide-overlay-slot.test.tsx`: the header renders the empty slot only for a guide, the account button fills it for Premium and not for a free account or an ended Premium, and the full guide's steps and screenshots read the same as the compact ones.
- `tests/unit/checklist-overlay.test.tsx`: the strip's empty slot; the account button fills it for Premium and not for a free account or an ended Premium; what the window reads (steps, quests, how each is marked, done, waiting and locked from the island); `nextInStep`, `nextStep` and `startAt`; and the window: opening at the open step's pending quest marked on the page, the quest's own guide instead of DofusDB objectives, «Hecha» moving on, quests only picked up or left halfway, a guide that fails or does not exist, completing the step and a step without quests, unmarking, locks, a read-only character, clearing the marks on close and the popup warning; the step's Necesitarás with its boxes, spent items and a step without needs, each quest's guide Necesitarás, «Quedarme», the extra setting, minimizing to the header with the checklist's step line, and the covered window inert, and a locked half-done quest letting the window move on; the magnifier opening a guide over the checklist, searched guides not called «La de la página», «Anterior» on the first step returning to the checklist; and with the other steps not loaded: the next step requested ahead, a step that is loading or failed with «Reintentar», its first pending quest (or the last when moving back) once it arrives, a failed prefetch requested again, and no waiting when nothing on the page answers.
- `tests/unit/dofus-overlay.test.tsx`: the Dofus guide's slots, who gets the button, what the window reads from the path, and the window (opening at the first quest left, «Hecha» clicking the page and moving on across achievements, «Quedarme», a quest only read, the detour) and a page that does not mark.
- `tests/e2e/cuentas-almas.spec.ts`: with Premium, the Ocre in a window, in rows, and what is marked there shows on the page.
- `tests/e2e/cuentas-encima.spec.ts`: with Premium, a checklist opens in a window one quest at a time with each quest's guide, the step's Necesitarás (what the step stores plus what its quests' guides ask for) ticks the page's boxes and is spent on a done step, and the settings keep the keyboard inside the panel; a Dofus guide's path opens in a window one quest at a time; «Minimizar» shrinks a guide window to its header without moving it and «Agrandar» restores its height; a free account's checklist has no «Encima del juego».
- `tests/e2e/cuentas-compacto.spec.ts`: the full guide shows no switch and no link to compact mode; without an account a private, `no-store` 307 to the full guide with no guide content in its body, and the same full guide for a free account; the compact guide for Premium; «Encima del juego» absent from the full guide without Premium; with Premium it opens the full guide in a window one step at a time, a large screenshot opens in its own window and Escape closes it, and Torre's tip fits the 320 × 440 window; the settings apply at once, fit the window and survive a reload, and the last step marks the quest with the active character; at the end the window goes on to the achievement's next quest without closing; the magnifier opens another guide in the same window and «Anterior» goes back where it was left; a guide without Necesitarás fills the window with its step; a free account's full guide has no «Encima del juego»; 404 for an address that is not a quest guide; the floating Ko-fi button stays out of the window's way.
