---
type: feature
title: Member accounts and sign-in
description: The member account system built on Better Auth, its off/beta/on modes with the panel-editable beta list, the /api/auth and /api/me routes, sessions and cookies, sign-up terms and name checks, email and password with verification and auto sign-in, the last-used method cookie, Google and Discord sign-in with account linking, Turnstile, rate limits, the trusted client IP, member email through Resend with the bounce webhook and quota alerts, and the separation from panel users.
tags: [members, auth, better-auth, security, email, sessions]
sources:
  - id: openwiki-source-5e753d9d77984cb67aae1517
    resource: repo://playwright.config.ts
  - id: openwiki-source-bd21dc513958bc16410bb85c
    resource: repo://src/app/(frontend)/api/auth/%5B...all%5D/route.ts
  - id: openwiki-source-4227e5aaa5c8d4c5af3453e6
    resource: repo://src/app/(frontend)/api/correo/webhook/route.ts
  - id: openwiki-source-d406329edb6d730cf7d4f86e
    resource: repo://src/app/(frontend)/api/me/route.ts
  - id: openwiki-source-7c05cd80ad284e5e75c31e44
    resource: repo://src/app/(frontend)/entrar/layout.tsx
  - id: openwiki-source-b001e9a5e7c3624fe7a5f94c
    resource: repo://src/app/(frontend)/entrar/page.tsx
  - id: openwiki-source-af1b36147b93bb86b523cca5
    resource: repo://src/collections/BetaTesters.ts
  - id: openwiki-source-a20fbc7cbfa9616b3b9457cf
    resource: repo://src/components/members/entrar/AuthFrame.tsx
  - id: openwiki-source-481d464f7eef8aafdc744a0f
    resource: repo://src/components/members/entrar/entrar-server.ts
  - id: openwiki-source-6c1602b875c4421fc4031660
    resource: repo://src/components/members/entrar/entrar-strings.ts
  - id: openwiki-source-cf8f781a23b2e6f9874e5ef4
    resource: repo://src/components/members/entrar/scene/scene-art.ts
  - id: openwiki-source-f8f6057a836e4f23815cc1f3
    resource: repo://src/components/members/entrar/scene/scene-context.ts
  - id: openwiki-source-dca46419dd6fde88a209d597
    resource: repo://src/components/members/entrar/scene/scene-state.ts
  - id: openwiki-source-18b387876073d3d733a83d3d
    resource: repo://src/components/members/entrar/scene/Scene.tsx
  - id: openwiki-source-dfe9246e51454d47624e1647
    resource: repo://src/components/members/entrar/SignInForm.tsx
  - id: openwiki-source-7b84bed9921ce13073986ad4
    resource: repo://src/components/progress-sync/prepareSignOut.tsx
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-07f81967fe216b5934ba29f8
    resource: repo://src/components/site/AccountSlot.tsx
  - id: openwiki-source-43bb5e01f8f2a3f137c7ceaa
    resource: repo://src/components/site/premium-start.ts
  - id: openwiki-source-7d6829844efd89d5af9cd7ce
    resource: repo://src/components/site/scenes/account.css
  - id: openwiki-source-1db9e2f2637b00473cde6cf7
    resource: repo://src/components/site/SignUpConsent.tsx
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-66d7fca83a6f05e9ffb3f658
    resource: repo://src/lib/guides/slug.ts
  - id: openwiki-source-2e6afb8b3de1d384a6108ad7
    resource: repo://src/lib/http/reply.ts
  - id: openwiki-source-97f564d33e5af3b713724937
    resource: repo://src/lib/members/account-code.ts
  - id: openwiki-source-99fc711bf9f63598f31ac500
    resource: repo://src/lib/members/account.ts
  - id: openwiki-source-638806769d35df92c83bd0eb
    resource: repo://src/lib/members/auth-body.ts
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-881fb2b646a30c01faa9d162
    resource: repo://src/lib/members/beta-testers.ts
  - id: openwiki-source-6822dc68f82fcf67d514a423
    resource: repo://src/lib/members/beta.ts
  - id: openwiki-source-b5f27e3b24f020fe430aa8be
    resource: repo://src/lib/members/blocks.ts
  - id: openwiki-source-cff37b4ebb9dae3adf3c091e
    resource: repo://src/lib/members/client-ip.ts
  - id: openwiki-source-457fabaadd14c1a96558af3a
    resource: repo://src/lib/members/devices.ts
  - id: openwiki-source-3ecceaa51d1174812c5f55b1
    resource: repo://src/lib/members/email-quota.ts
  - id: openwiki-source-8652e8e9298827fb967735bf
    resource: repo://src/lib/members/email-resend.ts
  - id: openwiki-source-57d9cb4ac44966b3a59f31c9
    resource: repo://src/lib/members/email-templates.ts
  - id: openwiki-source-6802397cf50b41492fd68023
    resource: repo://src/lib/members/email-webhook.ts
  - id: openwiki-source-6d4ab1d58a468edfa40898e0
    resource: repo://src/lib/members/email.ts
  - id: openwiki-source-43b0afc2c0b55cf32778aa1a
    resource: repo://src/lib/members/entitlements.ts
  - id: openwiki-source-e6036bd3951b645f5c24a4c3
    resource: repo://src/lib/members/flags.ts
  - id: openwiki-source-b28aa05db6178a52e6ca44a1
    resource: repo://src/lib/members/gift.ts
  - id: openwiki-source-e7325bc699490ae33cd7cdc6
    resource: repo://src/lib/members/oauth-tokens.ts
  - id: openwiki-source-f2e464bcebd581e2e8c68943
    resource: repo://src/lib/members/profiles.ts
  - id: openwiki-source-be7025e282742e7c1dcc0033
    resource: repo://src/lib/members/progress-http.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-72fcd1351e3e2f1f3e4546fa
    resource: repo://src/lib/members/session-cleanup.ts
  - id: openwiki-source-80ba04709082377b53070c67
    resource: repo://src/lib/members/session-hint.ts
  - id: openwiki-source-74f660aa202d66dce680d99a
    resource: repo://src/lib/members/session-limit-config.ts
  - id: openwiki-source-f2bc8416179f915f92701fb0
    resource: repo://src/lib/members/session-limit.ts
  - id: openwiki-source-389871e70977817475721186
    resource: repo://src/lib/members/sign-up-attempt.ts
  - id: openwiki-source-2cd46389c8f56c4aeb4449db
    resource: repo://src/lib/members/sign-up-gift.ts
  - id: openwiki-source-eb5616af87a3f76ccfc3760e
    resource: repo://src/lib/members/social.ts
  - id: openwiki-source-9cd5f0e549014efee2aaf040
    resource: repo://src/lib/members/sweeper.ts
  - id: openwiki-source-b79f869191b3d0278e65cae1
    resource: repo://src/lib/members/viewer.ts
  - id: openwiki-source-8e3281e24ef5c9bb646bbcf3
    resource: repo://src/lib/saved-guides/store.ts
  - id: openwiki-source-3c45f2c1d9f1867911bfdd04
    resource: repo://src/lib/site/me.ts
  - id: openwiki-source-1259b8f46f9ecba90013c006
    resource: repo://src/lib/support/payments.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-1a8353b6ee6aa5a97eb938bf
    resource: repo://tests/integration/member-devices.test.ts
  - id: openwiki-source-347c944d8655a306c0784af4
    resource: repo://tests/integration/member-oauth-tokens.test.ts
  - id: openwiki-source-a6fc980e1dee623f31cc5e1a
    resource: repo://tests/integration/member-panel-separation.test.ts
  - id: openwiki-source-fc03eedcb3da8703ef0d9fc4
    resource: repo://tests/integration/member-rate-limits.test.ts
  - id: openwiki-source-9c96c7362adf294c34762561
    resource: repo://tests/integration/member-session-cleanup.test.ts
  - id: openwiki-source-18d00d0b64af61374e5b8010
    resource: repo://tests/integration/member-sessions.test.ts
  - id: openwiki-source-89966f8ccf6159b14feb371e
    resource: repo://tests/integration/member-social.test.ts
  - id: openwiki-source-71cf8dcde9e313198306fb33
    resource: repo://tests/unit/member-api-reserved.test.ts
  - id: openwiki-source-48d812c498c4fd635b24b4dd
    resource: repo://tests/unit/member-email-resend.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Member accounts and sign-in

