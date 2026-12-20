---
type: feature
title: Compact mode and the in-game overlay
description: The Premium compact quest guide at /compacto/<slug>, no longer linked from the full guide - the view switch on the compact guide, the per-request route that decides on the server who sees the guide, the lock for everyone else, folded screenshots with «Abrir todas las capturas», and «Encima del juego», the small window that shows the guide one step at a time over the game, opened from the full guide's header for Premium members.
tags: [frontend, guides, premium, members, overlay]
sources:
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-fc629d38e6f401fc62548b21
    resource: repo://src/app/(frontend)/compacto/%5Bslug%5D/page.tsx
  - id: openwiki-source-d06f792e9c840e97e2654fa2
    resource: repo://src/app/(frontend)/compacto/layout.tsx
  - id: openwiki-source-a124930b2083afde71a653d6
    resource: repo://src/components/game/compact/CompactLock.tsx
  - id: openwiki-source-ea933ab235df2da8348e53aa
    resource: repo://src/components/game/compact/ShotsToggleAll.tsx
  - id: openwiki-source-14a42937e4b81401fbe9cbee
    resource: repo://src/components/game/GuideBody.tsx
  - id: openwiki-source-520f9d6826534fa21bd94f64
    resource: repo://src/components/game/GuideViewSwitch.tsx
  - id: openwiki-source-592108a27bbc000d15596e56
    resource: repo://src/components/game/overlay/GuideOverlay.tsx
  - id: openwiki-source-25e69e844bb7c7a35d5ad881
    resource: repo://src/components/game/overlay/open-window.ts
  - id: openwiki-source-173924b31a42c302a863d395
    resource: repo://src/components/game/overlay/overlay.css
  - id: openwiki-source-a1c982adfb7be602c1115639
    resource: repo://src/components/game/overlay/OverlayPortal.tsx
  - id: openwiki-source-b6f1b6edbea8c1dd99c5a7ea
    resource: repo://src/components/game/overlay/read-guide.ts
  - id: openwiki-source-add5aee646eb8e0319ba6b3d
    resource: repo://src/components/game/overlay/strings.ts
  - id: openwiki-source-231761ea7db75e92c98c9a96
    resource: repo://src/components/game/QuestHeader.tsx
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-266f19a9b67b641d0f589fb3
    resource: repo://src/lib/guides/compact.ts
  - id: openwiki-source-417e72e90ce562fb7b07c3ad
    resource: repo://tests/e2e/cuentas-compacto.spec.ts
  - id: openwiki-source-200c2af537f0f960837d45a9
    resource: repo://tests/unit/compact-mode.test.tsx
  - id: openwiki-source-b7edf0af4f4ea6c94570e1ca
    resource: repo://tests/unit/guide-overlay-slot.test.tsx
  - id: openwiki-source-ae1f21cda3a3ab5155b7eb55
    resource: repo://tests/unit/guide-overlay.test.tsx
