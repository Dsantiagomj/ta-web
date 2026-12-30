---
type: feature
title: Notice board (/tablero)
description: The members notice board (C1) behind BOARD_ENABLED, where a Premium member posts that they look for people for a dungeon, a quest or a checklist step, any member answers in a private conversation, and the panel moderates reports; its places, rules, visibility, blocks, live notices and UI.
tags: [members, board, premium, moderation, conversations]
sources:
  - id: openwiki-source-65709a1f57b9ac8db2dae8db
    resource: repo://src/app/(frontend)/tablero/page.tsx
  - id: openwiki-source-1181840c401cb36b31684d1e
    resource: repo://src/components/admin/comments/moderation.ts
  - id: openwiki-source-e884ef48b5134be18cc376bc
    resource: repo://src/components/board/board-url.ts
  - id: openwiki-source-bce4dab277c0a02b36b06803
    resource: repo://src/components/board/BoardSlots.tsx
  - id: openwiki-source-3fa19bf94edc9c68a0784094
    resource: repo://src/components/board/MemberBoard.tsx
  - id: openwiki-source-f2c35de1bfb2609b9a84916a
    resource: repo://src/components/board/Publish.tsx
  - id: openwiki-source-b2f4b54beac399156b4cf73e
    resource: repo://src/components/board/return-way.ts
  - id: openwiki-source-e1dafb3a9ad3a6bdfcc7e9cc
    resource: repo://src/components/board/use-draft.ts
  - id: openwiki-source-93f6af9749eb546edee64a07
    resource: repo://src/components/board/way-back.ts
  - id: openwiki-source-1bb161f85ea719b632a53099
    resource: repo://src/components/checklist/StepDetail.tsx
  - id: openwiki-source-73a46622f11c4690e0a65b0d
    resource: repo://src/components/community/BoardSample.tsx
  - id: openwiki-source-d58eca813254ff8a783c195d
    resource: repo://src/components/community/Landing.tsx
  - id: openwiki-source-231761ea7db75e92c98c9a96
    resource: repo://src/components/game/QuestHeader.tsx
  - id: openwiki-source-89adbedeb13374903e7f2cfe
    resource: repo://src/components/site/use-page-slots.tsx
  - id: openwiki-source-2928031c56705fc1982737bc
    resource: repo://src/lib/board/account.ts
  - id: openwiki-source-e9dc144371429b423b6c235e
    resource: repo://src/lib/board/announce.ts
  - id: openwiki-source-391f2f14919e5cb5170f6c04
    resource: repo://src/lib/board/flag.ts
  - id: openwiki-source-9de36d5b2d1b1bdb566c1571
    resource: repo://src/lib/board/http.ts
  - id: openwiki-source-d53e6720e7aae6c1aa8fa1d9
    resource: repo://src/lib/board/limits.ts
  - id: openwiki-source-ddb60c3282bf34d50aa975fd
    resource: repo://src/lib/board/moderation.ts
  - id: openwiki-source-030324322ada09510111e656
    resource: repo://src/lib/board/places-cache.ts
  - id: openwiki-source-750b0ad2130dce8cd6cf0cc8
    resource: repo://src/lib/board/places.ts
  - id: openwiki-source-26ff44ef6793a711dad60e76
    resource: repo://src/lib/board/rules.ts
  - id: openwiki-source-ac51b82b5b28292b2fe4793a
    resource: repo://src/lib/board/safety.ts
  - id: openwiki-source-8085ae7d9e0fbafb33b00b60
    resource: repo://src/lib/board/store.ts
  - id: openwiki-source-8a075b0b94ee775a58c998d6
    resource: repo://src/lib/board/write.ts
  - id: openwiki-source-720aa2bf8c2577990c4504a6
    resource: repo://src/lib/browser-storage/board-keys.ts
  - id: openwiki-source-992ddc3026bcb456bd713c77
    resource: repo://src/lib/checklists/step-name.ts
  - id: openwiki-source-50b71163e62fbd03a17544c8
    resource: repo://src/lib/comments/rules.ts
  - id: openwiki-source-c3290456d3cb09cb7509ab79
    resource: repo://src/lib/comments/store.ts
  - id: openwiki-source-51c3acfc9719306008e72eb6
    resource: repo://src/lib/conversations/limits.ts
  - id: openwiki-source-a2075b440c1d4dc420acc3fa
    resource: repo://src/lib/conversations/moderation.ts
  - id: openwiki-source-f102629e9b5368baebfaebdb
    resource: repo://src/lib/conversations/rules.ts
  - id: openwiki-source-b9b96d8f2017fd2d89120ea5
    resource: repo://src/lib/conversations/store.ts
  - id: openwiki-source-56ac242ff1755ba25d783405
    resource: repo://src/lib/members/account-data.ts
  - id: openwiki-source-99fc711bf9f63598f31ac500
    resource: repo://src/lib/members/account.ts
  - id: openwiki-source-9cd5f0e549014efee2aaf040
    resource: repo://src/lib/members/sweeper.ts
  - id: openwiki-source-4681e029674bd3ce07fd51bd
    resource: repo://src/lib/progress-sync/account-traces.ts
  - id: openwiki-source-70a68757393f697687fb55e0
    resource: repo://src/lib/site-copy/metadata.ts
  - id: openwiki-source-b9cf70c13d0a8ebcf648ba27
    resource: repo://tests/integration/board-moderation.test.ts
  - id: openwiki-source-45ba2545627bd89ca262dcb2
    resource: repo://tests/integration/board-read-http.test.ts
  - id: openwiki-source-d0e416580d80f9f5758252a2
    resource: repo://tests/integration/board-safety-http.test.ts
  - id: openwiki-source-82ff428f808895a93fe4d76d
    resource: repo://tests/integration/board-write-http.test.ts
  - id: openwiki-source-e0ce7fda8171a7ea1e55f97b
    resource: repo://tests/unit/board-places.test.ts
  - id: openwiki-source-7ec18d8a488ad854edc78291
    resource: repo://tests/unit/board-rules.test.ts
  - id: openwiki-source-7f7a9bc790e630f13d5cac3e
    resource: repo://tests/unit/board-slots.test.tsx
  - id: openwiki-source-6cff1121d71d69e7570fef7d
    resource: repo://tests/unit/board-url.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Notice board (/tablero)

