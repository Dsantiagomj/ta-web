---
type: feature
title: Premium entitlements and billing
description: How the site decides whether a member is Premium from member_entitlement rows, how administrators grant and revoke beta Premium from the panel, why getViewer never reaches ISR pages, and the provider-neutral billing adapter for Polar or Paddle that BILLING_PROVIDER selects.
tags: [members, premium, entitlements, billing, polar, paddle, admin]
sources:
  - id: openwiki-source-f6f8150bc9f7d5fc013cfd0d
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/suscripcion/page.tsx
  - id: openwiki-source-b001e9a5e7c3624fe7a5f94c
    resource: repo://src/app/(frontend)/entrar/page.tsx
  - id: openwiki-source-8d77221a74d4c947e2508af0
    resource: repo://src/app/(frontend)/premium/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-d80d8d03b9143a8012a80fbd
    resource: repo://src/app/sitemap.xml/route.ts
  - id: openwiki-source-003d0ad6953797a2a52dad58
    resource: repo://src/components/admin/members/actions.ts
  - id: openwiki-source-14fe6c265924f898b78b553d
    resource: repo://src/components/admin/members/MembersView.tsx
  - id: openwiki-source-3784da3934933b9415ce7b8f
    resource: repo://src/components/admin/members/path.ts
  - id: openwiki-source-481d464f7eef8aafdc744a0f
    resource: repo://src/components/members/entrar/entrar-server.ts
  - id: openwiki-source-03acd8a9d80ce2ada0dacc79
    resource: repo://src/components/members/premium/PremiumLock.tsx
  - id: openwiki-source-d93ff663569ecbe6cd53bbf8
    resource: repo://src/components/members/suscripcion/PlanCard.tsx
  - id: openwiki-source-63ee60d1d5634bca851ea1e8
    resource: repo://src/components/members/suscripcion/suscripcion-strings.ts
  - id: openwiki-source-c01ef43dae269cd4f82d8603
    resource: repo://src/components/premium/GiftWindow.tsx
  - id: openwiki-source-170fa2f906d0899a3adc46d8
    resource: repo://src/components/premium/premium-page.css
  - id: openwiki-source-dc5329e7e86b7a74872c49ca
    resource: repo://src/components/premium/premium-strings.ts
  - id: openwiki-source-a7f9524df4d6d73cb0557551
    resource: repo://src/components/premium/PremiumPage.tsx
  - id: openwiki-source-6b6e580c1a038dee5598f21f
    resource: repo://src/components/site/own-pages.ts
  - id: openwiki-source-ce06b3adea727a7dc4cf5244
    resource: repo://src/lib/billing/http.ts
  - id: openwiki-source-23204164139c82e1f4dd2623
    resource: repo://src/lib/billing/index.ts
  - id: openwiki-source-0b8050626a1c0ae93d6edc55
    resource: repo://src/lib/billing/paddle.ts
  - id: openwiki-source-16a945d5e1d626c3aec706bb
    resource: repo://src/lib/billing/polar.ts
  - id: openwiki-source-e32f1bead5cefe1174444499
    resource: repo://src/lib/billing/types.ts
  - id: openwiki-source-99fc711bf9f63598f31ac500
    resource: repo://src/lib/members/account.ts
  - id: openwiki-source-061aa56473c897f733632192
    resource: repo://src/lib/members/auth.ts
  - id: openwiki-source-b48a37aa7bc3db2b169d55d1
    resource: repo://src/lib/members/closed-sessions.ts
  - id: openwiki-source-43b0afc2c0b55cf32778aa1a
    resource: repo://src/lib/members/entitlements.ts
  - id: openwiki-source-b28aa05db6178a52e6ca44a1
    resource: repo://src/lib/members/gift.ts
  - id: openwiki-source-b6a9a06fb0255bcec12f7a27
    resource: repo://src/lib/members/grants.ts
  - id: openwiki-source-c173e6c09de4caec427fed66
    resource: repo://src/lib/members/last-visit.ts
  - id: openwiki-source-0150bd26e3b9fead836cb8a2
    resource: repo://src/lib/members/member-list.ts
  - id: openwiki-source-00fe7cb647e9c9adfcb1021a
    resource: repo://src/lib/members/premium-sql.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-74f660aa202d66dce680d99a
    resource: repo://src/lib/members/session-limit-config.ts
  - id: openwiki-source-f2bc8416179f915f92701fb0
    resource: repo://src/lib/members/session-limit.ts
  - id: openwiki-source-2cd46389c8f56c4aeb4449db
    resource: repo://src/lib/members/sign-up-gift.ts
  - id: openwiki-source-b79f869191b3d0278e65cae1
    resource: repo://src/lib/members/viewer.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-b1c814b34dd8b9bb9799ff28
    resource: repo://tests/integration/member-list.test.ts
  - id: openwiki-source-0f56d070a52aeec9d627f3ad
    resource: repo://tests/unit/member-viewer-isr.test.ts
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Premium entitlements and billing

