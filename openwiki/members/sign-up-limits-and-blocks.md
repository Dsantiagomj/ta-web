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
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-b5f27e3b24f020fe430aa8be
    resource: repo://src/lib/members/blocks.ts
  - id: openwiki-source-418ceab72fa3e80425caa58a
    resource: repo://src/lib/members/device-report.ts
  - id: openwiki-source-457fabaadd14c1a96558af3a
    resource: repo://src/lib/members/devices.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-c9f06609350d992abb6b4550
    resource: repo://src/lib/members/sign-up-cap.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-2ebdf2cdfcaf612b2db594f1
    resource: repo://tests/integration/member-device-report.test.ts
  - id: openwiki-source-1a8353b6ee6aa5a97eb938bf
    resource: repo://tests/integration/member-devices.test.ts
  - id: openwiki-source-6cb28dd5781d6e27a5753507
    resource: repo://tests/integration/member-signup-cap.test.ts
generated: { by: "claude-code", at: "2026-12-18T11:00:27.605Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-18T11:00:27.605Z
---

# Sign-up limits and account blocks

Member accounts (see [Member accounts and sign-in](accounts-and-auth.md)) have four brakes against people who open extra accounts or burn the email quota:

| Brake | Where | What it stops | Configured by |
|-------|-------|---------------|---------------|
| Per-device limit | `src/lib/members/devices.ts` | More than N sign-ups from one browser in 30 days | `MEMBERS_SIGNUPS_PER_DEVICE` (default 3) |
| Daily email cap | `src/lib/members/sign-up-cap.ts` | Email-and-password sign-ups past a daily total | `MEMBERS_EMAIL_SIGNUPS_PER_DAY` (default 50, `0` closes) |
| Per-IP daily cap | `src/lib/members/sign-up-cap.ts` | One IP spending the daily cap | `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY` (default 10) |
| Account block | `src/lib/members/blocks.ts`, `device-report.ts` | Any new session for a blocked member | An administrator in `/admin/dispositivos` |

All three sign-up guards are Better Auth plugins that `createMemberAuth` passes to `memberAuthPlugins` as `guards`. They run after the terms and name checks and before the closed beta, so an email on the beta list and one outside it get the same 403 and the response never reveals the list. The variables are documented in `.env.example`; see [Configuration](../architecture/configuration.md).

These brakes limit how many accounts are created. A different limit applies to sessions: a free account keeps a limited number of devices signed in, and the `session.create.after` hook signs out the oldest when a new one opens (see [Premium entitlements and billing](premium-and-billing.md#device-limit-on-free-accounts)).

None of these is a hard contract. Clearing cookies or a private window skips the device limit, and two simultaneous sign-ups right at the daily cap can both pass. They are cheap brakes for quota and duplicate characters, and the panel sees the rest.

## The device cookie and the per-device limit

`ta-device` is a random 32-byte base64url id (43 characters) in an HttpOnly, SameSite=Lax cookie that lives 400 days, Secure whenever the session cookie is. A value that does not match the id format is treated as missing and replaced.

Every sign-up and every new session writes a row to `member_device`: one row per member and browser, holding an HMAC-SHA256 of the device id and another of the `cf-connecting-ip` address, both keyed with the Better Auth secret. The raw id and IP are never stored. A return visit updates `last_seen_at`, keeps the last known IP hash, and `signed_up` stays true once set. Rows cascade when the member is deleted, and the account export lists them without the hashes (see [Member screens](member-screens.md)). Writing the row never fails a sign-up or sign-in; errors are only logged.

The limit counts rows with `signed_up = true` for the device hash in the last 30 days:

- **Email sign-up**: a `before` hook on `/sign-up/email` throws 403 `DEVICE_SIGN_UP_LIMIT` when the browser is full. A browser without the cookie gets a fresh one in that `before` hook on every email sign-up attempt, whether or not an account is created, so the cookie's presence cannot reveal that an email already exists or is outside the beta.
- **Google or Discord**: starting `/sign-in/social` hands out the cookie so the callback carries it. `checkUserCreate`, called from `databaseHooks.user.create.before`, refuses to create a new member from a full browser during an OAuth callback; Better Auth turns the error into `?error=DEVICE_SIGN_UP_LIMIT` on `/entrar`.
- **Signing in** to an existing account from a full browser still works.

If the database read fails, the limit lets the sign-up through; Turnstile and the IP limits still apply.

## Daily email sign-up cap

Each email-and-password sign-up sends at least one Resend email, and Resend's free daily quota is shared with password and email changes. The cap counts `credential` accounts in `member_account` created since midnight UTC (Resend's day), straight from the database with no separate counter. Google and Discord send no email and never count.

`memberSignUpCap` rejects `/sign-up/email` with 403 `SIGN_UP_CLOSED` when the cap is reached; `MEMBERS_EMAIL_SIGNUPS_PER_DAY=0` closes email sign-up from the first request. The `/entrar/registro` page asks the same question through `emailSignUpOpenNow` and hides the email form, but the server-side hook is what stops a direct API call. The page reads a database failure as open.

## Per-IP daily cap

Without it, one IP rotating inside Better Auth's 3-sign-ups-per-10-minutes limit could spend the whole daily cap. The counter lives in `member_rate_limit` under `signup-ip:<UTC day>:<HMAC of the IP bucket>`, with the same `incrementIn` upsert as the Resend quota counter, expiring at the next UTC midnight. The bucket is the IPv4 address as is, an IPv4-mapped IPv6 address as its IPv4, or the /64 prefix for IPv6; a malformed address counts as its own text so the sign-up never fails over the IP's shape.

The `before` hook rejects with the same `SIGN_UP_CLOSED` code when the IP's count reached the limit. The count goes up only in `databaseHooks.account.create.after` for `credential` accounts, so rejected sign-ups (terms, breached password, duplicate email) and OAuth spend nothing. Without a client IP, which only happens outside production, the hook lets the request through. Rows are never deleted; one remains per IP and day with a sign-up.

## Blocking an account

`member_block` holds one row per blocked member (cascading with it) and the panel user id in `blocked_by`. `databaseHooks.session.create.before` checks it before any other session rule and throws 403 `MEMBER_BLOCKED`, so a blocked member cannot sign in with email, Google, Discord or the verification link:

- Email sign-in shows the translated error on the form.
- OAuth callbacks come back as `?error=MEMBER_BLOCKED` on `/entrar`.
- The verification link would otherwise answer the error as JSON to a browser, because `autoSignInAfterVerification` asks for a session; the `memberBlocks` plugin turns that response on `/verify-email` into a 302 to `/entrar?error=MEMBER_BLOCKED`.

`blockMember` inserts the block (repeating it is a no-op) and deletes the member's sessions in one transaction; the session cookie cache can keep an open tab alive for at most 5 more minutes. `unblockMember` deletes the row, and the member can sign in again.

## The /admin/dispositivos report

«Cuentas por dispositivo» is a Payload custom view at `/admin/dispositivos`, visible only to administrators (see [Admin panel](../cms/admin-panel.md)); anyone else sees a notice and the database is not queried. It lists up to 50 browsers with two or more accounts, those with the most accounts first and then the most recent. Each browser is named by the first 8 characters of its HMAC, which says nothing about the browser itself. Under it are its accounts with name, email, member-since date, whether the account signed up there or only signed in, last seen date, a blocked tag, and a block or unblock button.

The buttons are server actions. Each call reads the panel user again from Payload's cookie, and `sharedDevices`, `blockMember` and `unblockMember` re-check that the caller is an administrator, because a server action is a POST anyone can send. A non-administrator or a missing member returns to the view with `?notice=forbidden` or `?notice=not_found`.

## Tests

- `tests/integration/member-devices.test.ts`: the cookie is identical for new, existing and out-of-beta emails, IPs are stored as HMACs, the fourth sign-up from one browser is a 403 that creates nothing, sign-ups older than 30 days stop counting, and Google is refused from a full browser.
- `tests/integration/member-signup-cap.test.ts`: the daily cap and `0`, `emailSignUpOpen` matching the server, the same answer inside and outside the beta, Google unaffected, and the per-IP cap that only successful credential accounts spend.
- `tests/integration/member-device-report.test.ts`: the shared-browser report and its ordering, blocking that ends sessions and refuses email, Google and the verification link, idempotent block and unblock, and the administrator-only check.
