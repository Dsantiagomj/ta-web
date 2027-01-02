---
type: concept
title: Checklist groups
description: Premium checklist groups (PREM-7) that let up to eight characters follow one checklist together, with a seven-day invitation link, the /api/grupos routes, the /grupo/<código> invitation page and the group layer drawn over a checklist page.
tags: [members, premium, checklists, groups, progress]
sources:
  - id: openwiki-source-dc3ea67b63e6839166764e33
    resource: repo://src/app/(frontend)/grupo/%5Bcodigo%5D/checklist-card.ts
  - id: openwiki-source-24e42b7af2de3dbad8efee5f
    resource: repo://src/app/(frontend)/grupo/%5Bcodigo%5D/page.tsx
  - id: openwiki-source-ebf2f4a61c1a17652d2f7655
    resource: repo://src/components/checklist/checklist-ui.ts
  - id: openwiki-source-664a4dc5a0250565ed86f40e
    resource: repo://src/components/checklist/group-model.ts
  - id: openwiki-source-9ce4434d8b7b384c263844fb
    resource: repo://src/components/checklist/group-ui.ts
  - id: openwiki-source-faecf9978ac995bdfc154fd0
    resource: repo://src/components/members/grupo/GroupScene.tsx
  - id: openwiki-source-10603ef617e823c1c8fa80cd
    resource: repo://src/components/members/grupo/InvitationCard.tsx
  - id: openwiki-source-796dceb3b77c98ba0821fee9
    resource: repo://src/components/members/grupo/JoinForm.tsx
  - id: openwiki-source-495973d765675444630ca0c3
    resource: repo://src/components/members/grupo/seat.ts
  - id: openwiki-source-56ac242ff1755ba25d783405
    resource: repo://src/lib/members/account-data.ts
  - id: openwiki-source-edca5f0ad6cf28742ccce075
    resource: repo://src/lib/members/gone.ts
  - id: openwiki-source-726311726549e2ff7ecbdc42
    resource: repo://src/lib/members/groups-http.ts
  - id: openwiki-source-a9b6b69e351ca9422ad1881d
    resource: repo://src/lib/members/groups.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-5305ce0c047c685b3c0168ef
    resource: repo://src/lib/site/on-demand.ts
  - id: openwiki-source-3b3c06d61f547012bc73ba11
    resource: repo://src/migrations/20261219_180922_member_groups.ts
  - id: openwiki-source-c2fc509e624d07f112d66375
    resource: repo://tests/integration/member-group-adversarial.test.ts
  - id: openwiki-source-f6ea0524621c21d0f974749d
    resource: repo://tests/integration/member-group-export.test.ts
  - id: openwiki-source-ec398b7197c9c294a160e275
    resource: repo://tests/integration/member-group.test.ts
  - id: openwiki-source-5b455bc07a2ea5b753758818
    resource: repo://tests/unit/group-ui.test.ts
  - id: openwiki-source-9a5a346566837ccc5dd8ec36
    resource: repo://tests/unit/member-group-card.test.tsx
  - id: openwiki-source-23c863bf699b3defbd3a8007
    resource: repo://tests/unit/member-group-join.test.tsx
  - id: openwiki-source-5bed12481037f3afc5e951c6
    resource: repo://tests/unit/member-group.test.ts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Checklist groups

A checklist group lets several players follow one checklist together and see who has done each step. It belongs to one character on one checklist: the owner's. A Premium member creates it from the checklist page and shares an invitation link; anyone with an account and a character can join with that link, Premium or not. Each person marks their own progress as usual (see [Checklist progress](../checklists/progress.md) and [Progress sync](progress-sync.md)); the group only reads it, and nobody ever marks a step for someone else.

The rules, enforced in `src/lib/members/groups.ts` and by unique indexes:

- A group holds at most eight characters, the owner included (`MAX_GROUP_MEMBERS = 8`).
- An account is in a group with one character only, and a character is in at most one group per checklist. The same character can be in groups of different checklists.
- The invitation code is 16 URL-safe characters (12 random bytes in base64url, `newInviteCode`) and lasts seven days (`INVITE_TTL_MS`) from when it was created or last changed. «Cambiar el enlace» issues a new code with seven more days, and the old one stops working.
- Creating a group and changing its link need Premium. Joining does not, but a free account can only join with the character it can write (see [Characters](characters.md)).
- When the owner's Premium ends, the group stays and its members keep reading it, but it is paused: nobody new can join, the link is no longer shown and cannot be changed.

## Storage

Two tables in the member schema (`src/lib/members/schema.ts`), created by the migration `20261219_180922_member_groups` (see [Database and migrations](../data/database.md)):

- `member_group`: the group's uuid, the Payload `checklist_id` (an integer without a foreign key, like `guide_id` in step notes), the owner's account and character, the unique `invite_code`, `invite_expires_at` and `created_at`.
- `member_group_member`: one row per character in a group, keyed by group and character, with the account, the checklist id copied from the group and `joined_at`. A unique index on group and account keeps an account in once, and a unique index on character and checklist keeps a character in one group per checklist.

