---
type: feature
title: Account progress sync
description: How checklist progress kept in the browser syncs with a member account, covering member profiles and the member_progress table, GET and POST /api/progress with server-side merging, the client queue and syncer that the header account button starts (including what happens when browser storage is full), the first-sign-in import dialog offered once per account, undoable import batches, the browser's set-aside progress, and the flush-then-clear sign-out.
tags: [members, progress, sync, checklists, localstorage, api]
sources:
  - id: openwiki-source-d4851a97f92cb581bf58f9e3
    resource: repo://src/app/(frontend)/api/progress/route.ts
  - id: openwiki-source-c0895ebff6deed21137ddab2
    resource: repo://src/components/progress-sync/ImportDialog.tsx
  - id: openwiki-source-eb770d7e6a663089ebeaab11
    resource: repo://src/components/progress-sync/openImport.tsx
  - id: openwiki-source-7b84bed9921ce13073986ad4
    resource: repo://src/components/progress-sync/prepareSignOut.tsx
  - id: openwiki-source-43bb5e01f8f2a3f137c7ceaa
    resource: repo://src/components/site/premium-start.ts
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-4546b5f9c31ca4295866e12f
    resource: repo://src/lib/browser-storage/keys.ts
  - id: openwiki-source-2ea517e9d3f56474fd174fe0
    resource: repo://src/lib/checklists/progress/merge.ts
  - id: openwiki-source-af7dedc474ce28c9ff75bf80
    resource: repo://src/lib/checklists/progress/store.ts
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-edca5f0ad6cf28742ccce075
    resource: repo://src/lib/members/gone.ts
  - id: openwiki-source-f2e464bcebd581e2e8c68943
    resource: repo://src/lib/members/profiles.ts
  - id: openwiki-source-be7025e282742e7c1dcc0033
    resource: repo://src/lib/members/progress-http.ts
  - id: openwiki-source-6fdd7aa50d31dad7b9acf68e
    resource: repo://src/lib/members/progress-imports.ts
  - id: openwiki-source-107a234aaa38af9fdd28bc40
    resource: repo://src/lib/members/progress.ts
  - id: openwiki-source-4c21fbe3bb43b51edceac15e
    resource: repo://src/lib/members/rate-limit.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-72fcd1351e3e2f1f3e4546fa
    resource: repo://src/lib/members/session-cleanup.ts
  - id: openwiki-source-4681e029674bd3ce07fd51bd
    resource: repo://src/lib/progress-sync/account-traces.ts
  - id: openwiki-source-1065f3f5c014f9982196acf9
    resource: repo://src/lib/progress-sync/entries.ts
  - id: openwiki-source-dbe24ef8f25fc28eacdbd06d
    resource: repo://src/lib/progress-sync/guest.ts
  - id: openwiki-source-14d6bf512c63057109c6b51a
    resource: repo://src/lib/progress-sync/import.ts
  - id: openwiki-source-7ae5073298a2c7e165ccb1c2
    resource: repo://src/lib/progress-sync/join.ts
  - id: openwiki-source-5955129fd3df25ca432ef8fb
    resource: repo://src/lib/progress-sync/offer.ts
  - id: openwiki-source-0c5eef1ad149f09bd958c5bd
    resource: repo://src/lib/progress-sync/queue.ts
  - id: openwiki-source-289975f309a2b4fcdac3cfe3
    resource: repo://src/lib/progress-sync/signout.ts
  - id: openwiki-source-862c88af19a6945b77ca7c56
    resource: repo://src/lib/progress-sync/start.ts
  - id: openwiki-source-ffbf28be2104e7a06d5de6b6
    resource: repo://src/lib/progress-sync/switch.ts
  - id: openwiki-source-067188e869dda6002c8da289
    resource: repo://src/lib/progress-sync/sync.ts
  - id: openwiki-source-544536f9856409f78f6fe047
    resource: repo://src/lib/progress-sync/transport.ts
  - id: openwiki-source-7291d1d08650f0713e97d244
    resource: repo://src/lib/progress-sync/when-apart.ts
  - id: openwiki-source-50a7629935f98d2467da444d
    resource: repo://tests/integration/member-progress-imports.test.ts
  - id: openwiki-source-5af8c64c4d5681273193dfa3
    resource: repo://tests/unit/progress-sync-full.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Account progress sync

