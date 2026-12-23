---
type: feature
title: Account progress sync
description: How checklist progress kept in the browser syncs with a member account, covering member profiles and the member_progress table, GET and POST /api/progress with server-side merging, the client queue and syncer that the header account button starts, the first-sign-in import dialog offered once per account, undoable import batches, the browser's set-aside progress, and the flush-then-clear sign-out.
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
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-2ea517e9d3f56474fd174fe0
    resource: repo://src/lib/checklists/progress/merge.ts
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
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-4681e029674bd3ce07fd51bd
    resource: repo://src/lib/progress-sync/account-traces.ts
  - id: openwiki-source-1065f3f5c014f9982196acf9
    resource: repo://src/lib/progress-sync/entries.ts
  - id: openwiki-source-dbe24ef8f25fc28eacdbd06d
    resource: repo://src/lib/progress-sync/guest.ts
  - id: openwiki-source-14d6bf512c63057109c6b51a
    resource: repo://src/lib/progress-sync/import.ts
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
  - id: openwiki-source-50a7629935f98d2467da444d
    resource: repo://tests/integration/member-progress-imports.test.ts
generated: { by: "claude-code", at: "2026-12-23T11:00:26.233Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-23T11:00:26.233Z
---

# Account progress sync

Checklist progress lives in the browser under `ta-web:progress` (see [Checklist progress](../checklists/progress.md)). When a member is signed in, that progress also syncs with their account, so it follows them across devices. The browser copy stays the source the page reads: sync only queues local changes up and merges server changes down with the same `mergeProgress` rule the browser already uses.

```
island writes ta-web:progress ──► onProgressWrite ──► queue (ta-web:progress-queue)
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

`member_progress` has one row per `(profile, kind, key)`. `kind` is `quest`, `step`, `prereq`, `owned` or `soul`; `at` is the last write time in milliseconds and `removed` is a deletion tombstone, because the client never deletes a key outright. An index on `(profile_id, at)` serves `since` reads. Rows cascade with their profile.

## /api/progress

`src/app/(frontend)/api/progress/route.ts` only wires the handlers in `progress-http.ts`. Checks run from cheapest to most expensive, and every response is `private, no-store`:

| Check | Failure |
| --- | --- |
| Accounts on | 404 |
| POST `Origin` equals the site origin (`BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, or the request) | 403 |
| Signed in (through `getViewer`) | 401 |
| Rate limit: 120 requests per minute per member, GET and POST together | 429 with `Retry-After` |
| POST content type is JSON / body at most 64 KB | 415 / 413 |
| Body and entries valid | 400 (`invalid_entries` lists the failing indexes) / 413 `too_many_entries` |
| Profile belongs to the member | 404 |
| POST: the profile is writable (Premium, or the oldest character) | 403 `profile_read_only` |
| POST with `import`: the batch is the member's, for this profile, not undone and under 30 days old | 400 `invalid_import` |
| POST: new keys fit under the profile row cap | 413 `profile_full` |

A failure inside any of these handlers goes through `replyToFailure` (`src/lib/members/gone.ts`): an account or character deleted during the request answers 401, like the next request will, and anything else is a 500 reported to Sentry.

The rate limit reuses Better Auth's `member_rate_limit` table with the key `progress:<member>`, counted in one upsert statement so concurrent requests cannot race.

