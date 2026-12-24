---
type: api
title: Health and readiness endpoints
description: The public GET /api/health liveness route, which never loads Payload or touches the database, and GET /api/ready, which pings Postgres with bounded time and without poisoning the pool; their response contracts, the single-flight database check, and who calls each.
tags: [operations, health-check, api, postgres, monitoring]
verified:
  - by: openwiki/0.4.3
    at: 2026-12-24T11:00:20.272Z
sources:
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-2615540ec7553288b52f775d
    resource: repo://docs/legacy/infra.md
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-f360caa73852aff62a028b6d
    resource: repo://src/app/(frontend)/api/health/route.ts
  - id: openwiki-source-2967c9d4785a7dbba77b5dd1
    resource: repo://src/app/(frontend)/api/ready/route.ts
  - id: openwiki-source-7ee5f67e4729f9c954d220a0
    resource: repo://src/lib/deploy/liveness.ts
  - id: openwiki-source-e4c45fef8bde031392e92296
    resource: repo://src/lib/deploy/readiness.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-a493eb920ff6a7f8859a6c69
    resource: repo://tests/e2e/smoke.spec.ts
  - id: openwiki-source-bf91a85433a2b4f753ed6ec4
    resource: repo://tests/unit/health.test.ts
  - id: openwiki-source-a1c0ffa5bc07218f51606c8e
    resource: repo://tests/unit/ready.test.ts
generated: { by: "claude-code", at: "2026-12-24T11:00:20.272Z" }
---

# Health and readiness endpoints

Two public Next route handlers report on a running app. They are not Payload custom endpoints: Payload does not start when Postgres is down at boot, and as Payload endpoints both answered Payload's `500` in that case. `src/payload.config.ts` says so where the other endpoints are registered. The logic lives in `src/lib/deploy/`.

- `GET /api/health` (`src/app/(frontend)/api/health/route.ts`, logic in `src/lib/deploy/liveness.ts`) is the liveness check: the process answers, with the version and commit it serves. It never touches the database and never imports Payload, its config or anything that reaches the database, so it answers even when the server started without a database.
- `GET /api/ready` (`src/app/(frontend)/api/ready/route.ts`, logic in `src/lib/deploy/readiness.ts`) is the readiness check: the same, plus a database ping.

Both routes export `dynamic = 'force-dynamic'`, so they are never rendered at build time with the version and commit of the build.

## Why two endpoints

Until 2026-11-13 `/api/health` pinged the database on every call. The uptime monitors called it every few minutes, and a query on each call kept the Neon compute from scaling to zero; on 2026-11-13 that used up the quota and took dev and production down. Since then `/api/health` only says the process responds, and the database check lives in `/api/ready`. The database has been the project's Railway Postgres since 2026-12-04: production's never sleeps, so its uptime monitor may call `/api/ready` every 3 minutes. In dev nothing periodic calls either endpoint: dev sleeps when idle, and so does its database.

A database that does not answer still stops a deploy: Railway runs `pnpm migrate:deploy` before the new version starts, which waits up to 2 minutes for the database and then migrates, and fails without a connection (see [Deployment and releases](deployment.md)).

## Contract

`GET /api/health` always returns `200` with `{ "status": "ok", "version": "<release version>", "commit": "<sha or dev>" }`.

`GET /api/ready`:

| Database | Status | Body |
|---|---|---|
| Answers within 2 s | `200` | `{ "status": "ok", "db": "ok", "version": "<release version>", "commit": "<sha or dev>" }` |
| Fails, times out, or Payload cannot start | `503` | `{ "status": "error", "db": "error" }` |

Every response from both has `Cache-Control: no-store`.

Both are public, so they never include error messages, stack traces or anything secret. The readiness failure body is deliberately bare: the underlying error could contain the database URL. When `getPayload` throws (Payload could not start, usually because the database was already down at boot), the ready route logs the error on the server and answers `notReady()`, the same `503`. Payload's first start happens outside the 2 s budget, which covers only the ping.

`commit` comes from `resolveCommit`, which returns the deployed commit (`deployedCommit` in `src/lib/deploy/commit.ts`: `RAILWAY_GIT_COMMIT_SHA`, then `GIT_COMMIT_SHA`) or `dev` when neither is set or both are blank. `version` comes from `resolveVersion`: `APP_VERSION` (trimmed), which the release workflow sets in production to the tag's version without the `v`, or the `package.json` version (`0.0.0`) when it is missing or blank, as in dev and local runs. `deployedInfo(process.env)` in `liveness.ts` builds both, and both routes use it.

