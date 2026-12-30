---
type: feature
title: Import from Dofus screenshots
description: The Premium /cuenta/importar flow that reads screenshots of the game's Quests and Achievements windows in the member's browser with Tesseract, matches the text against the quest and achievement catalog, works out which quests are done and why, and saves them on a character as one undoable progress import.
tags: [members, premium, import, ocr, tesseract, progress, quests]
sources:
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-ab78a8f1ef2c8914bab53a27
    resource: repo://src/app/(frontend)/cuenta/bienvenida/page.tsx
  - id: openwiki-source-9a16274111ee656fb3ed5c25
    resource: repo://src/app/(frontend)/cuenta/importar/page.tsx
  - id: openwiki-source-2cdb32ec25c21d612cfa35c0
    resource: repo://src/components/dofus-import/character-choices.ts
  - id: openwiki-source-8b823d89d07c9cc8a8d0105f
    resource: repo://src/components/dofus-import/CharacterPick.tsx
  - id: openwiki-source-45cd1e39f03d3657e4b16552
    resource: repo://src/components/dofus-import/Importer.tsx
  - id: openwiki-source-3bcc1c4d811e0e9f35d57f38
    resource: repo://src/components/dofus-import/MemberImporter.tsx
  - id: openwiki-source-4df402e929a999370ce43a97
    resource: repo://src/components/dofus-import/SidePanel.tsx
  - id: openwiki-source-8d8ebab25f2ea3d00bee6406
    resource: repo://src/components/dofus-import/use-dropped-images.ts
  - id: openwiki-source-2d32da6cd6fc0bb43bf5bed1
    resource: repo://src/components/dofus-import/ZoneDialog.tsx
  - id: openwiki-source-42afc35631de6c3ff1d4fb65
    resource: repo://src/components/members/personaje/ImportOffer.tsx
  - id: openwiki-source-786b483e165fa4b8e24e0b64
    resource: repo://src/lib/dofus-import/catalog.ts
  - id: openwiki-source-955bfeff0d77b3e6632307d9
    resource: repo://src/lib/dofus-import/client/captures.ts
  - id: openwiki-source-d684b00a04a0f43fca5d708c
    resource: repo://src/lib/dofus-import/client/engine.ts
  - id: openwiki-source-008159514bf274afe57bd52a
    resource: repo://src/lib/dofus-import/client/prepare.worker.ts
  - id: openwiki-source-6be9693856b2f5e4c589388e
    resource: repo://src/lib/dofus-import/client/reader-files.ts
  - id: openwiki-source-fbab4b11926e34cef96bf87f
    resource: repo://src/lib/dofus-import/client/save.ts
  - id: openwiki-source-6f9f2217594e6ca65c0a403a
    resource: repo://src/lib/dofus-import/combine.ts
  - id: openwiki-source-f9e61a5c21666a47c0707eef
    resource: repo://src/lib/dofus-import/names.ts
  - id: openwiki-source-2a45cdb2dee6b5ec505d86b6
    resource: repo://src/lib/dofus-import/prepare.ts
  - id: openwiki-source-13d4047277717cd1e04f9260
    resource: repo://src/lib/dofus-import/queries.ts
  - id: openwiki-source-44457c6d810ccf27eec1d45d
    resource: repo://src/lib/dofus-import/read.ts
  - id: openwiki-source-6bdd611d52be476d90bd5ec5
    resource: repo://src/lib/members/client/character.ts
  - id: openwiki-source-d135822e403979be6e0b4d35
    resource: repo://src/lib/site/reader-headers.ts
  - id: openwiki-source-bb6d99e9e251e674537efae2
    resource: repo://tests/e2e/cuentas-importar.spec.ts
  - id: openwiki-source-4f51fe80c7188f8c0c533071
    resource: repo://tests/integration/dofus-import-queries.test.ts
  - id: openwiki-source-493a5f21fce1a58d8b59e847
    resource: repo://tests/unit/dofus-import-assets.test.ts
  - id: openwiki-source-9b47cdfb8439292d9677d004
    resource: repo://tests/unit/dofus-import-captures.test.ts
  - id: openwiki-source-95cf725efa2b45df1f43ac23
    resource: repo://tests/unit/dofus-import-characters.test.ts
  - id: openwiki-source-febeb17e0119380788f50690
    resource: repo://tests/unit/dofus-import-read.test.ts
  - id: openwiki-source-b792a7ea9c2ff0113d5352e5
    resource: repo://tests/unit/dofus-import-save.test.ts
  - id: openwiki-source-9d3b9bf5c57ac74f528687f4
    resource: repo://tests/unit/dofus-import-view.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Import from Dofus screenshots

