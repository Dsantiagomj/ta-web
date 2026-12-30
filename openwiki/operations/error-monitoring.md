---
type: operations
title: Error monitoring with Sentry
description: Server-only error reporting to Sentry, when it turns on, how events are tagged with environment and release, what data collection is switched off, and how build-time source map upload works.
tags: [observability, sentry, errors, privacy]
sources:
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-2615540ec7553288b52f775d
    resource: repo://docs/legacy/infra.md
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-fca54d456ab0ce8df7083ec2
    resource: repo://scripts/payload-script.ts
  - id: openwiki-source-79bd1fcbc3a1d0c1d9f5aa2d
    resource: repo://scripts/refresh-game-data-task.ts
  - id: openwiki-source-13a4a70459b559cdd8e4d8fd
    resource: repo://scripts/refresh-game-data.ts
  - id: openwiki-source-2dcb4ef15a24888e2bf6e8b3
    resource: repo://src/instrumentation.ts
  - id: openwiki-source-3ecceaa51d1174812c5f55b1
    resource: repo://src/lib/members/email-quota.ts
  - id: openwiki-source-6802397cf50b41492fd68023
    resource: repo://src/lib/members/email-webhook.ts
  - id: openwiki-source-61c3e0ae205e4cdb6fdcc2de
    resource: repo://src/lib/monitoring/alert.ts
  - id: openwiki-source-a0ebbbd32a31e062a5f73c71
    resource: repo://src/lib/monitoring/script-errors.ts
  - id: openwiki-source-77a4e91cbc7fe712a219148e
    resource: repo://src/lib/monitoring/scrub.ts
  - id: openwiki-source-c31449ae998e78dd836b84bc
    resource: repo://src/lib/monitoring/sentry.ts
  - id: openwiki-source-e8fe0911f29b967231536931
    resource: repo://src/lib/site/error-cache.ts
  - id: openwiki-source-2cfe7f970166452219059a29
    resource: repo://src/lib/site/raw-query.ts
  - id: openwiki-source-7b3622645d9508310c14db47
    resource: repo://tests/unit/next-config.test.ts
  - id: openwiki-source-0707d7cb81dc1e990def73d8
    resource: repo://tests/unit/script-errors.test.ts
  - id: openwiki-source-62048cd47900a7a4048ed58c
    resource: repo://tests/unit/sentry-options.test.ts
  - id: openwiki-source-76c8c671f368baddd4f36987
    resource: repo://tests/unit/sentry-scrub.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Error monitoring with Sentry

Server errors from the deployed `dev` and `production` environments go to Sentry (org `dsmjdev`, project `ta-web`, US region). Nothing else is sent: no browser errors, no performance traces, no local or CI events.

## Scope: server only

- `src/instrumentation.ts` initializes the SDK only when `NEXT_RUNTIME` is `nodejs`. There is no `instrumentation-client.ts`, so no browser SDK, session replay or feedback widget. Guide pages carry no client JavaScript beyond the shell, and Lighthouse enforces a 155 KB budget; a browser SDK could later be loaded lazily outside the guides if client errors become necessary.
- There is no edge runtime to cover: the Next 16 proxy runs in Node and no route asks for edge.
- The Sentry options module is imported dynamically inside `register()`. It pulls in the dev-gate module, which uses `node:crypto`, and that must not end up in another runtime's bundle.
- `onRequestError = Sentry.captureRequestError` reports errors from server components, route handlers and the proxy. Before `Sentry.init` it is a no-op.
- Before Sentry starts, `register()` calls `neverCacheErrors` (`src/lib/site/error-cache.ts`), so a 5xx answer is never stored by the CDN even on a route with its own cache headers, and then `keepRawQuery` (`src/lib/site/raw-query.ts`), which copies the raw query of CDN-cached public routes to a header for the proxy (see [Dev environment](dev-gate.md)).
- After initializing, `register()` runs `assertSafeBoot` (`src/lib/site/boot-checks.ts`): a configuration that would leave a defense off is sent to Sentry, flushed for up to 2 seconds, and the process exits with code 1, because Next only logs an error from `register()` and would keep answering 500. The deploy then fails and the previous version keeps serving. In production it then empties the data cache the previous process left (`clearDataCache`, `src/lib/site/clear-data-cache.ts`), since the tags that process expired died with it; a failure is logged and sent to Sentry and the process starts anyway, because a stale page beats none. It then calls `scheduleCdnPurge` once, since a scheduled purge or its retry dies with the previous process (see [Cache and revalidation](../architecture/cache-revalidation.md)), and closes the live channel's connections on `SIGTERM` and `SIGINT` (`shutDown`, see [Live channel](../architecture/live-channel.md)), because Next waits for open requests to finish before stopping and live connections never finish on their own.
- Scripts run with `payload run` never pass through `src/instrumentation.ts`. `scriptErrorReporter` (`src/lib/monitoring/script-errors.ts`) starts the SDK there with the same `sentryServerOptions` (so the same environment rules and scrubbing), tags the error with the script's name and waits up to 5 seconds for the send, because the script exits right after. It returns nothing locally, in CI or without `SENTRY_DSN`. The weekly `pnpm data:refresh` (`scripts/refresh-game-data.ts`) creates the reporter before it loads anything else and only then imports its task (`scripts/refresh-game-data-task.ts`), so a bad variable or a configuration that fails to load is reported too. It passes the reporter to `runPayloadScript` as its `report` and to the task, which also reports when it finds that the previous refresh was cut before finishing; a failure to report is only logged. The reporter drops the empty event Payload adds by rejecting a promise with `undefined` when the database does not answer, so only the one with the cause is sent. `payload run` loads the SDK as CommonJS, so the module takes its exports from `default` when present.

