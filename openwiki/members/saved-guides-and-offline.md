---
type: concept
title: Saved guides and offline copies
description: Premium saved guides stored in member_saved_guide and served by /api/guardadas, the «Guardar» button in the quest header, the /guardadas page, offline copies written by the page into Cache Storage and read by public/sw.js, the /sin-conexion fallback, and the update alert when Torre changes a saved guide.
tags: [members, premium, offline, service-worker, saved-guides]
sources:
  - id: openwiki-source-d9a126c7b65e7504a3f0c163
    resource: repo://public/sw.js
  - id: openwiki-source-3e67b04d3a6ac1003e1141d4
    resource: repo://src/app/(frontend)/api/guardadas/route.ts
  - id: openwiki-source-6522b339d59b67e30f8ff8c0
    resource: repo://src/app/(frontend)/guardadas/page.tsx
  - id: openwiki-source-c8b5f64889dc78057a8be334
    resource: repo://src/app/(frontend)/sin-conexion/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-b5ebd1b0d78d15bedec5d16c
    resource: repo://src/collections/content-date.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-231761ea7db75e92c98c9a96
    resource: repo://src/components/game/QuestHeader.tsx
  - id: openwiki-source-234bca4e7fd98b4828bebd1f
    resource: repo://src/components/offline/offline-page.css
  - id: openwiki-source-8777f84ee94b0b7ac9bb0dfe
    resource: repo://src/components/offline/offline-strings.ts
  - id: openwiki-source-f750ecb17946912ddcd9d195
    resource: repo://src/components/offline/OfflineFallback.tsx
  - id: openwiki-source-5a91bbec1ec70128e8dbe2d2
    resource: repo://src/components/offline/SavedGuidesIsland.tsx
  - id: openwiki-source-9a608cf639b846c37db997f3
    resource: repo://src/components/offline/SaveGuide.tsx
  - id: openwiki-source-0ebfb54fe4d367f0fc663c82
    resource: repo://src/components/site/AccountButton.tsx
  - id: openwiki-source-738b01d429ce8e1ea56b00df
    resource: repo://src/components/site/AccountMenu.tsx
  - id: openwiki-source-43a7e5a3bc1475d9018ffb02
    resource: repo://src/components/site/use-account-start.ts
  - id: openwiki-source-89adbedeb13374903e7f2cfe
    resource: repo://src/components/site/use-page-slots.tsx
  - id: openwiki-source-355927ee171fe71b0786ac63
    resource: repo://src/lib/content-date/rule.ts
  - id: openwiki-source-56ac242ff1755ba25d783405
    resource: repo://src/lib/members/account-data.ts
  - id: openwiki-source-455887abbc29d8d479ff740c
    resource: repo://src/lib/members/route.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-abf537ba5ff6fb79d02d7bf0
    resource: repo://src/lib/offline/assets.ts
  - id: openwiki-source-19eaf0bffc6b399d8589b45d
    resource: repo://src/lib/offline/copies.ts
  - id: openwiki-source-9bcac5cf8801379fd6bf9af7
    resource: repo://src/lib/offline/device.ts
  - id: openwiki-source-e3e03a0a0a22273724617ae1
    resource: repo://src/lib/offline/start.ts
  - id: openwiki-source-d9297beca8a444a354de3bd2
    resource: repo://src/lib/offline/sync.ts
  - id: openwiki-source-4681e029674bd3ce07fd51bd
    resource: repo://src/lib/progress-sync/account-traces.ts
  - id: openwiki-source-067e2d5f7c0d13d1c4bd0acb
    resource: repo://src/lib/saved-guides/http.ts
  - id: openwiki-source-8e3281e24ef5c9bb646bbcf3
    resource: repo://src/lib/saved-guides/store.ts
  - id: openwiki-source-c50a57513f59b2880d73a4d2
    resource: repo://tests/e2e/cuentas-guardadas.spec.ts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Saved guides and offline copies

