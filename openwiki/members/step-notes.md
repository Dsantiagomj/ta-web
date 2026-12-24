---
type: concept
title: Step notes
description: Premium personal notes on quest guide steps and on the whole guide, one per account, guide and step, stored in member_note (copied from the per-character member_step_note), served by GET and PUT /api/notas with their checks and limits, and drawn on the ISR guide page by a notes island the account button mounts.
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
  - id: openwiki-source-89adbedeb13374903e7f2cfe
    resource: repo://src/components/site/use-page-slots.tsx
  - id: openwiki-source-56ac242ff1755ba25d783405
    resource: repo://src/lib/members/account-data.ts
  - id: openwiki-source-af84dd2a298d52e3b6418571
    resource: repo://src/lib/members/notes-http.ts
  - id: openwiki-source-25d6e28cd1e82749535f8fd0
    resource: repo://src/lib/members/notes.ts
  - id: openwiki-source-4c21fbe3bb43b51edceac15e
    resource: repo://src/lib/members/rate-limit.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-499dae74d8cdf0e5b45f6787
    resource: repo://src/migrations/20261223_024321_member_note.ts
  - id: openwiki-source-26c175ac7473dcdb856e8678
    resource: repo://tests/integration/member-note-migration.test.ts
generated: { by: "claude-code", at: "2026-12-24T11:00:20.272Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-24T11:00:20.272Z
---

# Step notes

A Premium member can write a private note on any step of a quest guide, and one note on the guide as a whole (PREM-12). Notes belong to the account, not to a character: the same notes show whichever character is active (see [Characters](characters.md)). Only the author sees them. Reading stays open after Premium ends; writing needs current Premium.

## Storage

`member_note` (migration `20261223_024321_member_note`) has one row per `(member_id, guide_id, step)`, which is also its primary key, with `text` and `updated_at`. Rows cascade with the member, so deleting a character keeps the account's notes and deleting the account removes them. `guide_id` is the Payload quest guide id, without a foreign key because that table is Payload's. `step` is the id of the step's block in Payload (`baseIDField`, 24 lowercase hex characters) or the reserved key `guia` for the guide note; a step position such as `paso-3` is never a key, so notes survive steps being reordered. The data export includes every note of the account (see [Member screens](member-screens.md)).

Notes used to belong to a character in `member_step_note`. The migration creates `member_note` and copies those notes into it (`NOTES_TO_ACCOUNT`): notes of several characters on the same member, guide and step are joined into one, newest first and without repeating equal texts, so a joined note can be longer than 500 characters. It only adds rows and never overwrites a note the account already has; running it twice does not duplicate, but running it after the site writes `member_note` would bring back deleted notes. `member_step_note` stays in the schema, read and written by nothing, for one more release because the previous version still uses it during a deploy or a rollback; the next release drops it.

`src/lib/members/notes.ts` holds the rules:

- A note is plain text of at most 500 Unicode code points (`NOTE_MAX`), trimmed. Control characters other than the line break, line and paragraph separators, and bidirectional controls are rejected, like character names. The empty string means «delete the note».
- An account holds at most 5,000 notes (`MAX_NOTES_PER_ACCOUNT`). `writeNote` runs in one transaction that locks the member row, so two new notes cannot pass the cap together. Deleting is always allowed, and so is changing an existing note; only a new note on a full account is refused, so a full account is never frozen.

## /api/notas

`src/app/(frontend)/api/notas/route.ts` wires the handlers in `src/lib/members/notes-http.ts`, which run through `memberRoute` (`src/lib/members/route.ts`), the gate every member route shares. Every response is `private, no-store`. The checks follow the order of `/api/progress` (see [Account progress sync](progress-sync.md#apiprogress)), cheapest first:

| Check | Failure |
| --- | --- |
| Accounts on | 404 |
| PUT `Origin` equals the site origin | 403 |
| GET: a valid `guide` query parameter | 400 `invalid_guide` |
| Signed in | 401 |
| Rate limit `SHARED_LIMIT`, the `progress:<member>` counter of 120 requests per minute that `/api/progress`, characters, groups and the team also spend | 429 with `Retry-After` |
| PUT content type is JSON / body at most 8 KiB | 415 / 413 `too_large` |
| PUT body: only `guide`, `step` and `text`; a valid guide id, step key and text | 400 (`invalid_json`, `invalid_body`, `invalid_guide`, `invalid_step`, `invalid_text`) |
| PUT: current Premium | 403 `premium_required` |
| PUT: the guide exists and is published in Payload (`guidePublishedInPayload`, shared with comments) | 404 `unknown_guide` |
| PUT: a new note fits under the account cap | 413 `notes_full` with `limit` |

- **GET** `?guide=<id>` returns `{ guide, notes, canWrite }`: the account's notes for that guide by step key, and whether the viewer has Premium now.
- **PUT** `{ guide, step, text }` saves, changes or (with empty text) deletes the note and answers `{ step, text }` with the trimmed text. A page opened before notes moved to the account still sends `profile` and gets 400 like any unknown key: saving from it would silently overwrite what the account note holds from another character, so the island keeps the text and the reader reloads.

Unexpected failures go through `memberRoute`'s `replyToFailure`, so a member deleted mid-request gets 401 (see [Member accounts and sign-in](accounts-and-auth.md)).

## The notes island

The guide page is ISR and never knows who reads it (see [Quest guide page](../frontend/guide-page.md)). It only marks each step's `<li>` with `data-step` (its block id) and leaves a hidden `[data-notes]` slot carrying the guide id under the header. `usePageSlots` (`src/components/site/use-page-slots.tsx`), run by `AccountButton`, which exists only with a session, looks for that slot on every navigation, imports `NotesIsland` in its own chunk when it exists, and renders it keyed by the path. Visitors never download the module.

`NotesIsland` (`src/components/game/notes`), redesigned on 2026-12-17 with the end card «Hecha»:

- Appends one note slot to the end of every step whose key is a block id, and removes them on unmount. With Premium an empty step shows only a quiet pencil button next to its text («Añadir nota» as its name and tooltip), not a pill.
- Fetches `GET /api/notas` for the guide once through `apiFetch` (`src/lib/site/api-fetch.ts`); switching characters changes nothing, because the notes are the account's. Without network or with an expired session the guide stays as everyone sees it.
- Places the guide-wide note by what it holds: an existing note opens the slot under the header, and without one the «Dejar una nota para la próxima vez» button goes into the guide's end card (`[data-notes-add]` in `QuestEnd`, see [Quest guide page](../frontend/guide-page.md)), or under the header when the page has no end card. Both slots arrive hidden and open only with something inside.
- Shows nothing at all to a free member without notes: the only Premium message is the end card's lock line. With notes but no Premium (lapsed), notes are shown read-only with a lock icon whose tooltip says «Sin Premium puedes leer tus notas, pero no cambiarlas.».
- Edits in place: the pencil or «Editar» opens a textarea with a counter in code points (an emoji counts as one, as on the server) and the hint «Solo la ves tú. Texto sin formato.», Escape cancels, and saving sends `PUT` with `keepalive`, so reloading or closing the page right after «Guardar» does not cut the request. A 413 shows «Ya tienes demasiadas notas…», any other failure a retry message.

`logic.ts` copies the server's rules (500 characters, the `guia` key, the block id pattern) because the island imports nothing from `src/lib/members`.

## Tests

- Unit: `member-notes`, `member-notes-island`.
- Integration, against Postgres: `member-notes`, and `member-note-migration` (one character's notes as they are, clashes joined newest first, equal texts once, joined notes over 500 characters kept whole, lapsed members included, idempotent, never overwriting an account note, and deleting a character keeping the account's notes).