## When it initializes

`sentryServerOptions(env)` in `src/lib/monitoring/sentry.ts` returns `undefined`, and the SDK never starts, unless both hold:

1. `SENTRY_DSN` is set (it is trimmed).
2. The environment resolves to a deployed one: `dev` by the same rule as the dev gate (`APP_ENV` or `RAILWAY_ENVIRONMENT_NAME` equal to `dev`), or `production` when either variable equals `production`.

A DSN in a local `.env` therefore sends nothing, and an unknown environment sends nothing.

## Event tagging

- `environment` is `dev` or `production`.
- `release` is the deployed commit from `deployedCommit` (`RAILWAY_GIT_COMMIT_SHA`, then `GIT_COMMIT_SHA`), the same value `/api/health` reports. When no commit is known, `release` is omitted instead of invented.

## Data collection is off

Sentry SDK 11 collects broadly by default. The options switch each category off explicitly through `dataCollection`: user info (including IP), cookies, HTTP headers, HTTP bodies, URL query parameters, GraphQL documents and variables, GenAI inputs and outputs, MCP inputs and outputs, database query data, queue data and stack frame local variables. The object is typed as `Required` over the SDK's `DataCollection` (minus `frameContextLines`, lines of our own code around the failure, which stay), so a category a new SDK version adds, as MCP arrived in 11.9, does not compile until someone decides it. Member data or secrets could appear in any of them.

## Scrubbing before send

`dataCollection` keeps the SDK from collecting those categories, but an email can still slip in through an error message, a breadcrumb or an extra, and an integration or a future SDK version can add fields. `sentryServerOptions` therefore sets `beforeSend: scrubSentryEvent` (`src/lib/monitoring/scrub.ts`), the last filter before an event leaves the process (the «personal data in third parties» threat in `docs/legacy/security.md`):

- It deletes the user, and from the request the cookies, every header (besides cookies and authorization they carry the IP in `x-forwarded-for` or `cf-connecting-ip`, and the referer) and the request environment.
- It deletes the request body for the member account, progress, payment and email webhook paths (`/api/auth`, `/api/progress`, `/api/billing`, `/api/correo`) and for every route that receives something a member wrote or chose (`/api/comentarios`, `/api/cuenta`, `/api/equipo`, `/api/grupos`, `/api/guardadas`, `/api/intercambios`, `/api/notas`, `/api/personajes`, `/api/planificador` and `/api/tablero`); a new route that takes such text belongs on that list. Paths are compared normalized: lowercased, decoded, without repeated slashes, and cut by hand for a bare path such as `//api/…` that `URL` would read as a host. Other bodies are kept, scrubbed.
- It replaces every email-shaped string with «[correo]» in the request URL, query string and body, the message, the transaction, the log entry, exception values, breadcrumbs, extras, tags and contexts, including an `@` encoded as `%40` or `%2540`. The pattern has bounded quantifiers (64 characters for the local part, 63 per label, as in RFC 5321), because an unbounded one took quadratic time on a long URL without `@` and blocked the process while sending. Stack frames are left alone: file paths carry no member data, and pnpm paths such as `@sentry+core@11.8.0` contain `@`.
- In the same text fields it replaces the one-time tokens of member account links with «[token]»: the path segment after `/reset-password/` and the value of a `token=` query parameter (the email verification link). These links are credentials, and their patterns are bounded like the email one.
- Objects and lists are walked to a depth of 8; anything deeper is replaced with «[demasiado anidado]» instead of leaving unscrubbed.
- If scrubbing throws (a getter that throws, an unexpected type), an error in `beforeSend` would make the SDK drop the whole report, so it sends a minimal event instead: id, timestamp, level, platform, environment, release, the message «[evento sin limpiar]» and only the type of each exception.

