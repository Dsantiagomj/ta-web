---
type: subsystem
title: Checklist progress engine
description: How checklist progress lives in the browser under one ta-web:progress key, the pure engine that decides which quests and steps are done (generic rows, quests the game finishes on its own, stops a later step finishes) and computes the weighted percentage, souls progress for the Ocre, how weights and quest relations are derived from stored quest data, and the one-time union migration of old silvestre-checklist keys.
tags: [checklists, progress, localstorage, engine, weights, migration]
sources:
  - id: openwiki-source-37a3dc7ee786b2576bbce383
    resource: repo://src/components/checklist/menu-tools.ts
  - id: openwiki-source-16a41dc2ee1a57346c5e2241
    resource: repo://src/components/checklist/progress-shared.ts
  - id: openwiki-source-d8923fbcfbb18e49399b9348
    resource: repo://src/components/checklist/progress-strings.ts
  - id: openwiki-source-7d0703f319f0f8dba577fd0a
    resource: repo://src/components/checklist/progress-ui.ts
  - id: openwiki-source-867a12890430a44527bac3d3
    resource: repo://src/components/checklist/reset-ui.ts
  - id: openwiki-source-3d2f7744bdd8a581e6cbd2c0
    resource: repo://src/components/checklist/road-ui.ts
  - id: openwiki-source-d6f80588b0c529412fb9c0ec
    resource: repo://src/components/checklist/souls-ui.ts
  - id: openwiki-source-10b141fabd87c71d7f0b8fd3
    resource: repo://src/components/game/quest-done-island.ts
  - id: openwiki-source-43bb5e01f8f2a3f137c7ceaa
    resource: repo://src/components/site/premium-start.ts
  - id: openwiki-source-fe1bd8873af1f9d4d4f79523
    resource: repo://src/components/ui/toast.ts
  - id: openwiki-source-0c81e4cb10f990a3e2083635
    resource: repo://src/lib/browser-storage/storage.ts
  - id: openwiki-source-0cb986b9dee2806b719ee720
    resource: repo://src/lib/checklists/page.ts
  - id: openwiki-source-4f4970fc93c73037253294c0
    resource: repo://src/lib/checklists/progress/apart.ts
  - id: openwiki-source-1b0bf5a0fd9561901e963a88
    resource: repo://src/lib/checklists/progress/backup.ts
  - id: openwiki-source-20660e079137b61865db51df
    resource: repo://src/lib/checklists/progress/character.ts
  - id: openwiki-source-ff5dbedf2bd7e929ffecb5ac
    resource: repo://src/lib/checklists/progress/clash.ts
  - id: openwiki-source-44a1d3e62c7b1b576a755b55
    resource: repo://src/lib/checklists/progress/clock.ts
  - id: openwiki-source-f4964b346e811eaee257007f
    resource: repo://src/lib/checklists/progress/engine.ts
  - id: openwiki-source-92dc9ef81d8e58ce0ecfcc7f
    resource: repo://src/lib/checklists/progress/follow.ts
  - id: openwiki-source-7067e27d9003a16c246a621e
    resource: repo://src/lib/checklists/progress/join.ts
  - id: openwiki-source-0955f7688eb9b939b9be90b1
    resource: repo://src/lib/checklists/progress/legacy-keys.ts
  - id: openwiki-source-4a21d02260a6efada9e88ad1
    resource: repo://src/lib/checklists/progress/legacy.ts
  - id: openwiki-source-2ea517e9d3f56474fd174fe0
    resource: repo://src/lib/checklists/progress/merge.ts
  - id: openwiki-source-70dcef89ed4b5180a125f60b
    resource: repo://src/lib/checklists/progress/quest-done.ts
  - id: openwiki-source-68324a3fa51bb5d9e9de3695
    resource: repo://src/lib/checklists/progress/quest-mark.ts
  - id: openwiki-source-84d2e3e15099ac35e453b0da
    resource: repo://src/lib/checklists/progress/reset.ts
  - id: openwiki-source-188016a448b9e86cc0f514fe
    resource: repo://src/lib/checklists/progress/shared-until.ts
  - id: openwiki-source-88f171d1c78a86ee4646e5fd
    resource: repo://src/lib/checklists/progress/souls.ts
  - id: openwiki-source-645c55a4d5ffbcae4ffdacda
    resource: repo://src/lib/checklists/progress/state.ts
  - id: openwiki-source-af7dedc474ce28c9ff75bf80
    resource: repo://src/lib/checklists/progress/store.ts
  - id: openwiki-source-2f954da07f31549544c913eb
    resource: repo://src/lib/checklists/progress/undo.ts
  - id: openwiki-source-ede372402a144740e1c5a80c
    resource: repo://src/lib/derive/checklist.ts
  - id: openwiki-source-a0d227ecd2178cbf6eddd683
    resource: repo://src/lib/derive/weights.ts
  - id: openwiki-source-107a234aaa38af9fdd28bc40
    resource: repo://src/lib/members/progress.ts
  - id: openwiki-source-7ae5073298a2c7e165ccb1c2
    resource: repo://src/lib/progress-sync/join.ts
  - id: openwiki-source-067188e869dda6002c8da289
    resource: repo://src/lib/progress-sync/sync.ts
  - id: openwiki-source-7291d1d08650f0713e97d244
    resource: repo://src/lib/progress-sync/when-apart.ts
  - id: openwiki-source-6212fdd267ee82835596b325
    resource: repo://tests/e2e/checklist-progreso.spec.ts
  - id: openwiki-source-95c4aeca4b9e09de80541d94
    resource: repo://tests/unit/checklist-legacy.test.ts
  - id: openwiki-source-593566627930c1980a42dd12
    resource: repo://tests/unit/checklist-progress-parity.test.ts
  - id: openwiki-source-627236609fa87eec0f2bab55
    resource: repo://tests/unit/checklist-progress-state.test.ts
  - id: openwiki-source-451433a2fc814a425a9fc7e3
    resource: repo://tests/unit/checklist-progress-todos.test.ts
  - id: openwiki-source-6fa90806f898567a1eb0ca24
    resource: repo://tests/unit/checklist-progress-tombstones.test.ts
  - id: openwiki-source-c65fde11403eef28ddf39915
    resource: repo://tests/unit/checklist-progress-write-listener.test.ts
  - id: openwiki-source-55947691b7d12812838f6571
    resource: repo://tests/unit/checklist-progress.test.ts
  - id: openwiki-source-ea008a58c38ae918fe24a2ca
    resource: repo://tests/unit/checklist-reset-ui.test.tsx
  - id: openwiki-source-73ea7bfda884bee99bf9f111
    resource: repo://tests/unit/checklist-reset.test.ts
  - id: openwiki-source-61555a7ba595ee970c5606d9
    resource: repo://tests/unit/checklist-road-ui.test.tsx
  - id: openwiki-source-76923d0dd5884e17786a1f76
    resource: repo://tests/unit/progress-clash.test.ts
  - id: openwiki-source-27eb455e5062fcb99ebcd037
    resource: repo://tests/unit/progress-follow.test.ts
  - id: openwiki-source-364d198df331ea82d52f0ae7
    resource: repo://tests/unit/quest-mark.test.ts
  - id: openwiki-source-51387f5a418e2fa616a7212f
    resource: repo://tests/unit/shared-until.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Checklist progress engine