The notice board (C1) lets members find people to play with. A post says what its author looks for people for (a dungeon, a quest or a whole checklist step), on which server, at what level and how many are missing. Any member can answer; the answer opens a conversation only the post's people can read. Publishing is Premium; answering is for any account. Everything runs on member accounts (see [Member accounts and sign-in](accounts-and-auth.md)), in the members Postgres tables, never in Payload.

```
checklist step / quest guide (ISR, empty slot)
   └─ «Buscar gente» button (BoardSlots, lazy, signed in) ── GET /api/tablero/resumen
        └─ side panel (BoardPanel) ──┐
/tablero (BoardPage) ────────────────┴─ GET /api/tablero, /mios, /[id] … ─► lib/board/store.ts (who sees what)
                                       POST/PATCH/DELETE …                ─► lib/board/write.ts (who can what)
                                                                           └─ announce ─► live channel
panel: comments queue, «Tablero» tabs ─► lib/board/moderation.ts
```

## Switch

`boardEnabled` (`src/lib/board/flag.ts`) is true only with member accounts on and `BOARD_ENABLED=1`. The board ships across several changes and a release may go out between two, so while it is off nothing names it: every `/api/tablero` route answers 404, `/tablero` is `notFound()`, `/api/me` carries no `board`, the page slots download nothing, the panel's moderation tabs and counts are absent and the `moderateComments` permission description does not mention it. Blocks are shared with soul trades, so the block routes answer when either feature is on.

## Places and targets

A post hangs from a **target** (`Target` in `src/lib/board/rules.ts`): `dungeon` or `quest` by its DofusDB ID, or `step` by the checklist step's `stepId`, never a step number or a URL, which change. `parseTarget` accepts each target in exactly one spelling.

A target appears in every **place** that asks for it. `buildPlaces` (`src/lib/board/places.ts`) is pure code over what a visitor sees:

