---
type: feature
title: Quest guide comments and moderation
description: Member comments at the end of quest guides, the /api/comentarios API with its rules, limits and check order, automatic hiding after three reports, the lazily loaded island and its closed-beta reveal, and the panel's moderation queue with member blocking, which also hosts the notice board and soul trade queues.
tags: [members, comments, moderation, api, payload-admin]
sources:
  - id: openwiki-source-4f7998a2b83ba389858e871b
    resource: repo://src/app/(frontend)/api/comentarios/miembro/route.ts
  - id: openwiki-source-eec436a9dcb7734a62bf153f
    resource: repo://src/collections/editorial-access.ts
  - id: openwiki-source-c46dfd6e94656494b7d9df7b
    resource: repo://src/collections/Users.ts
  - id: openwiki-source-d1f3d3a27f831c9028de8284
    resource: repo://src/components/admin/comments/actions.ts
  - id: openwiki-source-7834544f2cfc329896de2899
    resource: repo://src/components/admin/comments/CommentsView.tsx
  - id: openwiki-source-1181840c401cb36b31684d1e
    resource: repo://src/components/admin/comments/moderation.ts
  - id: openwiki-source-a9f8450a5d65f62dca59f0c3
    resource: repo://src/components/game/comments/beta-reveal.ts
  - id: openwiki-source-124014ac55853479eb854df7
    resource: repo://src/components/game/comments/call.ts
  - id: openwiki-source-7e4ac065f9073e6db906318c
    resource: repo://src/components/game/comments/CommentsIsland.tsx
  - id: openwiki-source-a64a6f33d44864940b91cc8b
    resource: repo://src/components/game/comments/CommentsSection.tsx
  - id: openwiki-source-80faa3b654a6c7f84d3bf18f
    resource: repo://src/components/game/comments/strings.ts
  - id: openwiki-source-63862d03660087d7fce77c81
    resource: repo://src/components/game/comments/thread.ts
  - id: openwiki-source-ebd8734e6104f67c2fabc00e
    resource: repo://src/components/game/comments/use-comments.ts
  - id: openwiki-source-2c139f34b50dd107e988159d
    resource: repo://src/components/game/PageEnhancements.tsx
  - id: openwiki-source-8a075b0b94ee775a58c998d6
    resource: repo://src/lib/board/write.ts
  - id: openwiki-source-0d7f0440de5916ec086fbcfe
    resource: repo://src/lib/comments/http.ts
  - id: openwiki-source-50b71163e62fbd03a17544c8
    resource: repo://src/lib/comments/rules.ts
  - id: openwiki-source-c3290456d3cb09cb7509ab79
    resource: repo://src/lib/comments/store.ts
  - id: openwiki-source-af84dd2a298d52e3b6418571
    resource: repo://src/lib/members/notes-http.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-92a85480fe567edbd36461e0
    resource: repo://tests/unit/comments-thread.test.ts
  - id: openwiki-source-5a812dc081a23fe7de2e691c
    resource: repo://tests/unit/comments-unsure.test.tsx