Checklist progress lives in the browser under `ta-web:progress` (see [Checklist progress](../checklists/progress.md)). When a member is signed in, that progress also syncs with their account, so it follows them across devices. The browser copy stays the source the page reads: sync only queues local changes up and merges server changes down with the same `mergeProgress` rule the browser already uses.

```
island writes ta-web:progress ──► onProgressWrite ──► queue (ta-web:progress-queue)
                                                         │ (in memory if it does not fit)
                                                         │ debounce 1.5 s, hide, pagehide
                                                         ▼
                                           POST /api/progress ──► writeEntries (merge per key)
                                                                      │
page start / tab visible ──► GET /api/progress?since= ◄── member_progress (per profile)
        └──► mergeProgress(local, server) ──► writeProgress
```

## Server storage

Progress hangs off a **profile**, not directly off the member. The default profile is the member's character, created at `/cuenta/bienvenida` (see [Member screens](member-screens.md#characters)); signing up creates none. A partial unique index allows at most one default per member. When progress arrives before the member has created a character, `ensureDefaultProfile` creates a provisional default named `Principal` without class, which the character form later completes. This is safe under concurrent requests: the index lets one insert through and the loser reads the winner's row. `profileOf` returns a named profile only if it belongs to the member, answering the same `null` for a foreign or unknown id.

Each character has its own progress (see [Characters](characters.md)). Without Premium only the member's oldest character is writable: `writableProfileId` picks it by creation time (stored with `clock_timestamp()` so concurrent creations stay ordered, the default winning a tie) and `canWriteProfile` answers true for every character with Premium and only for that one without. The others stay readable.