- each step of a published step checklist offers the dungeons whose bosses the step names, each quest of its rows (not a generic «any of these» row) and the step itself, named by `stepName` (the «Título del paso» Torre wrote, or else the achievement the text cites or its first sentence) and levelled by its highest quest;
- each quest guide offers the dungeons its «Necesitarás» names, chosen as on the guide page (Torre's pick, otherwise the one that matches), and its quest.

Nothing is copied into a post except the target's name at publish time (`targetName`), so editing a checklist does not break a post, and a target that disappears keeps that name. `readPlaces` (`places-cache.ts`) reads the published checklists, quest guides and dungeons with `VISITOR` access and Torre's corrections, builds the places and caches them through `cachedList('board-places', …)` under the checklist, checklist poster and checklist data tags, warning when the value nears the data cache limit (see [Cache and revalidation](../architecture/cache-revalidation.md)).

## Rules

The rules (`rules.ts`, approved by the owner on 2026-12-23) are shared by the server and the browser:

- a post lasts 3 days (`POST_TTL_MS`); renewing gives it the same 3 days again;
- after it expires, its conversation stays readable, closed, for 7 more days (`CLOSED_THREAD_MS`) and is then deleted;
- `postPhase` says `live`, `closed` or `gone` by comparing dates: no process expires posts;
- at most 5 open posts per account (`MAX_OPEN_POSTS`), and only one visible post per target and server;
- a post's text is plain text up to 280 characters; with nothing written it is «Busco gente para esto.»;
- up to 7 people missing (with the author, a Dofus group is 8) and a level from 1 to 200;
- messages are 1 to 500 characters (`src/lib/conversations/limits.ts`);
- limits per member: 5 posts a day, 60 edits a minute (renew, complete, add or remove someone, delete, block, mark as read), 30 messages an hour, and the comments' report limit.

Messages, the report wait and the visibility conditions are shared with soul trades through `src/lib/conversations/`.

## Who sees what

`store.ts` decides visibility in the queries' conditions; `http.ts` filters nothing after reading:

- any account sees a post while it has not expired; an expired one exists only for its people, for 7 days;
- anything hidden (`hidden_by`) and anything by an account the panel blocked is seen by nobody, its author included; a panel block is either a comments block (`member_comment_block`) or a whole-account block (`member_block`), both checked through `barredByPanel` in `src/lib/comments/store.ts`, because a closed session's cookie still works for a few minutes;
- between two people with a block in either direction (`member_mute`), neither sees anything of the other;
- the messages are read only by the people of the conversation (`member_post_person`).

A post that is hidden, expired for the viewer or by someone blocked answers exactly like one that never existed (404). People appear by their character (name, class head and the level they gave), never by their account.

## Writing

Each write in `write.ts` is one transaction with the same lock order, so none waits for another that waits for it (see `src/lib/members/locks.ts`): the account (`holdMember`, so a deletion waits or the write finds it gone), the account's turn (`lockMemberComments`, the same one the panel's block takes, so posts are counted one at a time and nothing of theirs goes out while they are being blocked), then the post (`for update`). The first two come from the shared `takeTurn` in `src/lib/comments/store.ts`, which answers `false` for an account barred by the panel: such an account cannot publish, change or answer (403 `blocked`) and can only delete its posts. The time is read after the locks.

- **Publish** (`createPost`): Premium only, with a character that has a class and a server on the list. The level is asked once and kept on the character; a character without one answers `level_required`. A second visible post for the same target and server answers `already_posted` with its id, and a sixth open one `too_many_open`. The daily publish limit is spent last, so a refused post does not count. The author joins their own conversation.
- **Change** (`changePost`), author only: `renew` (Premium, also for an expired post, if it fits among the open ones), `full`, `reopen` (with every place taken it opens one more, up to a group of 8), and `join` or `remove` with the character of someone who answered: adding the last missing person marks the post full; removing someone does not reopen it.
- **Message** (`sendMessage`): the first message is the answer and enters the conversation with the character the member picks (`character_fixed` if they later try another). Nobody new enters a full post, but its people keep talking, except someone the author removed; an expired post is closed for everyone. «Quiero unirme» is a first answer already written (`JOIN_TEXT`); who joins is the author's decision.
- **Mark as read** (`markRead`): up to the `createdAt` of the last message shown, never backwards and never past now, so what arrived in between stays unread.
- **Delete** (`deletePost`): the author deletes the post with its conversation. If something in it awaits review, it is hidden by `author` instead, so the evidence stays until it is reviewed or swept.

`sweep` deletes in batches of 200 what nobody reads any more: posts 7 days past expiry, or, if they await review, at most 30 days later (`REPORTED_WAIT_MS`). It runs with use, at most once an hour per process, before a board request (the shared `sweeper` in `src/lib/members/sweeper.ts`); a failure goes to Sentry and does not spoil the request.

## API