A Premium member can save quest guides to their account (PREM-14). Each device then keeps an offline copy of every saved guide, so the guide opens without a network. When Torre changes a saved guide after the member last opened it, the account menu, the list and the guide itself say so (PREM-13). Everything here runs only for signed-in members: public guide pages stay ISR and never read the session (see [Premium entitlements and billing](premium-and-billing.md#the-isr-guard)).

```
quest header slot ──► SaveGuide (portal) ──► PUT/DELETE /api/guardadas/[id] ──► member_saved_guide
                                                   │
AccountButton ──► startOffline ──(list wanted or device behind)──► GET /api/guardadas ──► syncDevice
                                                   │        └─► saveCopy: fetch page (no cookies) ─► Cache Storage
                                                   ▼
                      navigation without network ──► public/sw.js ──► saved copy, or /sin-conexion
```

## The account list

`member_saved_guide` holds one row per member and guide: `guide_id` (the `quest_guides` id, without a foreign key to Payload's table), `saved_at` and `seen_at`, the last time the member opened it. The primary key is `(member_id, guide_id)`, an index on `(member_id, saved_at)` serves the list, and rows are deleted with their member. `src/lib/saved-guides/store.ts` lists them newest first, saves a guide once without changing its date on a repeat, caps a member at 200 guides (`SAVED_GUIDES_MAX`; `saveGuide` takes a transaction-scoped advisory lock per member before checking and counting, so concurrent saves of different guides cannot pass the cap together), and removes or marks a guide seen as no-ops when the row is missing. The data export includes the saved guides with both dates (see [Member screens](member-screens.md)).

`src/lib/saved-guides/http.ts` holds the handlers; the routes only wire them. Every response is `private, no-store`, and checks run from cheapest to most expensive:

| Route | Checks and answers |
| --- | --- |
| `GET /api/guardadas` | Accounts on (404), session (401). Returns `{ plan, key, guides }`: only guides still published in Payload, newest first, each with slug, title, zone, level, `savedAt`, `updatedAt`, `updated` and `changeNote`, built by `listSavedGuides`; `key` is `savedGuidesKey` of that list, the same key `/api/me` carries. |
| `PUT /api/guardadas/[id]` | Accounts on (404), same-site `Origin` (403), session (401), 60 changes per minute (429 with `Retry-After`), numeric id (404), Premium (403 `premium_required`), published guide (404 `unknown_guide`), cap (409 `saved_limit`). Answers 201 the first time and 200 when already saved. |
| `DELETE /api/guardadas/[id]` | Same checks up to the id; no Premium needed, so a lapsed member can still empty their list. Answers 204, also when repeated. |
| `POST /api/guardadas/[id]/visto` | Same checks up to the id; sets `seen_at` to now and answers 204. |

Saving is Premium; listing and removing are not, so the list stays in the account after Premium ends. All four handlers run through `memberRoute` (`src/lib/members/route.ts`), and the writes spend their own `saved-guides` counter in `member_rate_limit`. The published-guide lookup reads Payload with a visitor's permissions (`VISITOR`), so drafts never count. Unexpected failures go through `replyToFailure`, so a member deleted mid-request gets 401 instead of 500 (see [Member accounts and sign-in](accounts-and-auth.md)).

## Update alerts

`updated` is true only for a Premium viewer when the guide's `contentUpdatedAt` is later than the row's `seen_at`; `changeNote` is sent only with `updated`. `contentUpdatedAt` moves only when someone in the panel publishes a change to what the page shows, never on script writes (see [Guide authoring](../cms/guide-authoring.md)). Torre can explain the change in the guide's «Qué cambió» field (`changeNote`, localized, up to 200 characters, in the sidebar). Writing the note alone is not a content change, and when a later publication moves the content date while the note arrives unchanged, the note is cleared, because it belonged to an earlier update.

The alert shows in three places:

- **Account menu**: `AccountButton` shows a dot on its button (and names it in the button's label) and the account scene marks the «Guías guardadas» place with «Hay cambios» when any saved guide is `updated`: it takes that from `saved.updated` in `/api/me` (`savedGuidesNews`, Premium only) and lets the offline snapshot's list correct it once a page has fetched the list (see [Site shell and search](../frontend/site-shell-and-search.md)).
- **`/guardadas`**: updated guides come first with an «Actualizada» tag.
- **The guide**: below the Save button, «Torre actualizó esta guía el …, después de tu última visita» with the note if Torre wrote one. Seeing it posts `/visto` and asks for a new sync so the dot turns off; the note stays until the member leaves the page.

## The Save button

The ISR quest header only renders an empty slot, `[data-save-guide]` with the guide id (see [Quest guide page](../frontend/guide-page.md)). `AccountButton`, which exists only with a session, finds that slot through its `usePageSlots` hook (`src/components/site/use-page-slots.tsx`), imports `SaveGuidePortal` in its own chunk and renders it into the slot with a portal, so visitors never download it. The button's toasts use the site-wide `showToast`.

- With Premium (from the latest `/api/guardadas` answer, which can be newer than `/api/me`), the button toggles «Guardar» / «Guardada» through the API, shows a spinner while the copy downloads and «Lista sin conexión en este dispositivo» once this device has it. Toasts report saved, saved online only (no offline support or the device switch is off), the 200 cap, or failure. It renders nothing until the list arrives, so the label never flips.
- Free or lapsed, the same button opens a small popover with the Premium lock and «Ver Premium»; a click outside or Escape closes it.

## /guardadas

`/guardadas` is force-dynamic, not indexed, and 404 with accounts off (`requireMember`). With Premium it renders `SavedGuidesIsland`, which reads the snapshot published by the offline module instead of fetching on its own: the «Sin conexión en este dispositivo» switch (replaced by an explanation where the browser cannot keep copies), and the account list with each copy's state and a remove button. Free shows the Premium lock as a slot; lapsed adds a warning that the list is kept.

## Offline copies on the device

`src/lib/offline/start.ts` runs in the browser, started by `AccountButton`'s `useAccountStart` hook (`src/components/site/use-account-start.ts`) when the member has Premium or the device still holds offline state. On page load it fetches `/api/guardadas` only when the open page shows the list (`/guardadas` and the Save button call `wantSavedGuides` through `useOfflineSnapshot`) or when this device is behind: `upToDate` compares the list key stored in `ta-web:offline` with `saved.key` from `/api/me` (a short SHA-256 of the saved guides' ids and slugs, empty for none) and checks that no copy is missing or stale, so most pages make no extra request. A list request that does not come back whole changes nothing on the device. It re-syncs when the network returns, when the tab becomes visible after 30 minutes, and on `ta-web:offline-sync` (save, remove, the switch). Only one tab syncs at a time through the `ta-web:offline-sync` Web Lock, and a request during a run queues one more run. Each step publishes a snapshot on `ta-web:offline-changed` for the button, the menu and the list.

`syncDevice` (`src/lib/offline/sync.ts`):

1. Without Premium it deletes everything on the device: both caches, the service worker registration and the `ta-web:offline` state. It does not even fetch the list.
2. With Premium it does nothing while the device switch is off or the browser is offline. Otherwise it registers `/sw.js` (scope `/`, `updateViaCache: 'none'`), refreshes the copy of `/sin-conexion` and of each saved guide that is missing, whose slug changed, or that is older than 6 hours (`REFRESH_MS`), and then prunes pages and assets no saved guide uses.
3. After each download it checks the device still wants copies: another tab may have turned the switch off or signed out meanwhile, and then it clears what it just wrote.

A failed guide keeps its previous copy and is retried on the next sync; a failed fallback page does not stop the guides. `ta-web:offline` records whether the switch is on, the list key it last finished downloading (set only when every saved guide has its copy) and, per guide id (the slug can change), the slug, title, time and asset URLs of its copy.

`saveCopy` (`src/lib/offline/copies.ts`) fetches the public page with `credentials: 'omit'`, so a copy never contains account data, and fails without storing anything unless the answer is HTML. It reads the HTML and stylesheets with regular expressions (`src/lib/offline/assets.ts`): from the site it keeps scripts, styles, fonts and images, plus the fonts and backgrounds a stylesheet references; from other origins only images (Media), never a third-party script. Up to four files download at a time. Images from other origins are requested with CORS, falling back to an opaque response, and an opaque copy is replaced once CORS works. A file that fails or exceeds the quota is skipped. Guide copies get an «Sin conexión» strip as the first child of `<body>`, which React 19 leaves in place when hydrating. Pages go to `ta-offline-pages-v1` and files to `ta-offline-assets-v1`, the names `public/sw.js` also uses.

## The service worker

`public/sw.js` only reads the caches; it never writes one or changes a response that arrived. It skips non-GET requests and never handles `/api`, `/cuenta`, `/entrar` or `/admin`.

- **Navigations** go to the network first. Without a saved copy, a network failure serves the cached `/sin-conexion`. With a copy, a network failure, a 5xx answer, or no answer within 6 seconds serves the copy, so a weak signal does not leave a blank page.
- **Own scripts, styles, fonts and images, and other-origin images** go to the network; on failure the cached file, and for an image any cached size of the same Media file (`<name>-<width>x<height>.<ext>`).

Signing out or deleting the account (`forgetAccountTraces` in `src/lib/progress-sync/account-traces.ts` calls `forgetThisDevice`; see [Progress sync](progress-sync.md)), turning the switch off and losing Premium all delete the copies and unregister the worker.

## /sin-conexion

The fallback page is ISR with a daily revalidate like the indexes, not indexed, and holds no one's data. Its `OfflineFallback` island lists the guide copies recorded in this device's `ta-web:offline` state, sorted by title, because without a network there is no account to ask. Its own copy is stored without the offline strip, since the page already says it.

It is a side page (`main.side`, see [Site header, footer and search](../frontend/site-shell-and-search.md#the-404-and-error-pages)): the text, the list and a «Volver a intentarlo» button that reloads, beside a turned-off zaap (`SideScene` with the `zaap` place, art and glow in `src/components/offline/offline-page.css`, which the page imports). The island follows the browser's `online` and `offline` events while the page is open: when the network comes back the title becomes «Ha vuelto la conexión» with «Ya puedes abrir la página que buscabas.» in a polite live region, the button reads «Abrir la página», and `data-back` on the column lights the zaap up. It ignores `navigator.onLine` on arrival, because a connected Wi-Fi without internet reports true and the worker served this page anyway.

## Tests

- Unit: `offline-assets`, `offline-copies`, `offline-sw`, `offline-sync`, `saved-guides-ui`, `saved-guides-page`, `content-date`.
- Integration, against Postgres: `member-saved-guides`, `content-date`.
- E2E: `cuentas-guardadas`, including the fallback served without network with its zaap art already cached, and the page announcing the network's return and opening the page that was asked for.
