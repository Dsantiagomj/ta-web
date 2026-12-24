---
type: concept
title: Mi equipo (team progress)
description: The Premium «Mi equipo» layer that shows which quests each of the member's other characters has done on quest guides, achievement pages and Dofus guides, read through GET /api/equipo and written per character through POST /api/progress, with optimistic marks and undo.
tags: [members, premium, characters, progress, quests]
sources:
  - id: openwiki-source-6bcd263b3df9312ee8604351
    resource: repo://src/app/(frontend)/api/equipo/route.ts
  - id: openwiki-source-6f7e5e7067b453933249db2e
    resource: repo://src/components/game/team-island.ts
  - id: openwiki-source-20bef073aa7ffbe6f0561c0d
    resource: repo://src/components/game/team-strings.ts
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-68324a3fa51bb5d9e9de3695
    resource: repo://src/lib/checklists/progress/quest-mark.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-51a09ea9007a6d03cb748107
    resource: repo://src/lib/members/team-http.ts
  - id: openwiki-source-158de20c943e2faf7afa2001
    resource: repo://src/lib/members/team-progress.ts
generated: { by: "claude-code", at: "2026-12-24T11:00:20.272Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-24T11:00:20.272Z
---

# Mi equipo (team progress)

«Mi equipo» (PREM-9) adds the member's other characters to pages that already list quests: a Premium member with two or more characters sees, and can change, which quests each of them has done without switching the active character. The active character keeps its own controls and browser progress (see [Checklist progress](../checklists/progress.md)); this layer only reads it. Other characters come from the server.

## GET /api/equipo

`src/app/(frontend)/api/equipo/route.ts` wires `handleTeamGet` (`src/lib/members/team-http.ts`), which runs through `memberRoute` (`src/lib/members/route.ts`) with the shared limit and `premium: true`. Responses are `private, no-store`, and the checks follow the GET of `/api/progress` (see [Account progress sync](progress-sync.md#apiprogress)):

| Check | Failure |
| --- | --- |
| Accounts on | 404 |
| Signed in | 401 |
| Rate limit `SHARED_LIMIT`, the `progress:<member>` counter of 120 requests per minute shared with `/api/progress` | 429 with `Retry-After` |
| Current Premium | 403 `premium_required` |
| `?q=<id>,<id>…`: 1 to 200 distinct quest ids, each following the progress key rule for quests | 400 `bad_request` |

It returns `{ profiles }`: every character of the member, the default first and then by creation date (the order of `/api/me`), each with the requested quests it has done. `readTeamProgress` reads all characters' rows in one query, and a quest counts as done under the same rule as `isQuestDone` in the browser: a `quest` row that is not a deletion tombstone and whose value is `{ o: 'done' }`. A query longer than 200 ids of 20 digits is refused before it is split. Unexpected failures go through `memberRoute`'s `replyToFailure`, so a member deleted mid-request gets 401 (see [Member accounts and sign-in](accounts-and-auth.md)).

There is no write endpoint. Marks for another character go through the existing `POST /api/progress` with that character's `profile`, which already checks ownership and `canWriteProfile` (see [Characters](characters.md)).

## The team island

`src/components/game/team-island.ts` is plain DOM, no React, because the guide pages' JavaScript budget is tight. `useAccountStart` (`src/components/site/use-account-start.ts`, run by `AccountButton`) imports it only for a Premium session with more than one character, and only once the page has something the island reads (`whenFound` on `.qd[data-qdone], li.lq__item[data-q]`, so a client navigation that brings one starts it), so other visitors download nothing. With fewer than two characters it still draws nothing.

It reads what the ISR pages already render. A row's `data-q` and the guide's `data-qdone` hold a quest mark (`src/lib/checklists/progress/quest-mark.ts`): one quest, alternatives written `12 34` (any of them counts, such as a class quest), or quests the game asks for together written `12+34` (done only with all of them, such as a guide covering four quests). The island reads them with `parseQuestMark` and `isMarkDone`, the same rules as the active character's controls:


- **Quest guide**: under «Hecha» (`.qd[data-qdone]`), which since 2026-12-17 lives in the guide's end card rather than the header, a row «Tus otros personajes» with one toggle per character; the quest's name for its labels comes from the page's `.qhead__title`.
- **Achievement pages and Dofus guides**: above each quest list (`.lq__list`), one chip per character with how many of the listed quests it has done, and a filter «Todas» / «Falta alguien» / «Todos la hicieron» with empty messages. At the end of each row (`li.lq__item[data-q]`, which may hold several quests), the other characters' faces with «2 de 3» or «Todos la hicieron» open a menu (a bottom sheet on narrow screens) to mark per character or «Marcar para todos» / «Desmarcar a todos».

`startTeam` runs once per tab and needs `localStorage` (`localStore`). It loads the page's quest ids from `/api/equipo` in chunks of 200 through `apiFetch` and draws once the answer covers the page; a failed load removes everything it drew. A `MutationObserver` re-syncs when the page's lists change, and it reloads when the page or the active character changes. The active character's marks come from a `followProgress` view, which repaints whenever the browser progress changes (another island, the sync, another tab or a page restored from the back cache); `onCharacterChange` (a character switch) closes any menu, rereads the characters and their progress and loads again.

Changes are optimistic. `change` updates the page at once, sends one `POST /api/progress { profile, entries }` per character through the progress sync's `pushEntries` with `keepalive`, so leaving the page right after a click does not cut the write, with entries built with `markQuest` like the progress sync sends them (unmarking first creates the mark so the tombstone carries the time), and reverts the characters whose request failed. A failure shows «Sin Premium no puedes marcar con …» when the write comes back read-only (Premium ended during the visit) or a retry message otherwise. Success shows the site's toast (`showToast`, at least eight seconds when it carries an action) with «Deshacer», which sends the reverse change. Which quests change for each character comes from `markChange`, as for the active character: an undone row of alternatives is marked with its first quest, an undone row of joint quests with the ones still missing, and a done row is unmarked with every quest of it that is done. A request counter discards a load that started before a local change, so an old answer never undoes the change on screen.

## Tests

- Unit: `member-team-query`, `team-island`, `account-button-equipo`.
- Integration, against Postgres: `member-team`.
- E2E: `cuentas-equipo`.
