---
type: feature
title: Premium through Ko-fi donations
description: How a Ko-fi donation becomes 30 days of Premium. Covers the webhook route and its token check, the minimum and stacking rules, donations from people with no account and the panel box that assigns them, refunds, the legal texts and the Suscripción screen.
tags: [members, premium, kofi, donations, webhook, admin, legal]
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
sources:
  - id: openwiki-source-5beb9ff60355f75dd53289c8
    resource: repo://src/app/(frontend)/api/apoyos/kofi/route.ts
  - id: openwiki-source-f6f8150bc9f7d5fc013cfd0d
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/suscripcion/page.tsx
  - id: openwiki-source-003d0ad6953797a2a52dad58
    resource: repo://src/components/admin/members/actions.ts
  - id: openwiki-source-14fe6c265924f898b78b553d
    resource: repo://src/components/admin/members/MembersView.tsx
  - id: openwiki-source-b289d7baafbd2f43b02b20df
    resource: repo://src/components/members/suscripcion/KofiSupport.tsx
  - id: openwiki-source-9446130b938afc65d4138d31
    resource: repo://src/lib/legal-texts/support-minimum.ts
  - id: openwiki-source-d6a6a71ac5a6c8d0695ebe1d
    resource: repo://src/lib/legal-texts/support.ts
  - id: openwiki-source-56ac242ff1755ba25d783405
    resource: repo://src/lib/members/account-data.ts
  - id: openwiki-source-b6a9a06fb0255bcec12f7a27
    resource: repo://src/lib/members/grants.ts
  - id: openwiki-source-87c8ca3b9bb3d573f13ceddf
    resource: repo://src/lib/support/config.ts
  - id: openwiki-source-d401d3ee88f0a41c38966b64
    resource: repo://src/lib/support/kofi-http.ts
  - id: openwiki-source-25c0804b6dda34ab4ff45d7a
    resource: repo://src/lib/support/kofi.ts
  - id: openwiki-source-eef382014dab05eebcc3a76a
    resource: repo://src/lib/support/panel.ts
  - id: openwiki-source-1259b8f46f9ecba90013c006
    resource: repo://src/lib/support/payments.ts
  - id: openwiki-source-d23143983db6739c17a87725
    resource: repo://src/lib/support/rules.ts
  - id: openwiki-source-59aa4033d810dcfe9dd06cc4
    resource: repo://src/migrations/20261230_144422_member_support.ts
  - id: openwiki-source-4dd973999113071907aa1dda
    resource: repo://tests/integration/support-kofi.test.ts
  - id: openwiki-source-921ac1024f3e8530789fe99a
    resource: repo://tests/unit/support-kofi.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
---

# Premium through Ko-fi donations

A donation to Torre's Ko-fi page buys Premium. Each qualifying donation or membership payment adds 30 days to the member's Premium. The code lives in `src/lib/support/`. The rights it creates are ordinary `member_entitlement` rows with source `kofi`, so the rest of the site reads them like any other grant (see [Premium entitlements and billing](premium-and-billing.md)).

## Switching it on

`kofiToken(env)` in `src/lib/support/config.ts` is the only switch. It returns the trimmed `KOFI_WEBHOOK_TOKEN` when member accounts are enabled, and `null` otherwise. With no token:

- the webhook answers 404;
- `/cuenta/suscripcion` does not render the Ko-fi section;
- `/premium` does not offer donations.

The token is the verification token Ko-fi sends inside every notice. Ko-fi does not sign its requests, so this shared token is the only proof that a notice came from Ko-fi. Its value belongs in the environment, never in the repository (see [Configuration](../architecture/configuration.md)).

## The webhook

`POST /api/apoyos/kofi` (`src/app/(frontend)/api/apoyos/kofi/route.ts`) is a dynamic Node.js route. It hands the request to `handleKofiWebhook` in `src/lib/support/kofi-http.ts`, which works through these steps:

1. **Size.** The body is read with a 64 KB limit. A larger body gets 413.
2. **Parse.** The form field `data` is parsed as JSON. If it cannot be read, the answer is 400.
3. **Token.** `verification_token` is compared with the configured token through SHA-256 digests and `timingSafeEqual`. A mismatch gets 403. Anyone can call the route, so a 400 or a 403 sends a Sentry warning at most once an hour per process for each status. Garbage requests therefore never hide a wrong token. The 403 alert names `KOFI_WEBHOOK_TOKEN` as the thing to check.
4. **Read.** `readKofi` in `src/lib/support/kofi.ts` keeps only the `Donation` and `Subscription` types. Shop orders and commissions are ignored with a 200. A payment with no transaction id, an unreadable amount or a currency that is not three letters is malformed. It raises a Sentry error, because someone paid and has to be checked by hand in Ko-fi, and gets 400. The reader also:
   - removes NUL characters, which Postgres cannot store;
   - lowercases the email;
   - cuts the payer name to 80 characters;
   - turns the amount into cents.
5. **Minimum.** A payment below the minimum gets 200 and nothing is stored.
6. **Owner.** The handler looks for the account that should get the payment. A member code in the message wins. Otherwise it uses an account with the same email, but only if that email is verified, because an unverified address may belong to someone else.
7. **Store.** `receivePayment` saves the payment and, when the owner is known, gives the Premium in the same transaction.

