---
type: feature
title: Soul trades (/intercambios)
description: Soul trades (C2) behind TRADES_ENABLED, where members of one server swap the souls they have spare for the ones they lack through offers, counteroffers and a two-sided confirmation; its rules, timers, data, who is listed, API, lock order, blocks, reports, live notices and UI.
tags: [members, trades, souls, premium, moderation, conversations]
sources:
  - id: openwiki-source-7fdb201877824d554f987403
    resource: repo://src/app/(frontend)/intercambios/page.tsx
  - id: openwiki-source-ea96e8aa8083836e01ca0041
    resource: repo://src/components/checklist/SoulsParts.tsx
  - id: openwiki-source-d58eca813254ff8a783c195d
    resource: repo://src/components/community/Landing.tsx
  - id: openwiki-source-89adbedeb13374903e7f2cfe
    resource: repo://src/components/site/use-page-slots.tsx
  - id: openwiki-source-faeb43775665117dafa427eb
    resource: repo://src/components/trades/MemberTrades.tsx
  - id: openwiki-source-ac51b82b5b28292b2fe4793a
    resource: repo://src/lib/board/safety.ts
  - id: openwiki-source-c3290456d3cb09cb7509ab79
    resource: repo://src/lib/comments/store.ts
  - id: openwiki-source-1abf1f2f04ad3e2a11749775
    resource: repo://src/lib/members/account-http.ts
  - id: openwiki-source-99fc711bf9f63598f31ac500
    resource: repo://src/lib/members/account.ts
  - id: openwiki-source-418ceab72fa3e80425caa58a
    resource: repo://src/lib/members/device-report.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-55a33bc05ac9a9e853ca925e
    resource: repo://src/lib/members/summary.ts
  - id: openwiki-source-50e9982f86ed137bcc82e82f
    resource: repo://src/lib/trades/account.ts
  - id: openwiki-source-faae5fec3eaf04df67aeb94a
    resource: repo://src/lib/trades/announce.ts
  - id: openwiki-source-11cd0e47b98316794e69561e
    resource: repo://src/lib/trades/cancel.ts
  - id: openwiki-source-b568b1a1bfdbf248d20a81b1
    resource: repo://src/lib/trades/changes.ts
  - id: openwiki-source-f3d4bd8f46e919f2de13fd2a
    resource: repo://src/lib/trades/flag.ts
  - id: openwiki-source-e227de375745b81dedd843c3
    resource: repo://src/lib/trades/http.ts
  - id: openwiki-source-bf24e3a38dada7137bcb7a74
    resource: repo://src/lib/trades/limits.ts
  - id: openwiki-source-d7776f44adc52977de0cbcf8
    resource: repo://src/lib/trades/messages.ts
  - id: openwiki-source-1518fa90c6c3fe52be2258d0
    resource: repo://src/lib/trades/mine.ts
  - id: openwiki-source-a0e207aa9dcd777dc937922b
    resource: repo://src/lib/trades/moderation.ts
  - id: openwiki-source-edb7119c8079475523c16047
    resource: repo://src/lib/trades/news.ts
  - id: openwiki-source-48b64128c706e2053c1aa546
    resource: repo://src/lib/trades/offers.ts
  - id: openwiki-source-38ac574eb2e04557ac8feb10
    resource: repo://src/lib/trades/rules.ts
  - id: openwiki-source-571df4785145a689c8793f3f
    resource: repo://src/lib/trades/safety.ts
  - id: openwiki-source-08e98e3f29ee80d1abb99204
    resource: repo://src/lib/trades/settle.ts
  - id: openwiki-source-84ae343ca270398368fb7de8
    resource: repo://src/lib/trades/store.ts
  - id: openwiki-source-f294b1bd3a336a67cbc4eea6
    resource: repo://tests/integration/trade-confirm-http.test.ts
  - id: openwiki-source-b9722dbf755737f990c4cbd1
    resource: repo://tests/integration/trade-list-http.test.ts
  - id: openwiki-source-2b52d79f3c066dc5d4032568
    resource: repo://tests/integration/trade-match.test.ts
  - id: openwiki-source-72b5d39f1ac63fe36dbf986a
    resource: repo://tests/integration/trade-moderation.test.ts
  - id: openwiki-source-fa0848616366786981dfec7f
    resource: repo://tests/integration/trade-offers-http.test.ts
  - id: openwiki-source-552fc3e3e43b89814ea48a83
    resource: repo://tests/integration/trade-safety-http.test.ts
  - id: openwiki-source-14323c41cf3df08ab3a420bc
    resource: repo://tests/unit/trades-route.test.tsx