Visitors of the public site can hold a **member account**. It is a separate system from the Payload panel users: it runs on [Better Auth](https://better-auth.com), stores its rows in its own `member_*` tables, uses its own cookie and secret, and never opens anything in the panel. Progress sync, comments and Premium hang off a member (see [Progress sync](progress-sync.md), [Quest comments](quest-comments.md) and [Premium and billing](premium-and-billing.md)); the screens that use this system are described in [Member screens](member-screens.md).

```
browser ── /api/auth/* ──► route.ts ── withBoundedBody ── withTrustedClientIp ──► Better Auth (auth.ts)
   │                         404 off, 413 > 8 KB, + ta-member hint         │  plugins: terms, name, sign-up caps, device
   │                                                           │           limit, beta, blocks, HIBP, Turnstile,
   │                                                           │           per-email limit, last-used method
   │                                                           │  database hooks: beta, OAuth rules, device
   │                                                           │           limit, blocks, sign-up bookkeeping
   │                                                           ▼
   │                                                Payload's Drizzle pool ─► member, member_session, ...
   └── /api/me ──► getAccount ──► getViewer (session + entitlements) ──► header AccountSlot
Resend ── POST /api/correo/webhook ──► bounces and complaints ──► Sentry
```

## Modes

`membersMode` (`src/lib/members/flags.ts`) reads three variables and returns one of three modes:

| Mode | Variables | Effect |
| --- | --- | --- |
| `off` | `MEMBERS_ENABLED` is not `1` | `/api/auth/*`, `/api/me` and `/api/progress` answer 404 and the header shows nothing. |
| `beta` | `MEMBERS_ENABLED=1` and either `MEMBERS_BETA=1` or `MEMBERS_BETA_EMAILS` with text | Only listed emails sign up, sign in and receive email; the header shows no entry to visitors. |
| `on` | `MEMBERS_ENABLED=1`, no `MEMBERS_BETA=1` and an empty `MEMBERS_BETA_EMAILS` | Open to everyone. |

A `MEMBERS_BETA_EMAILS` of only commas or spaces still counts as written: it is a beta with nobody in it, never an open door. The env list is split on commas, trimmed, lowercased and de-duplicated.

### The beta list

In beta, an email is allowed when it is on the env list **or** on the panel list. The panel list is the `beta-testers` collection («Testers de la beta», `src/collections/BetaTesters.ts`): panel users read and edit it, each row is a unique email (normalized to trimmed lowercase before validation) with an optional note. See [Collections](../cms/collections.md).

`beta-testers.ts` reads the table with Payload's Drizzle (`SELECT email FROM beta_testers`) on every sign-in, sign-up, session and email check, so it caches the list in memory for 30 seconds. The collection's `afterChange` and `afterDelete` hooks call `invalidateBetaTesters`, which bumps a process-wide epoch; for 5 seconds after a change nothing is cached, because the hook runs inside Payload's transaction before it commits. Other instances catch up within the 30 seconds. If the read fails, the panel list reads as empty (only the env list passes, failing closed) and the next check retries. Outside beta the table is never queried.

### How the beta is enforced

The beta is enforced in several places so that nothing reveals whether an account exists (`beta.ts`):

- Signing in with an unlisted email gets the same 401 `INVALID_EMAIL_OR_PASSWORD` as a wrong password, before Better Auth looks the email up.
- Signing up with an unlisted email runs the same validation and password hash as a real sign-up, then answers like Better Auth does for an email that already exists (200, `token: null`, a synthetic user). Nothing is created or sent. It runs as a `hooks.before`, after Turnstile and Have I Been Pwned.
- A database hook refuses to create a member for an unlisted email (OAuth included) and refuses any new session for a member whose email is not on the list.
- A `/get-session` that would return an unlisted member returns `null`, so a session from before the list shrank reads as signed out.
- An unlisted member who opens an older verification link would get a 500 (auto sign-in asks for a session the hook refuses); an after-hook turns that into a 302 to `/entrar?error=BETA_CLOSED`.
- Email to an unlisted address is silently dropped after Better Auth has already answered.

## Routes

`src/app/(frontend)/api/auth/[...all]/route.ts` mounts Better Auth at `/api/auth/*` for GET and POST. The static `auth` folder wins over Payload's `/api/[...slug]` catch-all; a unit test checks that no Payload collection, global or endpoint is named `auth`. Every response, including the 404 when off and the 500 on an unexpected error, carries `Cache-Control: private, no-store` (`reply` from `src/lib/http/reply.ts`, which `/api/me` and the member routes share), because responses carry session cookies. Errors go to Sentry.

Before anything else the route reads the body through `withBoundedBody` (`auth-body.ts`): a POST larger than 8 KB (`AUTH_BODY_MAX_BYTES`; the largest form the site sends is under 1 KB) gets a 413 without the rest being read, and a smaller one is handed on as a fresh `Request` with the body already read, so the per-email limits and Better Auth's hooks can read it again. GET, HEAD and bodiless requests pass unchanged. After Better Auth answers, the route appends the session hint cookie (see below) that `hintFromAuth` derives from the response's own `Set-Cookie` lines.

`/api/me` returns the viewer's account for the header and the account pages: `{ signedIn: false }`, or the member's name, email, avatar, whether that avatar is an uploaded picture, the account's creation date (`memberSince`), the Premium flag, the plan (`free`, `premium` or `lapsed`), the characters (profiles with class, sex, server, their class head and whether they are read-only, default first) and `importOffered`, true once the member answered the first-sign-in import dialog on any device (a `member_import_offer` row; see [Progress sync](progress-sync.md)). Without Premium only the oldest character takes progress, so the others come back with `readOnly: true` (`writableProfileId`, see [Characters](characters.md)). The avatar is the uploaded picture, else the main character's class head, else the provider's image. When the notice board or the soul trades are on, the answer also carries `board` (unread conversations, the latest unread reply, the last group the member was added to without seeing it, and the level each character already gave) and `trades` (trades with something new, offers waiting for an answer and the latest unseen event), each with `live: true` when the live channel is on and the panel has not barred the member, so the header can show what is new without another request (see [Notice board](notice-board.md) and [Soul trades](soul-trades.md)). For a Premium member it also carries `saved` from `savedGuidesNews`: a key of the saved published guides and whether any of them changed since the member last saw it. A member whose Premium ended gets `sharedUntil`, the time it ended (`premiumEndedAt` in `src/lib/members/entitlements.ts`: the period end, plus the grace period while `past_due`, or the revocation time when revoked earlier), because until then the member's checklists were shared (see [Progress sync](progress-sync.md)). It reads the session through `getViewer` (or takes a viewer the page already read, so a request reads the session once), which also reads entitlements on every call, so a revoked right cuts access at once; a session whose member row was deleted reads as signed out. It is `force-dynamic`, 404 when off and `private, no-store`. The same response sets or renews the session hint with a session and removes it without one (`hintFromMe`), and adds `ended: true` to a signed-out answer when the browser only had the `ta-last-method` cookie and no hint (`sessionEnded`), so the browser can write the hint's `0` itself. In beta, a signed-out answer while the session cookie is still present touches nothing, since it may come from a failed read of the beta list.

ISR pages never read the session: the same HTML is cached for everyone. Only dynamic route handlers and pages import `getViewer` or `getAccount`, and the `member-viewer-isr` unit test walks the import graph of each route to enforce it.

The member pages live under `/entrar` (sign in, sign up, password reset, new password, «Revisa tu correo») and `/cuenta` (welcome, then the tabs «Resumen» at `/cuenta` itself, profile at `/cuenta/perfil`, character, subscription and privacy); see [Member screens](member-screens.md). The slugs `entrar`, `cuenta`, `premium`, `compacto` and `juegos` are reserved so no guide takes the address, and the redirect layer treats them as own routes.

## Instance and storage

`getMemberAuth` builds one Better Auth instance per process, lazily on the first request, on Payload's Drizzle instance (one Postgres pool). A failed start is retried on the next request. The `member`, `member_session`, `member_account`, `member_verification`, `member_rate_limit`, profile, avatar, comment, progress and entitlement tables live in `src/lib/members/schema.ts`; Payload receives them through `afterSchemaInit`, so dev push and `pnpm migrate:create` know them (see [Database](../data/database.md)).

Signing up creates no profile: the member creates a character at `/cuenta/bienvenida`, and `ensureDefaultProfile` creates a provisional one named `Principal` only when progress is saved before that. A free account can create one character and a Premium one has no limit; see [Characters](characters.md).

## Sessions and cookies

- The session cookie is `ta-session` (`__Secure-ta-session` over https); Better Auth's helper cookies use the same `ta-` prefix. No `domain` is set, so the cookie belongs to this host only. HttpOnly and SameSite=Lax are Better Auth defaults.
- A session lasts 30 days and each day of use extends it another 30. Each renewal (at most once a day) also writes today as the browser's last visit on its existing `member_device` row (`afterSessionRefresh`, the `session.update.after` hook; a page view never creates a device row), so the last visit stays there after the session expires and is deleted (since 2026-12-24).
- Expired sessions and closed-session records older than 30 days (`CLOSED_SESSION_KEEP_MS`) are deleted for every account, with or without Premium, by `sweepSessions` (`src/lib/members/session-cleanup.ts`, since 2026-12-24), matching the privacy policy. It runs after the response of a progress read or save, at most once an hour per process (`sweeper`, `src/lib/members/sweeper.ts`), skips rows another transaction has locked (`FOR UPDATE SKIP LOCKED`) and never touches a live session; the two deletes run separately, and a failure goes to Sentry without changing the response.
- The cookie cache trusts the cookie for 5 minutes without reading the database, so a closed session lasts at most that long.
- Before trimming, the `session.create.after` hook gives the account the Ko-fi support payments that were waiting for it (`claimSupport`, so the sign-in may already make it Premium) and, after the response, deletes unclaimed payments past their `keep_until` (`sweepSupport`, at most once an hour per process); a failed claim is reported to Sentry tagged `support-claim` without the query's values and is tried again at the next sign-in (see [Ko-fi support](kofi-support.md)).
- A free account keeps a limited number of open sessions (devices). The `session.create.after` hook calls `trimFreeSessions` (`src/lib/members/session-limit.ts`, SESS-1) after recording the device: without Premium it keeps the member's `freeSessionLimit` newest live sessions (`MEMBERS_FREE_SESSIONS`, an integer from 1, default 2), the one just opened winning a tie, and deletes the rest, expired ones included, so the newest sign-in always wins and is never refused. Trims of one member take turns under a per-member advisory lock inside the transaction, so two sign-ins at once never delete each other's session. Sessions that were still live are recorded in `member_closed_session` so `/entrar` can tell that browser why it was signed out (see [Premium and billing](premium-and-billing.md)); that record runs in a savepoint and a failure there loses only the notice. If the trim fails the sign-in still succeeds and Sentry gets the error tagged `session-limit-trim`.
- Deleting a session, whether by signing out, closing other devices, changing the password or the free-account trim, calls `endSession` on the live hub, so that session's live notices stop at once (see [Live channel and shared conversations](../architecture/live-channel.md)). `getViewer` takes `fresh` to skip the cookie cache and read the session from the database, which `memberRoute` asks for with `freshSession`.
- Origin and CSRF checks stay on in every environment, including tests, where Better Auth would switch them off.
- `BETTER_AUTH_SECRET` must be at least 32 characters in production or the instance throws. `BETTER_AUTH_URL` (or `NEXT_PUBLIC_SITE_URL`) is the base URL.
- The session hint `ta-member` (SA-12, `src/lib/members/session-hint.ts`) tells the browser whether to ask `/api/me` at all. Only server responses write it, because Safari caps cookies a script writes at 7 days: `/api/auth/*` sets it to `1` for one year whenever a response opens a session (any route) and clears it when one closes; `/api/me` sets or clears it as above. The server never writes `0`: a slow response could overwrite the hint of a session opened meanwhile, so `getMe` writes it in the browser when `/api/me` says `ended`. The hint decides nothing; `getViewer` still checks the session on every request.
- The `lastLoginMethod` plugin writes `ta-last-method` (`email`, `google` or `discord`, one year, not HttpOnly, no database column) whenever a response opens a session; opening a verification link counts as `email`. `/entrar` reads it on the server to mark the «Último usado» method.

## Sign-up checks

Two plugins run first, before the sign-up limits and the beta, so a listed and an unlisted email get the same 400:

- `member-terms`: sign-up requires `acceptTerms` to be the JSON boolean `true` (not a checkbox's `"on"`), otherwise 400 `TERMS_NOT_ACCEPTED`. The form's `required` does not stop a direct API call.
- `member-name`: on sign-up and on `/update-user` with a `name`, the trimmed name must have visible characters, be at most 40 characters, and contain no control characters (U+0000–001F, U+007F–009F) or text-direction overrides (U+202A–202E, U+2066–2069); otherwise 400 `INVALID_NAME`. Other format characters, such as an emoji joiner, are allowed inside a name.

`auth-strings.ts` translates both codes for the forms.

Then come the sign-up guards that read the database, which `createMemberAuth` builds and passes to `memberAuthPlugins` as `guards`, still before the beta so every email gets the same 403: the daily email sign-up cap (`memberSignUpCap`, `SIGN_UP_CLOSED`, which takes a slot in a transaction when the sign-up starts), the accounts-per-browser limit (`memberDevices`) and `memberSignUpAtomic`. Each request runs inside a `SignUpAttempt` (`sign-up-attempt.ts`, an `AsyncLocalStorage`): `createMemberAuth` wraps `auth.handler` with `attempts.handler`, and when the response is done (or throws) each piece's `settle` closes what it opened, for example handing back an unspent cap slot. The `user.create.after` and `account.create.after` hooks record in the attempt which member was created and whether its `member_account` row was saved, and the device hooks record the browser's `ta-device` cookie; the same `user.create` hook stops a Google or Discord sign-up from a browser that already registered too many accounts. See [Sign-up limits and blocks](sign-up-limits-and-blocks.md).

`memberSignUpAtomic` makes a sign-up all or nothing, by email or through Google or Discord: Better Auth saves the member and its account in two steps, so when the account was not saved, `settle` deletes the new member (only if it still has no account) so that email can sign up again; a failed rollback goes to Sentry tagged `sign-up-rollback`. Its after-hook also answers a sign-up that lost a race with another sign-up of the same email (`FAILED_TO_CREATE_USER` with the member now present) with the same synthetic 200 as an existing email.

### Christmas gift

Until the end of 31 December 2026 in Spain (`GIFT_ENDS` in `src/lib/members/gift.ts`), every account created through a request is born with Premium: the `user.create.after` hook calls `giveSignUpGift` (`sign-up-gift.ts`) before the session exists, so the first visit is already Premium. It inserts a `manual` entitlement with plan `navidad-2026`, the same plan the existing accounts received by hand, ending at `GIFT_ENDS`, only when the account never had that plan, so a revoked gift does not come back. It locks the member row with a two-second `lock_timeout` and never throws: a failure goes to Sentry tagged `sign-up-gift` with only the Postgres code and the sign-up goes on. `MEMBERS_GIFT_DISABLED=1` closes it early, and past `GIFT_ENDS` everything switches off by itself. `hasSignUpGift` tells the welcome screen whether to mention it.

After the beta, `memberBlocks` handles accounts blocked from the panel's «Cuentas por dispositivo» view: the `session.create` hook throws `FORBIDDEN` with `MEMBER_BLOCKED` for a member with a `member_block` row, so a blocked account opens no session by any route, and the plugin turns that error on `/verify-email` (where auto sign-in asks for a session) into a 302 to `/entrar?error=MEMBER_BLOCKED`.

## Email and password

- Email verification is required: sign-up does not open a session, and signing in with the right password on an unverified account sends a new link.
- Opening the verification link signs the member in (`autoSignInAfterVerification`), so a confirmed link lands on the site already signed in; the session only exists once the email is proven.
- The minimum password length is 10. The Have I Been Pwned plugin rejects leaked passwords (only 5 characters of the hash leave the server).
- A password reset revokes every session.
- Changing the email of a verified account takes two links: the first goes to the **current** address (`sendChangeEmailConfirmation`, kind `change-email-confirm`, naming the new address so its owner sees what was asked), and only once it is opened does Better Auth send the link to the new address (kind `change-email`). Without this, whoever held the session (a script on our origin, a borrowed computer) could move the account to their own address and take it with a password reset. An unverified account cannot sign in, so its link goes straight to the new address. `isChangeEmail` tells the two verification links apart by the request path (`/change-email`) or by the `requestType` inside the token Better Auth signs. The change never applies without verification (no `updateEmailWithoutVerification`).

## Google and Discord

Each provider turns on only when both its client id and secret are set; without them only email and password remain. Callbacks are `<origin>/api/auth/callback/google` and `/callback/discord`. Discord's scope is pinned to `identify email` so an upgrade cannot widen it. Both providers require a verified email before opening a session, and both set `disableIdTokenSignIn`, so a provider ID token posted straight to Better Auth gets a 404: sign-in happens only through the provider's page and its callback, where the verified-email and per-browser rules apply.

A callback whose OAuth `state` no longer exists (expired, or the page opened twice) loses the button's `errorCallbackURL`, so `onAPIError.errorURL` sends it to `/entrar` instead of the home page, where `noticeOf` shows the provider notice (since 2026-12-24). A Discord account with no email at all (created with a phone number) comes back with `email_not_found`, which `/entrar` turns into its own notice (`noEmail`): add and verify an email in Discord, or sign in with Google or with email and password. It says nothing about whether an account exists here.

The tokens Google and Discord return are stored encrypted (since 2026-12-24). `account.encryptOAuthTokens` makes Better Auth encrypt the access and refresh tokens with `BETTER_AUTH_SECRET`; `src/lib/members/oauth-tokens.ts` adds the ID token, which carries the name and email, through the `account.create.before` and `account.update.before` hooks (`withSealedIdToken`), in the same format. Rows saved in clear before the change are sealed by `sealStoredTokens` after any sign-in, at most once an hour per process: 200 rows at a time, each written only if its columns still match what was read (compared by SHA-256, so a failed query never carries a token into Sentry), so a sign-in by the owner at the same moment wins. Sign-in never reads the stored tokens (the account is found by provider and provider id), and the routes that would return them decrypted (`/get-access-token`, `/refresh-token`, `/account-info`) are disabled.

Account linking is on with an empty `trustedProviders` list, so no provider links an unverified email. Two database hooks add rules Better Auth cannot express (`social.ts`):

- `allowUserCreate`: in beta, an unlisted email creates no member by any route; and an OAuth callback with an unverified email creates no member. Without the second rule, an attacker's unverified Discord could leave a member with the victim's email and a linked account that opens once the victim verifies.
- `allowAccountCreate`: during a callback, only Google links automatically to an existing member with other accounts. Any other provider links only from a signed-in link flow (the OAuth state carries `link`) or when the member has no accounts yet.

## Abuse protection

- **Turnstile** guards sign-up, password reset requests and verification resends. `TURNSTILE_SECRET_KEY` is required in production; outside it, Turnstile is skipped.
- **Rate limits** are stored in `member_rate_limit` and on in every environment, keyed by IP and route: sign-in 5 per minute, sign-up 3 per 10 minutes, reset, resend and email change 10 per hour per IP (each `/change-email` request sends an email).
- **Per-email limits**: the `member-email-limit` plugin caps reset requests and verification resends at 3 per hour per email, whether or not the account exists. It stores an HMAC of the email, not the email, and answers 429 with `X-Retry-After`. Turnstile runs before it, so failing the challenge does not spend another email's attempts.
- Better Auth defers email sending until after the response (`backgroundTasks`), so timing does not reveal whether an account exists. Background failures go to Sentry.

### Trusted client IP

Better Auth reads the client IP from `cf-connecting-ip`. The Railway origin is public, so a request sent straight to it could carry any value. Cloudflare adds a shared secret in `x-ta-edge` through a Transform Rule; `withTrustedClientIp` compares it in constant time and strips it. Without a valid secret, `cf-connecting-ip` is replaced by Railway's `X-Real-IP` (or removed). The secret check itself is `cameThroughEdge`, which passes everything when no secret is configured (dev, tests); the panel host reuses it to refuse requests that did not pass through Cloudflare (see [Panel host](../operations/panel-host.md)). `EDGE_SECRET` must be at least 32 characters in production. When a `cf-connecting-ip` arrives without the secret, the route sends one Sentry warning per process: either the Cloudflare rule is missing or someone is hitting the origin directly.

## Member email

`sendMemberEmail` delivers verification, reset, change-email and change-email confirmation messages, which carry a one-time link (and, for a change-email confirmation, the new address), and the `export-code` and `delete-code` messages, which carry a one-time six-digit code that confirms a data export or an account deletion (`account-code.ts`, see [Member screens](member-screens.md)). Only the recipient, the kind and the link or code travel:

1. A transport set with `setMemberEmailTransport` (integration tests).
2. `MEMBER_EMAIL_OUTBOX=<dir>`: each message is written as a JSON file, ordered by a nanosecond prefix. The E2E accounts server uses this. In production it throws unless `E2E_OUTBOX_ALLOWED=1`, which only the Playwright config sets.
3. `RESEND_API_KEY`: a `fetch` POST to Resend's API with a 10-second timeout, from `MEMBER_EMAIL_FROM` or `Torrente Arcano <cuentas@torrentearcano.com>`, tagged with `kind` so the webhook knows which message it was. The Spanish templates are plain text plus minimal inline-styled HTML with no images or tracking. Errors name only the status and kind, never the address, link or key. After a successful send the quota counter runs.
4. Otherwise it throws in production and does nothing elsewhere.

### Resend quota alerts

`email-quota.ts` counts only real Resend sends (not the outbox or a set transport) per UTC day and month in `member_rate_limit`, under the keys `email-quota:d:YYYY-MM-DD` and `email-quota:m:YYYY-MM`, with one upsert per scope so concurrent sends do not race. When a count reaches exactly 70 percent or 100 percent of the free plan (100 a day, 3,000 a month), it sends a Sentry alert (warning at 70, error at 100). The count is a minimum, because the Resend account's quota is shared with another app. Counting never fails a send: errors are logged without member data.

### Bounce and complaint webhook

`POST /api/correo/webhook` (`email-webhook.ts`) receives Resend events. Without `RESEND_WEBHOOK_SECRET` it answers 404. It reads at most 256 KB of body (413 beyond), verifies the Svix signature (HMAC-SHA256 of `id.timestamp.body` with the `whsec_` key, every `v1` signature compared in constant time, timestamps within 5 minutes; 401 otherwise) and answers 400 for invalid JSON. Every answer is `private, no-store`.

`email.bounced` and `email.complained` become a Sentry alert carrying the event type, the bounce type, the recipient's **domain** and the email kind; the address never leaves. Permanent bounces and complaints are errors, other bounces warnings. Each delivery's `svix-id` is claimed once in `member_rate_limit` (`email-webhook:<id>`, remembered for an hour, expired rows deleted on the way) so Resend's retries do not alert twice; if the database fails, the alert is sent anyway. See [Error monitoring](../operations/error-monitoring.md).

## Header account button

When the mode is not `off`, the header renders `AccountSlot` (see [Site header, footer and search](../frontend/site-shell-and-search.md#account-slot)). It asks who is looking through `getMe` (`src/lib/site/me.ts`: one `/api/me` request per page, shared with the ads script, and none when the session hint says nobody signed in here) and loads `AccountButton` in its own chunk only when a session exists, so visitors who never signed in never download it. With the session hint, the server-rendered «Entrar» never shows: the head script sets `data-member` and the CSS puts the active character's face in its place until `/api/me` answers; when no answer comes, the slot removes `data-member` so «Entrar» shows again. It asks again when `/cuenta` announces a change (a new picture or character, for instance) through `subscribe` and the `ta:cuenta` event. In `on` mode the server renders a plain «Entrar» link to `/entrar`; in `beta` it renders nothing. The slot avoids `next/link`, `next/dynamic` and the Better Auth client to keep the shared chunk inside the script budget (155 KB).

`AccountButton` shows the avatar. Pressing it loads the header's scenes (`loadScenes` from `scenes/load.ts`) and the menu chunk together and opens the account scene, `AccountMenu`, under the bar like the section scenes; pressing it again closes it (`closeScene`). The scene holds who is playing, the member's places, the mode, the account rows and «Cerrar sesión» (details in [Site header, footer and search](../frontend/site-shell-and-search.md#account-slot)). The button still performs a character change a checklist asks for through `PICK_CHARACTER_EVENT`, and calls the event's `done` once the change is made. On mount `useAccountStart` starts progress sync and, for Premium or when this device still has offline state, the offline guides. For Premium it imports `premium-start.ts`, whose `startPremium` records the last thing the character touched for «Seguir donde ibas», removes the stored end of sharing (`SHARED_UNTIL_KEY`), since Premium is back, follows the progress saved in this browser through `joinWhenApart` to merge what the checklists saved apart, and loads the done-quest island and the Dofus progress island only on pages that show them. Signing out runs `prepareSignOut` (`src/components/progress-sync/prepareSignOut.tsx`), which hands over to progress sync: it sends this browser's progress and then `forgetAccountTraces` clears what the account left here, including the resume record and the offline copies (the member may cancel from its dialog); if sending fails, the button stays signed in and says so. Then it POSTs `/api/auth/sign-out` and reloads the page.

`SignUpConsent` is the terms and privacy checkbox of the sign-up form: it submits `acceptTerms`, is `required`, and opens its links in a new tab so typed data is not lost. When controlled, `useTypedBefore` copies a tick made before React hydrated into the state once. Without a terms page, «los términos» is plain text.

## The /entrar door scenes

Every `/entrar` screen sits in `AuthFrame` (`src/components/members/entrar/AuthFrame.tsx`), mounted by the `/entrar` layout so it stays in place from one screen to the next: the form column and, beside it (above it on a phone), a scene from the game with someone waiting there (docs/agents/design/accounts.md, Sign-in and sign-up). The scene is decorative and `aria-hidden`: it says nothing the form does not already say. The screens and their forms are described in [Member screens](member-screens.md).

- **Places.** `sceneOf` (`scene/scene-state.ts`) maps the path to a place: the gate with a guard for sign-in (and any other path), the temple with Ganymed for sign-up, the mailbox with a tofu for «revisa tu correo», and the keys office with its master for the reset and new-password screens. `SCENE_ART` (`scene/scene-art.ts`) gives each one a landscape in AVIF (`public/img/entrar`, built by `scripts/build-entrar-art.ts`) and a figure; the ones that watch a password being typed also have a back view. The sign-in greeting changes with where the member is going (`gateFor`, from the `next` destination).
- **State.** `reduceScene` is a reducer over the frame's state. The frame itself sends `enter` on a path change (the old place stays underneath while the new one slides over it, then `settled` clears it), `focus`, `blur`, `typed` and the password `toggle`. The forms only report how they did through `useScene` (`scene/scene-context.ts`, a no-op outside the frame): `fail` with a line (the figure shakes, and the line stays until something is typed), `pass`, `light` (the sign-up temple lights up to three door locks), `bring` (the tofu brings the letter again on a resend), `go` (the reset form moves to the mailbox) and `rest` through `useRestLine` for a notice line.
- **Lines.** Focusing a hidden password turns the figure away («Escribe, que no miro.»); showing it turns it back with another line; the sign-up email, new password and terms fields have their own lines (`entrarStrings.scene`).
- **Arrival.** Once a password field is focused on the sign-in screen (`near`), `Arrival` renders the place behind the door ahead of time, chosen by `arrivalOf` from the destination: the notice board, the games and the soul trades have their home places, anything else the tavern where Torrente-Arcano waits (a still picture under `prefers-reduced-motion`). It only shows when the form reports `pass`.
- **Scroll.** On a path change the frame scrolls the window to the top, because Next does not when the title is already visible and the new scene would be cut on a phone.

## Separation from panel users

The integration test `member-panel-separation` proves both directions: a member cookie (`ta-session`) gets no user from `/api/users/me`, `payload.auth` or panel access control, and a panel `payload-token` cookie gets no session from `get-session` or `list-sessions`.

## Tests

- Unit: `member-flags`, `member-beta-testers`, `member-auth-options`, `member-auth-api`, `member-auth-cache`, `member-auth-route`, `member-client-ip`, `member-social`, `member-email`, `member-email-resend`, `member-email-outbox`, `member-email-e2e-projects`, `correo-quota`, `correo-webhook`, `member-me-route`, `member-api-reserved`, `member-viewer-isr`, `session-hint`, `me`, `account-slot`, `account-button`, `sign-up-consent`, and for the door scenes `entrar-scene-state` and `entrar-frame`.
- Integration, against Postgres: `member-oauth-tokens` (tokens sealed for Google and Discord, old rows sealed without changing their value, a concurrent sign-in winning, a failure keeping tokens out of Sentry, at most once an hour), `member-session-cleanup` (expired sessions and old closed records deleted on a progress read or save, a session used yesterday still valid, locked rows skipped, at most once an hour), `member-devices` (the last visit on renewal), `member-panel-separation`, `member-beta`, `member-beta-panel`, `member-signup-terms`, `member-name-rules`, `member-last-method`, `member-email-password`, `member-oauth-session`, `member-social`, `member-sessions`, `member-session-hint`, `member-signup-atomic`, `member-rate-limits`, `member-auth-route`, `member-account`, `member-viewer`, `member-schema`, `correo-alertas`.
- E2E: the `cuentas` Playwright project runs against a third server with `MEMBERS_ENABLED=1` and the email outbox. Some specs go through the HTTP API (`cuentas-correo.spec.ts`), others drive the screens in a browser (`cuentas-entrar`, `cuentas-cabecera`, `cuentas-menu`, `cuentas-perfil`, `cuentas-personaje`, `cuentas-privacidad`, `cuentas-comentarios`, `cuentas-csp`).

## Related pages

- [Member screens](member-screens.md)
- [Progress sync](progress-sync.md)
- [Quest comments](quest-comments.md)
- [Premium and billing](premium-and-billing.md)
- [Error monitoring](../operations/error-monitoring.md)
