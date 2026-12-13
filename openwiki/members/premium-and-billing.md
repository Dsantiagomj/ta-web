---
type: feature
title: Premium entitlements and billing
description: How the site decides whether a member is Premium from member_entitlement rows, how administrators grant and revoke beta Premium from the panel, why getViewer never reaches ISR pages, and the provider-neutral billing adapter for Polar or Paddle that BILLING_PROVIDER selects.
tags: [members, premium, entitlements, billing, polar, paddle, admin]
sources:
  - id: openwiki-source-003d0ad6953797a2a52dad58
    resource: repo://src/components/admin/members/actions.ts
  - id: openwiki-source-14fe6c265924f898b78b553d
    resource: repo://src/components/admin/members/MembersView.tsx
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
  - id: openwiki-source-43b0afc2c0b55cf32778aa1a
    resource: repo://src/lib/members/entitlements.ts
  - id: openwiki-source-b6a9a06fb0255bcec12f7a27
    resource: repo://src/lib/members/grants.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-b79f869191b3d0278e65cae1
    resource: repo://src/lib/members/viewer.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-0f56d070a52aeec9d627f3ad
    resource: repo://tests/unit/member-viewer-isr.test.ts
generated: { by: "claude-code", at: "2026-12-13T11:00:31.406Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-13T11:00:31.406Z
---

# Premium entitlements and billing

Premium is a property of a member (see [Member accounts and sign-in](accounts-and-auth.md)), stored as rows in `member_entitlement`. One pure function decides access from those rows. Today rows come from manual grants in the panel; the billing adapter for a payment provider exists but no route calls it yet.

## Entitlement rows

Each row is one grant or one subscription: `source` (`manual`, `polar`, `paddle` or `kofi`), `plan`, `status`, `current_period_end` and `provider_ref` (the provider's subscription id, null for a manual grant). A partial unique index on `(source, provider_ref)` keeps one provider event from creating two rows. Rows are deleted with their member.

| Status | Meaning | Grants access |
| --- | --- | --- |
| `active` | Current | With no end date (manual grant), or until the end |
| `canceled` | Will not renew | Until the end of the paid period |
| `past_due` | Renewal failed | Until 3 days after the end |
| `revoked` | Refund or manual removal | Never |

`isPremium(rows, now)` is true when any row grants access at `now`. At the exact end instant access is already gone, and an unreadable end date grants nothing. An expired grant needs no status of its own: it is an `active` row whose end has passed. The function reads neither the database nor the clock, so route handlers, `/api/me` and tests share it.

## Who is looking

`getViewer(headers)` is the one place that reads the Better Auth session and, for a signed-in member, their entitlement rows. It returns `{ signedIn: false }` or the member's id, name, email, image, `premium` and `plan`: `premium`, `lapsed` (has rows but none grants access now) or `free` (no rows). It reads the member row and the entitlement rows in one left-joined query on every call, so revoking a right cuts access immediately, without waiting for the session cookie to expire; a session whose member row no longer exists (a deleted account still inside the 5-minute cookie cache) reads as signed out. `/api/me` builds on it (see [Member accounts and sign-in](accounts-and-auth.md#routes)).

### The ISR guard

Public pages are cached once for everyone (see [Request pipeline](../architecture/request-pipeline.md)), so they must never depend on the session. The unit test `member-viewer-isr` walks the local import graph of every `page`, `route` and `layout` under `src/app/(frontend)` and fails if one reaches `lib/members/viewer`, `lib/members/auth` or `lib/members/entitlements`. Modules that export `dynamic = 'force-dynamic'` are exempt; layouts always count because they wrap ISR pages. The walk stops at `payload.config` and `lib/members/schema`, which register the tables without deciding anything.

## Manual grants from the panel

Beta testers get Premium without payments through the «Premium de la beta» view at `/admin/miembros` (see [Admin panel](../cms/admin-panel.md)). The view is registered as a custom Payload admin view, so it adds its own login redirect and panel template. It has no client JavaScript: search is a GET form and grant and revoke are server actions.

- **Search**: only administrators query the database; an editor sees the view without results. The query matches email or name with `ILIKE` (escaping `%`, `_` and `\`), needs at least 2 characters and returns at most 20 members, each with its rows, whether each row is active, and overall Premium.
- **Grant**: inserts a `manual` row with plan `beta`, status `active` and an end date. The form sends a calendar day, which becomes the last millisecond of that day in Colombia (UTC-5). The end must be in the future and less than 10 years away; an unknown member is refused.
- **Revoke**: sets a manual row to `revoked`, keeping its end date for history. Provider rows cannot be revoked from the panel; only provider events change them.

Every function in `grants.ts` checks again that the caller is a panel administrator: a server action is a POST anyone can send, and the hidden button protects nothing. The actions read the panel user from Payload's cookie on each call, then redirect back to the view with the search and a notice (`granted`, `revoked`, `forbidden`, `invalid`, `not_found` or `not_manual`). A member's own session cookie opens nothing here.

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

- Unit: `member-entitlements`, `member-viewer-isr`, `member-grants-actions`, `member-grants-config`, `member-grants-view`, `billing-config`, `billing-polar`, `billing-paddle`.
- Integration, against Postgres: `member-grants`, `member-viewer`.
