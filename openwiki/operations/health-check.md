---
type: api
title: Health and readiness endpoints
description: The public GET /api/health liveness route, which answers 503 while a new process warms its cache and never loads Payload or touches the database, and GET /api/ready, which pings Postgres with bounded time and without poisoning the pool; their response contracts, the single-flight database check, and who calls each.
tags: [operations, health-check, api, postgres, monitoring]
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
  - id: openwiki-source-2dcb4ef15a24888e2bf6e8b3
    resource: repo://src/instrumentation.ts
  - id: openwiki-source-7ee5f67e4729f9c954d220a0
    resource: repo://src/lib/deploy/liveness.ts
  - id: openwiki-source-e4c45fef8bde031392e92296
    resource: repo://src/lib/deploy/readiness.ts
  - id: openwiki-source-f40b47e555c1c1284cbbaabf
    resource: repo://src/lib/deploy/warming.ts
  - id: openwiki-source-347eb000e18281022fd8e505
    resource: repo://src/lib/site/warm-up.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-a493eb920ff6a7f8859a6c69
    resource: repo://tests/e2e/smoke.spec.ts
  - id: openwiki-source-bf91a85433a2b4f753ed6ec4
    resource: repo://tests/unit/health.test.ts
  - id: openwiki-source-a1c0ffa5bc07218f51606c8e
    resource: repo://tests/unit/ready.test.ts
generated: { by: "claude-code", at: "2026-12-29T09:00:17.992Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-29T09:00:17.992Z
---

# Health and readiness endpoints

Two public Next route handlers report on a running app. They are not Payload custom endpoints: Payload does not start when Postgres is down at boot, and as Payload endpoints both answered Payload's `500` in that case. `src/payload.config.ts` says so where the other endpoints are registered. The logic lives in `src/lib/deploy/`.

- `GET /api/health` (`src/app/(frontend)/api/health/route.ts`, logic in `src/lib/deploy/liveness.ts`) is the liveness check: the process answers and has finished warming its cache, with the version and commit it serves. It never touches the database and never imports Payload, its config or anything that reaches the database, so it answers even when the server started without a database.
- `GET /api/ready` (`src/app/(frontend)/api/ready/route.ts`, logic in `src/lib/deploy/readiness.ts`) is the readiness check: the same, plus a database ping.

Both routes export `dynamic = 'force-dynamic'`, so they are never rendered at build time with the version and commit of the build.

## Why two endpoints

Until 2026-11-13 `/api/health` pinged the database on every call. The uptime monitors called it every few minutes, and a query on each call kept the Neon compute from scaling to zero; on 2026-11-13 that used up the quota and took dev and production down. Since then `/api/health` only says the process responds, and the database check lives in `/api/ready`. The database has been the project's Railway Postgres since 2026-12-04: production's never sleeps, so its uptime monitor may call `/api/ready` every 3 minutes. In dev nothing periodic calls either endpoint: dev sleeps when idle, and so does its database.

A database that does not answer still stops a deploy: Railway runs `pnpm migrate:deploy` before the new version starts, which waits up to 2 minutes for the database and then migrates, and fails without a connection (see [Deployment and releases](deployment.md)).

## Contract

`GET /api/health` returns `200` with `{ "status": "ok", "version": "<release version>", "commit": "<sha or dev>" }`. While a freshly started process on Railway is still warming its cache it returns `503` with `"status": "starting"` and the same version and commit.

### Warm-up

On Railway, `register` in `src/instrumentation.ts` starts `warmUp` (`src/lib/site/warm-up.ts`), which reads the home page, the search index and each checklist page from the process itself before visitors arrive (see [Cache and revalidation](../architecture/cache-revalidation.md)). Meanwhile `setWarmingUp(true)` sets a flag in `src/lib/deploy/warming.ts`, kept on `globalThis` because Next loads the instrumentation and the routes separately, and `checkLiveness` answers `503` while `isWarmingUp()` is true. Railway waits for a `200` before moving traffic, so the previous version keeps serving until the new one has a warm cache. The flag is cleared in `finally` after at most `WARM_UP_LIMIT_MS` (60 s, half of Railway's 120 s health check timeout), so a slow or failed warm-up never keeps the process out. `warming.ts` has no imports, so the health route still loads neither Payload nor the database. Outside Railway the warm-up does nothing and the endpoint answers `200` from the start. It only helps when there is a previous version to keep serving: a `railway restart` stops the old process first.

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
| Railway | `/api/health` | Service health check (`healthcheck: '/api/health'`, 120 s timeout). A new deploy only receives traffic once the process answers `200`, after its warm-up |
| `Smoke de dev` workflow | `/api/health` | Polls until `commit` equals the deployed SHA before running the smoke suite |
| `Release` workflow | `/api/health` | Polls production until `commit` equals the tagged SHA |
| `@smoke` Playwright tests | both | `/api/health`: `200`, `no-store`, `status` `ok`, a `commit` string and no `db` field. `/api/ready`: `200`, `no-store`, with `status` and `db` both `ok` |
| Uptime monitors (Better Stack) | both | Two monitors on production every 3 minutes, with email alerts. `/api/health` is down when the body lacks `"status":"ok"` (the web does not answer, or a process restarted in place is still warming its cache); `/api/ready` is down when the body lacks `"db":"ok"` (the web does not reach the database). When only the second alerts, look at Postgres. Dev has no monitor: it sleeps when idle (Railway's `sleepApplication`, see [Deployment](deployment.md)), and a ping every 3 minutes would keep it awake |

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

- `tests/unit/health.test.ts`: `checkLiveness` answers `200` with version and commit and says nothing about the database, and `503` with `status` `starting`, the commit and `no-store` while the warming flag is set; the health route is `force-dynamic`, answers with the deployed version and commit and `no-store`, and loads exactly `package.json`, the route, `liveness.ts`, `commit.ts` and `warming.ts`: the test walks the route's runtime imports (also `import()` and `require()`), and a new import there fails it, so Payload, its config or the database never sneak in; `resolveCommit` (Railway's SHA wins, then `GIT_COMMIT_SHA`, then `dev`; blank values count as missing); `resolveVersion` (`APP_VERSION` wins and is trimmed; missing or blank falls back to the `package.json` version).
- `tests/unit/ready.test.ts` uses fake pools and timers: `checkReady` answers `200` with version and commit, `503` without error details on failure or timeout, and shares one check between simultaneous requests; `pingPool` sets the local statement timeout and returns the client to the pool, destroys the client when the query times out, and destroys a client that arrives after the acquisition timeout without running any query; the ready route answers `200` when Payload starts and its database answers, and `503` with the bare body and `no-store` when Payload cannot start, logging the error.
- `tests/e2e/smoke.spec.ts` runs both checks against a deployed URL (see [Deployment and releases](deployment.md#reusable-smoke-workflow)).

## Related pages

- [Deployment and releases](deployment.md)
- [Dev environment: public, never indexed](dev-gate.md)
- [Request pipeline](../architecture/request-pipeline.md)
