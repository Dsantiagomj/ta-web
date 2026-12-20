---
type: feature
title: Account progress sync
description: How checklist progress kept in the browser syncs with a member account, covering member profiles and the member_progress table, GET and POST /api/progress with server-side merging, the client queue and syncer that the header account button starts, the first-sign-in import dialog, and the flush-then-clear sign-out.
tags: [members, progress, sync, checklists, localstorage, api]
sources:
  - id: openwiki-source-d4851a97f92cb581bf58f9e3
    resource: repo://src/app/(frontend)/api/progress/route.ts
  - id: openwiki-source-eb770d7e6a663089ebeaab11
    resource: repo://src/components/progress-sync/openImport.tsx
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-2ea517e9d3f56474fd174fe0
    resource: repo://src/lib/checklists/progress/merge.ts
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-f2e464bcebd581e2e8c68943
    resource: repo://src/lib/members/profiles.ts
  - id: openwiki-source-be7025e282742e7c1dcc0033
    resource: repo://src/lib/members/progress-http.ts
  - id: openwiki-source-107a234aaa38af9fdd28bc40
    resource: repo://src/lib/members/progress.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-1065f3f5c014f9982196acf9
    resource: repo://src/lib/progress-sync/entries.ts
  - id: openwiki-source-14d6bf512c63057109c6b51a
    resource: repo://src/lib/progress-sync/import.ts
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
generated: { by: "claude-code", at: "2026-12-20T11:00:22.970Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-20T11:00:22.970Z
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
| POST: new keys fit under the profile row cap | 413 `profile_full` |

The rate limit reuses Better Auth's `member_rate_limit` table with the key `progress:<member>`, counted in one upsert statement so concurrent requests cannot race.

- **GET** `?since=<ms>&profile=<uuid>` returns `{ profile, now, entries }`: every entry of the profile, or only those with `at` greater than `since`, tombstones included, ordered by `at`.
- **POST** `{ profile?, entries }` accepts up to 500 entries, all valid or none. Each key is checked against the format its kind uses in the browser; values are reduced to the fields the client reads, and a soul's count (`{ n }`) is kept only for a Premium writer, stored as a plain mark otherwise so a device whose Premium ended does not break sync; times more than five minutes in the future are clamped to now, so a fast clock cannot win every later merge. `writeEntries` then stores them in one transaction: it inserts without overwriting and, when the key exists, locks the row and updates it only if the incoming entry wins under `mergeProgress` (newest `at`; on a tie, marked beats removed, then the larger text). Old or identical writes leave the row alone. The response reports `stored`, `skipped` and `now`.

  A profile holds at most `MAX_ROWS_PER_PROFILE` (20 000) rows, tombstones included. `writeEntries` locks the profile row so concurrent writes count in turn; when the batch's new keys would pass the cap, none of them is inserted while existing keys still update or get removed, so a full profile is never frozen. The handler then answers 413 `profile_full` with `stored`, `skipped`, `limit` and `now`.

## The client syncer

Nothing here loads for visitors. `AccountButton` exists only with a session (see [Member accounts and sign-in](accounts-and-auth.md#header-account-button)) and imports `startProgressSync` when it mounts; the syncer, the import dialog and their CSS are separate chunks so guide pages stay under the 150 KB budget.

`createSync` (`src/lib/progress-sync/sync.ts`) keeps three localStorage keys: the queue `ta-web:progress-queue` (latest entry per key), the state `ta-web:progress-sync` (bound profile, `capturedAt`, `retryAt`, import flags) and a fallback lock `ta-web:progress-sync-lock`.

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

- If the browser holds no marks and no unmigrated legacy keys, the profile is bound and sync starts.
- Otherwise the state is set to `pending` and the import dialog opens. It groups local entries into one row per checklist with its percentage, using the poster progress models (with the checklist's Dofus egg as its picture, or its initial without one), plus an «other» row. Without those models (offline) it shows a single row with everything.
  - **Confirm** binds the profile, queues the chosen rows and starts sync. The dialog shows upload progress and deletes legacy keys only after the server confirms everything; a failure or expired session leaves them in place and offers a retry.
  - **Skip** binds the profile with `declined` and uploads nothing from the browser; later marks do sync.
  - Leaving any row unchosen sets `leftOut`.

## Switching character

The browser holds one character's progress at a time in `ta-web:progress`. `switchCharacter(id)` (`src/lib/progress-sync/switch.ts`, loaded with `import()` only when the member picks a character in the account menu) swaps it:

1. It refuses with `busy` while the import dialog is pending or no syncer runs, `failed` for a character not in the account, and `same` for the bound one. It also refuses with `leftOut` while the import left rows unchosen: only sign-out decides what happens to them (below).
2. It stops the page syncer (`relaunchSync()`), captures unsent marks and flushes up to three rounds in the name of the character being left. If the queue does not empty it restarts sync and returns `unsaved`.
3. It pulls everything for the new character. If the pull fails, or something was marked or queued meanwhile, it restarts sync unchanged (`failed` or `unsaved`).
4. It writes the pulled progress (keeping the legacy `migrated` flag), binds the new profile in the state, clears the queue, updates `ta-web:character`, dispatches a `storage` event so the tab's islands repaint, and restarts sync. If the browser has no room to write, nothing is bound: binding the new character to the old progress would send those marks in its name.

## Sign-out

`beforeSignOut` runs before the sign-out request, because a shared computer must not keep the last member's progress:

1. With the import still `pending`, it signs out without clearing: that progress was never in the account.
2. With `leftOut`, it asks whether to import the rest, discard it, or cancel the sign-out.
3. It captures unsent marks and flushes, up to three rounds, until the queue is empty.
4. Only with an empty queue does it stop the syncer and remove the progress, queue, state, lock and `ta-web:character` keys. If the send fails for network, server or rate-limit reasons, it returns `false` and the button stays signed in. If the session had already expired (401), it signs out without clearing, so progress that exists only here is not lost.

`clearLocalProgress` is the other exit: after the account is deleted it stops the syncer and removes the same keys without sending anything, because there is no account left to send to and the next person on the browser must not see the deleted account's progress (see [Member screens](member-screens.md#data-export-and-deletion)).

## Tests

- Unit: `progress-sync`, `progress-sync-start`, `progress-sync-signout`, `progress-sync-entries`, `progress-sync-switch`, `progress-import-dialog`, `member-progress-entries`.
- Integration, against Postgres: `member-progress`, `member-progress-sync`, `member-profiles`.
