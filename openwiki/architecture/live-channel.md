---
type: architecture
title: Live channel and shared conversations
description: How the Server-Sent Events channel at /api/en-vivo tells signed-in tabs that a notice-board or soul-trade conversation changed, and the conversation core both features share.
tags: [architecture, live, sse, conversations, board, trades]
sources:
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-c02232aaa79db8898235c02d
    resource: repo://src/components/live/live.ts
  - id: openwiki-source-ea910b80ee079bc7b8430245
    resource: repo://src/components/live/parts.ts
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-2dcb4ef15a24888e2bf6e8b3
    resource: repo://src/instrumentation.ts
  - id: openwiki-source-e9dc144371429b423b6c235e
    resource: repo://src/lib/board/announce.ts
  - id: openwiki-source-c3290456d3cb09cb7509ab79
    resource: repo://src/lib/comments/store.ts
  - id: openwiki-source-b5d52013d9870122bb528921
    resource: repo://src/lib/conversations/announce.ts
  - id: openwiki-source-821693dfe791c2e90541636c
    resource: repo://src/lib/conversations/http.ts
  - id: openwiki-source-51c3acfc9719306008e72eb6
    resource: repo://src/lib/conversations/limits.ts
  - id: openwiki-source-f102629e9b5368baebfaebdb
    resource: repo://src/lib/conversations/rules.ts
  - id: openwiki-source-b9b96d8f2017fd2d89120ea5
    resource: repo://src/lib/conversations/store.ts
  - id: openwiki-source-1751d28de4d5d733977b7322
    resource: repo://src/lib/live/client.ts
  - id: openwiki-source-2822d981a93d66cf16b99eb8
    resource: repo://src/lib/live/flag.ts
  - id: openwiki-source-78289efac14e1b9dad94e210
    resource: repo://src/lib/live/http.ts
  - id: openwiki-source-31bb3429f9876a7624b31ed8
    resource: repo://src/lib/live/hub.ts
  - id: openwiki-source-56ac242ff1755ba25d783405
    resource: repo://src/lib/members/account-data.ts
  - id: openwiki-source-99fc711bf9f63598f31ac500
    resource: repo://src/lib/members/account.ts
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-9cd5f0e549014efee2aaf040
    resource: repo://src/lib/members/sweeper.ts
  - id: openwiki-source-9b0b1e3df71f4544f70e1451
    resource: repo://tests/unit/live-hub.test.ts