Premium is a property of a member (see [Member accounts and sign-in](accounts-and-auth.md)), stored as rows in `member_entitlement`. One pure function decides access from those rows. Today rows come from manual grants in the panel, the Christmas sign-up gift and Ko-fi donations (see [Premium through Ko-fi donations](kofi-support.md)); the billing adapter for a payment provider exists but no route calls it yet.

## Entitlement rows

Each row is one grant or one subscription: `source` (`manual`, `polar`, `paddle` or `kofi`), `plan`, `status`, `current_period_end` and `provider_ref` (the provider's subscription id, null for a manual grant). A partial unique index on `(source, provider_ref)` keeps one provider event from creating two rows. Rows are deleted with their member.

| Status | Meaning | Grants access |
| --- | --- | --- |
| `active` | Current | With no end date (manual grant), or until the end |
| `canceled` | Will not renew | Until the end of the paid period |
| `past_due` | Renewal failed | Until 3 days after the end |
| `revoked` | Refund or manual removal | Never |

`isPremium(rows, now)` is true when any row grants access at `now`. At the exact end instant access is already gone, and an unreadable end date grants nothing. An expired grant needs no status of its own: it is an `active` row whose end has passed. The function reads neither the database nor the clock, so route handlers, `/api/me` and tests share it. `premiumEndsAt(rows, now)` uses the same rule to answer until when a member is Premium: the latest end among the rows that grant access, or `null` when none does or one has no end. Ko-fi donations stack on it, and «Suscripción» shows it.

## Who is looking

`getViewer(headers)` is the one place that reads the Better Auth session and, for a signed-in member, their entitlement rows. It returns `{ signedIn: false }` or the member's id, name, email, image, `premium` and `plan`: `premium`, `lapsed` (has rows but none grants access now) or `free` (no rows). It reads the member row and the entitlement rows in one left-joined query on every call, so revoking a right cuts access immediately, without waiting for the session cookie to expire. For a member who has rows but no access it also returns `endedAt`, from `premiumEndedAt` in `entitlements.ts`: the latest end among the rows, a `past_due` row's end plus the 3-day grace, and a revoked row's revocation time (its `updatedAt`) when that comes before its end; `/api/me` passes it on as `sharedUntil`, the moment checklists stopped sharing progress (see [Checklist progress](../checklists/progress.md)); a session whose member row no longer exists (a deleted account still inside the 5-minute cookie cache) reads as signed out. With `fresh` it asks Better Auth for the session without the cookie cache (`disableCookieCache`), as `memberRoute` does for routes that set `freshSession`. `/api/me` builds on it (see [Member accounts and sign-in](accounts-and-auth.md#routes)).

### The ISR guard

Public pages are cached once for everyone (see [Request pipeline](../architecture/request-pipeline.md)), so they must never depend on the session. The unit test `member-viewer-isr` walks the local import graph of every `page`, `route` and `layout` under `src/app/(frontend)` and fails if one reaches `lib/members/viewer`, `lib/members/auth` or `lib/members/entitlements`. Modules that export `dynamic = 'force-dynamic'` are exempt; layouts always count because they wrap ISR pages. The walk stops at `payload.config` and `lib/members/schema`, which register the tables without deciding anything.

## What a member sees

Premium surfaces never say how a member's Premium was obtained, and there is no checkout. Calls to action point to `/premium`. When Ko-fi donations are on (`kofiToken`), `/premium` and «Suscripción» explain that a Ko-fi donation gives Premium.

- **`PremiumLock` and `PlanTag`** (`src/components/members/premium/PremiumLock.tsx`) are stateless and render on server or client. The `/premium` path and the «Ver Premium» text come from `premium-link.ts`, so a page that draws its own link can import them without the lock and its icons. The lock is a sentence naming what is locked, a lock icon in the Premium colour and a «Ver Premium» link to `/premium`, never the colour alone. The `inline` variant sits next to the locked control; the `slot` variant is a dashed card where the Premium action would go, with «Ver Premium» as a secondary button. `PlanTag` names the plan from `/api/me` in words: «Premium» in the Premium tone, «Cuenta gratis» and «Premium terminado» neutral.
- **`/premium`** (`src/app/(frontend)/premium/[[...ruta]]/page.tsx`) is one page for everyone: ISR with `revalidate = 3600` or regenerated when the site settings are saved, never reading the session or entitlements. It gets the Discord link from the site settings, the free device count from `freeSessionLimit`, and `donations`, which is true when a Ko-fi token is configured. Its title and description come from `indexMetadata` with its own texts (`premiumStrings.seo` in `premium-strings.ts`, which holds the page's copy), because it is shared and listed in the sitemap like an index. While the gift is open and accounts are fully on (`giftOpen` and `membersMode` `on`, because the gift asks the visitor to create an account) it passes `GIFT_ENDS`, and `PremiumPage` renders three cards inside `GiftWindow`: one inviting a signed-out visitor to create an account or sign in (both returning to `/premium`), one telling a Premium member they already have it, and the usual card. With donations on, the usual card is `HowCard`, «Cómo tener Premium»: a Ko-fi donation from 4 euros gives 30 days, and the button is a full-page link to `/cuenta/suscripcion`. With donations off, it is the «Muy pronto» card. With donations on, the gift cards also end with «Ver cómo» to the same tab instead of the Discord link. CSS picks the card from the `data-premium` and `data-member` attributes the theme script sets on `<html>` (see [Theme and mode](../frontend/theme-and-mode.md)), and `GiftWindow` sets `data-over` at the gift's end by the browser clock, so a cached copy from before stops offering it. Without the gift the page shows only the usual card: `HowCard`, or the «Muy pronto» block with a Discord button. Then come a Free vs Premium comparison table (characters, «Hasta 99» with Premium from `PREMIUM_PROFILE_LIMIT`, devices at once, ads, then one row per Premium tool, first «Checklists sincronizadas» (a quest marked in one checklist shows done in every checklist that carries it), then «Importar desde Dofus» for the screenshot import (see [Import from Dofus screenshots](dofus-import.md)), the Dofus planner, offline guides and «Guía encima del juego», whose hint also names the Almanax offerings list; these four tool texts are `premiumFeatures`, which «Suscripción» reuses word for word), what Premium includes, a note on the free device limit, what stays free (the guides, each checklist with its own progress saved in the account and, since 2026-12-29, the Almanax with its bonus search and offerings list; see [Almanax](../pages/almanax.md)), and an FAQ. Its first question depends on donations: «¿Premium se renueva solo?» (no; each donation adds 30 days to those left) when they are on, «¿Cuándo abre Premium?» when they are off. The FAQ also says extra characters are kept read-only after Premium ends and that, after leaving Premium, what was marked stays done everywhere but new marks count only in the checklist where they are made, until Premium returns. Comparison rows whose values are words shrink their text on phones, and below 24rem the row name takes the full width with the two values under it. The sitemap (`src/app/sitemap.xml/route.ts`) adds `/premium`, `/almanax`, `/juegos` with each game and `/novedades` explicitly because no panel document backs them, plus `/planificador`, `/tablero` and `/intercambios` only while accounts are open to everyone (`plannerOpen`, `communityPlaces`), the same rule that makes them indexable.
- **«Suscripción»** (`/cuenta/suscripcion`, force-dynamic) renders `PlanCard` from `account.plan` and the configured device limit. A first card names the plan («Gratis» or «Premium») with a tag («Tu plan actual», «Premium terminado» or «Activo» with a tick) and three facts, each with a small drawing: characters, devices at once and ads. Free and lapsed accounts see today's value next to the Premium one («1» or «Los extra se ven, no se editan» → «Hasta 99», the device limit → «Todos», «Sí» → «Ninguno»), followed by a line and a «Ver Premium» or «Volver a Premium» button; Premium sees only its values. When Ko-fi donations are on, the page passes `KofiSupport` as `support`. The card's foot then shows another line without the button, and the Ko-fi section with the member's code and Premium end date follows right below (see [Member screens](member-screens.md)). A second part, «Lo que abre Premium» (or «Lo que ya es tuyo»), shows four Premium tools from `premiumFeatures` (planner, import, overlay, offline guides) as cards with a game scene, the import card using the member's own merkasako art, and a link to everything on `/premium`. The plan card itself shows no end date; only the Ko-fi section does, from `premiumEndsAt`.
- **Themes**: Bonta, Brâkmar and Ocre are Premium-only; see [Theme and mode](../frontend/theme-and-mode.md#premium-themes-and-the-hint).

## Device limit on free accounts

A free account keeps a limited number of sessions open (SESS-1). `freeSessionLimit(env)` reads `MEMBERS_FREE_SESSIONS`, a whole number from 1 up, and falls back to 2 for anything else; it touches no database, so the session hook, `/premium`, «Suscripción» and the privacy screen all read the same number.

After Better Auth creates a session, the `session.create.after` hook in `auth.ts` first gives the member any Ko-fi donations waiting for their verified email (`claimSupport`), because they may make the account Premium. It then calls `trimFreeSessions`. A member with Premium (by `isPremium` over their rows) is left alone. Otherwise, inside a transaction holding a per-member advisory lock, it keeps the `limit` newest live sessions (newest first; on a tie, the one just opened) and deletes the rest, expired ones included. Signing in always wins: the oldest device is signed out, the new sign-in is never refused. The lock stops two simultaneous sign-ins from deleting each other's session and leaving the member with none. After the transaction, `endSession` closes the live-channel connections of each closed session (see [Live channel](../architecture/live-channel.md)). The 5-minute cookie cache can keep a closed session usable for up to 5 minutes.

The sessions it closes while still live are recorded in `member_closed_session` by `recordClosedSessions` (`src/lib/members/closed-sessions.ts`): only a SHA-256 of the token, the member, reason `device-limit` and the time, so the table cannot open any session. Each write also forgets that member's records older than 30 days (`CLOSED_SESSION_KEEP_MS`, the session lifetime, when the cookie expires too). The write runs in a savepoint and failures go to Sentry: losing the record loses only the notice, never the limit.

On `/entrar` without a valid session, `closedByDeviceLimit` reads the session token left in the browser's cookie (`__Secure-ta-session` or `ta-session`, signature not checked), looks up its hash with `closedSessionReason`, and shows the «closed» notice when the reason is `device-limit`. No cookie means no query; a database error logs only the error name and the page shows no notice.

## Manual grants from the panel

Grants without payments are made from the «Cuentas de la web» view at `/admin/miembros` (ENT-2; see [Admin panel](../cms/admin-panel.md)). The view is registered as a custom Payload admin view, so it adds its own login redirect and panel template. It has no client JavaScript: search and sort are a GET form, filters and pages are links, and every change is a server action.

- **List**: `listMembers` (`src/lib/members/member-list.ts`) lists every member account, 50 a page (`?pag=`), with totals for all, Premium, without Premium and blocked, filters for those three (`?ver=premium`, `sin-premium`, `bloqueadas`), a search over email or name with `ILIKE` (escaping `%`, `_` and `\`, `?q=`) and four orders (`?orden=`: newest, oldest, last visit, Premium end). Each row carries the sign-in methods, the number of created characters, the last visit (the latest of session activity and device sightings, from `lastVisits` in `src/lib/members/last-visit.ts`, the same subqueries the «Cuentas por dispositivo» report uses), whether the account is blocked, whether it is Premium now and until when, and its entitlement rows with whether each grants access. Filtering and sorting by Premium run in SQL through `accessUntil` (`premium-sql.ts`), the same rule as `isPremium`, which the tests compare. Only administrators query the database; an editor sees the view without accounts.
- **Grant**: `grantPremium` inserts a `manual` row with plan `beta`, status `active` and an end date. The form sends a calendar day, which `endOfDayInColombia` turns into the last millisecond of that day in Colombia (UTC-5). The end must be in the future and less than 10 years away; an unknown member is refused.
- **Revoke**: sets a `manual` or `kofi` row (`REVOCABLE_SOURCES`) to `revoked`, keeping its end date for history. Nobody notifies the site when a Ko-fi payment is refunded, so the panel does it. The revoke runs in a transaction that locks the member. When the revoked donation was still running, each later Ko-fi period that had stacked on it, one after another, is moved 30 days earlier. Provider rows cannot be revoked from the panel; only provider events change them.
- **Donations without an account**: when Ko-fi payments are waiting for an owner, a folded «Apoyos sin cuenta» box lists them with a form that gives each one to the account with a typed email (`waitingPayments` and `assignPayment` in `src/lib/support/panel.ts`; see [Premium through Ko-fi donations](kofi-support.md)).
- **Block and unblock**: the same view blocks or unblocks the account (`blockMember` in `device-report.ts`; see [Sign-up limits and blocks](sign-up-limits-and-blocks.md)).

`listMembers`, every function in `grants.ts` and the two in `src/lib/support/panel.ts` check again that the caller is a panel administrator: a server action is a POST anyone can send, and the hidden button protects nothing. The actions (`src/components/admin/members/actions.ts`) read the panel user from Payload's cookie on each call, then redirect back to the same list (search, filter, order and page) with a notice; assigning a waiting donation reports `granted` (`granted`, `revoked`, `blocked`, `unblocked`, `forbidden`, `invalid`, `not_found` or `not_manual`). A member's own session cookie opens nothing here.

## Christmas gift

Every account created before 2026-12-31 23:59:59.999 in Spain (`GIFT_ENDS` in `src/lib/members/gift.ts`) is born with Premium until that moment: `giveSignUpGift` (`sign-up-gift.ts`) inserts a `manual` row with plan `navidad-2026`, status `active` and that end, the same plan the existing accounts received by hand, so the panel lists and revokes it like any grant. `MEMBERS_GIFT_DISABLED=1` turns it off early, and past the end everything stops on its own. The sign-up screens and `/cuenta/bienvenida` show a gift line while it is open, and `/premium` its gift cards (see [Member accounts and sign-in](accounts-and-auth.md#christmas-gift)).

## Billing adapter

`src/lib/billing` is a single contract for Polar and Paddle, so future code (the webhook route, the subscription page, account deletion) talks to `BillingAdapter` and never to a provider. `getBilling(env)` reads `BILLING_PROVIDER` and returns a state instead of throwing at import, because the site and the closed beta run without a merchant account:

| `BILLING_PROVIDER` | Required secrets | Result |
| --- | --- | --- |
| empty | none | `off` |
| `polar` | `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET` (`POLAR_SERVER=sandbox` optional) | `ready`, or `misconfigured` listing missing names |
| `paddle` | `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` (`PADDLE_ENVIRONMENT=sandbox` optional) | `ready`, or `misconfigured` listing missing names |
| anything else | n/a | `invalid` |

It reports only the names of missing variables, never their values.

The adapter offers `createCheckout` (member id plus a product or price id from configuration; only Polar sends a success URL), `portalUrl`, `cancel` (schedules the end at the period's end, never revokes), `verifyWebhook` and `parseEvent`.

- **Webhook verification** never throws and compares HMAC-SHA256 signatures in constant time. Polar uses the `webhook-id`, `webhook-timestamp` and `webhook-signature` headers. Paddle uses `Paddle-Signature: ts=...;h1=...`, accepting several `h1` values during secret rotation. Both reject timestamps more than 5 minutes off. Replays are left to idempotency on the event id.
- **Event parsing** never throws: unknown or broken bodies come back as `ignored`. Subscription events become the entitlement statuses above, and an event whose status grants access but has no readable period end is ignored as malformed, because a null end would read as a manual grant that never expires:
  - Polar: active or trialing becomes `active`, or `canceled` when the subscription cancels at period end; past due or unpaid becomes `past_due`; canceled stays `canceled`; `subscription.revoked` and a full `order.refunded` become `revoked` (a partial refund keeps access).
  - Paddle: active or trialing becomes `active`, or `canceled` with a scheduled cancel; past due becomes `past_due`; paused or canceled becomes `revoked`.
- **API errors** name only the provider and HTTP status, because response bodies can contain the member's email.

## Tests

- Unit: `member-entitlements`, `member-viewer-isr`, `member-grants-actions`, `member-grants-config`, `member-grants-view`, `panel-nav`, `billing-config`, `billing-polar`, `billing-paddle`, `premium-lock`, `premium-page`, `plan-card`, `account-tabs-premium`, `session-limit-config`, `member-session-limit`, `member-closed-sessions`.
- Integration, against Postgres: `member-grants`, `member-list` (the panel list, its filters, orders and the SQL Premium rule against `isPremium`), `member-viewer`, `member-session-limit`, `member-session-limit-failure`, `member-closed-session-failure`.