A database failure answers 500, so Ko-fi can send the notice again. Its Sentry event is stripped of query values, so the donor's data never reaches Sentry. A repeated notice answers 200 and changes nothing: `(source, ref)` is unique, and a second insert is a no-op.

## Payment rules

`src/lib/support/rules.ts` holds the rules:

- **Minimum.** Each donation must be at least 4 euros (`MIN_CENTS = 400` with currency `EUR`). `reachesMinimum` answers `true` or `false` for euros. For any other currency it answers `null`, which means a person decides. Such a payment is stored without an owner and without a payer key, even when its email matches an account. It then waits for the panel.
- **Length.** Every donation gives `SUPPORT_DAYS = 30` days, whatever the amount. Plan `apoyo` is recorded on the row.
- **Stacking.** `supportEnd(current, now)` starts from the later of the current Premium end and now, then adds 30 days. A new donation therefore extends the Premium the member already has. That includes a panel grant, through `premiumEndsAt`.
- **Retention.** A payment with no owner is kept for `KOFI_KEEP_DAYS = 90` days.

All giving goes through `give` in `src/lib/support/payments.ts`. It runs inside a transaction that first locks the member row (`SELECT ... FOR UPDATE`). It claims the payment only while it still has no owner and its `keep_until` has not passed. Then it inserts an active `kofi` entitlement whose `provider_ref` is the Ko-fi transaction id. Because of the lock, two simultaneous donations take turns, and the second one stacks on top of the first.

## Member codes

Each member gets a permanent code such as `TA-` followed by 8 characters. The alphabet leaves out 0, 1, I, L, O and U, so the code can be copied by hand. `supportCodeOf` creates the code on first use in `member_support_link`, which has one row per member and a unique code. `codeIn` finds a code anywhere in the donation message, case-insensitively.

## Donations with no account

A payment whose owner is unknown waits in `member_support_payment`:

- **Stored data.** The email itself is never stored. `payer_key` is an HMAC of the lowercased email (`emailKey`), keyed with `BETTER_AUTH_SECRET`. It is enough to recognise the address later without keeping it. The payer name is kept for the panel and cleared once the payment is given.
- **On sign-in.** `claimSupport` runs from the `session.create.after` hook (see [Accounts and authentication](accounts-and-auth.md)). For a member with a verified email, it gives every waiting `kofi` payment with that email's key, oldest first.
- **Clean-up.** `sweepSupport` deletes ownerless payments past `keep_until`. It runs at most once an hour per process, after any sign-in. A payment that was already given is kept.

The migration `20261230_144422_member_support` creates both tables. Both cascade with the member. A partial index on `(source, payer_key)` covers only waiting rows. See [Database](../data/database.md).

## The panel

The «Cuentas de la web» view (`MembersView`) shows a folded «Apoyos sin cuenta» box whenever payments are waiting. `waitingPayments` in `src/lib/support/panel.ts` lists up to 100 unexpired payments, oldest first. Each entry shows the name, the source, the amount, the payment day and the Ko-fi reference, plus an email field.

`assignPayment` gives a payment to the account with that email. A person is deciding here, so the email does not need to be verified. Both functions check again that the caller is an administrator, and an unknown account or payment raises `not_found` (see [Admin panel](../cms/admin-panel.md)).

Refunds go through the same panel. `kofi` is one of `REVOCABLE_SOURCES`, next to `manual`. `revokeEntitlement` locks the member, marks the donation revoked and, if it was still running, pulls back by 30 days each later Ko-fi period that had stacked on it, one after another. A period that stacked on a panel grant is untouched. So is a revoked donation that had already ended.

## Member-facing parts

- **Suscripción.** When donations are on, `/cuenta/suscripcion` passes `KofiSupport` the member's code (with a copy button), the Premium end date if there is one, and the Ko-fi link from the site settings. The section explains that the code goes in the donation message (see [Member screens](member-screens.md)).
- **Data download.** «Descargar mis datos» includes the member's code and the payments given to them (`src/lib/members/account-data.ts`).
- **Legal texts.** Migration `20261230_150000_legal_texts_support` publishes a «Si donas a Torre en Ko-fi» section in the privacy policy (`SUPPORT_TEXTS`) and a «Premium por donar en Ko-fi» section in the terms (`SUPPORT_TERMS`). Migration `20261230_200000_legal_texts_support_minimum` corrects the minimum in the terms to 4 euros (`SUPPORT_MINIMUM_TERMS`). These files are frozen with their migrations.

## Tests

- Unit (`tests/unit/support-kofi.test.ts`): the minimum per currency, period length and stacking, parsing of donations, memberships, ignored types, malformed amounts and NUL characters, and finding the code in a message.
- Integration, against Postgres (`tests/integration/support-kofi.test.ts`), covers the webhook end to end:
  - a code beating an email, and verified email matching;
  - idempotent repeats, concurrent donations summing to 60 days, and stacking;
  - the 4-euro minimum, token and parsing refusals with rate-limited alerts, and 413;
  - waiting payments: claimed on sign-in, kept for the panel in another currency, expired at 90 days and swept;
  - the administrator-only panel;
  - refunds pulling back stacked periods;
  - a 500 without donor data in Sentry;
  - the data download.

## Related pages

- [Premium entitlements and billing](premium-and-billing.md)
- [Accounts and authentication](accounts-and-auth.md)
- [Member screens](member-screens.md)
- [Admin panel](../cms/admin-panel.md)
- [Database](../data/database.md)
- [Configuration](../architecture/configuration.md)