## Who uses them

| Consumer | Endpoint | How |
|---|---|---|
| Railway | `/api/health` | Service health check (`healthcheck: '/api/health'`, 120 s timeout). A new deploy only receives traffic once the process answers |
| `Smoke de dev` workflow | `/api/health` | Polls until `commit` equals the deployed SHA before running the smoke suite |
| `Release` workflow | `/api/health` | Polls production until `commit` equals the tagged SHA |
| `@smoke` Playwright tests | both | `/api/health`: `200`, `no-store`, `status` `ok`, a `commit` string and no `db` field. `/api/ready`: `200`, `no-store`, with `status` and `db` both `ok` |
| Uptime monitors (Better Stack) | both | Two monitors on production every 3 minutes, with email alerts. `/api/health` is down when the body lacks `"status":"ok"` (the web does not answer); `/api/ready` is down when the body lacks `"db":"ok"` (the web does not reach the database). When only the second alerts, look at Postgres. Dev has no monitor: it sleeps when idle (Railway's `sleepApplication`, see [Deployment](deployment.md)), and a ping every 3 minutes would keep it awake |

In the dev environment both answer like every other route, with the `noindex` header (see [Dev environment: public, never indexed](dev-gate.md)).

## How the database ping works

`pingPool(pool, timeoutMs)` in `readiness.ts` uses the Postgres adapter's `pg` pool directly and bounds the time at both ends. The ready route takes the pool from `getPayload({ config })`'s `db` and calls it with `READY_TIMEOUT_MS` (2000 ms).

1. **Acquire** a client with a 2 s timeout. If acquisition times out, the client may still arrive later; when it does it is released with `release(true)`, which destroys it instead of returning it to the pool.
2. **Query** inside a transaction: `begin`, `set local statement_timeout = '<timeout>ms'`, `select 1`, `commit`. `set local` scopes the limit to that transaction, so it never sticks to a pooled connection. The whole sequence is also wrapped in the same client-side timeout.
3. **Release**: a healthy client goes back to the pool; one that failed or timed out is destroyed (`release(true)`). A stuck or broken connection never returns to the pool to be handed to a real request.

`withTimeout` races the work against a timer and always clears the timer.

## Single flight

A module-level `inFlight` promise in `readiness.ts` holds the database check in progress. Concurrent requests await that same promise instead of starting their own ping, so a hung database plus monitors that keep polling does not pile up connections. The promise resolves to a boolean, not a `Response`, because a response body can only be read once; each request builds its own response. The promise is cleared in `finally`, so the next request after it settles starts a fresh check.

## Tests

- `tests/unit/health.test.ts`: `checkLiveness` answers `200` with version and commit and says nothing about the database; the health route is `force-dynamic`, answers with the deployed version and commit and `no-store`, and loads exactly `package.json`, the route, `liveness.ts` and `commit.ts`: the test walks the route's runtime imports (also `import()` and `require()`), and a new import there fails it, so Payload, its config or the database never sneak in; `resolveCommit` (Railway's SHA wins, then `GIT_COMMIT_SHA`, then `dev`; blank values count as missing); `resolveVersion` (`APP_VERSION` wins and is trimmed; missing or blank falls back to the `package.json` version).
- `tests/unit/ready.test.ts` uses fake pools and timers: `checkReady` answers `200` with version and commit, `503` without error details on failure or timeout, and shares one check between simultaneous requests; `pingPool` sets the local statement timeout and returns the client to the pool, destroys the client when the query times out, and destroys a client that arrives after the acquisition timeout without running any query; the ready route answers `200` when Payload starts and its database answers, and `503` with the bare body and `no-store` when Payload cannot start, logging the error.
- `tests/e2e/smoke.spec.ts` runs both checks against a deployed URL (see [Deployment and releases](deployment.md#reusable-smoke-workflow)).

## Related pages

- [Deployment and releases](deployment.md)
- [Dev environment: public, never indexed](dev-gate.md)
- [Request pipeline](../architecture/request-pipeline.md)
