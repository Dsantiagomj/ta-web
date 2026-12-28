---
type: concept
title: Characters and the active character
description: Member characters (profiles) that progress hangs from, the free one-character rule against unlimited Premium characters and the read-only lock when Premium ends, the /cuenta/personaje list, the /api/personajes routes, and the active character picker in the account menu and the checklist header that switches whose progress the browser holds.
tags: [members, characters, profiles, premium, progress]
sources:
  - id: openwiki-source-4c1c960a595239885f8e8858
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/personaje/page.tsx
  - id: openwiki-source-07b188b88a86aa7c59375702
    resource: repo://src/components/checklist/character-chip.ts
  - id: openwiki-source-33333f441d299367d5a92f2a
    resource: repo://src/components/checklist/character-ui.ts
  - id: openwiki-source-854ba8cd60446f2c7aceb5f0
    resource: repo://src/components/checklist/checklist-access.css
  - id: openwiki-source-7d0703f319f0f8dba577fd0a
    resource: repo://src/components/checklist/progress-ui.ts
  - id: openwiki-source-11e4848571e8336bcc6e489f
    resource: repo://src/components/members/personaje/ImportsSection.tsx
  - id: openwiki-source-25b95e5c2cf26cf6e2e7c64c
    resource: repo://src/components/members/personaje/PersonajeCard.tsx
  - id: openwiki-source-34329c0a764f97a6b746cb1e
    resource: repo://src/components/members/personaje/PersonajesList.tsx
  - id: openwiki-source-ba863301022ba1ae30260875
    resource: repo://src/components/members/personaje/regroup.ts
  - id: openwiki-source-e66b207fe94473ae6a6d9c8d
    resource: repo://src/components/members/personaje/server-groups.ts
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-738b01d429ce8e1ea56b00df
    resource: repo://src/components/site/AccountMenu.tsx
  - id: openwiki-source-1962ae01331aa43d73ac0ce3
    resource: repo://src/components/site/CharacterPicker.tsx
  - id: openwiki-source-c72e801621a7966af1951ce2
    resource: repo://src/lib/checklists/progress/character-list.ts
  - id: openwiki-source-20660e079137b61865db51df
    resource: repo://src/lib/checklists/progress/character.ts
  - id: openwiki-source-af7dedc474ce28c9ff75bf80
    resource: repo://src/lib/checklists/progress/store.ts
  - id: openwiki-source-6bdd611d52be476d90bd5ec5
    resource: repo://src/lib/members/client/character.ts
  - id: openwiki-source-edca5f0ad6cf28742ccce075
    resource: repo://src/lib/members/gone.ts
  - id: openwiki-source-e6f652ba5040906bd0746faa
    resource: repo://src/lib/members/profiles-http.ts
  - id: openwiki-source-f2e464bcebd581e2e8c68943
    resource: repo://src/lib/members/profiles.ts
  - id: openwiki-source-be7025e282742e7c1dcc0033
    resource: repo://src/lib/members/progress-http.ts
  - id: openwiki-source-6fdd7aa50d31dad7b9acf68e
    resource: repo://src/lib/members/progress-imports.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-862c88af19a6945b77ca7c56
    resource: repo://src/lib/progress-sync/start.ts
  - id: openwiki-source-ffbf28be2104e7a06d5de6b6
    resource: repo://src/lib/progress-sync/switch.ts
  - id: openwiki-source-5976b25ad7403ec1d939a2b3
    resource: repo://tests/integration/member-personaje.test.ts
  - id: openwiki-source-1d5876346c3b49efb9a70584
    resource: repo://tests/unit/personaje-imports.test.tsx
  - id: openwiki-source-ebec803370c0d09113c9d351
    resource: repo://tests/unit/progress-sync-switch.test.ts