generated: { by: "claude-code", at: "2026-12-27T09:00:26.865Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Soul trades (/intercambios)

Soul trades (C2) let members swap the soul stones they have spare for the ones they lack, between characters of the same server. One person offers a trade (what they give and what they get), the other answers, counteroffers or accepts, and after doing the swap in the game each one confirms it. Nothing changes in anybody's soul list until the trade is accepted, and accepting only reserves the souls: each person's own confirmation changes only their own list. It reuses the notice board's conversations, blocks, rate limits and live channel (see [Notice board](notice-board.md)) and keeps everything in the members Postgres tables.

```
souls checklist (ISR, empty [data-trades] slot)
   └─ TradeSlot (lazy, signed in) ── GET /api/intercambios/resumen
        └─ side panel (TradePanel) ──┐
/intercambios (TradesPage) ──────────┴─ GET /gente, /lista, /, /[id] ─► lib/trades/store.ts, mine.ts
                                       POST /, /[id]/oferta, /estado ─► lib/trades/offers.ts, settle.ts
                                                                     └─ announce ─► live channel
panel: comments queue, ?ver=intercambios ─► lib/trades/moderation.ts
```

## Switch

`tradesEnabled` (`src/lib/trades/flag.ts`) is true only with member accounts on and `TRADES_ENABLED=1`. Off, every `/api/intercambios` route answers 404, `/intercambios` is `notFound()`, `/api/me` carries no `trades` and the souls checklist downloads nothing for its slot.

## Rules and timers

The rules were approved by the owner on 2026-12-23 and live in `src/lib/trades/rules.ts` and `limits.ts`. The server decides them on every request.

- **Who can do what.** Publishing one's spare souls (the list others see) and seeing two-way fits need Premium; offering, answering and closing a trade are for any account.
- **Sides.** Each side holds 1 to 12 distinct souls of the tradable catalogue (`MAX_SOULS_PER_SIDE`, `parseSide`); an optional note is plain text of at most 280 characters (`OFFER_NOTE_MAX_CHARS`, `parseNote`).
- **What a character offers** is `count − 1 − held − promised` for each soul (`offeredCount`): one copy stays, the member can hold some back (`member_trade_hold`), and souls promised in an accepted trade the character has not confirmed are taken out.
- **Timers.** 3 days to answer each offer, restarted by a counteroffer (`TURN_TTL_MS`); 7 days to confirm an accepted trade (`CONFIRM_TTL_MS`); a closed trade's conversation stays readable 7 more days (`CLOSED_TRADE_MS`); a list stops showing if its owner has not been seen in 14 days and comes back when they return (`LIST_HIDDEN_AFTER_MS`); at most 10 open offers made per account (`MAX_OPEN_TRADES`).
- **Rate limits** (`TRADE_LIMITS`, with `takeLimit`/`overLimit`): new offers 20 a day (`trade-offers`), edits 60 a minute (counteroffers, state changes, the list, messages and marking read; `trade-edits`), searches 60 a minute (people and the summary; `trade-searches`), other reads 240 a minute (`trade-reads`), messages the conversations' `MESSAGE_LIMIT` (`trade-messages`) and reports the comments' `REPORT_LIMIT` (`trade-reports`).
- **Statuses.** `open`, `accepted`, `done`, `rejected`, `withdrawn`, `cancelled`, `expired`, `unconfirmed` and `disputed`. Expiry is not written by any job: `tradeState` compares `expires_at` with the current time, so an `open` trade past it reads as `expired` and an `accepted` one as `unconfirmed`. `tradePhase` says whether a trade is `live`, `closed` (its two people can still read it) or `gone` (time to delete it).
- **What confirming changes** (`confirmChanges`): with Premium, the confirmer's counts add what they receive and subtract what they give; without Premium there is no counter, so only the missing souls they receive are marked, and what they gave stays marked. `undoChanges` applies the difference back on the current counts, not the old number, since the list may have changed since.
- **When someone was seen** is only ever said as today, this week or nothing (`seenBucket`), never the exact time.
- Report reasons are the comments' reasons plus `cheat` (`TRADE_REPORT_REASONS`).

## Data

Migrations `20261223_211341_member_soul_trades` and `20261223_232320_member_trade_reviews` add the tables (`src/lib/members/schema.ts`), all deleted in cascade with the member and their characters:

- `member_trade_list`: a character that publishes its spare souls, with `listed_at`.
- `member_trade_hold`: how many of a soul a character keeps back.
- `member_trade`: the trade, with the server, both members and characters, status, whose turn it is, the round, each side's confirmation and read times, `expires_at` and `closed_at`. A partial unique index on the least and greatest of the two character ids allows only one `open` or `accepted` trade per pair, whoever started it.
- `member_trade_item`: what each side gives in each round; earlier rounds stay, so what a counteroffer changed is computed by comparing rounds.
- `member_trade_event`: the conversation's messages and steps, with `hidden_by` for the panel.
- `member_trade_report`: one report per reporter per trade or message, with `reviewed_at`.
- `member_trade_change`: the before and after count per soul that a confirmation wrote, so it can be undone.

There is no copy of what anybody offers: `store.ts` computes it from the soul counts in `member_progress` minus holds minus promised souls (`offersOf`), adding and subtracting rows instead of joining tables because joins were slow with many accepted trades.

## Who appears in lists

The `listed` SQL in `store.ts` decides who the viewer can see: a published character on the viewer's server, with a class, of another account that has Premium, seen in the last 14 days (the latest of `listed_at`, the account's last session update and its last device sighting), not blocked by the panel (`barredByPanel`) and with no block between the two (`mutedWith`). Of other people only the character, what it offers and which of the viewer's spare souls it lacks ever come out, never the account or the rest of their progress.