Every route goes through `conversationRoute`, which is `memberRoute` with the switch and `Origin` on writes (see [Member accounts and sign-in](accounts-and-auth.md)): switch (404), `Origin` (403), session (401), the request (415, 413, 400), limit (429), then the database. Nothing is cached.

| Route | Does |
| --- | --- |
| `GET /api/tablero?place=&server=&kind=&q=&cursor=` | Open posts, newest first, 20 a page. `place` is `step:<stepId>` or `guide:<slug>`; its first page also names the place and what it offers. `q` searches the names of targets with open posts. |
| `GET /api/tablero/destinos?q=` | Targets by name, up to 12, for publishing from `/tablero`, where no step says it. |
| `GET /api/tablero/mios` | The member's posts and the conversations they are in, by latest activity. |
| `GET /api/tablero/novedades` | How many conversations have something unread, and the latest reply or «added you». |
| `GET /api/tablero/resumen?checklist=` or `?guide=` | How many look for people in each step or in the guide, on the server of the main character. One request per page. |
| `GET /api/tablero/[id]?before=` | The post and, only for its people, the conversation (100 messages a page). |
| `POST /api/tablero` | Publish. 201 with the post read back; refusals map to 403 (`premium_required`, `blocked`), 404 (`unknown_target`) or 409. |
| `PATCH /api/tablero/[id]` `{ action, personId? }` | Change, author only. |
| `DELETE /api/tablero/[id]` | Delete, author only. |
| `POST /api/tablero/[id]/mensajes` | Answer or continue the conversation. |
| `POST /api/tablero/[id]/visto` `{ until }` | Mark as read. |
| `POST /api/tablero/[id]/reporte` `{ reason, messageId? }` | Report the post or one of its messages. |
| `GET /api/tablero/bloqueos`, `PUT` / `DELETE /api/tablero/bloqueos/[personId]` | List, add or undo blocks. |

A write that succeeded answers with the post read back; if that reread fails it still answers success, because repeating the write would do it twice.

## Reports and blocks

`safety.ts` follows the comments' rules (see [Quest comments](quest-comments.md)): one report per person, and the third report that counts hides the post or message (`hidden_by: 'reports'`) until the panel looks at it. A report counts under the same `reporterCounts` condition as comments: its reporter's account was at least 3 days old when reporting and is not barred by the panel; other reports are stored and the panel sees them. Anyone can report a live post; an expired post and the messages, only its people. A block between the two does not prevent reporting, or blocking someone would be enough to stop them reporting what they already read. An account blocked by the panel can still report and block, but its reports never count towards hiding.

`mutePerson` blocks the person behind a character: neither sees the other's posts or messages and neither answers the other, and the blocked person is not told. Whoever was in a group of the other leaves it, and any soul trade they have running is cancelled (see [Soul trades](soul-trades.md)). Blocking and reporting send no live notice, since something vanishing at that moment would reveal the block. The Privacidad tab lists the blocks and undoes them (see [Member screens and account APIs](member-screens.md)); a block can be undone by its list id even after that character was deleted.

## Panel moderation

Moderators with `moderateComments` see the board in the comments queue (`src/components/admin/comments/`), with two tabs, «Reportados» and «Ocultos», and no «All»: what nobody reported is a private conversation. `moderation.ts` shows what was reported and, for a message, two messages on each side (`AROUND`), never the whole conversation. The queue tabs, the ordering, the surrounding messages, the write turn and the read and report route helpers are shared with the soul trades in `src/lib/conversations/` (`moderation.ts`, `http.ts`); what each item is and what an action does stays in each feature. The actions are hide, show, keep (clears the reports, only while visible) and delete. A post its author deleted while it awaited review, or one past its readable week, can only be deleted; deleting a message of such a post also deletes the post once nothing else in it awaits review. `moderateBoardAs` refuses everything while the board is off.

## Live notices and /api/me

After a confirmed change, message or deletion, `announce.ts` tells the conversation's people over the [live channel](../architecture/live-channel.md) (topic `tablero`), except the person who did it and anyone with a block with them, the author or the person added or removed. `/api/me` carries `board` with the unread count, the latest reply or addition, the levels of the member's characters and the live channel details, so the header's notice («Bruma te respondió», «Kiwi te sumó al grupo»; `ReplyNotice.tsx`, `Ping.tsx`) appears without another request.

## UI