generated: { by: "claude-code", at: "2026-12-20T11:00:22.970Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-20T11:00:22.970Z
---

# Compact mode and the in-game overlay

Compact mode (PREM-2) is a second way to read a quest guide, for Premium members: the same guide at `/compacto/<slug>`, without the zone background, the quest giver's render or the update date, with numbered steps and the screenshots folded. The route still works, but the site no longer links to it from the full guide. «Encima del juego» (PREM-5), a small window that shows the guide one step at a time and, in Chrome and Edge, stays on top of the game, now opens from the full guide's header for a Premium member, and still from the compact guide.

## Two addresses, one guide

The full guide at `/<slug>` is ISR and the same HTML for everyone (see [Public quest guide page](guide-page.md)). It cannot know who is looking, so it never draws a lock, and it no longer shows the view switch or links to compact mode. `GuideViewSwitch` (two plain links, «Guía completa» and «Modo compacto» with a Premium tag, the current one marked with `aria-current="page"`) renders only on the compact guide, when accounts are on, so a reader there can go back to the full guide.

`/compacto/<slug>` (`src/app/(frontend)/compacto/[slug]/page.tsx`) is `force-dynamic`: it reads the session on every request, so the CDN never stores it. Its layout answers 404 while accounts are off (`membersEnabled`) and sets `noindex, nofollow`; the page's metadata adds a canonical pointing at `/<slug>`, which is also why it does not carry the structured data for paid content. The page loads the published guide with the same `loadQuestGuide(slug, publishedSource)` as `/<slug>` and the viewer with `getViewer(headers)` in parallel; an address that is not a quest guide is 404.

`seesCompact` (`src/lib/guides/compact.ts`) decides: only a signed-in member with Premium now sees the compact guide. `compact.ts` never reads the session itself, because the ISR pages import it for the switch; it takes the shape of the viewer as an argument.

## The lock

Everyone else (no account, a free account, a Premium that ended) gets `CompactLock`: the guide's title, its subtitle (`questGuideMeta`), the switch and the page lock with «Ver Premium» and «Ver la guía completa». Without an account it adds «Entra con tu cuenta», a link to `/entrar` that returns to the compact guide. The component only receives the title and the subtitle, so the steps, screenshots and header never reach that visitor's HTML or RSC payload.

## The compact guide

For a Premium member the page renders the same `QuestGuideView` with `compact`:

- no zone background, quest giver render or date in the header;
- the screenshots of each step folded in a closed `<details data-shots>` with «Ver capturas» and their count (`GuideSections` with `foldShots`, `figures="folded"` in `GuideBlocks`), and none of them requested with priority;
- the next quest card stays in compact mode: `compactNextHref` turns a site guide link `/<slug>` into `/compacto/<slug>` and leaves any other link alone;
- before the steps, when some step has screenshots (`questGuideHasShots`), `ShotsToggleAll`, a button that opens or folds every `details[data-shots]` at once and turns to «Plegar todas las capturas» only when all are open, following folds opened by hand;
- next to the switch, `GuideOverlay`.

`ShotsToggleAll` and `GuideOverlay` reach the view as props (`beforeSteps`, `viewTools`) from the compact route, so their JavaScript never enters the bundle of the ISR guide. Without JavaScript each fold still opens on its own.

## «Encima del juego»

On the full guide, `QuestHeader` renders an empty slot (`span.qhead__save[data-overlay-guide=<slug>]`) when the guide passes `overlay`, which `QuestGuideView` does outside compact mode. The header's account button, only for a Premium member, finds that slot after load and imports `OverlayPortal`, which renders `GuideOverlay` into it through a portal with the page's `h1` as the title. A free account or an ended Premium gets nothing, and the ISR HTML stays the same for everyone. On the compact guide, `GuideOverlay` still arrives as `viewTools` next to the switch.

`GuideOverlay` (`src/components/game/overlay/GuideOverlay.tsx`) is a button with a picture-in-picture icon, hidden on narrow screens and touch pointers by CSS because the game runs on a computer. Pressing it:

1. Reads the guide from the page already painted (`readGuide` in `read-guide.ts`) instead of receiving it again as props: each `.qstep` body without its screenshots (those go apart with their full and thumbnail URLs; coordinates that sat on a screenshot move to a line at the end of the text so they still copy their `/travel`), and each row of Necesitarás. Relative image and link URLs become absolute, because the window is another document.
2. Opens the window (`openOverlayWindow` in `open-window.ts`), 320 × 440: a Document Picture-in-Picture window where the browser has it (Chrome and Edge on desktop), which stays above everything including the game; otherwise, or if that request fails, a normal popup named `ta-encima`, emptied first because a named window keeps its document. If the browser blocks both, the page shows a status line asking to allow popups.
3. Dresses the window like the page (`dressWindow`): the same stylesheets, theme, mode and font classes, and the title «<guide> · Encima del juego». A `MutationObserver` keeps theme and mode in step while it is open.
4. Renders `OverlayWindow` into the window's body through a portal, at the saved step.

The window shows «Paso N de M», one step at a time with «Anterior» and «Siguiente» (also the ← and → keys), the step's screenshots folded behind «Ver capturas» with a large view inside the window, Necesitarás folded, a text size button cycling three sizes (saved in `ta-encima:tamano`), and coordinates that copy as `/travel` with the window's clipboard. A link in the text opens in a new tab so the guide stays underneath. A popup window says it does not stay on top and suggests Chrome or Edge.

The current step is saved per guide in `localStorage` under `ta-encima:<slug>` (`savedStep`, `saveStep`), clamped to the guide's step count because a later version may have fewer steps, and storage errors in strict private mode fall back to step 1. While the window is open, the page marks that step with `aria-current="step"` and an «En la ventana» label. Closing the window (`pagehide`, or a poll every 500 ms for a popup that does not announce it) clears the mark; leaving the page closes the window, since it would no longer have its guide; pressing the button again with the window open focuses it.

## Tests

- `tests/unit/compact-mode.test.tsx`: `compactHref`, `compactNextHref` and `seesCompact`; the switch's two links and current page; the compact header without render or date; folded screenshots without priority; the lock's title, buttons, the sign-in link without an account, and that the lock receives no steps or screenshots.
- `tests/unit/guide-overlay.test.tsx`: `readGuide` (steps without screenshots, absolute URLs, coordinates kept, Necesitarás), the saved step, and the window: opening on top with the first step, next and the arrow keys saving and marking the step, `/travel` copy, screenshots, closing and reopening at the same step, the popup fallback warning and the blocked message.
- `tests/unit/guide-overlay-slot.test.tsx`: the header renders the empty slot only for a guide, the account button fills it for Premium and not for a free account or an ended Premium, and the full guide's steps and screenshots read the same as the compact ones.
- `tests/e2e/cuentas-compacto.spec.ts`: the full guide shows no switch and no link to compact mode; the lock without an account (no guide in the HTML, per request, not indexed) and with a free account; the compact guide for Premium; «Encima del juego» absent without Premium and from the lock; with Premium it opens the full guide in a window one step at a time; a free account's full guide has no «Encima del juego»; 404 for an address that is not a quest guide.