Every foreign key cascades: deleting the owner's account or character deletes the group and all its rows, and deleting a member's account or character removes only that member's row. The account export (`groupsForExport`, read by `account-data.ts`) lists the member's own groups, with the checklist, the character and whether they own it, and nothing about the other members (see [Member screens](member-screens.md)).

## Domain module

`src/lib/members/groups.ts` holds the queries. Only route handlers and dynamic routes import it, never an ISR page.

- `createGroup` inserts the group and the owner's member row in one transaction, after checking the character is not already in a group of that checklist. Two concurrent creations for the same character end with one group: the loser hits the character-and-checklist index and gets `already_in_group`.
- `joinGroup` locks the group row with `SELECT … FOR UPDATE` and checks, in this order: the code exists (`not_found`), the account is already in the group with any character (`member`), the link expired (`expired`), the owner still has Premium (`paused`), there is room (`full`), and the character is not in another group of that checklist (`already_in_group`). The lock makes concurrent joins queue, so a group never passes eight; a race between two joins of one account or character is decided by the unique indexes and mapped to the same errors. Before inserting the member row it also holds the joining member's row (`holdMember`, `src/lib/members/locks.ts`), the lock order account deletion uses, and throws `MemberGoneError` when the account was deleted meanwhile.
- `readGroupView` returns the group as a member sees it: the owner first, then by join order, each with name, class head, `owner`, `you` and the step ids of that checklist they have done. A step counts only when its `step` progress row is not removed and its value is `{ done: true }`. The invitation is included only for the owner and only while the group is not paused.
- `rotateInvite` and `deleteGroup` act only when the caller is the owner. `removeMember` lets the owner remove another character and anyone remove their own; the owner's character cannot leave (`owner_cannot_leave`: deleting the group is the way out), and a caller who is neither the owner nor that character's account gets `not_found`, so the group's existence is not revealed.
- `readInvitation` builds what the invitation page shows: the owner's face, everyone's faces, the count and the link's state for the viewer, in `joinGroup`'s order: `member` when one of the viewer's characters is already in, then `expired`, `paused`, `full`, or `open`.

## API

`src/lib/members/groups-http.ts` implements the handlers; the route files under `src/app/(frontend)/api/grupos/` only call them and are `force-dynamic`. Each handler runs through `memberRoute` (`src/lib/members/route.ts`). The checks run from cheapest to most expensive, as in `/api/progress` and `/api/equipo`: accounts on (404 without `MEMBERS_ENABLED`), a same-site `Origin` on writes (403, before the session), a session (401), the shared rate limit (429 with `Retry-After`), then a JSON body of at most 1 KiB with only the expected keys (415, 413, 400), the ids, the character's ownership and the published checklist (404). Every answer is `private, no-store` and errors are `{ error: '<code>' }`; failures go through `replyToFailure` (`src/lib/members/gone.ts`): an account deleted during the request answers 401, anything else is a 500 reported to Sentry. The published checklist is read from Payload with a visitor's permissions (`VISITOR` from `src/lib/site/read-access.ts`), so a draft or hidden checklist answers 404.

| Route | What it does |
| --- | --- |
| `GET /api/grupos?checklist=<id>&profile=<uuid>` | The group of that character on that checklist, or `group: null`, with whether the member is Premium. |
| `POST /api/grupos` `{ checklist, profile }` | Creates the group: 403 `profile_read_only` for a character the account cannot write, 403 `premium_required` without Premium, 409 `already_in_group`; 201 with the new group. |
| `POST /api/grupos/<id>/enlace` | «Cambiar el enlace»: owner only (404 otherwise), 403 `premium_required` without Premium. |
| `DELETE /api/grupos/<id>` | The owner deletes the group: 204, or 404. |
| `DELETE /api/grupos/<id>/miembros/<profile>` | The owner removes a character, or a member leaves: 204, 400 `owner_cannot_leave`, or 404. |
| `POST /api/grupos/invitacion/<código>` `{ profile }` | Joins with that character and answers the checklist's slug; `not_found` 404, `expired` 410, `paused` 403, `full`, `member` and `already_in_group` 409, and 403 `profile_read_only`. |

The checklist is read from Payload as published (`readChecklistInfo`: `_status` and `state` published), with its step ids. A group whose checklist is no longer published cannot be created or joined, and its view lists no steps.

## The invitation page

`/grupo/<código>` (`src/app/(frontend)/grupo/[codigo]/page.tsx`) is `force-dynamic` and `noindex`, and answers 404 with accounts off, with a malformed or unknown code, or when the checklist is no longer published. It reads the invitation with the same functions as the API and the checklist's name, link and Dofus egg through `readChecklistCard`, which matches the checklist against the published checklist index as the menu does. `grupo` is a reserved slug and an own route of the request pipeline (see [Request pipeline](../architecture/request-pipeline.md)).