Checklist progress lives in the visitor's browser, and a member's account keeps a copy per character that syncs with it (see [Account progress sync](../members/progress-sync.md)). Every checklist shares one store, so finishing a quest in one checklist shows it done in every other; quest guides, achievement pages and Dofus guides read and write the same quest entries (see [Quest done outside a checklist](#quest-done-outside-a-checklist)). The code splits into three parts:

| Part | Where | Runs |
|---|---|---|
| Store | `src/lib/checklists/progress/store.ts` | browser; reads and writes `localStorage` |
| Engine | `src/lib/checklists/progress/engine.ts` (steps), `src/lib/checklists/progress/souls.ts` (souls) | pure functions, no React or DOM |
| Derived data | `src/lib/derive/weights.ts`, `src/lib/derive/checklist.ts` | server, when the page data is built |

`src/components/checklist/progress-ui.ts` binds them to a steps checklist page, and `souls-ui.ts` to a souls checklist page. What both share (safe `localStorage`, the backup, the dialogs and `paintProgressState`) lives in `progress-shared.ts`, loaded with them and never with the island; the toast is the site's shared one (`showToast` in `src/components/ui/toast.ts`). Both read and write progress through a view opened with `followProgress` (see [Reading and writing through a view](#reading-and-writing-through-a-view)). On every render both UIs call `paintProgressState(pct)`, which writes `data-ck-state` on `main.ck` from `progressState` (`src/lib/checklists/progress/state.ts`): `todo` at 0, `doing` between, `done` at 100. The checklist header's egg stays dim until `done` (see [Checklist page](checklist-page.md#one-color)); without JavaScript there is no attribute and the egg stays dim. Each island loads its UI with `import()` only on its own page (see [Checklist page](checklist-page.md) and [Souls checklist](souls-checklist.md)). The `/checklists` posters reuse the engine to paint a percentage per checklist (see [Checklists index](checklists-index.md)).

**Marking a quest.** `markQuest` in `progress-ui.ts` saves the quest through `setQuest` and, when the visitor marks it (not unmarks) and reduced motion is off, sets `data-just` on the row for 700 ms (`FLASH_MS`): the row flashes and its tick pops (`ck-q-flash` and `ck-q-pop` in `checklist-progress.css`), and the attribute is removed when the flash ends so a step shown again does not repeat it. A done quest looks achieved rather than dimmed: the site's former «done» green as its background, border and tick. Then the toast says ««<name>» hecha» or «sin hacer» with a «Deshacer» button (`showToast` takes an optional `ToastAction`; clicking the button closes the toast and runs it). «Deshacer» puts back the progress from before the click through `undoTo` (`src/lib/checklists/progress/undo.ts`, downloaded on demand: prepared when the toast appears, with «No se pudo deshacer…» if the download fails), but only while the progress is still the one the click left. Undoing is one more change, not a rewrite of the past: what comes back marked is written with the current time and what it removes leaves a tombstone, so a copy that still holds the undone state cannot bring it back in a merge. Old times are mapped to new ones in the same order (`now`, `now + 1`, …), and every step and quest that shared an old time gets the new one too, because an automatic step and the quests it finished are recognised by that shared time when the step reopens. The undo applies only while nothing else changed: any other change (another click, a change or reset, or progress arriving from another tab, another island or the sync through the view) calls `dropUndo`, which forgets the undo and hides the toast. When the write failed and the one-time «could not save» toast is showing, no undo toast replaces it, since undoing could not be saved either.

## The store

`PROGRESS_KEY` is `ta-web:progress`. It holds the progress of one character at a time: with a session, the active character's (switching characters replaces it, see [Characters and the active character](../members/characters.md)). Its value is versioned JSON (`v: 1`) with six maps and two optional ones:

| Map | Key | Value |
|---|---|---|
| `quests` | DofusDB quest id | `o`: the objective it is on, or `done`; `by`: which checklist (its id, or its old id) and step finished it |
| `steps` | stepId | `done` |
| `prereqs` | `<checklist id>:<row key>` | time |
| `owned` | the row's key: the DofusDB item id, or `x:<text>` for a row that is not an item, with its alternatives joined by `\|` and `@<sub-group>` when it has one (`7045\|7047`); `#<stepId>` appended when it counts only for one step, `#pre` for a prerequisite item | time |
| `souls` | DofusDB monster id of a soul the visitor has (souls checklists) | time |
| `soulCounts` (optional) | DofusDB monster id of a soul in `souls` | how many the visitor has, an integer from 2 to 999 (`SOUL_COUNT_MAX`); a marked soul without an entry counts as one |
| `migrated` | old checklist id (`nebuloso`) | time |
| `gone` (optional) | per kind (`quests`, `steps`, `prereqs`, `owned`, `souls`), the key that was unmarked | when it was unmarked |

Every entry carries a time (`at`), so it merges with the progress a member keeps in their account by latest timestamp (see [Account progress sync](../members/progress-sync.md)). Quests and items are keyed by DofusDB id and steps by their stable stepId, never by position (see [Checklist data and import](checklist-data.md)).

**Tombstones.** Unmarking leaves no gap: `forget` writes the key and the time into `gone`, so merging with an older copy where it was still marked does not mark it again. Every change function records them: unmarking a quest, a prerequisite, an item or a soul, a step unmarked with the quests it had finished, the quests an automatic step leaves when it reopens, and every key a reset erases. Only keys that were marked leave one: unmarking something that was never marked records nothing. The one deliberate exception is a reset of the steps, which tombstones every step of the checklist (see Reset below). A step unmarked by hand is already stored as `done: false`. Readers ignore `gone`: a key with a tombstone is simply unmarked. Progress saved before tombstones has no `gone` and reads the same, and `parseProgress` keeps only well-formed tombstones. Keys come from storage and may be named `__proto__` or `toString`, so `ownEntry` reads only own properties and `putEntry` writes them with `Object.defineProperty`.

**Merging.** `mergeProgress` (`src/lib/checklists/progress/merge.ts`) combines two copies key by key: the most recent wins, whether a marked entry or a tombstone. On a tie a marked entry beats a tombstone (changes the engine makes on its own, such as `auto` steps, fall at the same time as their removal), and between two marked entries the one with the larger JSON text wins, so the order of the copies never changes the result. `migrated` keeps the latest time per old checklist. A soul's counter travels with the copy whose time won its key; when both copies win at the same time the larger counter stays, and a soul whose tombstone won has none (`mergeSoulCounts`). The server stores a counter only for a Premium writer: without Premium a counted soul is saved as plainly marked, without an error, so a device whose Premium expired keeps syncing. The account sync merges what the server returns into the browser copy with it (`src/lib/progress-sync/sync.ts`), and the server decides each key with the same rule (`src/lib/members/progress.ts`), after `clampFutureTimes` brings any time more than five minutes ahead (`MAX_CLOCK_SKEW_MS`) back to the server's clock, so a fast browser clock cannot make a key win every later merge.

`parseProgress` drops anything it does not understand and returns an empty store for unreadable JSON or another version. Every `localStorage` access goes through `readText` and `writeText` (`src/lib/browser-storage/storage.ts`), which wrap it in `try/catch`: in a private window, with a full quota or blocked storage, the checklist still works and only stops saving. A read that fails is not an empty store: `updateProgress` and `saveProgress` then write nothing, because writing over it would erase what is saved. `progress-ui` shows a toast the first time a write fails. Every save goes through `saveProgress` (`writeProgress` is its boolean form), which, after the write, calls each listener registered with `onProgressWrite` with the stored text before and after, the storage written to and whether it was saved; a listener that throws is logged and never stops the others or the save. A `quiet` save (`updateProgress` with `{ quiet: true }`) skips the listeners, for the same progress written another way that the account must not hear about. The account sync, the character switch and the tab-clash guard (`clash.ts`) listen: the sync works out what changed from that pair instead of patching `localStorage`. A save also fires `PROGRESS_EVENT` (`ta:progreso`) on the window, once for a group of writes wrapped in `commitProgress` (a character switch writes the progress, its state, the queue and the list together).

`ownedParts` splits an `owned` key at its last `#`, because a sub-group name may itself contain `#`.

**Backups.** `backupFile` (`store.ts`) wraps the progress in a file tagged with the app, kind and version; `parseBackup` (`src/lib/checklists/progress/backup.ts`) restores only an intact backup of that exact shape, because a partial one would erase what is there. A backup made before souls existed has no `souls` map and is still accepted, and one without `soulCounts` too; a backup whose `soulCounts` holds an entry `parseProgress` drops is refused. Restoring goes through `restoreTo`, which writes the backup over the current progress as a new change (through `undoTo`, so restored keys carry the current time and beat the tombstones a full reset already synced), carries the backup's soul counters, and drops from this browser what the backup lacks without leaving tombstones, so restoring an old backup never erases anything from the account. Downloading a backup ships with the page and works offline (`createBackup` in `progress-shared.ts`); restoring it (`restore-backup.ts`) and the reset dialog (`reset-ui.ts`) are downloaded with `import()` only when the checklist's «⋯» menu opens (`menu-tools.ts`), because checklists sit close to their JavaScript budget. The UI remembers when the last backup was made (`ta-web:backup-at`) and shows its age.

**Other tabs.** What another tab saves appears without a reload through the view (below); a character change refreshes the character picker through `onCharacterChange`.

**Read-only characters.** Without Premium only the first character keeps progress (see [Characters and the active character](../members/characters.md)). When the active character is read-only (`activeReadOnly`, from `src/lib/checklists/progress/character.ts`), `save` refuses the change, repaints the page as it was and shows a toast that offers to switch to the writable character; `settle` still paints the steps `markFinishedSteps` deduces, through the view's `show`, but does not write them, and the old-key migration does not run.

**The Dofus road.** On a checklist with a Dofus road (any checklist whose steps give Dofus), every render also repaints the road through `startRoad` (`road-ui.ts`, see [Checklist page](checklist-page.md#the-dofus-road)): the strip on every such checklist, the header only on the rush, the one checklist that carries the road there. Only a render caused by the visitor's own tick animates it; the first paint and a change from another tab do not.

## Each checklist apart, joined with Premium

With the 2.0 redesign, what is ticked in one checklist shows in the others only with Premium. The store keeps one shape; what changes is the key a quest is written under.

- **Apart.** Without Premium a checklist reads its view of the progress (`apartView` in `src/lib/checklists/progress/apart.ts`): its own entries, written as `<checklist ID>:<quest>`, plus the shared quest entries, except those another checklist recorded after the sharing date and those this checklist unmarked after it. `apart` wraps an engine change written for that view and stores its result back: quests the checklist marked or unmarked go under its own keys (tombstones too), its steps under their stepIds, and other checklists' steps stay untouched. A quest entry without a checklist (from a guide or an import) belongs to every checklist.
- **The sharing date.** `sharedUntil` (`shared-until.ts`) is `Infinity` while `<html>` carries `data-premium`, otherwise the later of `SHARED_FOR_ALL_UNTIL` and the date `/api/me` last gave, which `applyPremium` (`src/components/theme-picker/picker-ui.ts`) keeps under `ta-web:compartidas-hasta`. `SHARED_FOR_ALL_UNTIL` is `Date.UTC(2026, 11, 30, 22)`, 22:00 UTC on the day of v1.40.0, the release that ships the change; until then every checklist shared for everyone, and what was ticked by then is never taken away. It cannot fall on a day before that release, or what was ticked between the date and the release would vanish from the other checklists; `tests/unit/shared-until.test.ts` checks it against `CHANGELOG.md`. Unticking a shared quest on one checklist's view leaves a removal mark under that checklist's key. `staysOff` decides whether such a mark still hides the shared entry: it must be more than one millisecond newer than the entry (one millisecond is what a join leaves, not someone unticking) and either newer than the sharing date or written by a reader whose sharing ended no later than the cut-off, so a mark from before the last Premium no longer counts. `offAt` dates a new removal mark after the shared entry and, when Premium ended after the cut-off, after that end, so it holds even when this device's clock runs behind the one that ticked the quest. `startPremium` removes the stored sharing date as soon as Premium is back.
- **Joined with Premium.** `joinAll` (`src/lib/checklists/progress/join.ts`) turns what each checklist kept apart into shared entries: between several, the one that got furthest (done beats a stop) wins; a shared mark that the checklist which recorded it later unmarked goes too, while one another checklist unmarked stays. Nothing takes the current time: joined entries keep their mark's time and retired keys leave a tombstone one millisecond later, so two devices joining the same progress agree. For a Premium session, `joinWhenApart` (`src/lib/progress-sync/when-apart.ts`, started by `startPremium` in `src/components/site/premium-start.ts`) looks for an apart key in `ta-web:progress` now and on every progress and `pageshow` event, and on a `storage` event only for the progress key, so two tabs do not wake each other forever. It does nothing while `ta-web:compartidas-hasta` is set (another tab already saw Premium end) and runs one look at a time. When `hasApart` says `joinAll` would still change something, it first sends what is queued and pulls the account, so every device joins with the same entries in front of it, and then calls `joinApart` (`src/lib/progress-sync/join.ts`). Without a bound profile `joinApart` waits for the import dialog. Normally it joins through a view and queues the changed entries for the sync. When the sync state has `leftOut` (the reader chose not to upload something from this browser), joining would upload it, so it joins only in this browser: it returns while anything is still unsent, advances `capturedAt` by one millisecond so the joined entries count as already sent, and saves with `updateProgress(..., { quiet: true })`, which skips the write listeners so the sync never sees the change. A failed chunk download is logged and retried on the next change. The index percentages count with `joinAll` for Premium and with `apartView` otherwise (`posterProgress`).
- **Reset, restore and migration.** `resetChecklist` takes `alone` when it runs on the checklist's view, erasing every quest it holds, shared ones included. Restoring a backup without Premium keeps what was shared before the date shared (`keepShared`) and puts back what the backup had unmarked in only one checklist (`keepApart`). `migrateLegacy` takes `until` and, without Premium, writes what it brings from the old site without a checklist, because the old site shared.

## Reading and writing through a view

No island keeps its own copy of the progress (SA-44). Each opens a view with `followProgress` (`src/lib/checklists/progress/follow.ts`): the steps UI, the souls UI, the quest-done island and the others. `onProgressChange` tells the view whenever the progress may have changed, wherever the change came from: `PROGRESS_EVENT` for another island, the sync or a character switch in this tab, the `storage` event for another tab (for this key or a cleared storage), and `pageshow` for a page coming back from the back-forward cache, which missed the other tabs' events. The view re-reads what is stored and calls its `onChange` only when the text changed, never for its own writes.

`update(change)` is the only way to write. It re-reads first, so `change` receives what is stored now and an island cannot give the browser back a copy of something no longer in it (progress set aside at sign-in, cleared at sign-out); it saves only over the text it read, and returning the same object writes nothing. The view stamps the change with the time it passes to `change`, never `Date.now()` inside it, and `afterCurrent` (`clock.ts`) moves that time past whatever the key already held, because the merge keeps the newest time per key and a clock that went back, or another device's clock ahead, would otherwise lose the new mark. Only the keys that need it move, and a step moves with the quests it finished because `markFinishedSteps` recognises them by their shared time. When the time is behind what the sync already captured, the view queues the change for the account itself so neither the next load nor a sign-out misses it. `show(change)` changes what is painted without saving or sending it: what a read-only character deduces, or old progress that does not fit. With `keepUnsaved` (both checklist UIs), what did not fit in the browser stays on the page while it is open and the stored progress and character do not change, and with a session it still goes to the account.

**Two tabs at once.** Reading, changing and saving `localStorage` is not atomic across tabs: the second tab can save without having seen the first one's mark and erase it. Every saved text carries a `Trail` beside the progress: `w`, the number of the last save of each of the six tabs that wrote last, and `b`, which changes when the progress becomes another one (another character, set aside at sign-in). The trail never goes into backups, the set-aside copy or the account. Each tab remembers its own saves for ten seconds (`watchWrites` in `clash.ts`), and when another tab saves (`rescueMarks`, on the `storage` event) it checks in the trail whether that writer had seen them; if not, it writes them back with `mergeProgress`. What another tab removed knowingly (unmarking, restoring a backup, erasing the progress) already contains this tab's save and does not come back, nor do marks for another progress (another character, a cleared browser). Only the tab missing its marks writes, so tabs never answer each other forever.

## The engine

`checklistModel` builds a model from the structure the island receives (`ChecklistIslandData`). Every change function (`setStep`, `setQuest`, `setPrereq`, `setOwned`, `markSteps`, and `resetChecklist` and `resetAll` in `reset.ts`) returns a new progress object.

A quest shows as done, in this order of precedence:

1. done in this step, which can be undone here;
2. done in another step: «Hecha en el paso N»;
3. required as finished by another quest that is done: «La pide “Y”»;
4. done in another checklist and not here: «Hecha en la checklist del Dofus X», even when its step is marked here;
5. its step is marked done, which can be undone.

Only the first three can lock a quest. A quest done in another checklist is not locked (`QuestState.elsewhere` carries that checklist's name, or `null` when unknown, and `progress-ui` shows it as «Hecha en la checklist del Dofus X», or «Hecha en otra checklist»): the visitor can unmark it here. Progress is one store, so unmarking it removes it everywhere, and when the other checklist's step that recorded it is marked, that step is unmarked too, as if the visitor had unmarked the quest there.

What was recorded under the checklist's old id (`nebuloso`) counts as this checklist.

Two more ways make a quest finished without being stored:

- **Generic rows.** A row any of several quests satisfies (the class quest) is done when any of its quests is done, here or anywhere else (`anyBy`).
- **Quests the game finishes on its own.** A quest in `completedBy` is finished when all the quests that finish it are (`aloneBy`); a ticked generic row counts as its first quest. This is never stored, so undoing one of those quests undoes it too. A step that only counts as done because of such a quest does not count as stored progress.

**Stop and resolve.** Marking a step that holds a «Detente aquí» leaves its quest at the stop objective, never at its last objective (which would finish it); the step that closes it («Aquí se resuelve», or its `closes`) finishes it. The page already applies the old checklist's rules for which stops stay open (`openStops`, see [Checklist page](checklist-page.md)), so the engine receives only those. A stop marked `later` belongs to a later step that carries the quest: closing the step only brings the quest to its stop, and the later step finishes it. A parent quest whose child quest stops in the step waits at the objective where the child starts. A closed step counts as complete when its mandatory quests are finished, except those left for a later step, which only need to have reached their stop. Marking a step marks its mandatory quests and the optional quests it finishes (`optionalDoneBy`), and a step whose mandatory quests are all done becomes marked.

**Items used.** `partUsed` says whether what a step asked for is spent: a step's items when the step is done; the prerequisites' items (step 0) when the prerequisites they are spent on are complete, or all prerequisites when the row names none. The «Objetos» tab uses it to move a row to «Ya utilizados».

**Percentage.** `progressPct` adds, for each marked step, its weight, and for each unmarked step the share of each finished quest. It rounds to one decimal and clamps: 100 only when every step is marked, 0 only with nothing done, otherwise between 0.1 and 99.9. `tests/unit/checklist-progress-parity.test.ts` checks that the real Nebuloso gives the same percentage as the old `silvestre-checklist` calculation for the same progress.

**Steps finished elsewhere.** A step whose mandatory quests were all finished in another checklist (the Silvestre's quests inside the rush), from a quest guide or on another device would never be marked, because no click here runs `complete`. `markFinishedSteps` fixes that whenever progress is read (on load, after a `storage` event from another tab and when a backup is restored): every unmarked step with all its mandatory quests finished is marked as if its last quest had been finished here, with `auto: true` on its entry, and the store is written back when it changed. That includes a step stored with `done: false`, because unmarking one quest, and the «Reiniciar» before 2026-12-20, wrote that on steps that later got finished and stayed stuck; the new mark is never older than the unmark it replaces, so a merge at the same time keeps the mark. A step marked that way goes back to never touched when its quests stop being finished (unmarked in the other checklist), and the stops it left finished go with it, while what the visitor marked by hand in the step stays. A step marked by hand keeps its state, a step without quests is never marked this way, and with nothing to change the function returns the same object.

**Unmarking a step.** Since a step with everything finished always comes back marked, `setStep` unmarking a step also unmarks its mandatory quests finished outside it: those of another checklist (and that checklist's step that recorded them, like unmarking the quest there) and those marked from a guide. Unmarking one quest unmarks its step only when the step then lacks a mandatory quest. When the step would still have everything finished, because a quest is done in another step of this checklist or another done quest requires it, `setStep` returns the same progress and `stepBlock` says what blocks it: the step or the quest to unmark first, tested on the progress before it is offered (what is enough on its own first; when several things block it, one that can already be unmarked, and the next comes on the next try). `progress-ui` shows that in a toast. Any other step that had marked itself with those quests goes back to pending at once, not on the next load.

**Reset.** The «Reiniciar el progreso» dialog (`reset-ui.ts`, for steps and souls checklists) resets this checklist by default; a checkbox, never left checked from the previous time, erases everything instead. With several characters it says that only the active character's progress goes, and if the character changes while the dialog is open nothing is erased. After a reset of this checklist the toast says how many of its quests stay done because they were finished outside it (`questsLeft`).

`resetChecklist` (`src/lib/checklists/progress/reset.ts`) erases only what the visitor picks for this checklist (its steps and the quests it finished, its prerequisites, its items) and never touches other checklists. Resetting the steps deletes each step entry, as if never touched, and leaves a tombstone for every step of the checklist, marked here or not, so a step marked on another device that this browser has not fetched yet is erased by the merge too; the reset then runs `markFinishedSteps`, so a step whose mandatory quests were all finished in another checklist comes back marked (`auto: true`) right away. A step marked by hand here goes back to unmarked. Which items belong to this checklist is `ownedInChecklist`: an item marked for one of its steps, or an item of its «Objetos» totals (`wholeKeys`) marked whole or for its prerequisites (`#pre`). Before 2026-11-29 the prerequisites' items survived a reset of the items; the reset dialog's count uses the same function, so it matches what is erased.

**Erasing everything.** `resetAll` empties every checklist's steps, quests, prerequisites, items and souls (quests marked from a guide included) and leaves a tombstone for every key, dated after the key's own time so a mark made on a device with a fast clock cannot beat the erase; tombstones already there keep their time. Old `silvestre-checklist` keys not yet brought in are recorded as migrated, or they would come back when their checklist opens, except when that old progress is waiting for another character (`legacyHeld`). With a session the dialog first pulls the account's progress (`pullEntries`, at most 15 seconds) and merges it, so what another device saved and this browser has not fetched is erased too; if the account cannot be read nothing is erased and the dialog says so and lets the visitor retry. Unticking the checkbox, closing the dialog or leaving the page cancels that read.

**On the page.** `startProgress` (`src/components/checklist/progress-ui.ts`) paints the engine's state on every render. In «Prerrequisitos» it fills each group heading's count with the ticked rows of that group («3/11») and sets the tab badge to the pending ones. In «Objetos», `renderItems` marks each row owned or used, moves it to «Tus próximos pasos», «Más adelante» or «Ya utilizados», and hides the rows outside the chosen category or without every word of the search field («Buscar objeto»), folded without accents or case and matched against the row's `data-search`. The search waits 140 ms after the last keystroke, like the Diario's, then says how many items it found in a hidden status line for screen readers and shows «Ningún objeto tiene «…».» when none is left. A Dofus of the road counts as obtained, in a step's «Necesitarás» and in «Objetos», with its box checked and locked, once one of the steps that give it is done (`given`, from the giving steps the island's items carry; see [Checklist page](checklist-page.md)), without anything stored. Every render then repaints the Dofus road when the page has one, and the «Almas para el Ocre» boxes of the loaded steps (`[data-ck-soul]`) from `souls`: a box is the same soul as in the Ocre checklist, so ticking it here (`setSoul`) ticks it there, and it counts neither for the step nor for the percentage. The reader settings feed it too (see [Checklist page](checklist-page.md)): «Pasos hechos» decides whether the remembered filter is «Pendientes» or «Todos», and completing a step opens the next pending one after 260 ms unless «Al completar un paso» says to stay.

## Quest done outside a checklist

A quest can be marked done from its quest guide, its achievement page or a Dofus guide (QUEST-1). `markQuest` (`src/lib/checklists/progress/quest-done.ts`) writes the same `quests` entry the checklists write, with `o: 'done'` and no `by`, because there is no step to point at; every checklist reads such an entry as done in it. `isQuestDone` is true only for `o: 'done'`: a quest left at a stop is not done, and `markQuest` does not unmark it. Unmarking deletes the entry, leaves a tombstone so the sync removes it on other devices too, and unmarks the checklist step that recorded it, as unmarking it in that checklist would. Nothing changes when the quest is already in the asked state, and the function returns the same object.

The page side is `src/components/game/quest-done-island.ts`, a Premium-only island. `startPremium` (`src/components/site/premium-start.ts`), which the header account button runs for a Premium session, imports it only on a page that has one of its marks (`.qd[data-qdone]`, `.lo [data-q]`, `li.row[data-q]`, `.mt-who`), so other visitors and other pages download none of it; the Dofus pages (`.dwho`, `.dgal__cell`, `[data-dofus] .dbar--quest`) load their own progress chunk, `src/components/dofus/start-progress.ts`, the same way (see [Dofus guide page](../dofus-guides/dofus-guide-page.md)). The island works outside React on what the ISR server marked: the «Marcar como hecha» button at the end of a quest guide (`.qd[data-qdone]`) and the same button in the guide's header (`.qhead__mark`, enabled from its `data-qtop` mark), the «✓ Hecha · personaje» tag next to the guide's title (`.qhead__done`), the phone's fixed bar (`.qdock`, hidden once the reader reaches the end or the quest is done), the active character's face on the route map, and the guide's prerequisites (`li.row[data-q]`). The metalogros index (`.mt-who`) and an achievement page's quest rows, map and needs (`.lo__body`) each have their own chunk, which only that page downloads (`metalogros-progress.ts` and `achievement-progress.ts`); an achievement page's end button and title tag are the guide's, marking all its quests at once. When the reader plays with the whole team on a multi-account server (`pickedTeam` in `src/lib/checklists/progress/team-pick.ts`, remembered as `*<server>` among the recent characters), `quest-team.ts` tells the button what to show and whom to mark (see [Quest guide page](../frontend/guide-page.md)).

A row's `data-q` comes from `questMarkAttr` (`src/lib/checklists/progress/quest-mark.ts`): ids separated by spaces are alternatives, done with any of them (the class quest); groups joined by `+` must all be done («El safari de almas», or every quest of an achievement, which `joinQuestMarks` builds from its rows, keeping once the rows that hold the same quests, such as the several endings of one quest, through `distinctRows`). `parseQuestMark` reads it as rows of alternatives, and a mark is done when every row has one done quest. Marking it marks the first quest of each row still missing, and unmarking it unmarks every one that is done (`markChange`). Unmarking an achievement right after completing it with one tap unmarks only what that tap marked. A `MutationObserver` paints what client navigation brings, and its view (`followProgress`) repaints after other writers (a checklist, the sync, a character switch, another tab). Marking shows a toast with «Deshacer», which stays at least eight seconds like every toast with a button (`toastMs`). The undo does nothing when the active character changed meanwhile, or when a quest no longer holds the value and time the click wrote (another writer touched it); otherwise it writes the quests, and the checklist step a quest had recorded, back as they were before the click, stamped with a new time. The markup and the lock for visitors without Premium are described in [Design system components](../frontend/design-system-components.md) and [Achievement page](../achievements/achievement-page.md).

## Souls progress

A souls checklist (the Ocre) keeps the souls the visitor has in `souls`, by monster id, shared with any other souls checklist (`src/lib/checklists/progress/souls.ts`):

- `setSoul` adds or removes one soul;
- `soulsPct` is the share of this checklist's souls the visitor has, with one decimal, 100 only with all of them and 0 only with none;
- `resetSouls` removes only this checklist's souls, leaving a tombstone for each;
- `soulCount` reads how many of a soul the visitor has (0 unmarked, 1 marked without a counter, else its counter), and `setSoulCount` sets it: 0 or less unmarks the soul, 1 marks it without a counter, 2 or more marks it with the counter capped at 999. Every change renews the soul's time in `souls`, the time that decides a merge and carries the counter; the Premium counter on the Ocre cards uses them (see [Souls checklist](souls-checklist.md));
- unmarking a soul or `resetSouls` also drops its counter, and `soulCounts` is removed when it empties;
- `migrateSouls` brings once what the old Ocre stored in `cosecha:done`, by union, records `cosecha` in `migrated`, and never touches the old key. It keeps souls of monsters the checklist does not have yet; `soulsDone` counts only the checklist's own.

## Derived data

Nothing about weight or quest relations is written by hand. `checklistView` (`src/lib/checklists/page.ts`) derives it on the server from stored quest data, inside the cached page read:

**Weights** (`src/lib/derive/weights.ts`), as the old `build_weights.py` did:

- A quest is worth its level times the square root of its objective count (at least one): the level says how hard, the objectives how long, and the root stops a very long quest from swallowing the percentage.
- The level is Torre's «Nivel mínimo» or «Nivel recomendado» from the prerequisites of his quest guide when present (`torreLevel`), else DofusDB's `levelMin`, else 1.
- Optional and take-only quests are worth 0 in their step. A quest repeated in one step counts once.
- A mandatory quest that several steps carry splits its points equally between them.
- A step weighs the sum of its quests, at least 1 (a step without quests weighs as a level 1 quest).

**Quest relations** (`src/lib/derive/checklist.ts`), replacing the old `build_quests_js.py`:

- `questParents`: quests that start inside another quest of the same step, read from the child's start criteria (`Qa=1609&Qo>9469` starts in quest 1609 after objective 9469). A criterion with `|` makes no child, and a take-only quest is never a parent in that step.
- `routePrerequisites`: what each quest of the route needs finished first, following prerequisites through quests inside or outside the route and keeping only those on the route.

## Migrating old steps progress

Visitors of the old `silvestre-checklist` site may still have its keys in the same browser. `legacy-keys.ts` rides with the progress UI and only answers whether any old key from a checklist not yet migrated exists: the checklist's own keys (`nebuloso:done` and the other per-checklist keys), its classic checklist key (`dofus_nebuloso_clean_v1`), the shared key (`dofus-checklists:shared`), and the quest and item keys of the other old checklists (`silvestre`, `hielos`, `global`, `nebuloso` and the rush's `todos`), so the rush picks up what was ticked in the old rush and in the other old checklists. Only then does the UI load the migration (`legacy.ts`) with `import()`. With a member session the migration is also held back (`legacyHeld`, UX-01) unless the sync state in `ta-web:progress-sync` (`STATE_KEY` from `src/lib/browser-storage/keys.ts`, the sync queue's state) has the active profile equal to its `importTarget`, the character the import dialog imported into: moving old keys into any other character would stamp them with the current time and beat what the account already holds. Without a session, or when the state cannot be read, the migration runs as before.

`migrateLegacy` runs once per old source and records it in `migrated`. It adds by union: it never deletes or changes the old keys, and never removes or undoes anything already in `ta-web:progress`. For the checklist on the page it applies the old guide-version renumbering (`previousSteps`), the old quest model (`questPos`), item keys that moved (`ownedMoves`), the classic checklist, done steps by old number (`legacyNumber`), quest objectives, prerequisites and items (`#n` becomes `#<stepId>`). From other old checklists it brings only quests and items, because their steps cannot map without their structure; a quest from another checklist is never allowed to overwrite what this one has.

Old generic rows (`clase`, `alt:…`) map to the key of this checklist's row, the negated id of its first quest, through `legacy.genericQuests`. Old item keys keep their shape, alternatives (`7045|7047`) and sub-groups (`…@mision opcional`) included, because ta-web's rows use the same keys; a composite key is brought only when it is a row of this checklist. A step part becomes its stepId and the prerequisites' part (old step 0) becomes `#pre`.

## Tests

- `tests/unit/checklist-progress.test.ts` and `tests/unit/checklist-progress-silvestre.test.ts`: the engine, including the Silvestre's stops, generic rows and quests that finish on their own.
- `tests/unit/checklist-souls-progress.test.ts`: souls progress, soul counters and the migration.
- `tests/unit/quest-done.test.ts` and `tests/unit/quest-done-island.test.tsx`: marking a quest done outside a checklist and the island's marks; `tests/e2e/cuentas-hechas.spec.ts` covers it in a real browser.
- `tests/unit/checklist-progress-merge.test.ts`: merging, soul counters included.
- `tests/unit/checklist-progress-tombstones.test.ts`: tombstones on every kind of unmark and reset, the merge (latest wins, ties, order independence, keys like `__proto__`), and `undoTo` reopening a step and everything that shared its time.
- `tests/unit/checklist-progress-parity.test.ts`: the same percentage as the old calculation on the real Nebuloso.
- `tests/unit/checklist-progress-todos.test.ts`: quests finished in the Silvestre, the Hielos and the Nebuloso show done in the rush, which repeats them, including what was stored under the old `nebuloso` id.
- `tests/unit/checklist-weights.test.ts` and `tests/unit/derive-checklist.test.ts`: weights and quest relations.
- `tests/unit/checklist-legacy.test.ts` and `tests/unit/legacy-objective-indices.test.ts`: the migration, against fixtures in `tests/fixtures/legacy-checklist/`.
- `tests/unit/progress-follow.test.ts`: the view (writing over what is stored, being told once, full or blocked storage, the time of each change); `tests/unit/progress-clash.test.ts`: two tabs marking at once; `tests/unit/checklist-steps-follow.test.ts` and `tests/unit/checklist-souls-follow.test.tsx`: both checklist UIs following it.
- `tests/unit/checklist-backup-age.test.ts`: the backup age text.
- `tests/unit/checklist-apart.test.ts`, `shared-until.test.ts` and `progress-sync-when-apart.test.ts`: each checklist's view without Premium, joining with Premium, the sharing date and when the join runs.
- `tests/unit/checklist-reset.test.ts`: `resetAll` (tombstones that survive a merge with another device or the account, old keys marked migrated), `restoreTo` beating a synced full reset without erasing the account, and `questsLeft`.
- `tests/unit/checklist-reset-ui.test.tsx`: the reset dialog for this checklist and for everything, with and without a session, cancelling the account read, a character switch while open, and read-only characters.
- `tests/unit/checklist-progress-state.test.ts`: `progressState` thresholds and `paintProgressState` writing `data-ck-state` on the checklist root, and doing nothing without it.
- `tests/e2e/checklist-progreso.spec.ts` and `tests/e2e/checklist-migracion.spec.ts`: progress and migration in a real browser.