«Importar desde Dofus» lets a Premium member mark the quests already finished in the game without ticking them one by one: the member drops or pastes screenshots of the game's Quests window («Terminadas» tab) or Achievements window, the browser reads them, and the quests the member confirms are saved on a character. The images never leave the browser: the text reader runs locally, and only the resulting quest marks reach the server, as the same entries «Marcar como hecha» writes (see [Checklist progress](../checklists/progress.md)), inside one import the member can undo for 30 days (see [Progress sync](progress-sync.md)). It does not touch the game client; it only reads images the player chose to capture.

## The page

`/cuenta/importar` (`src/app/(frontend)/cuenta/importar/page.tsx`) is dynamic and needs a member (`requireMember`, which sends a visitor to sign in and back with the same `personaje` and `next`). A member without a character is first sent to the welcome page to create one (`welcomeHref`), and comes back afterwards. Two query parameters shape it: `personaje`, the character to import into (set when arriving from the welcome offer), and `next`, where to go when done (validated with `safeNextPath`); the back link reads «Más tarde» with a `next` and goes to `/cuenta/personaje` without one.

Only Premium gets the tool. For Premium the server reads the reading catalog (`readReadingData`) and renders `MemberImporter`, which loads the `Importer` island with `lazy()` in its own chunk, like the planner, with the member's writable characters. Without Premium neither the catalog nor the island travel: the page shows the same scene with the map dormant (`WorldMap` in its `start` phase, the chosen or first character standing on it), a `PremiumLock` slot («Importar tu progreso desde Dofus es de Premium.») beside it and `HowTo`, the instructions for taking the screenshots, drawn with the game's windows rather than a player's capture. The E2E test checks that a free member downloads neither.

### The island and its night map

`Importer` (`src/components/dofus-import/Importer.tsx`) is one scene: a side panel next to the night world map, then what goes below it. Its phase follows from the captures: `start` with none, `reading` while any is pending, `review` once all are read, `done` after a save.

