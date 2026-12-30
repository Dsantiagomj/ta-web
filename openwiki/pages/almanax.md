---
type: feature
title: Almanax page
description: How /almanax shows today's Almanax bonus and offering with the time left in the day, a calendar with an offerings shopping list and a year-wide bonus search with an iCalendar download, all free, and how Premium only adds the list's «Encima del juego» window.
tags: [almanax, frontend, premium, game-data, caching, overlay]
sources:
  - id: openwiki-source-76377707736a6b735d206292
    resource: repo://src/app/(frontend)/almanax/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-3553a13f167cf3065594b904
    resource: repo://src/app/(frontend)/api/almanax/anio/route.ts
  - id: openwiki-source-f8bcd3608334f4925339e321
    resource: repo://src/collections/AlmanaxDays.ts
  - id: openwiki-source-4f2e53306895c158accd92ec
    resource: repo://src/collections/revalidate-guides.ts
  - id: openwiki-source-7996ec22658eda9f56e145f1
    resource: repo://src/components/almanax/AlmanaxPage.tsx
  - id: openwiki-source-f427939fe4339d29ab46226b
    resource: repo://src/components/almanax/AlmanaxWindow.tsx
  - id: openwiki-source-836c120e6c724b820acb89fc
    resource: repo://src/components/almanax/BonusSearch.tsx
  - id: openwiki-source-c079a5e52b0a154cc94f600f
    resource: repo://src/components/almanax/ListOverlay.tsx
  - id: openwiki-source-f4aed7420548564e1b9d90ba
    resource: repo://src/components/almanax/MonthsSlot.tsx
  - id: openwiki-source-4829870c21c7b214e4fc30a3
    resource: repo://src/components/almanax/near.ts
  - id: openwiki-source-a23508d8097ec4670158d7fd
    resource: repo://src/components/almanax/plan-store.ts
  - id: openwiki-source-d07a1f5bd4a95117a0cbfc47
    resource: repo://src/components/almanax/Planner.tsx
  - id: openwiki-source-4d3259c2cbb96c16db5187ac
    resource: repo://src/components/almanax/use-premium.ts
  - id: openwiki-source-77e91d7b00b52aa15b551348
    resource: repo://src/components/almanax/use-today.ts
  - id: openwiki-source-296ffa65f81a0eec59b33856
    resource: repo://src/lib/almanax/bonus-groups.ts
  - id: openwiki-source-99f6c9296aff47489c0b72ec
    resource: repo://src/lib/almanax/cache.ts
  - id: openwiki-source-af49538c80ee37a38fd7a6b2
    resource: repo://src/lib/almanax/calendar-file.ts
  - id: openwiki-source-bf3753c61b38972c1a3568b2
    resource: repo://src/lib/almanax/day.ts
  - id: openwiki-source-6b5b0b91901d811a67455497
    resource: repo://src/lib/almanax/http.ts
  - id: openwiki-source-87165c7582e8dc898ff9eb91
    resource: repo://src/lib/almanax/plan.ts
  - id: openwiki-source-cab1a0f71d79c3ac5a98cc75
    resource: repo://src/lib/almanax/queries.ts
  - id: openwiki-source-fcf535247f9a4d3df46d52ad
    resource: repo://src/lib/almanax/search.ts
  - id: openwiki-source-cd68f47997acfc55a73997fc
    resource: repo://src/lib/dofusdb/refresh-almanax.ts
  - id: openwiki-source-09d6fe64c97ce6ea0a1d16e8
    resource: repo://src/lib/dofusdb/refresh-game-data.ts
  - id: openwiki-source-0b0988abb0cdae8b8358cdf9
    resource: repo://src/lib/dofusdude/almanax.ts
  - id: openwiki-source-cc5e09a2c924aef4f6383a2b
    resource: repo://src/lib/legal-texts/almanax.ts
  - id: openwiki-source-2694609b4d0e581e73ebf818
    resource: repo://tests/integration/almanax-queries.test.ts
  - id: openwiki-source-b0c6329e4b7762dbb849dcce
    resource: repo://tests/integration/refresh-almanax.test.ts
  - id: openwiki-source-4350573215e481702a5e2e26
    resource: repo://tests/unit/almanax-http.test.ts
  - id: openwiki-source-133b97d7414f6ac714758e96
    resource: repo://tests/unit/almanax-page.test.tsx
  - id: openwiki-source-0a5ede325e7f8688f02d3a9e
    resource: repo://tests/unit/almanax-plan.test.ts
  - id: openwiki-source-abcc80479a5641add0d2ba8b
    resource: repo://tests/unit/almanax-planner.test.tsx
  - id: openwiki-source-1c397ac71861da2ca95c45d5
    resource: repo://tests/unit/almanax-search.test.ts
  - id: openwiki-source-45911cb1501e3318a3f2e315
    resource: repo://tests/unit/almanax.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Almanax page

