---
type: concept
title: Mi equipo (team progress)
description: The Premium «Mi equipo» layer that shows which quests each of the member's characters has done on quest guides, achievement pages and Dofus guides, read through GET /api/equipo and written per character through POST /api/progress with optimistic marks and undo, plus the team map's GET /api/equipo/checklists.
tags: [members, premium, characters, progress, quests]
sources:
  - id: openwiki-source-b33e23614907a2d18f7dca3c
    resource: repo://src/app/(frontend)/api/equipo/checklists/route.ts
  - id: openwiki-source-6bcd263b3df9312ee8604351
    resource: repo://src/app/(frontend)/api/equipo/route.ts
  - id: openwiki-source-1431f528d631ac4c6c6d1b80
    resource: repo://src/components/dofus/path-progress.ts
  - id: openwiki-source-e6b031a451b6bb1faea87335
    resource: repo://src/components/game/guide-who.ts
  - id: openwiki-source-bf401de7ea76312e9b1cf8e6
    resource: repo://src/components/game/quest-team.ts
  - id: openwiki-source-6f7e5e7067b453933249db2e
    resource: repo://src/components/game/team-island.ts
  - id: openwiki-source-203cd1e176a31a7074d7b3f3
    resource: repo://src/components/game/team-load.ts
  - id: openwiki-source-37e6fb01afaf8e702d827ac8
    resource: repo://src/components/game/team-party.ts
  - id: openwiki-source-0a767b960002622057d3948f
    resource: repo://src/components/game/team-progress.ts
  - id: openwiki-source-20bef073aa7ffbe6f0561c0d
    resource: repo://src/components/game/team-strings.ts
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-68324a3fa51bb5d9e9de3695
    resource: repo://src/lib/checklists/progress/quest-mark.ts
  - id: openwiki-source-be1d8db98f5f960f7c955467
    resource: repo://src/lib/checklists/progress/team-pick.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-b5f07dd08588a5360e7a2b6c
    resource: repo://src/lib/members/team-checklists.ts
  - id: openwiki-source-51a09ea9007a6d03cb748107
    resource: repo://src/lib/members/team-http.ts
  - id: openwiki-source-158de20c943e2faf7afa2001
    resource: repo://src/lib/members/team-progress.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Mi equipo (team progress)

«Mi equipo» (PREM-9) adds the member's other characters to pages that already list quests: a Premium member with two or more characters sees, and can change, which quests each of them has done without switching the active character. The active character keeps its own browser progress (see [Checklist progress](../checklists/progress.md)); the other characters come from the server. On a multi-account server the member can also play with every character they have there at once (see [Characters](characters.md#multi-account-servers-and-teams)).

## GET /api/equipo