generated: { by: "claude-code", at: "2026-12-28T09:00:29.921Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-28T09:00:29.921Z
---

# Characters and the active character

A member's **characters** are rows of `member_profile`: a name, an optional class (`breedId`), sex and server. Progress hangs from a character, not from the account, so each character keeps its own checklist and quest progress (see [Progress sync](progress-sync.md) and [Checklist progress](../checklists/progress.md)). Signing up creates none: the member creates the first one at `/cuenta/bienvenida`, and `ensureDefaultProfile` creates a provisional `Principal` without a class only when progress is saved before that (see [Member accounts and sign-in](accounts-and-auth.md)).

## How many characters, and which ones write

The rules live in `src/lib/members/profiles.ts` (S15, S23):

- **Free accounts** can create one character (`PROFILE_LIMIT = 1`).
- **Premium accounts** can create up to `PREMIUM_PROFILE_LIMIT` (99, `src/lib/members/client/character.ts`; SA-10); one more answers `premium_profile_limit`. A member already above the limit keeps every character and only cannot create another. `createProfile` reads the entitlement inside the same transaction that locks the member row (`FOR UPDATE`) before counting, so two creations at once queue up and the second already counts the first. The insert's `createdAt` is `clock_timestamp()`, the real time after the lock, so the oldest character is always the one that went in first. `ensureDefaultProfile` takes the same member-row lock (`lockMember`) before its insert, so it queues behind a concurrent `createProfile` instead of racing it. When the member row is gone (the account was deleted mid-request) both throw `MemberGoneError` (`src/lib/members/gone.ts`).
- **When Premium ends** (or never existed), every character stays visible but only one takes writes: `writableProfileId` returns the oldest by `createdAt`, then the default one on a millisecond tie, then the id; with Premium it returns `null`, meaning all of them. `canWriteProfile` applies that rule, and both `POST /api/progress` (see [Progress sync](progress-sync.md)) and `PATCH /api/personajes/[id]` answer `403 profile_read_only` for any other character. The team layer handles the same error (see [Team progress](team-progress.md)).

`/api/me` sends each character with its class head and a `readOnly` flag computed from `writableProfileId`, so the client never decides the rule itself.

## The routes

`src/lib/members/profiles-http.ts` serves `POST /api/personajes` (create) and `PATCH /api/personajes/[id]` (change the name, class, sex or server of an own character). They run through `memberRoute` (`src/lib/members/route.ts`) and check, cheapest first: accounts on (404), the request's `Origin` equal to the site's (403), a session (401), the member's request rate limit shared with progress (429 with `Retry-After`), a UUID id for PATCH (404), a JSON content type (415), a body of at most 1 KiB (413), only the known fields with a valid name (`parseProfileName`, at most 40 characters), a known class, `m` or `f` and a listed server, each nullable (400), and then the database: an own character (404), the read-only rule for a free member (403), a character with a class but no server (400 `missing_server`, checked on POST before the limit), or the character limit (403 `profile_limit`, or `premium_profile_limit` at the Premium cap). `updateProfile` puts the server rule in the `WHERE` (`serverRule`), so two changes at once cannot leave a class without a server, while a change that touches neither class nor server always passes, so an old character without a server can still be renamed. Responses carry `private, no-store`. Failures go through `replyToFailure`: an account deleted during the request (a `MemberGoneError` or a foreign-key violation against `member` or `member_profile`) answers 401, like the next request will, but only after `replyToFailure` reads the session and the member row again and finds the account gone; anything else goes to Sentry as 500.

## /cuenta/personaje

The Personaje tab (`src/app/(frontend)/cuenta/(pestanas)/personaje/page.tsx`, dynamic) asks the server for the account and the writable id and renders `PersonajesList`, then `ImportsSection`:

- one `PersonajeCard` per character (the head, the name, up to two lines with the full name as `title`, and the server, with a round pencil button labelled «Editar personaje», shown as a tooltip on hover or focus, that opens the full form below it; UX-04); without a created character the form starts open to create one;
- the cards are grouped by server under a heading (`serverGroups` in `server-groups.ts`): first an old character created before the server was asked, which has none and whose card asks «Escoge el servidor de tu personaje.», then the active character's server, then the rest alphabetically, each keeping the account's order. When a save or a switch elsewhere moves a card to another group, `regroup` slides it there inside a «personajes» view transition;
- for a free member, the cards other than the writable one render locked (`locked`): visible but not editable;
- a lapsed member sees the note «Tu Premium terminó» naming the character that still saves progress;
- a free member with a character sees a `PremiumLock` slot («Tener más de un personaje es de Premium.»), and a Premium member gets «Crear otro personaje», which opens a creation form and returns focus to the button once saved. When a Premium member saves the first character, `afterFirstCharacter` (`src/lib/members/client/character.ts`) sends the page to the welcome offer `/cuenta/bienvenida?importar=<id>&next=/cuenta/personaje` («¿Ya tienes misiones hechas?», `ImportOffer`), which offers to bring that character's finished quests from Dofus screenshots before coming back; a free member, or one already heading to `/cuenta/importar`, just stays. At `PREMIUM_PROFILE_LIMIT` the button gives way to the same dashed slot without «Ver Premium», reading «Llegaste al máximo de 99 personajes.», and focus moves there after the last creation.

Below the list, `ImportsSection` («Importaciones», a client component, given the account's `premium`) starts, once a character exists, with the entry to «Importar desde Dofus»: for Premium a row with a full-load «Importar» link to `/cuenta/importar`, without Premium a `PremiumLock` reading «Importar tus misiones desde Dofus es de Premium.» (see [Import from Dofus screenshots](dofus-import.md)). It then lists the account's imports of browser progress from the last 30 days that changed something, newest first, each with «Deshacer la importación» behind a confirmation dialog; undoing an import into the character this browser is bound to pulls that character's progress again. It also shows the progress this browser set aside («Progreso de este navegador») with «Importar a un personaje», which uploads it to a writable character and clears the stash once it succeeds. The 30-day undo sentence shows only when there are imports. The section renders nothing only when no character exists and there are no imports, no stash and no notice. See [Progress sync](progress-sync.md) for the import batches and the undo rule.

See [Member screens](member-screens.md) for the rest of `/cuenta`.

## The browser's character list

The browser holds the progress of one character at a time. `src/lib/checklists/progress/character.ts` keeps the account's characters in `localStorage` under `ta-web:character` (`CHARACTER_KEY`): a version, the `active` id and the list with name, server, head and `readOnly`. Progress sync writes it from `/api/me` when it starts (`noteCharacters` in `src/lib/progress-sync/start.ts`), keeping a character already bound in this browser when it still belongs to the account, and refreshes the list when the account changes (a character created in `/cuenta`). The checklist islands only read this key, so they know whose progress they show and whether it may be marked without loading any account code. `writeCharacters` also dispatches `CHARACTER_EVENT` in the same tab, because the browser's `storage` event only reaches other tabs; `onCharacterChange` listens to both, and to `pageshow` for a page restored from the back-forward cache. The key only exists with a session; signing out removes it.

## Switching the active character

`switchCharacter` (`src/lib/progress-sync/switch.ts`, loaded with `import()` only when someone picks) replaces the browser's progress with the new character's:

1. It returns `busy` while the import dialog is open or no sync runs, `failed` for an id not in the list, and `same` for the current one. It also returns `leftOut`, changing nothing, while the sync state carries `leftOut`: the import left some of the browser's marks unchosen, and only signing out decides what happens to them, and a switch would replace the browser's progress that holds them (see [Progress sync](progress-sync.md)).
2. It pauses the page's sync and sends the pending queue in the name of the character being left, up to three rounds while new marks arrive; if that fails it returns `unsaved` and changes nothing.
3. It pulls every entry of the new character. If the pull fails, or something was marked or queued meanwhile, it keeps the old character (`failed` or `unsaved`).
4. It writes the pulled progress (`full` if the browser has no room, since binding the new character to the old marks would send them in its name), binds the sync state to the new id (keeping its `importTarget`, the character a held migration waits for), clears the queue, sets `active` in `ta-web:character`, records the new and the left character as recent (`noteRecent`, so the lists repaint with them on top), and restarts the sync. It returns `ok`. All of those writes go through `commitProgress`, so the islands that follow the progress repaint once, with everything written, through the progress store's own event instead of an imitated `storage` event. If the pulled progress does not fit in the browser, or the new binding cannot be saved, it puts the previous progress back and returns `full`. Marks made during the switch that could not even be saved are kept and sent again when the old character resumes. `switchCharacter` runs inside `whileChanging`, so a sign-out started meanwhile waits for it to finish.

Only the account button runs the switch, because it owns the sync. With two or more characters its menu shows only the active one in a «Personaje activo» row (`ActiveCharacterRow`); «Cambiar» opens `CharacterPicker` (`src/components/site/CharacterPicker.tsx`) inside the same panel, so the menu is the same size with two characters or a hundred. The picker is a radio group with each head, name and server, the active one ticked and a lock with a tooltip on a read-only one, which can still be picked to look at its progress; from five characters it adds a search field and «Recientes» / «Los demás» groups. After a switch it shows a short notice with the outcome (see [Site header, footer and search](../frontend/site-shell-and-search.md#account-slot)). Without an uploaded picture the header avatar is the active character's head.

On a checklist or the souls checklist, `character-ui.ts` (loaded by `progress-ui.ts` or `souls-ui.ts`, already behind `import()`) adds «Progreso de [personaje]» to the checklist header only with two or more characters; without an account, or with one character, the header stays as the ISR page served it. Its popover lists the characters the same way as the account menu: from five (`hasSearch`) it shows a search field and the recent ones on top (`characterGroups` and `readRecent` from `src/lib/checklists/progress/character-list.ts`), says so when the search matches nobody, and opens with an empty search each time. It does not switch by itself: it dispatches `PICK_CHARACTER_EVENT` (`ta:personaje`, cancelable, with `detail.id`), the account button calls `preventDefault()` and switches, and the change comes back through `ta-web:character`. What it paints, the chip and its list, lives in `character-chip.ts`, which `character-ui.ts` loads with `import()` only with two or more characters, so a checklist page without them never downloads it. Its place (`.ck-who`) is reserved with its height at once, so nothing jumps when it arrives; if the chunk cannot be downloaded the place is removed, and it tries again on the `online` event. If no one handles the event (the session expired), the checklist shows «Entra otra vez para cambiar de personaje.». With a read-only active character it sets `data-ck-ro` on `<html>`, which greys out every progress checkbox, shows a lock with «Sin Premium puedes ver el progreso de [nombre], pero no marcar nada.», and a mark is refused with a toast offering «Cambiar a [writable character]». The Dofus planner reads the same flag through `activeReadOnly` (see [Dofus planner](dofus-planner.md)).

## Tests

- Unit: `member-character` (the stored list, `charactersOf`, `readCharacters`, `writeCharacters`), `progress-sync-switch` (every outcome of `switchCharacter`), `account-button-characters` (the «Personaje activo» row, the picker, the lock and the switch from `PICK_CHARACTER_EVENT`), `character-list` (the recent and other groups and the search), `checklist-character-ui` (the checklist switcher, its search, the read-only lock and the unhandled event), `personaje-card`, `personaje-imports` (the Imports section: listing, undo and importing the stash), `personajes-list` (locked cards, the lapsed note, the Premium slot and «Crear otro personaje»), `personajes-tope` (the Premium cap notice and its focus) and `profile-name`.
- Integration, against Postgres: `member-profiles` (no profile on sign-up, the provisional default, one default per member), `member-personaje` (the HTTP routes and their order of checks, `profile_limit`, concurrent creations leaving exactly one, Premium creating and editing up to the cap with `premium_profile_limit` beyond it, a lapsed Premium keeping only the first editable with `profile_read_only` for the rest, and renewal unlocking them) and `member-progress` (progress refused for a read-only character).
- E2E (cuentas project): `cuentas-personaje.spec.ts` (the card, editing, validation, `profile_limit`, axe, phones and the welcome flow) and `cuentas-selector.spec.ts` (a Premium member switching characters from a checklist, each keeping its own progress).

## Related pages

- [Progress sync](progress-sync.md)
- [Checklist progress](../checklists/progress.md)
- [Member screens](member-screens.md)
- [Premium and billing](premium-and-billing.md)
- [Team progress](team-progress.md)
- [Import from Dofus screenshots](dofus-import.md)