`/almanax` is a public page about the Dofus Almanax: each day has a bonus (with a type such as experience or loot) and an offering, an item to hand to Ontoral Zo at the sanctuary. The page shows today's day with a countdown to the next change, a month calendar beside a shopping list of offerings, and a search over the whole year. Since 2026-12-29 all of it is free and needs no account; the only Premium part is the list's «Encima del juego» window. The menu has its own Almanax section, whose header scene shows today's offering and the next four days (see [Site header, footer and search](../frontend/site-shell-and-search.md)). The design spec lives in `docs/agents/design/almanax.md`.

## The Almanax day is Paris time

`src/lib/almanax/day.ts` defines the day the game uses: it changes at midnight in Paris, summer time included. `almanaxDay` formats a date in that zone, `dayStart` finds the UTC instant a Paris day starts, `nextDayStart`/`secondsToNextDay` give the next change (never zero seconds), `shiftDay` moves across months and years, and `isMonth` validates the `YYYY-MM` path segment used by the month API.

## Data: the `almanax-days` collection

`src/collections/AlmanaxDays.ts` stores one document per date in the `gameData` admin group with `gameDataAccess` (public read, no API writes). Fields: `date` (unique, indexed text), localized `bonusType` and `bonus`, the `item` relationship to `items`, `quantity`, `kamas` and `refreshedAt`.