`SentryServerOptions` is typed from `Parameters<typeof Sentry.init>[0]`, so if the SDK renames or removes an option the type check fails. That is how the move from `sendDefaultPii` in version 11 surfaced.

No `tracesSampleRate` is set. Any value, even `0`, makes the SDK install tracing instrumentation on every request; leaving it out keeps the overhead and transaction quota at zero.

## Operational alerts

Some Sentry issues are not code errors. `alertSentry` (`src/lib/monitoring/alert.ts`) sends a `captureMessage` with a level (`warning` or `error`), short tags without personal data that can be searched in Sentry, a fingerprint that groups identical alerts into one issue, and optional numeric or string extras. Without an initialized SDK (local, CI) it does nothing. It never carries an email address or a link. Two members features use it (see [Member accounts and sign-in](../members/accounts-and-auth.md#member-email)):

- The Resend quota counter warns at 70 percent and errors at 100 percent of the free plan's daily or monthly sends.
- The Resend webhook turns a bounce or spam complaint into an alert with the event type, bounce type, recipient domain and email kind.

## Build-time configuration

`next.config.ts` wraps the config, already wrapped by `withPayload` and `panelThemeHints` (see [Security headers and CSP](security-headers-and-csp.md)), with `withSentryConfig`:

- Source maps are uploaded only when `SENTRY_AUTH_TOKEN` is set at build time; otherwise `sourcemaps.disable` is true and the build never contacts Sentry. The token is an organization token set in both Railway environments (declared with `preserve()` in the IaC), so builds there upload source maps; production has done so since release `v0.1.1`.
- `routeManifestInjection: false`: the route manifest only helps a browser SDK and would list `/admin`.
- `telemetry: false`: the plugin does not report its own build data.
- `silent` unless `CI` is set.

`withSentryConfig` also enables `experimental.clientTraceMetadata`, which adds `sentry-trace` and `baggage` meta tags to every page for a browser SDK to continue the trace. With no browser SDK they are useless and would publish the DSN public key, so the config deletes that key after wrapping. `tests/unit/next-config.test.ts` asserts it stays undefined.

## Tests

`tests/unit/sentry-options.test.ts` covers: no DSN means off, even in production; local and CI produce no options; dev and production detection; trimmed DSN and every data-collection flag off; no traces sample rate; release equal to the deployed commit; no release without a commit. `tests/unit/sentry-scrub.test.ts` covers the scrubber: user, cookies and session or authorization headers removed; private bodies dropped (the `/api/correo` webhook included) and other bodies kept without emails, also for look-alike paths such as `/api/correos`; reset and verification tokens replaced; emails replaced in the message, exceptions, breadcrumbs, extras, tags and URL, also when encoded as `%40`; stack paths untouched; an event without personal data unchanged; IP headers and the request environment removed; no hang on long strings without `@`; malformed events and a throwing scrub falling back to the minimal event; nesting past the limit replaced by the mark; and `sentryServerOptions` passing every event through `scrubSentryEvent`. `tests/unit/script-errors.test.ts` checks that `scriptErrorReporter` starts Sentry with the server options in production and waits for the send, and starts nothing locally, in CI or without a DSN.

## Related pages

- [Environment configuration](../architecture/configuration.md)
- [Request pipeline](../architecture/request-pipeline.md)
- [Deployment and releases](deployment.md)
