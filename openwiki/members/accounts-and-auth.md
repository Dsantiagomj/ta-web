---
type: feature
title: Member accounts and sign-in
description: The member account system built on Better Auth, its off/beta/on modes, the /api/auth and /api/me routes, sessions and cookies, email and password with verification, Google and Discord sign-in with account linking, Turnstile, rate limits, the trusted client IP, member email through Resend or the E2E outbox, and the separation from panel users.
tags: [members, auth, better-auth, security, email, sessions]
verified:
  - by: openwiki/0.4.3
    at: 2026-12-11T11:00:37.527Z
sources:
  - id: openwiki-source-5e753d9d77984cb67aae1517
    resource: repo://playwright.config.ts
  - id: openwiki-source-bd21dc513958bc16410bb85c
    resource: repo://src/app/(frontend)/api/auth/%5B...all%5D/route.ts
  - id: openwiki-source-d406329edb6d730cf7d4f86e
    resource: repo://src/app/(frontend)/api/me/route.ts
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-07f81967fe216b5934ba29f8
    resource: repo://src/components/site/AccountSlot.tsx
  - id: openwiki-source-1db9e2f2637b00473cde6cf7
    resource: repo://src/components/site/SignUpConsent.tsx
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-99fc711bf9f63598f31ac500
    resource: repo://src/lib/members/account.ts
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-6822dc68f82fcf67d514a423
    resource: repo://src/lib/members/beta.ts
  - id: openwiki-source-cff37b4ebb9dae3adf3c091e
    resource: repo://src/lib/members/client-ip.ts
  - id: openwiki-source-8652e8e9298827fb967735bf
    resource: repo://src/lib/members/email-resend.ts
  - id: openwiki-source-57d9cb4ac44966b3a59f31c9
    resource: repo://src/lib/members/email-templates.ts
  - id: openwiki-source-6d4ab1d58a468edfa40898e0
    resource: repo://src/lib/members/email.ts
  - id: openwiki-source-e6036bd3951b645f5c24a4c3
    resource: repo://src/lib/members/flags.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-eb5616af87a3f76ccfc3760e
    resource: repo://src/lib/members/social.ts
  - id: openwiki-source-b79f869191b3d0278e65cae1
    resource: repo://src/lib/members/viewer.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-a6fc980e1dee623f31cc5e1a
    resource: repo://tests/integration/member-panel-separation.test.ts
  - id: openwiki-source-fc03eedcb3da8703ef0d9fc4
    resource: repo://tests/integration/member-rate-limits.test.ts
  - id: openwiki-source-18d00d0b64af61374e5b8010
    resource: repo://tests/integration/member-sessions.test.ts
  - id: openwiki-source-71cf8dcde9e313198306fb33
    resource: repo://tests/unit/member-api-reserved.test.ts
generated: { by: "claude-code", at: "2026-12-11T11:00:37.527Z" }
---

# Member accounts and sign-in