The page is a side page (`main.side`, see [Site header, footer and search](../frontend/site-shell-and-search.md#the-404-and-error-pages)): `InvitationCard` (`src/components/members/grupo/`) renders on the left the checklist, the owner, the faces and one state, and beside it `GroupScene`, the group standing on an island (`SideScene` with the `island` place). Each member stands full-body on one of eight spots (`characterFigure` of their class head; a member without a class leaves only a shadow). The front spot is the viewer's: lit and empty while the link is open, holding the viewer's own character once they are in (and not repeated among the others), and given to the others when the group is full or paused; an expired link shows an empty island. The states: already in (with which character, and a link to the checklist), expired (ask the owner for a new link), full, paused (without saying that the owner's Premium ended), or open. Open shows a sign-up and a sign-in link that come back with `?next=`, a link to create a character first when the account has none, or `JoinForm`, a client form listing the characters the account can write. The chosen character takes the free seat: `JoinForm` finds the seat by `SEAT_ID` (`seat.ts`) and portals the character's figure into it, swapping it as the pick changes. From seven characters (`FIND_FROM`) a search field filters the list by name, class or server without losing the pick, and Enter in it never submits. Joining posts to the API and goes to `/<slug>` of the checklist; a 401 or an error the page already knows how to draw reloads it.

## The group layer on a checklist

`checklist-ui.ts` loads `group-ui.ts` with `import()` only once the browser has the account's characters in `ta-web:character`, so a visitor downloads none of it (see [Checklist page](../checklists/checklist-page.md#the-group)). `startGroup` asks `GET /api/grupos` for the active character's group when it starts, when the panel opens, when the tab becomes visible again and when the active character changes; a late answer never overwrites a newer one. The active character's steps come from this browser's progress and change as soon as they mark; everyone else's come from the API. When the checklist loads a step lazily, `checklist-ui.ts` calls the layer's `repaint()`, so the group's counts include the step that just arrived.

- The button sits inside «Progreso de» when the checklist header has it, otherwise in the header (`group-mount.ts`). With a group it shows up to four faces and the count; without one it says «Hacer en grupo», with a lock and a link to `/premium` for a free member.
- The panel (`group-panel.ts`, with its texts in `group-panel-strings.ts`) is its own chunk loaded through `onDemand`: it starts downloading when the pointer enters the button or focus reaches it, and a click while it is still on the way opens it when it arrives, unless the member pressed the button again, clicked anywhere else or moved focus elsewhere (Tab, the search box) meanwhile; if it cannot load, a toast says «No pudimos abrir el grupo. Revisa tu conexión e inténtalo otra vez.». It creates the group with the active character, shows the link to copy with «Cambiar el enlace» to the owner, lets the owner remove a character after confirming and a member leave, and says when the group is paused or full.
- The layer (`group-layer.ts`, counted by `group-model.ts`) adds an «En el grupo» strip with each person's progress, up to four faces with a ring on every step row (and «+N»), a popover saying who did the step, pills in the step's detail, and the «Falta alguien del grupo» filter, which hides the steps everyone has done and works with the list's search.

Names are written as text, never as HTML. Switching character in the account menu reloads the group for the new character, and signing out removes the layer.

## Tests

- `tests/integration/member-group.test.ts`: every route's guards and answers against the database: reading, creating (Premium only, read-only characters, duplicates and concurrent creations), changing the link, deleting, removing and leaving, joining (free accounts, the seven-day edge, a full group, concurrent joins, a paused group, an account already in, a character in another group), the invitation states, the cascades and the unique indexes.
- `tests/integration/member-group-adversarial.test.ts`: foreign or missing origins, guessed ids from members and outsiders, concurrent joins, link changes and exits never passing eight or failing with a 500, the owner's Premium ending, the rate limit, malformed bodies, an expired and a replaced code, and an export that carries only the member's own rows.
- `tests/integration/member-group-export.test.ts`: the account export at version 7, with an empty list without groups and only the member's own rows.
- `tests/unit/member-group.test.ts` (the code shape, eight members and seven days, and `?next=` back to the invitation), `tests/unit/group-migration.test.ts`, `tests/unit/member-group-card.test.tsx` (each invitation state and who stands on the island: the members and a free seat, no seat when full or paused, an empty island when expired, the viewer's character once at the front), `tests/unit/member-group-join.test.tsx` (the chosen character taking the seat, no figure without a class, searching 99 characters by name, class or server, Enter in the search), `tests/unit/group-ui.test.ts` and `tests/unit/group-ui-start.test.ts` (the layer, the panel, the reload triggers, nothing loaded for a visitor).
- `tests/e2e/cuentas-grupo.spec.ts`: a Premium member creates a group and a free one joins with the link and each sees the other's progress; the invitation without a session and with the owner's Premium ended; and a visitor seeing nothing while a free account sees the lock.