- **Side panel** (`SidePanel.tsx`). `StartPanel` says what the tool does, to whom it imports (`CharacterPick`) and offers the button that opens the file picker. While reading and reviewing, `CountPanel` counts what was found for the target character, with a change button when there are two or more. After the save, `DonePanel` takes over (see Saving).
- **Map.** `WorldMap` (`world/`) lights up a zone (a quest group's outline in `zones.ts`) as its quests are read, under a night veil drawn on a canvas (`fog.ts`; without 2D canvas the map shows without it). While reading, the camera goes to the zone of the last capture that lit something (`zoneOfRead`); pressing a zone opens `ZoneDialog` with its quests, each a `QuestCheck` (box, reason and level) the member can untick. The map itself is described in [World map and routes](../frontend/world-map-and-routes.md).
- **Adding screenshots.** The hidden file input takes PNG, JPEG and WebP, and choosing the same image again warns again. `useDroppedImages` takes images pasted with Ctrl V or dropped anywhere on the page and tells the map when something is being dragged over it. A toast reports repeated captures or files that are not images. Adding after a save starts a new import.
- **Below the map.** `CaptureList` shows the captures in a row, each with what was read from it, and lets the member remove one, retry it, accept a question or start over. `ImportResult` (from `resultView`, `result-view.ts`) lists what to review, what is still missing and every quest by zone; a group opens the same dialog.
- **Bar.** A fixed bar reads «Se guardará en [personaje]» (or the error) with the save button, disabled while reading, while saving or with nothing to mark.


Two entry points lead here (see [Characters](characters.md)):

- the Personaje tab's `ImportsSection` shows, once a character exists, an «Importar desde Dofus» card with a link for Premium or a lock for a free member;
- right after a Premium member creates the first character, `afterFirstCharacter` (`src/lib/members/client/character.ts`) sends them to `/cuenta/bienvenida?importar=<id>&next=…`, where `ImportOffer` asks «¿Ya tienes misiones hechas?» over the new character standing in its welcome room (`WelcomeRoom`, in the member's theme), with «Importar desde Dofus» (`importHref(id, next)`) and «Más tarde». The welcome page shows the offer only for that new character and only with Premium; otherwise it goes straight to `next`.

## The reading catalog

`buildReadingData` (`src/lib/dofus-import/queries.ts`) sends the browser what it needs to recognise names, as compact tuples because there are thousands: every quest (`dofusId`, name, `categoryId`, minimum level, and the DofusDB ids of its prerequisite quests) and every achievement under the game's «Misiones» achievement category (id 8): its id, name, category, the quests it requires with no alternative (a row with several quests is an either-or, so it is skipped because it is not known which one was done), and the achievements it requires (the inverse of each achievement's `countsFor`). It reads as a visitor and uses the game's names, not Torre's corrections, and includes what Torre hid, because the screenshots show the game's text. `readReadingData` caches it with `cachedList` under the guide and achievement page tags, so a change shows within a day at most.

`openCatalog` (`src/lib/dofus-import/catalog.ts`) turns the tuples into maps by id and name indexes, adds the game's quest group names from `QUEST_CATEGORIES` (`quest-categories.ts`, written in code because the database keeps only the category id) and counts how many quests each group has. Names are compared by `src/lib/dofus-import/names.ts`: `normalize` drops accents, case and punctuation, `similarity` is a Levenshtein ratio, and `closest` returns the most similar name only when it reaches a minimum (0.75 by default), the text has at least four characters and it beats the runner-up by more than 0.05, so two near-equal names choose nothing. Quests that share a name stay together in one index entry.

## Reading a screenshot

The island creates a `captureStore` (`src/lib/dofus-import/client/captures.ts`), a queue outside React that the island reads with `useSyncExternalStore`. Images arrive from the file picker, a drop anywhere on the page or Ctrl V (`useDroppedImages`); non-images are ignored, and a file already added (same name, size and modification time, since pasted images are always «image.png») is counted as repeated. The first capture loads the reader with `import()` of `client/engine.ts`; a reader that fails to load marks the waiting captures failed and is requested again on the next try. Each capture can be retried or removed, and leaving the page closes the readers and frees the thumbnails.

`createReader` (`client/engine.ts`) runs Tesseract (`tesseract.js` 7.0.0) with the Spanish LSTM model. Its files are served from `public/lector/7.0.0` (`READER_PATH`, `READER_FILES`): the worker, the SIMD core and `spa.traineddata.gz`. Because the folder name carries the version, `next.config.ts` serves it with `Cache-Control: public, max-age=31536000, immutable` (`readerHeaders` in `src/lib/site/reader-headers.ts`). The worker is loaded from its full URL, not from a blob URL, because the site's Content Security Policy forbids blob workers (see [Security headers and CSP](../operations/security-headers-and-csp.md)), and nothing is cached in IndexedDB, since the browser's HTTP cache already holds the model. It reads with sparse-text page segmentation, and uses two readers at once only when the device reports six or more cores (each takes a core and about 100 MB).

For each capture the image is decoded without colour-space conversion (the colours decide things, see below) and prepared in a module worker (`prepare.worker.ts`) so the page does not stall. `prepare` (`src/lib/dofus-import/prepare.ts`) enlarges it with a Mitchell–Netravali filter, by hand rather than with the canvas because each browser scaled differently and Firefox lost rows, to at most 3.5×, 4000 px wide and 16 million pixels (Safari on iPhone will not paint a larger canvas); converts it to grey; subtracts the mean grey of the surrounding 56 px blocks, interpolated between the four nearest; and inverts it with a contrast of 2.4. Subtracting the background is what makes the selected row and the text on the green achievement cards legible.

`readLines` (`src/lib/dofus-import/read.ts`) is pure code over Tesseract's lines and a pixel reader, so the tests run it as is:

- **Which window.** «Niv.» level words at the end of lines, a «Terminadas» tab, or several closed «Group (n)» lines mean the Quests window; «Personaje», «Recompensas» or «Logros» mean the Achievements window; anything else is `unknown` («No la reconocemos»).
- **Quests.** The open tab is the one painted gold: the «Terminadas» and «En proceso» words are compared by `goldness` (red minus blue in their brightest pixels). A gold «En proceso» makes the capture `in-progress` and it reads nothing; when neither tab can be told apart the capture is `no-tab`, and the member must confirm it shows finished quests before it counts. The total after «Terminadas» and each group header («Astrub (33)») are read. Each row is the text between the group column and its «Niv.» word; the quest tracker to the left of the list is outside that span and is ignored. `questRow` takes the best name over the whole row, each piece and adjacent pairs (also trimming a stray one- or two-letter icon at either end), narrows same-named quests by the row's group and level, and marks it sure when the score is at least 0.9, or 0.8 with the right level. A long name cut before its second line still matches when only one quest starts that way, with score 0.8. A row that is not sure keeps a cropped image of itself so the member can read it.
- **Achievements.** With «Personaje» visible, a gold «Cuenta» tab means the account-wide view, which is refused (`account`); without the scope tabs the capture is `no-scope` and needs confirming. An achievement name (at least 0.85 similar) counts as done only when the background just right of the name is the green of a completed card (`onGreen`). In the left menu, a category under «MISIONES» at 100 % is complete, which counts every achievement in it.

## Combining the captures

`combine` (`src/lib/dofus-import/combine.ts`) merges every capture that counts and gives each quest a reason:

- `read`: a sure row, or a doubtful one the member ticked;
- `group`: the game's count for a group equals the number of quests the catalog has in it, so every quest of the group is done;
- `achievement`: a completed achievement requires it; achievements a completed one requires count too, transitively;
- `before`: a prerequisite of a quest already marked.

The member's manual choices win over everything: an unticked quest is kept apart (`unticked`) and never marked. Doubtful rows that another reason already marks are dropped from the list to review, and rows without a recognised quest are listed as unnamed. `resultView` (`src/components/dofus-import/result-view.ts`) turns this into what `ImportResult` shows: the count and reasons, the groups from largest to smallest with their quests by level, and the groups where quests are still missing compared with the game's count, plus how many are missing in groups no capture showed.

## Saving

The target is a character among the member's writable ones (read-only characters are left out by the page): the one picked or passed in `personaje`, else the browser's active character, else the default, else the first. `CharacterPick` names it when there is only one; otherwise it shows the chosen one with the recently used ones, as many as fit in a group (`choicesFor`, `character-choices.ts`), and a search for the rest. `saveQuests` (`src/lib/dofus-import/client/save.ts`) first pulls that character's entries, keeps the quests already done as they are (with their date and the checklist that marked them) and builds one `{ o: 'done' }` entry per new quest at the server's time. Nothing to write means no import is created. Otherwise it opens an import (`startImport`) and uploads the entries (`uploadImport`) from `src/lib/progress-sync/imports.ts`. When the upload fails part way it returns an `unfinished` record, and a retry on the same character continues in that import; a quest uploaded by the failed attempt and unticked before the retry goes back to how it was before, if nobody touched it since. Errors are told apart: session expired, read-only character, character full, or a generic failure.

After a save that changed something, `pullIfBound` pulls the character again when it is the one this browser is bound to, so open checklists show the marks. `DonePanel` then says how many quests were marked and how many were already done, reminds that the import can be undone from Personajes, and offers to import more or to continue to `next` (or to Personajes).

## Tests

- `tests/unit/dofus-import-read.test.ts`: names matched despite a wrong letter and never invented; finished quests read with their level and the total; «En proceso» refused; the question when the tab is not visible; two quests with the same name told apart by group; the tracker ignored; a half name left to review or unnamed, never sure; only green achievements counted; the account view refused; a «MISIONES» category at 100 % complete while another with the same name is not.
- `tests/unit/dofus-import-captures.test.ts`: the queue reads in order, one per reader and two with two readers; no repeated capture or non-image; one failure does not stop the others; a reader that fails to load fails the waiting captures and is requested again; removing frees the image; closing frees the reader; which captures count.
- `tests/unit/dofus-import-view.test.ts`: what each capture says and asks; the result's groups, reasons, unticked quests and missing counts.
- `tests/unit/dofus-import-map.test.ts`: the zones are game quest groups, one zone each, inside the map, with names that fit; `zoneStates` counting what was marked of what the game calls finished and never complete without the game's count; the dark, half and lit light; the zone of a capture by most of its quests (by the achieved ones' quests for achievements); the marks placed without overlap; the camera never showing beyond the map.
- `tests/unit/dofus-import-characters.test.ts`: `choicesFor` showing everyone when they fit in a group, the active, the default and the recent ones out of 99, a searched and chosen one always shown without moving the others, and the search by name, class and server with its count.
- `tests/unit/dofus-import-save.test.ts`: the missing quests uploaded in one import at the server's time; no empty import; a retry continuing the unfinished import and restoring what was unticked; the import kept open when the session expires; the error statuses.
- `tests/unit/dofus-import-assets.test.ts`: the reader files are the installed package's, in the version folder only, with the Spanish «best» integer model, cached for good.
- `tests/integration/dofus-import-queries.test.ts`: the catalog's quests with the game's name, group, level and prerequisites, and the quest achievements with their non-alternative quests and required achievements.
- `tests/e2e/cuentas-importar.spec.ts`: with Premium, the quests of a screenshot end up done on the chosen character and no other; the offer after the first character, «Más tarde» and the entry left in Personajes; without Premium the lock, and neither catalog nor reader downloaded; without a character, creating one first; without a session, signing in and coming back with the character and destination.

## Related pages

- [Characters](characters.md)
- [Progress sync](progress-sync.md)
- [Checklist progress](../checklists/progress.md)
- [Member screens](member-screens.md)
- [Premium and billing](premium-and-billing.md)