- **Page slots.** Checklist steps (`StepDetail.tsx`, `data-board-step`) and quest guides (`QuestHeader.tsx`, `data-board-guide`, in the header's row of action buttons, `.qhead__acts`) are ISR and leave only an empty slot. `use-page-slots.tsx` downloads `BoardSlots` in its own chunk only when `/api/me` carries `board` and the page has a slot; it asks `/api/tablero/resumen` once for all the page's slots and draws «Buscar gente» with the count, and the side panel (`BoardPanel`, in `SidePanel`: beside the page on wide screens, over it on medium ones, a bottom sheet on phones) is downloaded on the first click.
- **/tablero** (`src/app/(frontend)/tablero/page.tsx`): `force-dynamic` and 404 while off. Its metadata comes from `placeMetadata` with `placeSeo.tablero`: indexable only while accounts are open to everyone (`membersMode` `on`), `noindex` in beta. With accounts open, a visitor without a session on plain `/tablero` gets `BoardLanding` (`src/components/community/Landing.tsx`, AU-32): what the board is, an interactive sample built from the real `PostRow` and thread parts over invented posts written in `src/components/community/sample-data.ts` (no member data is read), how it works, what a free account and Premium bring (with the `GiftLine` while the Christmas gift is open), «Crear cuenta gratis» and «Entrar» links back to `/tablero`, and a link to the soul trades when they are on; the page marks the `comunidad` section. A specific view (`?ver`, `?para`, `?anuncio`, `?publicar`), or any view in the closed beta, still goes through `requireMember` with the current view as `next`. The member board loads through `MemberBoard`, a `React.lazy` wrapper, so visitors download none of its code. `BoardPage` shows all posts or the member's (`?ver=mios`), filtered by place (`?para=`), with the chosen post beside the list or, on a phone, in its place (`?anuncio=`) and the publish form (`?publicar=1`); `board-url.ts` keeps that state in the URL, never the server, search or text.
- **Way back.** «Ver en grande» from a panel goes to `/tablero` and remembers in `sessionStorage` which step or guide it came from and its scroll (`return-way.ts`, `way-back.ts`), so returning lands at the same place with the panel open; it is used once and cleared on sign-out (`forgetAccountTraces`).
- **Drafts.** Half-written posts and messages survive closing the panel and the full navigations between panel and page (`use-draft.ts`, `sessionStorage`), and are cleared on sending and on sign-out.
- **Browser keys.** The board's and the soul trades' storage keys (drafts, way back, last notice seen) live in `src/lib/browser-storage/board-keys.ts`, apart from the site-wide `keys.ts`, so the board pages do not load every key of the site; they all start with `ta-web:tablero-` (`BOARD_PREFIX`), which `forgetAccountTraces` clears together at sign-out.
- The post form, threads and composer are separate chunks downloaded when used (`later.tsx`, `lazy-part.tsx`). «Publicar anuncio» downloads `Publish.tsx`, which bundles the Premium gate (`Gate.tsx`, shown to a free account instead of the form), the target picker and the form with their texts (`publish-strings.ts`).

## Data and the account

The tables are `member_post`, `member_post_person`, `member_post_message`, `member_post_report` and `member_mute` (migrations `20261223_121728_member_board` and `20261223_152221_member_board_left`), deleted in cascade with the member and their characters. «Descargar mis datos» carries the member's own posts, messages, conversations, reports and blocks through `boardForExport`, nothing others wrote; account deletion also deletes the board's rate-limit counters (`boardRateKeys`). See [Member screens and account APIs](member-screens.md#data-export-and-deletion).

## Tests

- Unit: `community-landing` (the visitor page reads nothing from members), `board-rules`, `board-logic`, `board-places`, `board-url`, `board-route`, `board-slots`, `board-panel`, `board-page`, `board-live`, `board-reply-notice`, `board-way-back`.
- Integration, against Postgres: `board-places`, `board-read-http`, `board-write-http`, `board-safety-http`, `board-moderation`, `board-account-data`, `admin-dashboard`.
- E2E (`cuentas` project): `cuentas-tablero`, `cuentas-comunidad` (the visitor landings).

## Related pages

- [Soul trades](soul-trades.md)
- [Live channel](../architecture/live-channel.md)
- [Member accounts and sign-in](accounts-and-auth.md)
- [Member screens and account APIs](member-screens.md)
- [Sign-up limits and blocks](sign-up-limits-and-blocks.md)
- [Quest comments](quest-comments.md)