- **GET** `?since=<ms>&profile=<uuid>` returns `{ profile, now, entries }`: every entry of the profile, or only those with `at` greater than `since`, tombstones included, ordered by `at`.
- **POST** `{ profile?, import?, entries }` accepts up to 500 entries, all valid or none. Each key is checked against the format its kind uses in the browser; values are reduced to the fields the client reads, and a soul's count (`{ n }`) is kept only for a Premium writer, stored as a plain mark otherwise so a device whose Premium ended does not break sync; times more than five minutes in the future are clamped to now, so a fast clock cannot win every later merge. `writeEntries` then stores them in one transaction: it inserts without overwriting and, when the key exists, locks the row and updates it only if the incoming entry wins under `mergeProgress` (newest `at`; on a tie, marked beats removed, then the larger text). Old or identical writes leave the row alone. The response reports `stored`, `skipped` and `now`. With `import` every changed row is also noted in that batch (see [Undoable imports](#undoable-imports)); if the batch was undone between the handler's check and the write, nothing is stored and the answer is 400 `invalid_import`.

  A profile holds at most `MAX_ROWS_PER_PROFILE` (20 000) rows, tombstones included. `writeEntries` locks the profile row so concurrent writes count in turn; when the batch's new keys would pass the cap, none of them is inserted while existing keys still update or get removed, so a full profile is never frozen. The handler then answers 413 `profile_full` with `stored`, `skipped`, `limit` and `now`.

## Undoable imports

Every upload of a browser's progress into an account goes into an import batch that the member can undo for 30 days from `/cuenta/personaje` (see [Characters](characters.md#cuentapersonaje)). `src/lib/members/progress-imports.ts` owns the batches, stored in `member_progress_import` and `member_progress_import_row` (see [Database and migrations](../data/database.md)):

- **POST** `/api/progress/imports` `{ profile? }` starts a batch on that character (the default without one) and answers 201 `{ id, profile }`; the character must be the member's (404) and writable (403 `profile_read_only`). `createImport` holds the member row and then the character (`holdMember`, the lock order of `src/lib/members/locks.ts`, throwing `MemberGoneError` if the account was deleted meanwhile), takes a per-member advisory lock, deletes batches older than 30 days, and keeps at most 10 batches with rows and 10 empty ones per member, skipping a batch another request is filling or undoing (`FOR UPDATE SKIP LOCKED`).
- Expired batches of every account are also swept by `sweepExpiredImports`, which a progress GET or POST schedules after its response (`runAfterResponse`): at most once an hour per process, even when it fails, with the same 30-day cutoff as undo, skipping batches another transaction has locked. There is no scheduled job, so without any sync they wait for the next one.
- **GET** `/api/progress/imports` lists the member's batches of the last 30 days that changed something, newest first, with the character's name, `createdAt`, `undoneAt` and `changed`.
- **POST** `/api/progress/imports/:id/undo` answers 404 for a batch that is not the member's or is over 30 days old, 409 `already_undone`, 403 `profile_read_only` when the character no longer saves, and otherwise 200 `{ restored, kept, now }`.

`writeEntries` with an `importId` locks the batch with `FOR KEY SHARE` (so a cap or expiry delete waits) and, for each row it changes, notes the row's previous value, `at` and `removed` the first time the batch touches it, and always the `at` it leaves (`newAt`). `undoImport` locks the profile and then the batch, and restores only rows whose current `at` still equals `newAt`; a row changed after the import is kept and counted in `kept`. A restored row gets `at = max(now, newAt + 1)` so the restore wins every merge, and a row the import created becomes a tombstone.