`src/app/(frontend)/api/equipo/route.ts` wires `handleTeamGet` (`src/lib/members/team-http.ts`), which runs through `memberRoute` (`src/lib/members/route.ts`) with the shared limit and `premium: true`. Responses are `private, no-store`, and the checks follow the GET of `/api/progress` (see [Account progress sync](progress-sync.md#apiprogress)):

| Check | Failure |
| --- | --- |
| Accounts on | 404 |
| Signed in | 401 |
| Rate limit `SHARED_LIMIT`, the `progress:<member>` counter of 120 requests per minute shared with `/api/progress` | 429 with `Retry-After` |
| Current Premium | 403 `premium_required` |
| `?q=<id>,<id>…`: 1 to 200 distinct quest ids, each following the progress key rule for quests | 400 `bad_request` |

It returns `{ profiles }`: every character of the member, the default first and then by creation date (the order of `/api/me`), each with the requested quests it has done. `readTeamProgress` reads all characters' rows in one query, and a quest counts as done under the same rule as `isQuestDone` in the browser: a `quest` row that is not a deletion tombstone and whose value is `{ o: 'done' }`. A quest a character marked apart in one checklist without Premium (`<checklist ID>:<quest>`, see [Account progress sync](progress-sync.md#checklists-kept-apart)) counts too: the query also matches the part after the colon, and each quest is listed once. A query longer than 200 ids of 20 digits is refused before it is split. Unexpected failures go through `memberRoute`'s `replyToFailure`, so a member deleted mid-request gets 401 (see [Member accounts and sign-in](accounts-and-auth.md)).

There is no write endpoint. Marks for another character go through the existing `POST /api/progress` with that character's `profile`, which already checks ownership and `canWriteProfile` (see [Characters](characters.md)).

## GET /api/equipo/checklists

The team map of `/checklists` (see [Checklists index](../checklists/checklists-index.md#the-team-map)) asks `GET /api/equipo/checklists?p=<id>,<id>…` how far each chosen character is in each checklist it started. `handleTeamChecklistsGet` (`src/lib/members/team-checklists.ts`) runs through `memberRoute` with the shared limit and `premium: true`; `p` must be 1 to 8 distinct character ids (`TEAM_SHOWN`), otherwise 400 `bad_request`. Ids of another account are left out without saying so. For each own character, one after another so a request does not hold every connection, it reads the saved progress and runs the index's engine (`posterProgress`) over the published poster models: each started checklist gives its slug and percentage and, until it is finished, the next step's number, name and place. The route (`src/app/(frontend)/api/equipo/checklists/route.ts`) passes the published models and the checklist routes.

## Shared core: teamProgress

What each character did, and every write for them, go through `teamProgress` (`src/components/game/team-progress.ts`), which draws nothing. The «Mi equipo» island uses it, and so do the Dofus guide, its index and a quest of its path (`src/components/dofus/path-progress.ts`, `index-progress.ts`, `quest-way-progress.ts`; see [Dofus guides index](../dofus-guides/dofus-guides-index.md#premium-progress)). The metalogros progress reads the others through the same `loadTeam` (`team-load.ts`).

- **Reading.** The active character's marks come from a `followProgress` view of the browser progress, which repaints whenever it changes (another island, the sync, another tab, a page restored from the back cache). The others come from `loadTeam`, which asks `/api/equipo` in chunks of 200 ids through `apiFetch`. `read()` reloads only when the page's quests or the active character change, and keeps a state: `alone` (no other character), `waiting`, `ready` once the answer covers the page, or `lost` when the account did not answer. `onCharacterChange` rereads the characters, refreshes the view and reads again.
- **Writing.** `change` is optimistic: it updates what is known at once and writes each target, up to eight at a time. The active character is written into the browser progress, which its own sync sends; any other one gets a `POST /api/progress { profile, entries }` through the progress sync's `pushEntries` with `keepalive`, so leaving the page right after a click does not cut the write, with entries built by `markQuest` like the sync sends them (unmarking first creates the mark so the tombstone carries the time). Targets whose write failed are reverted, and a failure shows «Sin Premium no puedes marcar con …» when the write comes back read-only (Premium ended during the visit) or a retry message otherwise. Success shows the site's toast (`showToast`) with «Deshacer», which sends the reverse change. Which quests change for each character comes from `flip`, that is `markChange`: an undone row of alternatives is marked with its first quest, an undone row of joint quests with the ones still missing, and a done row is unmarked with every quest of it that is done. A request counter discards a load that started before a local change, so an old answer never undoes the change on screen.

`teamParty` (`team-party.ts`) says who a page that counts each character's progress plays with: the active character, or, when «¿Con quién juegas?» picked the whole team of a multi-account server (`pickedTeam` in `src/lib/checklists/progress/team-pick.ts`, kept as the most recent choice in this browser), every character on that server. It answers nothing while the team was picked but its progress is still loading, and falls back to the active character when the account does not answer.

## The team island

`src/components/game/team-island.ts` is plain DOM, no React, because the guide pages' JavaScript budget is tight. `useAccountStart` (`src/components/site/use-account-start.ts`, run by `AccountButton`) imports it only for a Premium session with more than one character, and only once the page has something the island reads (`whenFound` on `.qd[data-qdone], .lo [data-q]`, so a client navigation that brings one starts it), so other visitors download nothing. With fewer than two characters it draws nothing; when the account does not answer it removes everything it drew (nodes marked `data-tm`).

It reads the quest marks the ISR pages already render (`src/lib/checklists/progress/quest-mark.ts`): one quest, alternatives written `12 34` (any of them counts, such as a class quest), or quests the game asks for together written `12+34` (done only with all of them). `parseQuestMark` and `isMarkDone` decide, the same rules as the active character's controls. When a control joins several marks (`joinQuestMarks`), rows that hold the same set of quests appear only once (`distinctRows`), such as a quest's endings in different cities.

- **Quest guide** (`.qd[data-qdone]`): «¿Con quién juegas?» (`guide-who.ts`). The faces of who you play with sit beside the header's action buttons (`.qhead__acts`), with «Cambiar de personaje», which asks the account menu through `PICK_CHARACTER_EVENT`; the guide's end gets a team row with one toggle per character under the done button, and the route map shows who goes with you. Playing as the whole team, `quest-team.ts` tells the single done button (painted by the Premium quest-done island) what to show and what a click does, so the guide keeps one button.
- **Achievement page** (`.lo [data-q]`): the page's own island (`src/components/achievement/page/achievement-progress.ts`) paints; the team island hands it what each character did and how to save through `setWholeTeam` (`undefined` while loading, `null` when there is nothing to show).
- **Row menu**: the faces open a menu (a bottom sheet below 40rem, otherwise placed beside them, above when there is no room) to mark per character or «Marcar para todos» / «Desmarcar a todos»; Escape or the scrim closes it, animated unless reduced motion is on.

`startTeam` runs once per tab and needs `localStorage` (`localStore`). A `MutationObserver` reads again when client navigation adds marked nodes; what the island draws carries none of those attributes, so it never triggers itself.

## Tests

- Unit: `member-team-query`, `team-island`, `guide-who`, `team-pick`, `checklists-team`, `account-button-equipo`.
- Integration, against Postgres: `member-team`, `member-team-checklists`.
- E2E: `cuentas-equipo`.
