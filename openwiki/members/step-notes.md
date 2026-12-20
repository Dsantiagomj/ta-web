---
type: concept
title: Step notes
description: Premium personal notes on quest guide steps and on the whole guide, one per character, guide and step, stored in member_step_note, served by GET and PUT /api/notas with their checks and limits, and drawn on the ISR guide page by a notes island the account button mounts.
tags: [members, premium, quest-guides, notes, characters]
sources:
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-a453d1ac9cd6a525093060ee
    resource: repo://src/app/(frontend)/api/notas/route.ts
  - id: openwiki-source-d154f97896d89967150c26ff
    resource: repo://src/components/game/notes/logic.ts
  - id: openwiki-source-e763ef9a8259d1673ce99c13
    resource: repo://src/components/game/notes/NotesIsland.tsx
  - id: openwiki-source-95c5e1244548428e67baed95
    resource: repo://src/components/game/notes/strings.ts
  - id: openwiki-source-a19416c9f54c24ae8460b19b
    resource: repo://src/components/game/QuestDone.tsx
  - id: openwiki-source-2af618ad6444b669e5dc63fd
    resource: repo://src/components/game/QuestSteps.tsx
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-56ac242ff1755ba25d783405
    resource: repo://src/lib/members/account-data.ts
  - id: openwiki-source-af84dd2a298d52e3b6418571
    resource: repo://src/lib/members/notes-http.ts
  - id: openwiki-source-25d6e28cd1e82749535f8fd0
    resource: repo://src/lib/members/notes.ts
  - id: openwiki-source-107a234aaa38af9fdd28bc40
    resource: repo://src/lib/members/progress.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-7a629d415885d6e238c5d04c
    resource: repo://src/migrations/20261217_191152_member_step_note.ts
generated: { by: "claude-code", at: "2026-12-20T11:00:22.970Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-20T11:00:22.970Z
---

# Step notes

A Premium member can write a private note on any step of a quest guide, and one note on the guide as a whole (PREM-12). Notes belong to a character (see [Characters](characters.md)), so each character keeps its own. Only the author sees them. Reading stays open after Premium ends; writing needs current Premium on every character, including the first one.

## Storage

`member_step_note` (migration `20261217_191152_member_step_note`) has one row per `(profile_id, guide_id, step)`, which is also its primary key, with `text` and `updated_at`. Rows cascade with their character. `guide_id` is the Payload quest guide id. `step` is the id of the step's block in Payload (`baseIDField`, 24 lowercase hex characters) or the reserved key `guia` for the guide note; a step position such as `paso-3` is never a key, so notes survive steps being reordered. The data export includes every note of the member's characters (see [Member screens](member-screens.md)).

`src/lib/members/notes.ts` holds the rules:

- A note is plain text of at most 500 Unicode code points (`NOTE_MAX`), trimmed. Control characters other than the line break, line and paragraph separators, and bidirectional controls are rejected, like character names. The empty string means «delete the note».
- A character holds at most 5,000 notes (`MAX_NOTES_PER_PROFILE`). `writeNote` runs in one transaction that locks the character row, so two writes cannot pass the cap together. Deleting is always allowed, and so is changing an existing note; only a new note on a full character is refused, so a full character is never frozen.

## /api/notas

`src/app/(frontend)/api/notas/route.ts` wires the handlers in `src/lib/members/notes-http.ts`. Every response is `private, no-store`. The checks follow the order of `/api/progress` (see [Account progress sync](progress-sync.md#apiprogress)), cheapest first:

| Check | Failure |
| --- | --- |
| Accounts on | 404 |
| PUT `Origin` equals the site origin | 403 |
| Signed in | 401 |
| Rate limit, shared with `/api/progress` (the same `progress:<member>` counter, 120 requests per minute) | 429 with `Retry-After` |
| PUT content type is JSON / body at most 8 KiB | 415 / 413 `too_large` |
| Body: only `guide`, `step`, `text` and `profile`; a valid guide id, step key, text and optional profile UUID | 400 (`invalid_json`, `invalid_body`, `invalid_guide`, `invalid_step`, `invalid_text`, `invalid_profile`) |
| The character belongs to the member (the default one without `profile`) | 404 |
| PUT: current Premium | 403 `premium_required` |
| PUT: the guide exists and is published in Payload (`guidePublishedInPayload`, shared with comments) | 404 `unknown_guide` |
| PUT: a new note fits under the character cap | 413 `notes_full` with `limit` |

- **GET** `?guide=<id>&profile=<uuid>` returns `{ profile, guide, notes, canWrite }`: the character's notes for that guide by step key, and whether the viewer has Premium now.
- **PUT** `{ guide, step, text, profile? }` saves, changes or (with empty text) deletes the note and answers `{ step, text }` with the trimmed text.

## The notes island

The guide page is ISR and never knows who reads it (see [Quest guide page](../frontend/guide-page.md)). It only marks each step's `<li>` with `data-step` (its block id) and leaves a hidden `[data-notes]` slot carrying the guide id under the header. `AccountButton`, which exists only with a session, imports `NotesIsland` in its own chunk when that slot exists, and renders it once progress sync has started, with the active character from the account menu. Visitors never download the module.

`NotesIsland` (`src/components/game/notes`), redesigned on 2026-12-17 with the end card «Hecha»:

- Appends one note slot to the end of every step whose key is a block id, and removes them on unmount. With Premium an empty step shows only a quiet pencil button next to its text («Añadir nota» as its name and tooltip), not a pill.
- Fetches `GET /api/notas` for the active character, and again when the character changes; an answer that belongs to the previous character is ignored. Without network or with an expired session the guide stays as everyone sees it.
- Places the guide-wide note by what it holds: an existing note opens the slot under the header, and without one the «Dejar una nota para la próxima vez» button goes into the guide's end card (`[data-notes-add]` in `QuestEnd`, see [Quest guide page](../frontend/guide-page.md)), or under the header when the page has no end card. Both slots arrive hidden and open only with something inside.
- Shows nothing at all to a free member without notes: the only Premium message is the end card's lock line. With notes but no Premium (lapsed), notes are shown read-only with a lock icon whose tooltip says «Sin Premium puedes leer tus notas, pero no cambiarlas.».
- Edits in place: the pencil or «Editar» opens a textarea with a counter in code points (an emoji counts as one, as on the server) and the hint «Solo la ves tú. Texto sin formato.», Escape cancels, and saving sends `PUT`. A 413 shows «Este personaje ya tiene demasiadas notas…», any other failure a retry message.

`logic.ts` copies the server's rules (500 characters, the `guia` key, the block id pattern) because the island imports nothing from `src/lib/members`.

## Tests

- Unit: `member-notes`, `member-notes-island`.
- Integration, against Postgres: `member-notes`.