Visitors of the public site can hold a **member account**. It is a separate system from the Payload panel users: it runs on [Better Auth](https://better-auth.com), stores its rows in its own `member_*` tables, uses its own cookie and secret, and never opens anything in the panel. Progress sync and Premium hang off a member (see [Progress sync](progress-sync.md) and [Premium and billing](premium-and-billing.md)).

```
browser ── /api/auth/* ──► route.ts ── withTrustedClientIp ──► Better Auth (auth.ts)
   │                         404 when off                      │  plugins: beta, HIBP, Turnstile, per-email limit
   │                                                           │  database hooks: beta, OAuth rules, default profile
   │                                                           ▼
   │                                                Payload's Drizzle pool ─► member, member_session, ...
   └── /api/me ──► getAccount ──► getViewer (session + entitlements) ──► header AccountSlot
```

## Modes

`membersMode` reads two variables and returns one of three modes:

| Mode | Variables | Effect |
| --- | --- | --- |
| `off` | `MEMBERS_ENABLED` is not `1` | `/api/auth/*`, `/api/me` and `/api/progress` answer 404 and the header shows nothing. |
| `beta` | `MEMBERS_ENABLED=1` and `MEMBERS_BETA_EMAILS` has text | Only listed emails sign up, sign in and receive email; the header shows no entry to visitors. |
| `on` | `MEMBERS_ENABLED=1` and an empty list | Open to everyone. |

A list of only commas or spaces still counts as written: it is a beta with nobody in it, never an open door. The list is split on commas, trimmed, lowercased and de-duplicated.

The beta is enforced in several places so that nothing reveals whether an account exists (`beta.ts`):

- Signing in with an unlisted email gets the same 401 `INVALID_EMAIL_OR_PASSWORD` as a wrong password, before Better Auth looks the email up.
- Signing up with an unlisted email runs the same validation and password hash as a real sign-up, then answers like Better Auth does for an email that already exists (200, `token: null`, a synthetic user). Nothing is created or sent. It runs as a `hooks.before`, after Turnstile and Have I Been Pwned.
- A database hook refuses to create a member for an unlisted email (OAuth included) and refuses any new session for a member whose email is not on the list.
- A `/get-session` that would return an unlisted member returns `null`, so a session from before the list shrank reads as signed out.
- Email to an unlisted address is silently dropped after Better Auth has already answered.

## Routes

`src/app/(frontend)/api/auth/[...all]/route.ts` mounts Better Auth at `/api/auth/*` for GET and POST. The static `auth` folder wins over Payload's `/api/[...slug]` catch-all; a unit test checks that no Payload collection, global or endpoint is named `auth`. Every response, including the 404 when off and the 500 on an unexpected error, carries `Cache-Control: private, no-store`, because responses carry session cookies. Errors go to Sentry.

`/api/me` returns the viewer's account for the header: `{ signedIn: false }`, or the member's name, email, avatar, Premium flag, plan (`free`, `premium` or `lapsed`) and profiles (default first). It reads the session through `getViewer`, which also reads entitlements on every call, so a revoked right cuts access at once. It is `force-dynamic`, 404 when off and `private, no-store`.

ISR pages never read the session: the same HTML is cached for everyone. Only dynamic route handlers import `getViewer` or `getAccount`, and the `member-viewer-isr` unit test walks the import graph of each route to enforce it.

The member pages (`/entrar`, `/cuenta` and its subpages, `/premium`, `/compacto`) do not exist yet. Their slugs are reserved so no guide takes the address, and the redirect layer treats them as own routes.

## Instance and storage

`getMemberAuth` builds one Better Auth instance per process, lazily on the first request, on Payload's Drizzle instance (one Postgres pool). A failed start is retried on the next request. The `member`, `member_session`, `member_account`, `member_verification`, `member_rate_limit`, profile, progress and entitlement tables live in `src/lib/members/schema.ts`; Payload receives them through `afterSchemaInit`, so dev push and `pnpm migrate:create` know them (see [Database](../data/database.md)).

Every new member gets a default profile named `Principal` from a `user.create.after` hook; a partial unique index keeps it to one.

## Sessions and cookies

- The session cookie is `ta-session` (`__Secure-ta-session` over https); Better Auth's helper cookies use the same `ta-` prefix. No `domain` is set, so the cookie belongs to this host only. HttpOnly and SameSite=Lax are Better Auth defaults.
- A session lasts 30 days and each day of use extends it another 30.
- The cookie cache trusts the cookie for 5 minutes without reading the database, so a closed session lasts at most that long.
- Origin and CSRF checks stay on in every environment, including tests, where Better Auth would switch them off.
- `BETTER_AUTH_SECRET` must be at least 32 characters in production or the instance throws. `BETTER_AUTH_URL` (or `NEXT_PUBLIC_SITE_URL`) is the base URL.

## Email and password

- Email verification is required: sign-up does not open a session, and signing in with the right password on an unverified account sends a new link.
- The minimum password length is 10. The Have I Been Pwned plugin rejects leaked passwords (only 5 characters of the hash leave the server).
- A password reset revokes every session.
- Changing the email sends the link to the new address, and the change applies only once it is opened.

## Google and Discord

Each provider turns on only when both its client id and secret are set; without them only email and password remain. Callbacks are `<origin>/api/auth/callback/google` and `/callback/discord`. Discord's scope is pinned to `identify email` so an upgrade cannot widen it. Both providers require a verified email before opening a session.

Account linking is on with an empty `trustedProviders` list, so no provider links an unverified email. Two database hooks add rules Better Auth cannot express (`social.ts`):

- `allowUserCreate`: an OAuth callback with an unverified email creates no member. Without it, an attacker's unverified Discord could leave a member with the victim's email and a linked account that opens once the victim verifies.
- `allowAccountCreate`: during a callback, only Google links automatically to an existing member with other accounts. Any other provider links only from a signed-in link flow (the OAuth state carries `link`) or when the member has no accounts yet.

## Abuse protection

- **Turnstile** guards sign-up, password reset requests and verification resends. `TURNSTILE_SECRET_KEY` is required in production; outside it, Turnstile is skipped.
- **Rate limits** are stored in `member_rate_limit` and on in every environment, keyed by IP and route: sign-in 5 per minute, sign-up 3 per 10 minutes, reset and resend 10 per hour per IP.
- **Per-email limits**: the `member-email-limit` plugin caps reset requests and verification resends at 3 per hour per email, whether or not the account exists. It stores an HMAC of the email, not the email, and answers 429 with `X-Retry-After`. Turnstile runs before it, so failing the challenge does not spend another email's attempts.
- Better Auth defers email sending until after the response, so timing does not reveal whether an account exists. Background failures go to Sentry.

### Trusted client IP

Better Auth reads the client IP from `cf-connecting-ip`. The Railway origin is public, so a request sent straight to it could carry any value. Cloudflare adds a shared secret in `x-ta-edge` through a Transform Rule; `withTrustedClientIp` compares it in constant time and strips it. Without a valid secret, `cf-connecting-ip` is replaced by Railway's `X-Real-IP` (or removed). `EDGE_SECRET` must be at least 32 characters in production. When a `cf-connecting-ip` arrives without the secret, the route sends one Sentry warning per process: either the Cloudflare rule is missing or someone is hitting the origin directly.

## Member email

`sendMemberEmail` delivers verification, reset and change-email messages, carrying only the recipient, the kind and the one-time link:

1. A transport set with `setMemberEmailTransport` (integration tests).
2. `MEMBER_EMAIL_OUTBOX=<dir>`: each message is written as a JSON file, ordered by a nanosecond prefix. The E2E accounts server uses this. In production it throws unless `E2E_OUTBOX_ALLOWED=1`, which only the Playwright config sets.
3. `RESEND_API_KEY`: a `fetch` POST to Resend's API with a 10-second timeout, from `MEMBER_EMAIL_FROM` or `Torrente Arcano <cuentas@torrentearcano.com>`. The Spanish templates are plain text plus minimal inline-styled HTML with no images or tracking. Errors name only the status and kind, never the address, link or key.
4. Otherwise it throws in production and does nothing elsewhere.

## Header account button

When the mode is not `off`, the header renders `AccountSlot` (see [Site header, footer and search](../frontend/site-shell-and-search.md#account-slot)). It fetches `/api/me` once with `no-store` and loads `AccountButton` in its own chunk only when a session exists, so visitors who never signed in never download it. In `on` mode the server renders a plain «Entrar» link to `/entrar`; in `beta` it renders nothing. The slot avoids `next/link`, `next/dynamic` and the Better Auth client to keep the shared chunk inside the 150 KB budget.

`AccountButton` shows the avatar (the provider image or the brand emblem) and a menu with profile, characters and subscription links. On mount it starts progress sync. Signing out first hands over to progress sync, which sends this browser's progress and clears it (the member may cancel from its dialog); if sending fails, the button stays signed in and says so. Then it POSTs `/api/auth/sign-out` and reloads the page.

`SignUpConsent` is the terms and privacy checkbox for the future sign-up form: it submits `acceptTerms`, is `required`, and opens its links in a new tab.

## Separation from panel users

The integration test `member-panel-separation` proves both directions: a member cookie (`ta-session`) gets no user from `/api/users/me`, `payload.auth` or panel access control, and a panel `payload-token` cookie gets no session from `get-session` or `list-sessions`.

## Tests

- Unit: `member-flags`, `member-auth-options`, `member-auth-route`, `member-client-ip`, `member-social`, `member-email`, `member-email-resend`, `member-email-outbox`, `member-me-route`, `member-api-reserved`, `member-viewer-isr`, `account-slot`, `account-button`, `sign-up-consent`.
- Integration, against Postgres: `member-panel-separation`, `member-beta`, `member-email-password`, `member-oauth-session`, `member-social`, `member-sessions`, `member-rate-limits`, `member-auth-route`, `member-account`, `member-schema`.
- E2E: the `cuentas` Playwright project runs against a third server with `MEMBERS_ENABLED=1` and the email outbox, through the HTTP API only (`cuentas-correo.spec.ts`), because no sign-up page exists yet.