generated: { by: "claude-code", at: "2026-12-27T09:00:26.865Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-27T09:00:26.865Z
---

# Quest guide comments and moderation

Signed-in members can comment at the end of a quest guide. Comments publish at once; readers report abuse, three reports from accounts at least 3 days old hide a comment until the panel looks at it, and panel moderators hide, restore, delete or block. Comments belong to member accounts (see [Member accounts and sign-in](accounts-and-auth.md)) and live in member tables, so the guide page itself stays ISR and never reads them.

```
guide page (ISR) ── CommentsSection: title + empty mount ──┐
                                                           │ near the section (800px)
PageEnhancements ── import() CommentsIsland ── portal ─────┘
        │                    │
        │ beta: getMe first   │ GET/POST/PATCH/DELETE
        ▼                    ▼
  reveal only with      /api/comentarios ── http.ts ── store.ts ── member_comment, _report, _block
  a session                                                 ▲
                         /admin/comentarios ── moderation.ts┘ (panel users with the right)
```

## Data

Three tables in `src/lib/members/schema.ts`, all deleted in cascade with their member (see [Database](../data/database.md)):

- `member_comment`: author, `guide_id` (the `quest_guides` id, without a foreign key because that table is Payload's; a comment of a deleted guide shows nowhere), `body`, `status` (`published` or `hidden`), `hidden_by` (`reports`, `moderator` or `block`), `created_at`, `edited_at` and `reports_cleared_at` (reports before it were already reviewed). Indexed by guide, status and date for the guide's listing.
- `member_comment_report`: one report per comment and member (composite key), with a reason. The author never learns who reported.
- `member_comment_block`: members the panel blocked, with the panel user's id in `blocked_by`.

A comment is signed with the author's default character (its name and class head), never with the account name: commenting needs a character with a class (the provisional profile without a class does not count). Comments written before this rule by an account that still has no character show as «Miembro» until it creates one, without changing what is stored; only the panel's queue still shows such an author's account name.

## Rules

`src/lib/comments/rules.ts` holds the rules shared by the server and the island's character counter:

- A body is 1 to 1,000 characters (code points) with something visible, plain text (`parsePlainText`, which the [notice board](notice-board.md) reuses with its own maximum): line breaks are normalized to `\n`, C0 and C1 controls (except the line break) and text-direction marks and overrides are removed, runs of blank lines collapse to one, and the ends are trimmed. HTML stays text; nothing interprets it.
- The author can edit for 15 minutes and delete at any time.
- 5 comments per hour per member; 30 edits and deletions per minute in their own bucket; 20 reports per hour.
- Report reasons are `spam`, `offensive` and `other`.
- 3 active reports hide a comment automatically.
- Pages hold 20 comments, newest first, with a `<ms>_<uuid>` cursor.

## API

`src/lib/comments/http.ts` handles `/api/comentarios`. Every handler except the public thread runs through `memberRoute` (`src/lib/members/route.ts`), so every other response is `private, no-store`, and writes check, cheapest first: accounts on (404), same-site `Origin` (403), session (401), then JSON content type and an 8 KiB body (415, 413) and the body with no unknown keys (400) before the database work; edits and deletions take their rate limit before reading the body. Each limit has its own key (`comments`, `comment-edits`, `comment-reports`) in the shared `member_rate_limit` counter. Failures go through `replyToFailure`, so a member deleted mid-request gets 401 (see [Member accounts and sign-in](accounts-and-auth.md)). `readJson` (the 8 KiB body reader) is also used by the notice board routes.

- **`GET /api/comentarios?guide=<id>&before=<cursor>`** is the public thread, the same for everyone: a page of published comments with `viewer: { signedIn: false }`. It never reads the session, so the CDN can keep it with `public, max-age=0, s-maxage=60`. That minute is the longest a hidden, deleted or blocked comment still reaches visitors; the header has no `stale-while-revalidate` or `stale-if-error`, which would stretch it. It answers 404 unless accounts are fully open (`membersMode` is `on`): the closed beta has no public thread.
- **`GET /api/comentarios/miembro?guide=<id>&before=<cursor>`** (`handleMemberCommentsGet`, a `force-dynamic` route) is the same thread as a signed-in member sees it, `private, no-store`: `canWrite` (false when barred by the panel), their author signature (`null` without a character), and per comment whether it is their own, still editable, or already reported by them. It answers 404 with accounts off, 400 `invalid_guide`, and 401 without a session.
- **`POST /api/comentarios`** `{ guideId, body }` publishes. After validation it refuses members barred by the panel (403 `blocked`) and members without a character (409 `character_required`, like the notice board and soul trades), takes the hourly limit before asking Payload anything (so invented ids cannot cause unbounded queries), checks that the guide exists and is published (404 `unknown_guide`; `guidePublishedInPayload` is shared with the step-notes API, see [Step notes](step-notes.md)) and answers 201 with the comment. The insert runs in a transaction that first takes the account's turn (`takeTurn`: hold the member row, then the per-member comment lock that blocking also takes, then re-check the block), so a block that lands between the check and the insert still answers 403 `blocked`.
- **`PATCH /api/comentarios/[id]`** `{ body }` edits the author's own published comment inside the window (409 `edit_window_closed` after it), under the same turn and with the comment row locked `FOR UPDATE` so a comment hidden at the same moment is not edited; a barred member gets 403 `blocked`, but can still delete their own comments.
- **`DELETE /api/comentarios/[id]`** deletes the author's own comment (204, or 404).
- **`POST /api/comentarios/[id]/reporte`** `{ reason }` reports someone else's published comment (403 `own_comment` for one's own). Repeating a report counts once and answers the same 204. The report runs in a transaction that locks the comment row, so two simultaneous reports cannot skip the threshold; when 3 active reports come from accounts that were at least 3 days old when they reported (`MIN_REPORTER_AGE_MS`) and are not barred by the panel, the comment becomes `hidden` with `hidden_by = reports`. A report also stops counting while its reporter is barred by the panel. Both conditions live in `reporterCounts`, which the notice board uses too. Reports from newer or barred accounts are still stored and shown to the panel, but they do not count toward the threshold, so three fresh accounts cannot hide anyone's comment.

## The guide island

`CommentsSection` (`src/components/game/comments/CommentsSection.tsx`) renders at the end of a quest guide only the title, a subtitle and an empty mount with the guide id; with accounts off it renders nothing. `PageEnhancements` loads `CommentsIsland` with `import()` when an `IntersectionObserver` sees the section within 800px, and paints it through a portal (see [Design system components](../frontend/design-system-components.md) and [Guide page](../frontend/guide-page.md#comments)). The island uses only React and `fetch`, without `react-dom/client` and with only the dialog and toast from `src/components/ui/` (one for the whole site), because guide pages sit near the 155 KB JavaScript budget. A signed-in member without a character reads the thread and, instead of the composer, sees «Crea tu personaje para comentar.» with a «Crear mi personaje» link to `/cuenta/bienvenida` that returns to the comments; a 409 `character_required` on publishing (the character was deleted with the guide open) shows the same notice.

In the closed beta the section arrives `hidden` in the ISR HTML, so visitors and crawlers see nothing. `beta-reveal.ts` asks the page's shared session lookup (`getMe` in `src/lib/site/me.ts`, the one `AccountSlot` uses) and unhides the section only for a signed-in member; without a session, on error or offline it stays hidden.

`thread.ts` chooses which thread the island reads. `isMember` asks `getMe`, or answers "not a member" at once when no cookie hints at a session (`MAY_HAVE_SESSION`), and gives up after `WAIT_MS` (3 s, the same cap as ads) with "unknown". `requestThread` reads the member thread for a member; for an unknown viewer it tries the member thread within the same 3 s and falls back to the public thread, which the CDN serves even if the app does not answer, read with the browser's default cache so its one-minute `Cache-Control` applies. A 401 from the member thread (a session that ended) also falls back and marks the viewer as not a member. When the first page had to fall back for any other reason, the answer is `unsure`: the island shows the public comments with «No pudimos comprobar tu cuenta.» and a retry instead of inviting the reader to sign in, and «Ver más» keeps reading the public thread. `use-comments.ts` keeps whether the viewer is a member in a ref, so later pages do not ask again. `call.ts` sends requests through `apiFetch` (`src/lib/site/api-fetch.ts`, which never throws and answers status 0 offline) and writes (publish, edit, delete, report) with `keepalive`, so closing the tab right after a click still delivers them; the notice board and soul trade islands call the same `call`.

The island is split into the thread hook (`use-comments.ts`), `CommentItem`, `Composer` and `ReportForm`. It lists comments, shows ages that refresh every minute (`use-now.ts`), offers a «…» menu per comment (edit within the window, delete, report) that closes with Escape, an outside click or focus leaving, and reports through a native `<dialog>` with the reason as radios.

## Panel moderation

«Comentarios» is a custom Payload view at `/admin/comentarios` (`src/components/admin/comments/CommentsView.tsx`). A custom view gets neither a session check nor the panel template by itself, so the view adds both. Only users who can moderate see the queue: administrators, and panel accounts with the «Moderar comentarios» checkbox (`moderateComments` on users, which only an administrator can set; `canModerateComments` in `src/collections/editorial-access.ts`). For anyone else the database is never queried. The panel menu shows the number of comments waiting for review. See [Admin panel](../cms/admin-panel.md).

The same view hosts the other moderation queues when their switches are on: `?ver=tablero` for the [notice board](notice-board.md#panel-moderation) and `?ver=intercambios` for [soul trades](soul-trades.md). Those sections have only **Reportados** and **Ocultos**, because everything else in them is a private conversation, and the view shows each section's pending count (`pendingBySection`, left out on error). With both switches off they are not named. The «Moderar comentarios» checkbox grants all three, and its description in the user form names what it currently covers.

- Tabs are links: **Reportados** (comments with active reports, or auto-hidden and not yet reviewed), **Ocultos** and **Todos**, newest first.
- Row actions: hide, show again, «Está bien, dejarlo» (keep, which clears the reports) and delete. The first three mark the existing reports as reviewed. Keep applies only to a comment still published: if reports hid it after the queue was opened, nothing changes and the moderator is asked to reload.
- **Block** stops a member from commenting (and from writing on the notice board) and hides their published comments with `hidden_by = block`. It also cancels whatever the member had agreed in soul trades, which unblocking does not bring back, and ends their open live connections (`endMember`). It holds the member row first and retries on a deadlock, because it can cross another account's deletion. **Unblock** lets them comment again and shows the comments the block hid; those hidden by reports or a moderator stay hidden. Neither changes anything when repeated. While the author is blocked, nothing of theirs can be shown again, and the row offers «Desbloquear» instead of «Bloquear» and no «Volver a mostrar».
- What a barred member wrote is filtered out of the thread, out of reporting and, in the export, marked hidden, through `barredByPanel` (`store.ts`), which counts both a comments block and a whole-account block from `/admin/dispositivos` (see [Sign-up limits and blocks](sign-up-limits-and-blocks.md)). A whole-account block hides the member's comments only while it lasts; unblocking brings back what was not hidden for another reason. The notice board and soul trades check the same rule.
- Block, unblock and show again take a per-member lock inside the transaction, so a «show again» that races a block cannot publish a blocked member's comment. Unblock first locks the member row (`holdMember`, in the order `src/lib/members/locks.ts` sets) and does nothing if the member is gone.

The actions are server actions (`actions.ts`). A server action is a POST anyone can send by hand, so each call re-reads the panel user from Payload's cookie and `moderation.ts` re-checks the right to moderate. A member session opens nothing here, because members are not Payload users. `src/lib/admin/comments-queue.ts` holds the pure functions for each row's label and buttons and for updating the list after an action, so leaving rows animate out.

## Account data

The account export includes the member's comments (hidden ones too) and the reports they filed, never who reported theirs. Deleting the account removes comments, reports and the block row by cascade, plus the member's comment, edit and report rate-limit counters (see [Member screens](member-screens.md#data-export-and-deletion)).

## Tests

- Unit: `comment-rules`, `comments-section`, `comments-island-logic`, `comments-thread`, `comments-unsure` (the public fallback when the account cannot be checked, and the create-a-character notice), `comments-call`, `comments-view`, `comments-queue-overlap`, `comment-actions`, `admin-comments-queue`.
- Integration, against Postgres: `member-comments`, `member-comments-http`, `comment-moderators`.
- E2E: `cuentas-comentarios.spec.ts` (the `cuentas` project) and `panel-comentarios.spec.ts`.

## Related pages

- [Member accounts and sign-in](accounts-and-auth.md)
- [Member screens](member-screens.md)
- [Guide page](../frontend/guide-page.md)
- [Admin panel](../cms/admin-panel.md)
- [Database](../data/database.md)
