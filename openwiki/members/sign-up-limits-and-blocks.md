---
type: feature
title: Sign-up limits and account blocks
description: The abuse brakes on member accounts, covering the ta-device cookie and its per-device sign-up limit, the daily email sign-up cap and its per-IP variant, panel blocks that refuse new sessions, and the /admin/dispositivos report of browsers shared by several accounts.
tags: [members, auth, abuse, rate-limit, payload-admin]
sources:
  - id: openwiki-source-c9cfd5ff3f768e38c4258c89
    resource: repo://src/components/admin/devices/actions.ts
  - id: openwiki-source-47d09a9f7525a846c6ab8325
    resource: repo://src/components/admin/devices/DevicesView.tsx
  - id: openwiki-source-481d464f7eef8aafdc744a0f
    resource: repo://src/components/members/entrar/entrar-server.ts
  - id: openwiki-source-c3290456d3cb09cb7509ab79
    resource: repo://src/lib/comments/store.ts
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-b5f27e3b24f020fe430aa8be
    resource: repo://src/lib/members/blocks.ts
  - id: openwiki-source-418ceab72fa3e80425caa58a
    resource: repo://src/lib/members/device-report.ts
  - id: openwiki-source-457fabaadd14c1a96558af3a
    resource: repo://src/lib/members/devices.ts
  - id: openwiki-source-c173e6c09de4caec427fed66
    resource: repo://src/lib/members/last-visit.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-389871e70977817475721186
    resource: repo://src/lib/members/sign-up-attempt.ts
  - id: openwiki-source-c9f06609350d992abb6b4550
    resource: repo://src/lib/members/sign-up-cap.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-d0e416580d80f9f5758252a2
    resource: repo://tests/integration/board-safety-http.test.ts
  - id: openwiki-source-82ff428f808895a93fe4d76d
    resource: repo://tests/integration/board-write-http.test.ts
  - id: openwiki-source-2ebdf2cdfcaf612b2db594f1
    resource: repo://tests/integration/member-device-report.test.ts
  - id: openwiki-source-1a8353b6ee6aa5a97eb938bf
    resource: repo://tests/integration/member-devices.test.ts
  - id: openwiki-source-6cb28dd5781d6e27a5753507
    resource: repo://tests/integration/member-signup-cap.test.ts
  - id: openwiki-source-552fc3e3e43b89814ea48a83
    resource: repo://tests/integration/trade-safety-http.test.ts