`matchPeople` pages them 20 at a time (`PEOPLE_PAGE_SIZE`): first those who fit both ways, then those who only have souls the viewer lacks, then those who only need the viewer's spares, ordered inside each group by how many souls can be swapped evenly and then by the total. A free account's fits count only people who offer what it lacks. With `?alma=`, only those who offer that soul. `summarizeSouls` feeds the souls checklist: how many people offer each soul, how many fit, the faces of three (`FACES`), the offers waiting for an answer and how many of each spare the member keeps back.

## API

Every route goes through `guarded` in `src/lib/trades/http.ts`, which wraps `conversationRoute` (see [Notice board](notice-board.md)) with `tradesEnabled` and a sweeper that runs `sweep` at most once an hour per process, and loads the cached tradable souls. Reads that look at others need a character with a server: without one they answer 409 `server_required`, and the browser asks for it.

| Route | What it does |
| --- | --- |
| `GET /api/intercambios/resumen?profile=` | The souls checklist summary (search limit) |
| `GET /api/intercambios/gente?alma=&cursor=` | People who fit (search limit) |
| `GET /api/intercambios/gente/[profileId]` | One listed person |
| `GET /api/intercambios/lista` | The member's own list |
| `PUT /api/intercambios/lista` `{ profileId?, listed?, hold? }` | Publish or unpublish the list, or hold back souls; `premium_required` 403, `blocked` 403, `character_required`/`server_required` 409 |
| `GET /api/intercambios/novedades` | The same trade news `/api/me` carries |
| `GET /api/intercambios` | The member's trades, with any of their characters |
| `POST /api/intercambios` `{ profileId?, to, gives, gets, note? }` | A new offer (201) |
| `GET /api/intercambios/[id]?before=` | One trade and its conversation, only for its two people |
| `POST /api/intercambios/[id]/oferta` `{ round, gives, gets, note? }` | A counteroffer by whoever has the turn |
| `POST /api/intercambios/[id]/estado` `{ round, action }` | `accept`, `reject`, `withdraw`, `cancel`, or once accepted `confirm`, `undo`, `not_done` |
| `POST /api/intercambios/[id]/mensajes` `{ body }` | A message (201) |
| `POST /api/intercambios/[id]/visto` `{ until }` | Read up to that time (204) |
| `POST /api/intercambios/[id]/reporte` `{ reason, eventId? }` | Report the other person or one of their messages (204; `own` 403) |