On the client, `src/lib/progress-sync/imports.ts` wraps these routes (`startImport`, `listImports`, `undoImport`, and `uploadImport`, which sends entries straight to a batch in chunks without the queue, for a character other than this browser's). The sync state carries `importId` while the queue belongs to a batch: each POST then sends `import`, the syncer forgets the id once a send empties the queue, and a 400 `invalid_import` (`import-closed`) drops the id and resends the same chunk without it, so the marks are still saved.

## The client syncer

Nothing here loads for visitors. `AccountButton` exists only with a session (see [Member accounts and sign-in](accounts-and-auth.md#header-account-button)) and imports `startProgressSync` when it mounts; the syncer, the import dialog and their CSS are separate chunks so guide pages stay under the 155 KB budget.

`createSync` (`src/lib/progress-sync/sync.ts`) keeps three localStorage keys: the queue `ta-web:progress-queue` (latest entry per key), the state `ta-web:progress-sync` (bound profile, `capturedAt`, `retryAt`, import flags, `importTarget` and `importId`) and a fallback lock `ta-web:progress-sync-lock`.

- **Capture**: it listens to `onProgressWrite` in the progress store, diffs before and after, and enqueues what changed. `captureUnsent` also enqueues local entries newer than `capturedAt`, which covers marks made while no syncer ran.
- **Send**: every request names the profile bound in the state (`profile` in the POST body, `?profile=` on GET); without one the server uses the default profile. A flush runs 1.5 seconds after the last change, and immediately with `keepalive` when the tab is hidden or closed. Entries are chunked to 500 entries and about 56 KB. Only one tab sends at a time, through Web Locks when available or a 20-second lease in localStorage otherwise.
- **Failures**:
  - A network error, 5xx or 408 keeps the queue and retries with exponential backoff up to 60 seconds, and again when the browser comes back online.
  - A 429 waits for `Retry-After`.
  - A 400 that lists bad indexes drops only those entries; a 413 splits the chunk in half, dropping a single entry that can never fit, except a 413 `profile_full`, which stops the syncer with the queue and local progress intact because splitting or retrying cannot help.
  - A 403 `profile_read_only` drops the chunk and carries on: that character will not save anything without Premium, and retrying would jam the queue. Islands already refuse marks on a read-only character, so this only comes from a stale tab.
  - A 401 or any other status stops the syncer with the queue intact.
- **Pull**: it fetches everything at start and changes since the last pull (minus five minutes, to tolerate clock skew) when the tab becomes visible or the network returns. It merges with `mergeProgress` and writes back only if something changed, then dispatches a synthetic `storage` event so islands in the same tab repaint. If the bound profile changed while the pull was in flight (another tab switched character without stopping this syncer), the answer is dropped and the pull reports `stopped`, so one character's marks never land in another's progress.

## First sign-in import

On every start the syncer also writes the account's characters and the active one to `ta-web:character` for the islands (see [Characters](characters.md)). A character of the same account already bound in this browser (chosen in the switcher) stays bound. The first time a profile signs in on a browser (the state does not name it or any of the account's characters), `startProgressSync` sends and fetches nothing until the member decides. A queue bound to another profile is cleared, never uploaded to this account.

The import is offered once per account (UX-01). Answering the dialog either way calls `markImportOffered` (`src/lib/progress-sync/offer.ts`), a fire-and-forget `POST /api/progress/import-offer` that inserts the member's `member_import_offer` row once (same guards as the progress POST, answering 204), and `/api/me` reports `importOffered` from then on (see [Member accounts and sign-in](accounts-and-auth.md)). When `/api/me` already says `importOffered`, a new browser does not offer or upload its progress: `stashGuest` (`src/lib/progress-sync/guest.ts`) moves it to `ta-web:progress-guest` (merging with an older stash, keeping the legacy `migrated` flag), empties `ta-web:progress`, binds the profile, dispatches `storage` so the tab's islands drop what they read, and the character's progress is pulled clean. If the browser cannot store the stash, the dialog is offered as on a first sign-in. The stash can later be imported from `/cuenta/personaje` (`readGuest`, `settleGuest`, which merges it into the local progress when it went to this browser's character), and sign-out hands it back to the browser (`restoreGuest`).

- If the browser holds no marks and no unmigrated legacy keys, the profile is bound and sync starts.
- Otherwise the state is set to `pending` and the import dialog opens. It groups local entries into one row per checklist with its percentage, using the poster progress models (with the checklist's Dofus egg as its picture, or its initial without one), plus an «other» row. Without those models (offline) it shows a single row with everything.
  - **Confirm** first starts an undoable import batch on the chosen character: with two or more writable characters the dialog asks «¿En qué personaje lo guardamos?» (the active one ticked), otherwise it names the one, and it adds «Puedes deshacerlo durante 30 días en Cuenta › Personaje.». Without a batch nothing is uploaded: an expired session or failure offers a retry, and a character that stopped saving without Premium is removed from the choice with a notice, or, if it was the last, leaves the offer open with nothing deleted. With the batch, it binds that character (also as `importTarget`, so only it receives the legacy migration), makes it the active character, queues the chosen rows with the `importId` and starts sync. The dialog shows upload progress and deletes legacy keys only after the server confirms everything.
  - **Skip** binds the profile with `declined` and uploads nothing from the browser; later marks do sync.
  - Leaving any row unchosen sets `leftOut`.

## Switching character

The browser holds one character's progress at a time in `ta-web:progress`. `switchCharacter(id)` (`src/lib/progress-sync/switch.ts`, loaded with `import()` only when the member picks a character in the account menu) swaps it:

1. It refuses with `busy` while the import dialog is pending or no syncer runs, `failed` for a character not in the account, and `same` for the bound one. It also refuses with `leftOut` while the import left rows unchosen: only sign-out decides what happens to them (below).
2. It stops the page syncer (`relaunchSync()`), captures unsent marks and flushes up to three rounds in the name of the character being left. If the queue does not empty it restarts sync and returns `unsaved`.
3. It pulls everything for the new character. If the pull fails, or something was marked or queued meanwhile, it restarts sync unchanged (`failed` or `unsaved`).
4. It writes the pulled progress (keeping the legacy `migrated` flag), binds the new profile in the state (keeping `importTarget`), clears the queue, updates `ta-web:character`, dispatches a `storage` event so the tab's islands repaint, and restarts sync. If the browser has no room to write, nothing is bound: binding the new character to the old progress would send those marks in its name.

## Sign-out

`beforeSignOut` runs before the sign-out request, because a shared computer must not keep the last member's progress. The header's «Cerrar sesión» and the Privacidad tab's «Cerrar sesión en todos» both reach it through `prepareSignOut` (`src/components/progress-sync/prepareSignOut.tsx`), which loads the sign-out dialog only when it has to ask and, if the sign-out code fails to load, still signs out after forgetting the account traces:

1. With the import still `pending`, it signs out without clearing: that progress was never in the account.
2. With `leftOut`, it asks whether to import the rest, discard it, or cancel the sign-out. Importing the rest starts an undoable import batch first (reused by a retry of the same sign-out); with an expired session or a read-only character it signs out without sending or clearing, and if the batch cannot start it stays signed in.
3. It captures unsent marks and flushes, up to three rounds, until the queue is empty.
4. Only with an empty queue does it stop the syncer and remove the progress, queue, state, lock, `ta-web:character` and recent-characters keys, then hand any stash in `ta-web:progress-guest` back to `ta-web:progress`, since it never belonged to the account. If the send fails for network, server or rate-limit reasons, it returns `false` and the button stays signed in. If the session had already expired (401), it signs out without clearing progress, so progress that exists only here is not lost.
5. Whenever the member does sign out, even with an expired session, `forgetAccountTraces` (`src/lib/progress-sync/account-traces.ts`) also removes what the account leaves besides progress: the resume record, the «Encima del juego» keys (`ta-encima…`), the email waiting for verification in `sessionStorage` and this device's offline guides. It never throws, so blocked storage does not block the sign-out.

`clearLocalProgress` is the other exit: after the account is deleted it stops the syncer and removes the same keys without sending anything, plus the planner state of the account's characters (`ta-web:planner:<id>` for the characters in `ta-web:character`, the bound one and those `/api/me` still lists, never the loose key or another account's) and the account traces, because there is no account left to send to and the next person on the browser must not see the deleted account's progress (see [Member screens](member-screens.md#data-export-and-deletion)).

## Tests

- Unit: `progress-sync`, `progress-sync-start`, `progress-sync-signout`, `progress-sync-entries`, `progress-sync-switch`, `progress-sync-guest`, `progress-imports-client`, `progress-import-dialog`, `progress-import`, `member-progress-entries`.
- Integration, against Postgres: `member-progress`, `member-progress-sync`, `member-progress-imports` (batches, cap, expiry, undo and concurrent writes), `member-import-offer`, `member-profiles`.