generated: { by: "claude-code", at: "2026-12-29T09:00:17.992Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-29T09:00:17.992Z
---

# Sign-up limits and account blocks

Member accounts (see [Member accounts and sign-in](accounts-and-auth.md)) have four brakes against people who open extra accounts or burn the email quota:

| Brake | Where | What it stops | Configured by |
|-------|-------|---------------|---------------|
| Per-device limit | `src/lib/members/devices.ts` | More than N sign-ups from one browser in 30 days, email, Google and Discord together | `MEMBERS_SIGNUPS_PER_DEVICE` (default 3) |
| Daily email cap | `src/lib/members/sign-up-cap.ts` | Email-and-password sign-ups past a daily total | `MEMBERS_EMAIL_SIGNUPS_PER_DAY` (default 50, `0` closes) |
| Per-IP daily cap and network reserve | `src/lib/members/sign-up-cap.ts` | One IP or a few networks spending the daily cap | `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY` (default 10) |
| Account block | `src/lib/members/blocks.ts`, `device-report.ts` | Any new session for a blocked member | An administrator in `/admin/dispositivos` |

The sign-up guards are Better Auth plugins that `createMemberAuth` passes to `memberAuthPlugins` as `guards`: the daily cap, the device limit and `memberSignUpAtomic`. They run after the terms and name checks and before the closed beta, so an email on the beta list, one outside it and one already registered get the same 403 and the response never reveals the list.

Each request to `auth.handler` carries a `SignUpAttempt` (`src/lib/members/sign-up-attempt.ts`, kept in an `AsyncLocalStorage`). The hooks note on it what they took (the cap's slot, the browser and email hashes, the new member id), `databaseHooks.account.create.after` marks that the account was created, and when the response is ready, or the handler threw, each guard's `settle` closes its part in order: the atomic sign-up deletes a member left without an account, whether it signed up with email or a provider (see [Member accounts and sign-in](accounts-and-auth.md)), the cap returns what was not spent, and the device limit counts the attempt. A `settle` never throws. The variables are documented in `.env.example`; see [Configuration](../architecture/configuration.md).

These brakes limit how many accounts are created. A different limit applies to sessions: a free account keeps a limited number of devices signed in, and the `session.create.after` hook signs out the oldest when a new one opens (see [Premium entitlements and billing](premium-and-billing.md#device-limit-on-free-accounts)).

The daily and per-IP caps and the device limit hold under concurrency, because each takes its place inside a transaction. The device limit is still soft in another way: clearing cookies or a private window skips it. These are cheap brakes for quota and duplicate characters, and the panel sees the rest.

## The device cookie and the per-device limit

`ta-device` is a random 32-byte base64url id (43 characters) in an HttpOnly, SameSite=Lax cookie that lives 400 days, Secure whenever the session cookie is. A value that does not match the id format is treated as missing and replaced.

Every sign-up and every new session writes a row to `member_device`: one row per member and browser, holding an HMAC-SHA256 of the device id and another of the `cf-connecting-ip` address, both keyed with the Better Auth secret. The raw id and IP are never stored. A return visit updates `last_seen_at`, keeps the last known IP hash, and `signed_up` stays true once set. Rows cascade when the member is deleted, and the account export lists them without the hashes (see [Member screens](member-screens.md)). Writing the row never fails a sign-up or sign-in; errors are only logged.

The limit counts emails, each once: the email of every account created from this device hash in the last 30 days (rows with `signed_up = true`, so email, Google and Discord count the same), plus the notes in `member_rate_limit` under `signup-device:<device HMAC>:<email HMAC>`. Email sign-up also counts the attempts that answered 200 without creating an account (the email was already registered or is outside the beta): `settle` notes one per email for 30 days, none when that email already signed up from this browser, and drops the note once the account exists. A sign-up that failed counts nothing. Google and Discord count only created accounts, because their callback always redirects and is never a 200. Account deletion removes the notes for the member's email (`signUpNotesOf`).

Every sign-up takes its place before it runs (`takePlace`, through `holdPlace`): in one transaction under a per-device advisory lock it counts the emails and, if there is room, inserts a hold under the same prefix with one more part (a random id) that lasts at most 10 minutes. Sign-ups from one browser at the same moment therefore queue, and each counts the ones before it; the same email sent twice shares one place and both requests get the same answer. `settle` deletes the hold at the end, after the account or note that replaces it is saved, and a hold left behind expires by itself. The counter reads the notes before the accounts, so a sign-up finishing between the two reads is always seen in one of them.

- **Email sign-up**: a `before` hook on `/sign-up/email` takes the place and throws 403 `DEVICE_SIGN_UP_LIMIT` when the browser is full. A browser that has just been given a new id has signed up nobody, so it takes no place. A browser without the cookie gets a fresh one in that `before` hook on every email sign-up attempt, whether or not an account is created, so the cookie's presence cannot reveal that an email already exists or is outside the beta.
- **Google or Discord**: starting `/sign-in/social` hands out the cookie so the callback carries it. `checkUserCreate`, called from `databaseHooks.user.create.before`, takes the place during an OAuth callback and refuses to create a new member from a full browser; Better Auth turns the error into `?error=DEVICE_SIGN_UP_LIMIT` on `/entrar`.
- **Signing in** to an existing account from a full browser still works.

If the database read fails, the limit lets the sign-up through; Turnstile and the IP limits still apply.

## Daily email sign-up cap

Each email-and-password sign-up sends at least one Resend email, and Resend's free daily quota is shared with password and email changes. Google and Discord send no email and never count.

The day's count lives in `member_rate_limit` under `signup-day:<UTC date>` (Resend's day), with no migration. `emailSignUpsToday` reads it as the larger of that counter and the `credential` accounts created since midnight UTC, so the first day the counter exists does not start at zero. `last_request` holds the next UTC midnight, so Better Auth's own cleanup does not drop the row early.

`memberSignUpCap` takes the slot in the `before` hook of `/sign-up/email`. `takeSignUpSlot` upserts the day row first, which locks it, then reads the IP and network counters, checks `signUpFits` and adds one to all three in the same transaction; simultaneous sign-ups queue on the day row and each sees the one before it. A sign-up that does not fit gets 403 `SIGN_UP_CLOSED`; `MEMBERS_EMAIL_SIGNUPS_PER_DAY=0` closes email sign-up from the first request. The hook throws if it runs outside `auth.handler`, because nobody would return the slot.

`settle` decides what was spent:

- An account was created: the slot is spent. Deleting the account later does not return it, since its email already went out.
- A 200 without an account (an email already registered or outside the beta): no email went out, so the day slot comes back, but the IP and network keep counting as for any sign-up.
- An error: the whole slot comes back. If returning it fails, the response does not change and the error goes to Sentry.

The `/entrar/registro` page asks the same question through `emailSignUpOpenNow` and hides the email form, but the server-side hook is what stops a direct API call. The page reads a database failure as open.

## Per-IP cap and the network reserve

Without them, one IP rotating inside Better Auth's 3-sign-ups-per-10-minutes limit, or a few busy networks, could spend the whole daily cap. Each request with a client IP has two more counters, keyed with an HMAC and never the address:

- `signup-ip:<date>:<HMAC>`: the IPv4 address, or the IPv6 /64 as Better Auth groups it. Capped by `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY` (default 10).
- `signup-net:<date>:<HMAC>`: the network, which is the IPv4 address itself or the IPv6 /48 a provider may give one customer.

An IPv4-mapped IPv6 address counts as its IPv4, and a malformed address counts as its own text, so a sign-up never fails over the IP's shape.

The day has two halves. The first is open to anyone up to the per-IP cap. The second (`floor(perDay / 2)`) is reserved for networks that have not signed anyone up today, one account per network, so email sign-up stays open for new people even when a few networks sign up a lot. A request without a client IP, which only happens outside production, fits only in the first half, because nothing says it comes from a new network.

## Blocking an account

`member_block` holds one row per blocked member (cascading with it) and the panel user id in `blocked_by`. `databaseHooks.session.create.before` checks it before any other session rule and throws 403 `MEMBER_BLOCKED`, so a blocked member cannot sign in with email, Google, Discord or the verification link:

- Email sign-in shows the translated error on the form.
- OAuth callbacks come back as `?error=MEMBER_BLOCKED` on `/entrar`.
- The verification link would otherwise answer the error as JSON to a browser, because `autoSignInAfterVerification` asks for a session; the `memberBlocks` plugin turns that response on `/verify-email` into a 302 to `/entrar?error=MEMBER_BLOCKED`.

`blockMember` holds the member row (doing nothing for a deleted member), takes the member's comment lock, inserts the block (repeating it is a no-op), deletes the member's sessions and cancels their soul trades in progress in one transaction, retried on a deadlock because trades cross the other person's account deletion; then it ends the member's live connections (`endMember`). The session cookie cache can keep an open tab alive for at most 5 more minutes, so the community features do not rely on the session alone: comments, the notice board and soul trades ask `barredByPanel` and `isBarred` (`src/lib/comments/store.ts`), which count an account block like a comments block, so nothing the blocked member wrote is shown and they cannot write during those minutes (see [Quest comments](quest-comments.md) and [Notice board](notice-board.md)). `unblockMember` deletes the row, and the member can sign in again.

## The /admin/dispositivos report

«Cuentas por dispositivo» is a Payload custom view at `/admin/dispositivos`, visible only to administrators (see [Admin panel](../cms/admin-panel.md)); anyone else sees a notice and the database is not queried. It lists up to 50 browsers with two or more accounts, those with the most accounts first and then the most recent. Each browser is named by the first 8 characters of its HMAC, which says nothing about the browser itself, with the date it was last seen. Under it are its accounts with name, email, member-since date, whether the account signed up there or only signed in, the account's last visit from any browser, a blocked tag, and a block or unblock button. The last visit is the later of the account's latest session update and latest device sighting, computed by `lastVisits` (`src/lib/members/last-visit.ts`), the same subqueries the «Cuentas de la web» list uses (see [Premium and billing](premium-and-billing.md)).

The buttons are server actions. Each call reads the panel user again from Payload's cookie, and `sharedDevices`, `blockMember` and `unblockMember` re-check that the caller is an administrator, because a server action is a POST anyone can send. A non-administrator or a missing member returns to the view with `?notice=forbidden` or `?notice=not_found`.

## Tests

- `tests/integration/member-devices.test.ts`: the cookie is identical for new, existing and out-of-beta emails, IPs are stored as HMACs, the fourth sign-up from one browser is a 403 that creates nothing, sign-ups older than 30 days stop counting, an email sign-up counts once whether or not it creates an account while a failed one does not, Google counts only created accounts, Google is refused from a full browser, and simultaneous sign-ups from one browser (email, Google and Discord mixed) never pass the limit, with the same email sent twice taking one place.
- `tests/integration/member-signup-cap.test.ts`: the daily cap and `0`, `emailSignUpOpen` matching the server, the same answer inside and outside the beta, Google unaffected, the per-IP cap, the network reserve (one per new network, the IPv6 /48, no reserve without an IP), concurrent sign-ups at the last slot, and the slot returned whole on a rejection, partly on a 200 without an account, and not at all when the account is later deleted.
- `tests/integration/board-write-http.test.ts`, `board-safety-http.test.ts`, `member-comments.test.ts` and `member-comments-http.test.ts` repeat their panel-block cases for a whole-account block with the session still alive.
- `tests/integration/trade-safety-http.test.ts` also checks that an account block, like a comment block, cancels the member's trades in progress.
- `tests/integration/member-device-report.test.ts`: the shared-browser report and its ordering, blocking that ends sessions and refuses email, Google and the verification link, idempotent block and unblock, and the administrator-only check.