Writes answer through `answer`: on success it tells the other person over the live channel (unless the change was quiet), reads the trade back and returns `progress`, the soul list entries that changed, which the page applies to its progress. Refusals map to statuses in `OFFER_STATUS`: `not_found` 404, `blocked` 403, `offer_limit` and `message_limit` 429 with `Retry-After`, and the rest (`already_open`, `too_many_open`, `souls_unavailable`, `same_offer`, `stale_round`, `closed`, `not_now`, `server_changed`, `list_full` and the character ones) 409. Every state change names the `round` the person saw, so acting on an old version is refused.

## Offer lifecycle

1. **Offer** (`makeOffer`, `offers.ts`). Refused when the account is blocked by the panel, the character has no class or no server, the other character is not listed for the viewer (`not_found`, checked after the viewer's own character so the error never reveals whether a hidden person exists), a trade between the two is already running (`already_open`, with its id), the member already has 10 open offers they made (`too_many_open`) or the souls are not available (`souls_unavailable`, with what is missing). The daily offer limit is taken last, so a refused offer does not spend it. The trade starts `open`, with the other person's turn and 3 days.
2. **Counteroffer** (`counterOffer`): only by whoever has the turn while open; it must change something (`same_offer`), saves a new round, passes the turn and restarts the 3 days.
3. **Accept, reject, withdraw, cancel** (`changeTrade`): accept and reject are for whoever has the turn, withdraw for the one who made the last offer, and cancel only for an accepted trade nobody has confirmed. Accepting checks that both characters are still on the same server (`server_changed`) and still have the souls, reserves them and starts the 7 days to do it in the game.
4. **Confirm, undo, not done** (`settle.ts`). Each person confirms only their own side, and their confirmation changes only their own list (`changes.ts`, through `writeEntries`, the same code that saves what the browser marks); the second confirmation makes the trade `done`. A read-only character (without Premium, every one but the first) can confirm but its list does not change. Undo reverts the person's own list and, while accepted, withdraws the confirmation; after the trade closed without both confirmations it only changes their list, quietly. «No se hizo» makes the trade `disputed` if the other person confirmed and `cancelled` otherwise. A list that would overflow refuses with `list_full` and rolls back the whole transaction.
5. **Expiry and cleanup.** Expiry is read from the date. `sweep` deletes trades 7 days after they closed or expired, with their conversation, or up to 30 more days (`REPORTED_WAIT_MS`) while a report awaits review, in batches of 200 that skip rows another transaction holds.

## Lock order

Every write is one transaction that takes its locks in the same order as the board and account deletion (`src/lib/members/locks.ts`), so none waits for another that waits for it: the accounts (`holdMember`, own first), the member's comment turn (`takeTurn`/`takeHeldTurn` from `src/lib/comments/store.ts`, which take `lockMemberComments` and then check `isBarred`, so their offers are counted one at a time and nothing of theirs goes out while the panel blocks them), the two characters by id (two trades that want the same last spare soul queue up), then the trade. Time, souls and blocks are read after the locks are held. Messages skip the characters, since they touch nobody's souls.

## Blocks and reports

`cancelTrades` (`cancel.ts`) cancels the running trades of a member when they can no longer go on: a panel block from the comments (`src/lib/comments/store.ts`) or from device reports (`src/lib/members/device-report.ts`), and a block between two people (`mutePerson`, `src/lib/board/safety.ts`), which cancels only the trades between them. Reserved souls go back on offer, and no step is left in the conversation, so nobody is told there was a block.

`mine.ts` shows a trade only to its two people; with a block between them, or the other person blocked by the panel, it does not exist for them. `reportTrade` (`safety.ts`) still works with a block between the two, so blocking someone does not stop a report of what was already read, and an account blocked by the panel can report too. One person can report only once, so nothing hides itself: the panel decides. Blocking a person from a trade uses the board's block route.

The panel moderates trades in the comments queue (`/admin/comentarios?ver=intercambios`, see [Quest comments](quest-comments.md)): `moderation.ts` shows what was reported and a few surrounding messages, never the whole conversation or anything nobody reported. The queue, the surrounding messages and the action types come from the shared helpers in `src/lib/conversations/moderation.ts`, the same the board uses; the seen and report routes parse their bodies through `readSeen` and `readReport` in `src/lib/conversations/http.ts`.

## Live notices and /api/me

`announce.ts` tells the other person over the [live channel](../architecture/live-channel.md) (topic `intercambios`) after a confirmed write, only if they can still see the trade; blocks and reports send nothing. `announceModerated` tells both people when the panel hides, shows or deletes a message. `tradeNews` (`news.ts`: unread trades, turns waiting and the latest unseen step or message) travels in `/api/me` (`src/lib/members/account.ts`), so the account menu and the header's trade notice (`TradeNotice.tsx`, never shown on `/intercambios` and never at the same time as the board's) need no extra request. `unseenTrades` (the latest unseen step of each trade, newest first) also feeds the «Resumen» tab of `/cuenta` (`src/lib/members/summary.ts`).