`member_progress` has one row per `(profile, kind, key)`. `kind` is `quest`, `step`, `prereq`, `owned`, `soul` or `planner` (the [Dofus planner](dofus-planner.md)'s per-character state, which syncs through the same routes with its own client and merge rule); `at` is the last write time in milliseconds and `removed` is a deletion tombstone, because the client never deletes a key outright. An index on `(profile_id, at)` serves `since` reads. Rows cascade with their profile.

## /api/progress

`src/app/(frontend)/api/progress/route.ts` only wires the handlers in `progress-http.ts`, which all run through `memberRoute` (`src/lib/members/route.ts`). Checks run from cheapest to most expensive, and every response is `private, no-store`:

| Check | Failure |
| --- | --- |
| Accounts on | 404 |
| POST `Origin` equals the site origin (`BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, or the request) | 403 |
| GET query: `since` is a number, `profile` a UUID, `kind` a known kind | 400 `invalid_since` / `invalid_profile` / `invalid_kind` |
| Signed in (through `getViewer`) | 401 |
| Rate limit: 120 requests per minute per member, shared with characters, notes, groups and team | 429 with `Retry-After` |
| POST content type is JSON / body at most 64 KB | 415 / 413 |
| Body and entries valid | 400 (`invalid_entries` lists the failing indexes) / 413 `too_many_entries` |
| Profile belongs to the member | 404 |
| POST: the profile is writable (Premium, or the oldest character) | 403 `profile_read_only` |
| POST with `import`: the batch is the member's, for this profile, not undone and under 30 days old | 400 `invalid_import` |
| POST: new keys fit under the profile row cap | 413 `profile_full` |

A failure inside any of these handlers goes through `replyToFailure` (`src/lib/members/gone.ts`): an account or character deleted during the request answers 401, like the next request will, and anything else is a 500 reported to Sentry.

The rate limit is `SHARED_LIMIT` in `src/lib/members/rate-limit.ts`: one counter per member under the key `progress:<member>` in Better Auth's `member_rate_limit` table, which the progress, character, note, group and team routes all spend. `takeLimit` counts a fixed window in one upsert statement, so concurrent requests cannot race.

- **GET** `?since=<ms>&profile=<uuid>&kind=<kind>` returns `{ profile, now, entries }`: every entry of the profile, or only those with `at` greater than `since` (and of that `kind` when asked), tombstones included, ordered by `at`.
- **POST** `{ profile?, import?, entries }` accepts up to 500 entries, all valid or none. Each key is checked against the format its kind uses in the browser; values are reduced to the fields the client reads, and a soul's count (`{ n }`) is kept only for a Premium writer, stored as a plain mark otherwise so a device whose Premium ended does not break sync; times more than five minutes in the future are clamped to now, so a fast clock cannot win every later merge. `writeEntries` then stores them in one transaction: it inserts without overwriting and, when the key exists, locks the row and updates it only if the incoming entry wins under `mergeProgress` (newest `at`; on a tie, marked beats removed, then the larger text), or under `plannerWins` for planner entries. Old or identical writes leave the row alone. The response reports `stored`, `skipped` and `now`. With `import` every changed row is also noted in that batch (see [Undoable imports](#undoable-imports)); if the batch was undone between the handler's check and the write, nothing is stored and the answer is 400 `invalid_import`.

  A profile holds at most `MAX_ROWS_PER_PROFILE` (20 000) rows, tombstones included. `writeEntries` locks the profile row so concurrent writes count in turn; when the batch's new keys would pass the cap, none of them is inserted while existing keys still update or get removed, so a full profile is never frozen. The handler then answers 413 `profile_full` with `stored`, `skipped`, `limit` and `now`.

## Undoable imports

Every upload of a browser's progress into an account goes into an import batch that the member can undo for 30 days from `/cuenta/personaje` (see [Characters](characters.md#cuentapersonaje)). `src/lib/members/progress-imports.ts` owns the batches, stored in `member_progress_import` and `member_progress_import_row` (see [Database and migrations](../data/database.md)):

- **POST** `/api/progress/imports` `{ profile? }` starts a batch on that character (the default without one) and answers 201 `{ id, profile }`; the character must be the member's (404) and writable (403 `profile_read_only`). `createImport` holds the member row and then the character (`holdMember`, the lock order of `src/lib/members/locks.ts`, throwing `MemberGoneError` if the account was deleted meanwhile), takes a per-member advisory lock, deletes batches older than 30 days, and keeps at most 10 batches with rows and 10 empty ones per member, skipping a batch another request is filling or undoing (`FOR UPDATE SKIP LOCKED`).
- Expired batches of every account are also swept by `sweepExpiredImports`, which a progress GET or POST schedules after its response (`runAfterResponse`): at most once an hour per process, even when it fails, with the same 30-day cutoff as undo, skipping batches another transaction has locked. There is no scheduled job, so without any sync they wait for the next one. The same step (`runCleanups`) also schedules `sweepSessions`, which deletes expired member sessions and old closed-session records (see [Member accounts and sign-in](accounts-and-auth.md#sessions-and-cookies)).
- **GET** `/api/progress/imports` lists the member's batches of the last 30 days that changed something, newest first, with the character's name, `createdAt`, `undoneAt` and `changed`.
- **POST** `/api/progress/imports/:id/undo` answers 404 for a batch that is not the member's or is over 30 days old, 409 `already_undone`, 403 `profile_read_only` when the character no longer saves, and otherwise 200 `{ restored, kept, now }`.

`writeEntries` with an `importId` locks the batch with `FOR KEY SHARE` (so a cap or expiry delete waits) and, for each row it changes, notes the row's previous value, `at` and `removed` the first time the batch touches it, and always the `at` it leaves (`newAt`). `undoImport` locks the profile and then the batch, and restores only rows whose current `at` still equals `newAt`; a row changed after the import is kept and counted in `kept`. A restored row gets `at = max(now, newAt + 1)` so the restore wins every merge, and a row the import created becomes a tombstone.

On the client, `src/lib/progress-sync/imports.ts` wraps these routes (`startImport`, `listImports`, `undoImport`, and `uploadImport`, which sends entries straight to a batch in chunks without the queue, for a character other than this browser's). The sync state carries `importId` while the queue belongs to a batch: each POST then sends `import`, the syncer forgets the id once a send empties the queue, and a 400 `invalid_import` (`import-closed`) drops the id and resends the same chunk without it, so the marks are still saved.

## The client syncer

Nothing here loads for visitors. `AccountButton` exists only with a session (see [Member accounts and sign-in](accounts-and-auth.md#header-account-button)) and its `useAccountStart` hook (`src/components/site/use-account-start.ts`) imports `startProgressSync` when it mounts; `startProgressSync` runs once per page load and also sends any planner state not yet saved for the account's writable characters (`pushPlanners`, see [Dofus planner](dofus-planner.md)); the syncer, the import dialog and their CSS are separate chunks so guide pages stay under the 155 KB budget.

`createSync` (`src/lib/progress-sync/sync.ts`) keeps three localStorage keys: the queue `ta-web:progress-queue` (latest entry per key), the state `ta-web:progress-sync` (bound profile, `capturedAt`, `retryAt`, import flags, `importTarget` and `importId`) and a fallback lock `ta-web:progress-sync-lock`.

- **Capture**: it listens to `onProgressWrite` in the progress store, diffs before and after, and enqueues what changed. `captureUnsent` also enqueues local entries newer than `capturedAt`, which covers marks made while no syncer ran.
- **Full storage**: `enqueue` reports when the queue does not fit in localStorage. What did not fit stays in the syncer's memory (`unsaved`), tied to the character bound when it was marked and to the import it belongs to, and is sent from there; `unmarkCaptured` lowers `capturedAt` below it so another tab or the next page load still sees it as unsent. A mark that could not even be saved to `ta-web:progress` is kept only while a character is bound. Each tab also remembers what it queued until a send confirms it, because another tab writing the queue at the same moment can overwrite it.
- **Send**: every request names the profile bound in the state (`profile` in the POST body, `?profile=` on GET); without one the server uses the default profile. A send stays with the profile read when it started, even if another tab switches character meanwhile, and then goes without the import, which would belong to the other one. A flush runs 1.5 seconds after the last change. When the tab is hidden or closed it sends everything pending at once with `keepalive`, without waiting for the turn, because the page may die before the lock answers; a second notice for the same pending entries does not send them again. Entries are chunked to 500 entries and about 56 KB. Otherwise only one tab sends at a time, through Web Locks when available or a 20-second lease in localStorage.
- **Failures**:
  - A network error, 5xx or 408 keeps the queue and retries with exponential backoff up to 60 seconds, and again when the browser comes back online.
  - A 429 waits for `Retry-After`.
  - A 400 that lists bad indexes drops only those entries; a 413 splits the chunk in half, dropping a single entry that can never fit, except a 413 `profile_full`, which stops the syncer with the queue and local progress intact because splitting or retrying cannot help.
  - A 403 `profile_read_only` drops the chunk and carries on: that character will not save anything without Premium, and retrying would jam the queue. Islands already refuse marks on a read-only character, so this only comes from a stale tab.
  - A 401 or any other status stops the syncer with the queue intact.
- **Pull**: it fetches everything at start and changes since the last pull (minus five minutes, to tolerate clock skew) when the tab becomes visible or the network returns. It merges with `mergeProgress` and writes back only if something changed, inside `commitProgress`, so the store tells the tab's islands once (the `ta:progreso` event) when the write is done. If the bound profile changed while the pull was in flight (another tab switched character without stopping this syncer), the answer is dropped and the pull reports `stopped`, so one character's marks never land in another's progress.

## Checklists kept apart

Without Premium each checklist keeps its own quest marks after the sharing date, under keys `<checklist ID>:<quest>` (see [Checklist progress](../checklists/progress.md#each-checklist-apart-joined-with-premium)). They travel like any quest entry: the server's key check strips a leading `<digits>:` before `isQuestId` (`src/lib/members/progress.ts`). For a Premium session `useAccountStart` loads `startPremium` (`src/components/site/premium-start.ts`), which runs `joinWhenApart` (`src/lib/progress-sync/when-apart.ts`). It looks for such a key in `ta-web:progress` at once and on progress and `pageshow` events, and on `storage` events only when the progress key itself changed, so two tabs do not keep waking each other. It does nothing while `ta-web:compartidas-hasta` is set, which means another tab already saw Premium end. Only when there is a key does it import `joinApart` (`src/lib/progress-sync/join.ts`). It then checks with `hasApart` that `joinAll` would change something, and first sends pending marks and pulls through the running syncer (`activeSync`), so the other devices' marks are already in. A look already in flight is not started twice, and a chunk that fails to load is retried on the next change.

`joinApart` does nothing until a profile is bound (the import dialog decides first). Otherwise it applies `joinAll` through a progress view and queues the changed entries itself, because they keep their old times and `captureUnsent` would take them as already sent. When the member left rows out of the import (`leftOut`), joining would upload them. In that case it joins only in this browser: it first requires that nothing unsent is left in the queue, then moves `capturedAt` one millisecond forward so the joined entries count as sent, and writes the join quietly. Each device joins what the account holds on its own, with the same result. Repeating it with nothing new writes nothing. The import dialog counts each checklist's percentage with `sharedUntil()` and also counts that checklist's own prefixed keys.

## First sign-in import

On every start the syncer also writes the account's characters and the active one to `ta-web:character` for the islands, with a `photo` flag when `/api/me` says the account uploaded a picture (see [Characters](characters.md)). A character of the same account already bound in this browser (chosen in the switcher) stays bound. The first time a profile signs in on a browser (the state does not name it or any of the account's characters), `startProgressSync` sends and fetches nothing until the member decides. A queue bound to another profile is cleared, never uploaded to this account.

The import is offered once per account (UX-01). Answering the dialog either way calls `markImportOffered` (`src/lib/progress-sync/offer.ts`), a fire-and-forget `POST /api/progress/import-offer` that inserts the member's `member_import_offer` row once (same guards as the progress POST, answering 204), and `/api/me` reports `importOffered` from then on (see [Member accounts and sign-in](accounts-and-auth.md)). When `/api/me` already says `importOffered`, a new browser does not offer or upload its progress: `stashGuest` (`src/lib/progress-sync/guest.ts`) moves it to `ta-web:progress-guest` (merging with an older stash, keeping the legacy `migrated` flag), empties `ta-web:progress`, binds the profile, tells the tab's islands once so they drop what they read, and the character's progress is pulled clean. If the browser cannot store the stash, the dialog is offered as on a first sign-in. The stash can later be imported from `/cuenta/personaje` (`readGuest`, `settleGuest`, which merges it into the local progress when it went to this browser's character), and sign-out hands it back to the browser (`restoreGuest`).

- If the browser holds no marks and no unmigrated legacy keys, the profile is bound and sync starts.
- Otherwise the state is set to `pending` and the import dialog opens. It groups local entries into one row per checklist with its percentage, using the poster progress models (with the checklist's Dofus egg as its picture, or its initial without one), plus an «other» row. Without those models (offline) it shows a single row with everything.
  - **Confirm** first starts an undoable import batch on the chosen character: with two or more writable characters the dialog asks «¿En qué personaje lo guardamos?» (the active one ticked), otherwise it names the one, and it adds «Puedes deshacerlo durante 30 días en Cuenta › Personaje.». Without a batch nothing is uploaded: an expired session or failure offers a retry, and a character that stopped saving without Premium is removed from the choice with a notice, or, if it was the last, leaves the offer open with nothing deleted. With the batch, it binds that character (also as `importTarget`, so only it receives the legacy migration), makes it the active character, queues the chosen rows with the `importId` and starts sync. If the browser has no room to queue them, nothing is uploaded and the dialog says so with a retry; the offer counts as answered only once the rows are queued. The dialog shows upload progress and deletes legacy keys only after the server confirms everything.
  - **Skip** binds the profile with `declined` and uploads nothing from the browser; later marks do sync.
  - Leaving any row unchosen sets `leftOut`.

## Switching character

The browser holds one character's progress at a time in `ta-web:progress`. `switchCharacter(id)` (`src/lib/progress-sync/switch.ts`, loaded with `import()` only when the member picks a character in the account menu) swaps it:

1. It refuses with `busy` while the import dialog is pending or no syncer runs, `failed` for a character not in the account, and `same` for the bound one. It also refuses with `leftOut` while the import left rows unchosen: only sign-out decides what happens to them (below).
2. It stops the page syncer (`relaunchSync()`), then `sendAll` captures unsent marks and flushes up to three rounds in the name of the character being left, together with what the stopped syncer still held in memory. Marks made meanwhile that do not fit in the browser are collected too. If not everything reached the account (`all` false), it restarts sync with what only this tab knew and returns `unsaved`.
3. It pulls everything for the new character. If the pull fails, or something was marked or queued meanwhile, it restarts sync unchanged (`failed` or `unsaved`).
4. Inside one `commitProgress`, it writes the pulled progress (keeping the legacy `migrated` flag), binds the new profile in the state (keeping `importTarget`), clears the queue, notes the recent characters and updates `ta-web:character`, so the tab's islands repaint once, and then restarts sync. If the browser has no room to write the progress or the state, it puts the old progress back, binds nothing and returns `full`: binding the new character to the old progress would send those marks in its name.

The switch runs through `whileChanging` in `start.ts`, and sign-out waits for it to settle, because a switch in progress may hold marks nowhere else.

## Sign-out

`beforeSignOut` runs before the sign-out request, because a shared computer must not keep the last member's progress. It first waits for any character switch in progress, then sends the planner state of the account's characters (`pushPlanners`): if that fails, it returns `false` and nothing is cleared. Planner keys whose state all reached the account are removed after a successful sign-out. The header's «Cerrar sesión» and the Privacidad tab's «Cerrar sesión en todos» both reach it through `prepareSignOut` (`src/components/progress-sync/prepareSignOut.tsx`), which loads the sign-out dialog only when it has to ask and, if the sign-out code fails to load, still signs out after forgetting the account traces:

1. With the import still `pending`, it signs out without clearing: that progress was never in the account.
2. With `leftOut`, it asks whether to import the rest, discard it, or cancel the sign-out. Importing the rest starts an undoable import batch first (reused by a retry of the same sign-out); with an expired session or a read-only character it signs out without sending or clearing, and if the batch cannot start it stays signed in.
3. It runs `sendAll`: it captures unsent marks and flushes, up to three rounds, including what did not fit in the queue, until the account has everything (`all`).
4. Only then does it stop the syncer and remove the progress, queue, state, lock, `ta-web:character` and recent-characters keys, then hand any stash in `ta-web:progress-guest` back to `ta-web:progress`, since it never belonged to the account. If the send fails for network, server or rate-limit reasons, it returns `false` and the button stays signed in. If the session had already expired (401), it signs out without clearing progress, so progress that exists only here is not lost.
5. Whenever the member does sign out, even with an expired session, `forgetAccountTraces` (`src/lib/progress-sync/account-traces.ts`) also removes what the account leaves besides progress: the resume record, the checklist settings (`ta-web:checklist-settings`), the «Encima del juego» keys (`ta-encima…`), the Almanax offering list (`ta-web:almanax`, see [Almanax](../pages/almanax.md)), the board's keys (`ta-web:tablero-…`, prefix in `src/lib/browser-storage/board-keys.ts`) with their half-written drafts, the email waiting for verification in `sessionStorage`, the date the account stopped sharing checklists (`ta-web:compartidas-hasta`) and this device's offline guides. It never throws, so blocked storage does not block the sign-out.

`clearLocalProgress` is the other exit: after the account is deleted it stops the syncer and removes the same keys without sending anything, plus the planner state of the account's characters (`ta-web:planner:<id>` for the characters in `ta-web:character`, the bound one and those `/api/me` still lists, never the loose key or another account's) and the account traces, because there is no account left to send to and the next person on the browser must not see the deleted account's progress (see [Member screens](member-screens.md#data-export-and-deletion)).

## Tests

- Unit: `progress-sync`, `progress-sync-full` (a full browser: what did not fit is still sent, also across tabs, sign-out and imports), `progress-sync-start`, `progress-sync-signout`, `progress-sync-entries`, `progress-sync-switch`, `progress-sync-guest`, `progress-imports-client`, `progress-import-dialog`, `progress-import`, `member-progress-entries`.
- Integration, against Postgres: `member-progress`, `member-progress-sync`, `member-progress-imports` (batches, cap, expiry, undo and concurrent writes), `member-import-offer`, `member-profiles`.