generated: { by: "claude-code", at: "2026-12-25T09:00:32.948Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
---

# Live channel and shared conversations

The notice board ([notice board](../members/notice-board.md)) and the soul trades ([soul trades](../members/soul-trades.md)) are both conversations between members. They share two things: a live channel that tells an open tab that something changed, and a small conversation core with the rules, SQL conditions and route wrapper that must not differ between them.

## The channel only says what changed

`GET /api/en-vivo` is a Server-Sent Events stream. A notice carries a `topic` (`tablero` or `intercambios`) and an `id`, never content: the page fetches the content again through its normal route, with that route's permissions. The stream emits four events: `listo` once on connect, `latido` every 25 seconds (Cloudflare cuts idle connections at 100 s), `cambio` with the change, and `fin` with the reason it ended (`sesion` or `pestanas`).

The channel exists only while the board or the trades are enabled. `LIVE_DISABLED=1` turns off only the channel: the route answers 204, which stops an `EventSource` from retrying on its own, and the pages catch up on reload. See [configuration](configuration.md) for the flags.

## Server side: the hub

`src/lib/live/hub.ts` keeps every open connection in the memory of the process, keyed by member, with one shared instance per process on `globalThis` because Next may bundle the module into several route chunks. While nothing happens a connection costs only its heartbeat; the hub never queries the database. Because the state is in process memory, a write on one replica would not reach a tab connected to another, which is why the Railway web service runs with one replica.

Limits protect the process:

- each connection lives a random 10–14 minutes, so the session is checked again on reconnect and none outlives its session by more than that;
- a member keeps at most 8 connections; when a ninth is admitted, the oldest is closed with `fin: pestanas`;
- the whole server accepts at most 3000; beyond that the route answers 503 with `Retry-After: 60` and reports to Sentry at most once an hour;
- a tab that stops reading is cut once 32 chunks are queued, instead of piling notices in memory.

Connections also close from outside. Better Auth's session `delete` hook calls `endSession`, so signing out, closing other devices or changing the password ends that session's streams. Blocking a member from the panel and deleting an account call `endMember`. On SIGTERM or SIGINT, `src/instrumentation.ts` calls `shutDown`, which closes every stream so Next's graceful shutdown does not wait on responses that never end on their own.

## The route

`handleLive` (`src/lib/live/http.ts`) answers 404 when neither feature is on, 204 when the channel is switched off and 401 without a session cookie. It registers the stream first and then checks the session in the database: the cookie cache would accept a session closed a few minutes ago, and a session closed right now is seen either by that query or by `endSession`. An expired session gets 401 and a member blocked in the panel gets 204. The response is sent with `no-transform` and `X-Accel-Buffering: no` so neither Next nor a proxy compresses or buffers it, and the stream closes when the request aborts.

## Who is told

Writers call `announcer` (`src/lib/conversations/announce.ts`) after their write is confirmed. With nobody connected it does not run the audience query at all; a failure while computing the audience goes to Sentry and never breaks the write. Each feature decides its audience: the board's `audienceOf` (`src/lib/board/announce.ts`) excludes whoever made the change and anyone with a block in either direction, and blocking or reporting announce nothing, since a conversation vanishing at that moment would reveal the block.

## Browser side

`/api/me` reports `live: true` for the board or trades part when the channel is on and the member is not blocked. Only then does `use-account-start.ts`, after the page has loaded, import `src/components/live/parts.ts`, one chunk for both features so a member with both does not download the channel twice.

`connectLive` (`src/lib/live/client.ts`) opens one `EventSource` per visible tab:

- it gives up on a connection without a first event in 8 s or silent for 60 s;
- it retries with a random, doubling wait capped at 5 minutes, and stops after 5 consecutive failures, logging one warning;
- a tab hidden for more than 30 s drops its connection and reconnects when it becomes visible again;
- after `fin: pestanas` it does not retry until the tab is viewed again; after `fin: sesion` it tries once.

`startLive` (`src/components/live/live.ts`) joins all live parts of a page onto that single connection. A change for its topic first re-reads the open conversation and marks it read, then asks its news route what is unread, and refreshes the lists last, so no dot announces what is already on screen. Changes that arrive meanwhile are merged into the next pass, and a failed pass is retried up to three times. `follow.ts`, loaded only when a conversation is on screen, scrolls to a new message when the end of the thread is in view and otherwise announces it below.

## Shared conversation core

`src/lib/conversations/` holds what the board and the trades must agree on:

- `rules.ts` and `limits.ts`: messages of 1 to 500 characters, at most 30 messages per member per hour in each place, and reported content waits up to 30 more days for review before it is deleted anyway;
- `store.ts`: the SQL conditions for visibility. A block between two members applies on the board and in the trades alike; written content is visible only when not hidden and when neither a panel block nor a mute stands between viewer and author. A panel block is either a comment block or a whole-account block (`barredByPanel` in `src/lib/comments/store.ts`), the same rule comments, the board and the trades use; marking read never moves backwards nor past now;
- `http.ts`: `conversationRoute` wraps `memberRoute` with the feature switch, checks the origin on non-GET requests, and runs the feature's sweep before handling the request through `sweeper` (`src/lib/members/sweeper.ts`, shared with the session cleanup), at most once an hour per process, so expired content is deleted without a separate service and a failed sweep never breaks the request.

## Tests

`tests/unit/live-hub.test.ts` covers the heartbeat, connection lifetimes, slow readers, closes and limits; `tests/unit/live-client.test.ts` covers reconnection and back-off; `tests/integration/live-http.test.ts` covers the route, the audiences, blocks and sign-out; `tests/e2e/cuentas-vivo.spec.ts` runs it in a browser.