## UI

- **Souls checklist slot.** The souls checklist is ISR and leaves an empty `[data-trades]` slot (`SoulsParts.tsx`). `use-page-slots.tsx` downloads `TradeSlot` in its own chunk only when `/api/me` carries `trades` and the page has the slot. The button says what waits («Te toca responder», how many people fit, «Cambiar almas»); `marks.ts` paints «La ofrecen 3» on missing souls and «Ofreces 2» on spare ones on the checklist cards.
- **Panel and page.** The side panel (`TradePanel`) and `/intercambios` (`TradesPage`, loaded through the `React.lazy` wrapper `MemberTrades`) share the tabs «Gente», «Mis cambios» and «Mis almas», the offer form (`OfferForm.tsx`) and the trade view (`Trade.tsx`). `/intercambios` (`src/app/(frontend)/intercambios/page.tsx`) is `force-dynamic` and 404 while off. Its metadata comes from `placeMetadata` with `placeSeo.intercambios`: indexable only while accounts are open to everyone (`membersMode` `on`), `noindex` in beta. With accounts open, a visitor without a session on plain `/intercambios` gets `TradesLanding` (`src/components/community/Landing.tsx`, AU-32), which explains trades with an invented sample and links to the board when it is on; a specific view, or any view in the closed beta, goes through `requireMember` with the current view as `next`. «Ver en grande» and «Volver a la lista del Ocre» move between the two and keep the place (`way-back.ts`), as on the board.
- `DESIGN.md` («Soul trades») holds the visual rules and copy.

## Data and the account

«Descargar mis datos» carries the member's trade data through `tradesForExport` (`src/lib/trades/account.ts`), an allow list: who the other person is, what they wrote and who reported whom never come out. Account deletion also deletes the trade rate-limit counters (`tradeRateKeys`). See [Member screens and account APIs](member-screens.md#data-export-and-deletion).

## Tests

- Unit: `trade-rules`, `trade-notice`, `trades-logic`, `trades-form`, `trades-route`, `trades-slot`, `trades-page`, `community-landing`.
- Integration, against Postgres: `trade-match`, `trade-list-http`, `trade-offers-http`, `trade-confirm-http`, `trade-messages-http`, `trade-news`, `trade-safety-http`, `trade-moderation`, `trade-account-data`.
- E2E (`cuentas` project): `cuentas-intercambios`, `cuentas-comunidad` (the visitor landings).

## Related pages

- [Notice board](notice-board.md)
- [Souls checklist](../checklists/souls-checklist.md)
- [Live channel](../architecture/live-channel.md)
- [Progress sync](progress-sync.md)
- [Characters](characters.md)
- [Premium and billing](premium-and-billing.md)
- [Quest comments](quest-comments.md)
- [Sign-up limits and blocks](sign-up-limits-and-blocks.md)