The days come from the weekly game-data refresh (see [DofusDB refresh](../data/dofusdb-refresh.md#almanax-days)). `src/lib/dofusdude/almanax.ts` parses the `MAPPED_ALMANAX` game file (listed in `GAME_FILES` of `src/lib/dofusdude/release.ts`): it keeps the Spanish texts, turns game links into plain text, strips HTML, fixes a known typo, throws on a non-list, a missing field, a bad date or zero days, and returns days sorted by date. `src/lib/dofusdb/refresh-almanax.ts` then upserts by date, writing only when a stored field changed; the offering is linked by `dofusId`, a day whose item is not in the catalog is skipped and counted in `missingItems`, and nothing is ever deleted.

## Reads and caching

`src/lib/almanax/queries.ts` owns every read, all as the visitor (`overrideAccess: false`, depth 2):

- `dayView` turns a document into an `AlmanaxDay` (`src/lib/almanax/types.ts`), dropping days whose item is missing or hidden by Torre and using the corrected item name and image. The bonus is sorted into one of `BONUS_GROUPS` (`bonus-groups.ts`): experience, loot, challenges, gathering, professions, quests, breeding, Kolossium or special, matched on the type name first and then, for some groups, on the bonus text.
- `loadAlmanax` serves the page: from today to the end of the current month's calendar plus seven spare days, and the last known date. It is cached through `unstable_cache` plus `keyedRead`/`sharedRead` ([cache revalidation](../architecture/cache-revalidation.md)) with a revalidate of one hour or the seconds left until the next Paris midnight, whichever is smaller.
- Every read carries the `almanax` tag (`ALMANAX_TAG`, `src/lib/almanax/cache.ts`). `revalidate-guides.ts` expires it with the other game data, so the panel's «Traer ahora» refresh and a Torre correction to an offering's item show at once.
- `loadAlmanaxMonth` (one-hour revalidate) serves a month; `knownMonth` only accepts the previous month through twelve months ahead.
- `loadAlmanaxYear` reads today plus 366 days, for the bonus search.

## Route and APIs

`src/app/(frontend)/almanax/[[...ruta]]/page.tsx` is ISR with `revalidate = 86400`; it only answers the index path (sub-paths 404) and renders `AlmanaxPage` with `loadAlmanax()`. Paths come from `src/lib/almanax/path.ts`. A single day is addressed as `/almanax#YYYY-MM-DD`.

| Route | Handler | Behaviour |
| --- | --- | --- |
| `GET /api/almanax/<YYYY-MM>` | `handleAlmanaxMonth` (`http.ts`) | 404 for a malformed or out-of-range month without touching the database; otherwise `{days}` with `Cache-Control: public, max-age=300, s-maxage=3600` |
| `GET /api/almanax/anio` | `handleAlmanaxYear` (`http.ts`) | The year for anyone, without a session check, with the same public cache header; the search drops a day that has already passed from a cached copy |

## Page composition

`AlmanaxPage` is a server component marked as the Almanax section (`pageSection('almanax')`): it renders today (bonus, offering, the sanctuary art and a link down to the bonus search) and, when a last date exists, the current month calendar (`CalendarMonth`) painted on the server with a placeholder for the offerings list (its title and hint, `aria-busy`). When there is no data it says «El Almanax de hoy no está disponible ahora mismo.» and shows neither the calendar nor the search. `Clock` shows how much of the Paris day is left, in the visitor's own time, and tomorrow's bonus.

`AlmanaxView` is the client island. Two hooks keep it right after the HTML was cached:

- `useToday` re-renders at the next Paris day start and on `visibilitychange`, so a copy of yesterday's page moves to today; if the device clock gives a day that is not among the page's days, it keeps the page's day.
- `usePremium` reads `/api/me` only to decide whether the list shows its «Encima del juego» button; the `html[data-premium]` hint is not enough, since anyone can write it.

`MonthsSlot` loads the rest lazily: `Planner` (the calendar that answers, the offerings list and a day's window) is imported when the calendar comes into view (`whenNear` in `near.ts`, an `IntersectionObserver` that waits until the slot is a quarter up the screen), on the first scroll, a click in the slot or a day opened from the hash; a failed import retries on the next trigger, and presses made while loading are replayed (`press-again.ts`). `BonusFinder` renders the search's title and imports `BonusSearch` when the section comes within 600 px. A day's window says when a known month has no data for that day, without offering a retry that would bring nothing.

## Bonus search and calendar file

`BonusSearch` fetches the year once from `GET /api/almanax/anio`, for anyone. `searchDays` (`src/lib/almanax/search.ts`) folds accents and case and requires every word to appear in the type, the bonus or the item, combined with a group pill; with no query, `nextOfEach` shows the next day of each type. Results come nine at a time. `calendar-file.ts` builds an RFC 5545 file of the found days: each event runs from Paris midnight to midnight, is transparent (it does not block time), has no alarm, uses the UID `almanax-<date>@torrentearcano.com`, names the offering at the sanctuary coordinates (`sanctuary.ts`) and folds lines at 75 bytes.

## Offerings list

`Planner` adds a shopping list of offerings to the calendar, for everyone. The rules live in `src/lib/almanax/plan.ts`:

- Ranges: today, 7 days or 30 days, or days picked on the calendar (sorted, past days dropped). The default plan is 7 days, one character, count 1.
- Modes: «Un personaje» (one each), «Un servidor» (one per account character on the chosen server, or one when none has a server; the default character's server comes first; signed out, it says so and links to `/entrar`) and «Otra cantidad» (a free count up to 999).
- `offeringsOf` sums quantities per item in order of first need; `planOf` sanitizes a stored plan value by value.

`plan-store.ts` keeps the plan in `localStorage` under `ta-web:almanax`, keeps an in-memory copy when the write fails and syncs tabs through the `storage` event. The key is cleared at sign-out ([progress sync](../members/progress-sync.md)) and listed in the privacy and cookies texts (`src/lib/legal-texts/almanax.ts`). `use-shopping-list.ts` reads the account's characters from `/api/me` and loads missing months on demand through `use-days.ts`, with a retry when a month fails.

With Premium the same list opens over the game: `Planner` imports `ListOverlay` only for a Premium member, whose «Encima del juego» button (`useOverlayWindow`) loads `AlmanaxWindow` when the pointer comes near, where each row copies the item name, the days are chosen in the settings panel and the window can be minimized. See [compact mode and overlay](../frontend/compact-mode-and-overlay.md). Both lists share the store, so a change shows in both.

## Budgets and Premium

`/almanax` is in the Lighthouse list and its JavaScript sits just under the index budget; measure with `LHCI_SHARD=11/11 pnpm test:lhci` ([performance budgets](../testing/performance-budgets.md)). `/premium` lists the Almanax, with its bonus search and offerings list, among what every account gets, and names the offerings list inside the Premium window over the game ([Premium and billing](../members/premium-and-billing.md)), and the list's row in the privacy and cookies texts no longer says Premium.

## Tests

- Unit: `almanax.test.ts` (Paris day, calendar, bonus groups), `almanax-search.test.ts` (search, iCalendar), `almanax-plan.test.ts`, `almanax-http.test.ts` (both APIs public and CDN-cached), `almanax-page.test.tsx` (today, midnight change, wrong clock, no data, copying, the calendar that answers loading when seen with the list beside it, a day without data, no Premium wording), `almanax-finder.test.tsx` (loaded when near without asking for the account, next of each type, search, «Ver más días», the calendar file, a failed year), `almanax-planner.test.tsx` (the three counting modes, signed out, no window without Premium, the `data-premium` hint not enough), `header-almanax.test.tsx` and `dofusdude-almanax.test.ts`.
- Integration: `almanax-queries.test.ts` and `refresh-almanax.test.ts` (idempotent upsert, no deletes, skipped items, no API writes).
- E2E: `cuentas-almanax.spec.ts` covers, signed out, the header link to the finder, which searches, filters and downloads, and the JavaScript budget with the calendar answering once reached.
