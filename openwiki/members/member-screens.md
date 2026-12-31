---
type: feature
title: Member screens and account APIs
description: The /entrar sign-in screens, the /cuenta tabs (Resumen, Perfil, Personajes, Suscripción, Privacidad) and /cuenta/bienvenida, their guards and return paths, and the account APIs for the uploaded picture, characters, data export and account deletion.
tags: [members, auth, account, privacy, ui]
sources:
  - id: openwiki-source-1b803705db08b60ddfb5a9d7
    resource: repo://src/app/(frontend)/api/cuenta/aventuras/route.ts
  - id: openwiki-source-32882daed4626a54a797b411
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/layout.tsx
  - id: openwiki-source-246060189f8afd4f26fb2d73
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/page.tsx
  - id: openwiki-source-39605bea5327164f6d86bdfa
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/privacidad/page.tsx
  - id: openwiki-source-f6f8150bc9f7d5fc013cfd0d
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/suscripcion/page.tsx
  - id: openwiki-source-1fd5680a215cd76f4905d1fa
    resource: repo://src/app/(frontend)/cuenta/(pestanas)/template.tsx
  - id: openwiki-source-ab78a8f1ef2c8914bab53a27
    resource: repo://src/app/(frontend)/cuenta/bienvenida/page.tsx
  - id: openwiki-source-3efcbf955d649eb4bf23be6c
    resource: repo://src/app/(frontend)/cuenta/layout.tsx
  - id: openwiki-source-7c05cd80ad284e5e75c31e44
    resource: repo://src/app/(frontend)/entrar/layout.tsx
  - id: openwiki-source-b001e9a5e7c3624fe7a5f94c
    resource: repo://src/app/(frontend)/entrar/page.tsx
  - id: openwiki-source-0ec7fa00a843b65a39a26976
    resource: repo://src/app/(frontend)/entrar/registro/page.tsx
  - id: openwiki-source-d8b2bccf3a2f52a7149a9fe9
    resource: repo://src/components/members/account-tab-metadata.ts
  - id: openwiki-source-8232b70bde2f6229c11b0357
    resource: repo://src/components/members/AccountTabs.tsx
  - id: openwiki-source-ac86eb3d84c76972b31bcf62
    resource: repo://src/components/members/AccountTabsFrame.tsx
  - id: openwiki-source-85ff581809f92be8c53b990d
    resource: repo://src/components/members/entrar/CheckEmail.tsx
  - id: openwiki-source-d7c42779bcb940607660942f
    resource: repo://src/components/members/entrar/destination.ts
  - id: openwiki-source-30d4945453669ef648a5537a
    resource: repo://src/components/members/entrar/entrar-api.ts
  - id: openwiki-source-481d464f7eef8aafdc744a0f
    resource: repo://src/components/members/entrar/entrar-server.ts
  - id: openwiki-source-6c1602b875c4421fc4031660
    resource: repo://src/components/members/entrar/entrar-strings.ts
  - id: openwiki-source-dfe9246e51454d47624e1647
    resource: repo://src/components/members/entrar/SignInForm.tsx
  - id: openwiki-source-e9e26ee2897fda0162e25a27
    resource: repo://src/components/members/entrar/SignUpForm.tsx
  - id: openwiki-source-0c90a02c0725ab4e83f8a40f
    resource: repo://src/components/members/identity/IdentityCard.tsx
  - id: openwiki-source-e4cbf188bd5a29816446d985
    resource: repo://src/components/members/members-strings.ts
  - id: openwiki-source-fb5bbb95775e2737c896fe63
    resource: repo://src/components/members/members.css
  - id: openwiki-source-0051d90488197768bf6209de
    resource: repo://src/components/members/perfil/EmailChange.tsx
  - id: openwiki-source-10b9deca4934ab210fe65bbf
    resource: repo://src/components/members/perfil/perfil-strings.ts
  - id: openwiki-source-9cfcb62424c1512a9c9f563d
    resource: repo://src/components/members/personaje/CharacterForm.tsx
  - id: openwiki-source-0e1e78f128fdb44de6f7c855
    resource: repo://src/components/members/personaje/WelcomeEditor.tsx
  - id: openwiki-source-9a1e9c3e8b62296286e7b1f1
    resource: repo://src/components/members/privacidad/BlockedCard.tsx
  - id: openwiki-source-484571243775bb9eedd961a5
    resource: repo://src/components/members/privacidad/SessionsCard.tsx
  - id: openwiki-source-30f5a0cabc76788a50afe7d5
    resource: repo://src/components/members/resumen/Adventures.tsx
  - id: openwiki-source-dccc1892a7d90c67c2f50b1b
    resource: repo://src/components/members/resumen/Resumen.tsx
  - id: openwiki-source-02e7bf32fd36d3f7fc6fb30f
    resource: repo://src/components/members/resumen/rows.ts
  - id: openwiki-source-0063d895ec7701a041bf04ed
    resource: repo://src/components/members/resumen/stories.ts
  - id: openwiki-source-3e0d84cb80975b47653a2db3
    resource: repo://src/components/members/resumen/use-adventures.ts
  - id: openwiki-source-d7859613acb70b0b5b306d7b
    resource: repo://src/components/members/room/AccountRoom.tsx
  - id: openwiki-source-1d6e54d6095ce34a692f5e32
    resource: repo://src/components/members/room/party.ts
  - id: openwiki-source-a7262035a993afbb1be524c0
    resource: repo://src/components/members/room/play-as.ts
  - id: openwiki-source-6593480f4cf4b55993fa6a60
    resource: repo://src/components/members/room/room-people.ts
  - id: openwiki-source-47a17fd828f1526d923f8f34
    resource: repo://src/components/members/room/RoomMap.tsx
  - id: openwiki-source-a0b84e04f1e06c022c039b69
    resource: repo://src/components/members/suscripcion/CopyCode.tsx
  - id: openwiki-source-b289d7baafbd2f43b02b20df
    resource: repo://src/components/members/suscripcion/KofiSupport.tsx
  - id: openwiki-source-d93ff663569ecbe6cd53bbf8
    resource: repo://src/components/members/suscripcion/PlanCard.tsx
  - id: openwiki-source-18ec5abecc5ca922f087d7fc
    resource: repo://src/components/members/suscripcion/support-strings.ts
  - id: openwiki-source-f95386bbe614a73a928fcae6
    resource: repo://src/components/ui/ScriptForm.tsx
  - id: openwiki-source-ac51b82b5b28292b2fe4793a
    resource: repo://src/lib/board/safety.ts
  - id: openwiki-source-97f564d33e5af3b713724937
    resource: repo://src/lib/members/account-code.ts
  - id: openwiki-source-56ac242ff1755ba25d783405
    resource: repo://src/lib/members/account-data.ts
  - id: openwiki-source-1abf1f2f04ad3e2a11749775
    resource: repo://src/lib/members/account-http.ts
  - id: openwiki-source-86c1998b28625cfefe4d8e46
    resource: repo://src/lib/members/adventures.ts
  - id: openwiki-source-1366aadb8de47c094dea8878
    resource: repo://src/lib/members/avatar-http.ts
  - id: openwiki-source-8a13f55aa1c447862a4b930b
    resource: repo://src/lib/members/avatar.ts
  - id: openwiki-source-75ae842d337d0088ca67efce
    resource: repo://src/lib/members/breeds.ts
  - id: openwiki-source-ee71c06b9afd9b3c6983e0fc
    resource: repo://src/lib/members/client/avatar-api.ts
  - id: openwiki-source-6bdd611d52be476d90bd5ec5
    resource: repo://src/lib/members/client/character.ts
  - id: openwiki-source-d6300d166fe2a467ce428ba0
    resource: repo://src/lib/members/client/next-path.ts
  - id: openwiki-source-4038efe11fdbc76e6d310a61
    resource: repo://src/lib/members/locks.ts
  - id: openwiki-source-e6f652ba5040906bd0746faa
    resource: repo://src/lib/members/profiles-http.ts
  - id: openwiki-source-f2e464bcebd581e2e8c68943
    resource: repo://src/lib/members/profiles.ts
  - id: openwiki-source-4f646369a41cc1c63e7d885b
    resource: repo://src/lib/members/require-member.ts
  - id: openwiki-source-c3f60a6b629325f1b9a3fbce
    resource: repo://src/lib/members/servers.ts
  - id: openwiki-source-55a33bc05ac9a9e853ca925e
    resource: repo://src/lib/members/summary.ts
  - id: openwiki-source-510d0101925e2f32bf4e5ebb
    resource: repo://tests/unit/blocked-card.test.tsx
  - id: openwiki-source-357bd6a5f5e4cdd5afdd32fd
    resource: repo://tests/unit/entrar-destination.test.tsx
  - id: openwiki-source-a26b8db1b8cc1f00e8e778ce
    resource: repo://tests/unit/resumen.test.tsx
  - id: openwiki-source-8aab273c584e9be4973438d3
    resource: repo://tests/unit/script-form.test.tsx
generated: { by: "claude-code", at: "2026-12-31T09:00:22.370Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-31T09:00:22.370Z
---

# Member screens and account APIs

The member account system (see [Member accounts and sign-in](accounts-and-auth.md)) has two groups of screens: `/entrar` to get in and `/cuenta` to manage the account. Both are dynamic, never indexed, and answer 404 while accounts are off. They read the session on the server; no ISR page does (the `member-viewer-isr` test walks the import graph to enforce it). Their styles live in `src/components/members/members.css`.

```
/entrar ─────────── sign in ───────────┐
/entrar/registro ── sign up ─► /entrar/revisa-tu-correo ─► (verification link signs in)
/entrar/restablecer ─► email ─► /entrar/nueva-clave        │
                                                           ▼
                              no character? ─► /cuenta/bienvenida ─► next
                                                           │
/cuenta (Resumen) · /cuenta/perfil · /cuenta/personaje · /cuenta/suscripcion · /cuenta/privacidad ◄┘
```

## Guards and return paths

Both layouts (`src/app/(frontend)/entrar/layout.tsx`, `src/app/(frontend)/cuenta/layout.tsx`) are `force-dynamic`, set `robots: { index: false, follow: false }` and call `notFound()` unless `membersEnabled`. Next renders layouts and pages at once, so the guards in `src/lib/members/require-member.ts` repeat the 404 check before touching the session:

- `requireMember(nextPath)` returns the signed-in account or redirects to `/entrar?next=<nextPath>`. Every `/cuenta` page calls it with its own path, so the member returns there after signing in.
- `currentViewer` wraps `getViewer` and `currentAccount` wraps `getAccount` in React's `cache`, and `currentAccount` hands `getAccount` the viewer already read, so the tabs layout and the page read the session (one session query and one Premium query) once per request; `requireMember` goes through `currentAccount` too.
- `redirectIfSignedIn(next)` runs on the `/entrar` screens: a signed-in member goes to `next` (or `/cuenta`), or first to `/cuenta/bienvenida` when no character exists yet.

`safeNextPath` (`src/lib/members/client/next-path.ts`) accepts only a relative path on this site: no other origin, no `//host` or `/\host` (also when percent-encoded), no backslashes, controls or spaces, and nothing pointing back to `/entrar`, which would loop. Anything else falls back to `/cuenta`, so `/entrar` cannot act as an open redirect.

## /entrar screens

Each page decides on the server what its client form needs and passes it as values (`entrar-server.ts`): which providers have both an id and a secret (a button that cannot work is never drawn), the Turnstile site key read from the process env at request time (not baked in at build), whether the site is in beta, the validated `next`, and a notice from the URL (`?verificado`, `?error`). `AuthFrame`, mounted by the `/entrar` layout, draws the form column beside a decorative scene from the game that reacts to the form (see [Member accounts and sign-in](accounts-and-auth.md#the-entrar-door-scenes)). When `next` names a known destination, the sign-in and sign-up lead says why the visitor is signing in (`destinationOf` in `destination.ts`, from a closed list: comments by the `#comentarios` hash, `/tablero`, `/intercambios`, `/juegos`, a `/grupo/<code>` invitation, `/guardadas` and the `/cuenta` tabs), for example «Entra para comentar. Después sigues donde ibas.»; nothing from the URL is ever shown, any other path keeps the usual lead, and sign-up drops the saved-guides and account destinations because a new account has nothing there.

- **Entrar** (`/entrar`): email and password plus Google and Discord buttons. The server reads the `ta-last-method` cookie and marks the method used last time with «Último usado», inside the button so screen readers read it with the label. A successful sign-in does a full navigation to `next`; an unverified account goes to «Revisa tu correo». In beta, the wrong-credentials message and the provider failure gain a beta hint, and `?error=BETA_CLOSED` shows the beta-closed alert. `?error=DEVICE_SIGN_UP_LIMIT` (a Google or Discord sign-up from a browser that already registered too many accounts) and `?error=MEMBER_BLOCKED` (an account blocked from the panel) show their own alerts, `?error=email_not_found` (a Discord account without an email) shows «Tu cuenta de Discord no tiene un correo…» with the other ways in, and the form maps the same codes, plus `SIGN_UP_CLOSED`, from an API error (see [Sign-up limits and blocks](sign-up-limits-and-blocks.md)). When the URL carries no notice, the page asks `closedByDeviceLimit` (in `entrar-server.ts`) whether the session cookie this browser still holds belongs to a session the free account's device limit closed (LOCK-4; see [Member accounts and sign-in](accounts-and-auth.md#sessions-and-cookies)). Without a cookie it asks nothing, and a database failure just shows no notice. If so, the form shows «Cerramos tu sesión en este dispositivo», saying how many devices a free account keeps (`freeSessionLimit`) and that unsent marks stay in the browser until the member signs in again, with a `PremiumLock` line «Con Premium, en todos tus dispositivos.».
- **Registro** (`/entrar/registro`): name, email, password, the `SignUpConsent` checkbox and a Turnstile challenge; in beta a note says the beta is closed. The page also asks `emailSignUpOpenNow` whether the daily cap on email sign-ups still has room (if the database read fails it answers open, and the server checks again on submit). When the cap is reached the form is not drawn: a note says no more email accounts can be created today, recommends the configured Google or Discord buttons (or to come back tomorrow without them), and the «o con tu correo» divider under the buttons disappears. The cap can also fill while the screen is open: when the submit answers `SIGN_UP_CLOSED`, the form is replaced by the same note, which takes the focus. A 429 on submit names the configured providers as the way in. While the Christmas gift is open (`giftOpen`, see [Member accounts and sign-in](accounts-and-auth.md#christmas-gift)) the header shows a `GiftLine`. On success it remembers the email in `sessionStorage` and goes to «Revisa tu correo».
- **Revisa tu correo** (`/entrar/revisa-tu-correo`): reads the address from `sessionStorage` (never the URL) and offers a resend that asks for Turnstile and waits 20 seconds between sends; the server also limits per email and per IP.
- **Restablecer** (`/entrar/restablecer`) asks for the reset link and then shows «Revisa tu correo» in place; **Nueva clave** (`/entrar/nueva-clave`) holds the new password form, «Contraseña cambiada» and «Este enlace ya no sirve».

The sign-in, sign-up, reset and profile forms are `ScriptForm`s (`src/components/ui/ScriptForm.tsx`): their `SubmitButton` stays disabled, without looking disabled, until React has hydrated, so Enter cannot post the form natively, and `useTypedBefore` copies whatever was typed or autofilled before hydration into the form's state.

The Turnstile widget (`turnstile.tsx`) loads Cloudflare's script only when one of these forms mounts and only with a site key. Without a key (development) it sends no token, which the server accepts when it has no secret.

## /cuenta/bienvenida

The first stop after a new account signs in. `requireMember` guards it with its own `next`; a member who already has a character (a profile with a class) is redirected to `next` at once, except right after creating the first character: with `?importar=<character>` naming that character and a Premium account it shows `ImportOffer`, the offer to bring the character's quests in from Dofus screenshots on `/cuenta/importar` (see [Import from Dofus screenshots](dofus-import.md)), over the new character standing in its room. Otherwise `WelcomeEditor` shows the header (with a `GiftLine` when `hasSignUpGift` finds the account received the Christmas gift) and the character form with «Crear personaje» and «Más tarde» beside `WelcomeRoom` (`src/components/members/welcome/`): an empty merkasako in the member's theme, `aria-hidden`, where the figure drops in once a class is chosen while Torrente-Arcano's line follows the step; a provisional profile's name is not used to greet. Both buttons continue with a full navigation, to `next` or, when a Premium member creates the character, first to that import offer (`afterFirstCharacter`, skipped when `next` already is the import page), so the header shows the new class head. When `?alta=` says the account was just created with Google or Discord, the sign-up is counted once in Umami and `alta` is removed from the URL so a reload does not count it again. This page has no tabs.

## /cuenta tabs

`src/app/(frontend)/cuenta/(pestanas)/layout.tsx` frames the five tabs, Resumen, Perfil, Personajes, Suscripción and Privacidad. On top it draws `AccountRoom`, then the identity block (`IdentityCard`): the account picture as an upload button, the name as the page's `h1` (three lines at most, the full name as `title`; UX-12), the plan as a `PlanTag` with «Juegas con [personaje] · [servidor]» (`PlayingAs`) or «Todavía sin personaje», the email and «Miembro desde…» from `memberSince`. Then come `AccountTabs` and the open tab. The tabs are real links with `aria-current="page"`, not a tablist, and one absolute indicator slides between them. When they do not fit (on a phone) the row scrolls sideways: `AccountTabs` sets `data-more` (`start`, `end` or `both`) so the side with more tabs fades out with a mask, and brings the active tab into view, at once on load and smoothly on a tab change unless reduced motion is on; only the row scrolls, never the page (UX-11). A `template.tsx` remounts the panel on each tab change so it enters with the `rise` animation. While a tab's link is pending, `AccountTabsFrame` swaps the panel for `AccountPanelSkeleton` (`useLinkStatus` inside each link, SA-08); it is a client decision rather than a `loading.tsx`, because a Suspense boundary would answer 200 before the tab asks for the session and the redirect to `/entrar` would stop being a 307. Each tab sets its own title through `accountTabMetadata` («Personajes · Tu cuenta»), so screen readers announce the change and history tells the tabs apart.

- **Resumen** (`/cuenta`, since 2026-12-25): a server component with one client island. The page reads in parallel `readMemberSummary` (`src/lib/members/summary.ts`), the published checklists and the main character's adventures; the last two go through `orNull`, which reports a failure to Sentry (`area: resumen`) and leaves that part out instead of breaking the page. `readMemberSummary` runs the same reads as each feature's own page, with their visibility rules: the board's own posts, unread replies and unseen groups (when the board is on), the soul trades and their news (when trades are on), up to three checklist groups with the other members (the step the viewer is on only for Premium) and the saved guides for Premium. `Resumen` (`src/components/members/resumen/`) draws, in order:
  1. «Pendiente de ti»: letter cards with a game scene, the sender's figure and an action, at most `SUMMARY_ROWS` (three) from each part with a «Hay más…» link for a part that has more, or «Todo al día.» when nothing waits.
  2. **Adventures** (`Adventures.tsx`, the client island): «Las aventuras de [personaje]», up to three checklists the character started (`readAdventures` in `src/lib/members/adventures.ts`, from the character's progress entries and the published checklist models: unfinished first, then the most recently touched, then the highest share), each linking to the next step's anchor, which only Premium gets exactly. With nothing started the heading becomes «¿Por dónde empieza [personaje]?» and three checklists are offered in the home page's order (`stories.ts`), with «Ver las checklists». The server sends the main character's; when the member plays another, `use-adventures.ts` asks `GET /api/cuenta/aventuras?profile=<id>` (owner only through `memberRoute`: 404 when off or for someone else's character, 400 for a bad id, 401 signed out, the progress rate limit, `no-store`), once per character and mount, with a skeleton meanwhile and «No pudimos leer sus aventuras.» with «Reintentar» on failure. Without the checklists the section is hidden.
  3. «Tu gente y tus guías»: place cards with a landscape and a figure for «Tablero» and «Intercambio de almas» (each only when that feature is on), «Grupos» and «Guías guardadas»; without Premium the board and groups cards add a `PremiumLock` line and the saved guides card shows only the lock.

  A `?error` on `/cuenta` (provider linking used to return there) redirects to `/cuenta/perfil` with the same error.
- **Perfil** (`/cuenta/perfil`), in two columns from 60rem (`.mb-duo`): on the left «Tú» (the account picture and the display name through `/api/auth/update-user`), the email row (`/api/auth/change-email`: the first link goes to the current address and, once opened, a second one to the new address; the pending message names both), the password row (`/api/auth/change-password`, only when the account has a password), on the right the Apariencia card (themes first, each with its room thumbnail, then the mode) and the linked Google and Discord accounts with link and unlink (when a row is too narrow, its buttons drop below the text, measured by a container query on the list; UX-09). See [Theme and mode](../frontend/theme-and-mode.md#account-apariencia-card) for the Apariencia card. The page reads the theme and mode cookies for that card, resolving the theme with the account's Premium entitlement.
- **Personajes** (`/cuenta/personaje`): a grid of standing figures with name, class and server, grouped by server when the characters play on more than one, dense with a search beyond 16 characters; each card's pencil opens the editor in its place, and with two or more characters the figure makes it the active one. Without a real character (none, or the provisional one without class) the editor starts open. A free member can edit only the writable character and sees a Premium slot for more; a Premium member can create more. Saving dispatches `ACCOUNT_CHANGED_EVENT` (`announceAccountChange`) so the header's account menu fetches `/api/me` again and shows the new character or drops «Crea tu personaje». See [Characters and the active character](characters.md).
- **Suscripción** (`/cuenta/suscripcion`): `PlanCard` with the account's plan (free, Premium or lapsed): its name, a tag («Tu plan actual», «Premium terminado» or «Activo») and three facts, characters, devices at once (read from `freeSessionLimit` for the free plan) and ads, where a free or lapsed account sees today's value, an arrow and the Premium one, plus a line and a button to Premium. When Ko-fi donations are on (`kofiToken`), the page also passes `KofiSupport` as `support`: the card's foot then shows the `supported` line without the Premium button, and right below it comes «Cómo tener Premium» («Cómo volver a Premium» for a lapsed account, «Suma más días» for Premium) with the member's code (`supportCodeOf`), a «Copiar» button (`CopyCode`), the Premium end date when there is one, and «Ir a Ko-fi» to the Ko-fi link from the site settings (see [Premium through Ko-fi donations](kofi-support.md)). Below, «Lo que abre Premium» (or «Lo que ya es tuyo») lists the planner, the import, the overlay and the offline guides with their art (see [Premium and billing](premium-and-billing.md)).
- **Privacidad** (`/cuenta/privacidad`), in two columns: on the left the open sessions and the people the member blocked (only when there are any), on the right data download and account deletion. The page reads the sessions on the server with only the columns it shows (device from the user agent, last activity, which one is current), so a session token never reaches the browser. «Cerrar sesión en todos» calls `/api/auth/revoke-sessions` after a confirmation, first handing over to progress sync like the header's sign-out (`prepareSignOut`, whose question about progress left out of the account appears above the confirmation); there is no per-session sign-out. The card also states the device limit: a free account sees how many devices it may keep signed in (`freeSessionLimit`; signing in on another closes the oldest) and a `PremiumLock` line, a Premium account that it has no limit. With the notice board or soul trades on, the page reads `mutedPeople` and `BlockedCard` lists each blocked person with the character name and head they saw and the date; «Desbloquear» calls `DELETE /api/tablero/bloqueos/<id>` (see [Notice board](notice-board.md) and [Soul trades](soul-trades.md)). The export and deletion cards name what the board and the trades add to the file and to what is deleted, only for the features that are on.

### The room

`AccountRoom` (`src/components/members/room/`) is the member's **merkasako**: the havenbag of the page's theme, with the characters standing full length. It lives in the layout, so every tab is another framing of the same scene and the camera moves between them (`data-view`): the floor with the group on Resumen and Personajes, a closer floor with only the character being played on Perfil, the lit chest on Suscripción and the brighter zaap on Privacidad.

- **Art.** One room per theme (`/img/cuenta/sala-<tema>-1000|1910.avif`, plus 320 px thumbnails for the Apariencia card), cut once from DofusDB game maps by `scripts/build-account-rooms.ts` and served from `public`, never hotlinked. The server picks the room from the theme cookie (resolved with the account's Premium); `RoomMap` then follows `html[data-theme]`, and a new room sweeps over the old one once it has loaded.
- **Who stands there.** At most eight characters (`party.ts`): the browser's active character, the main one, the recently used ones, then the rest; a provisional character without a class is left out (`room-people.ts`), and with none an empty spot is drawn. The last used ones come from `localStorage` (`use-last-used.ts`), so on the server the main character leads. «y N más» links to `/cuenta/personaje` on Resumen and Personajes.
- **Pressing.** Each figure is a button: it jumps and, when it is not the one being played, calls `playAs` (`play-as.ts`), which dispatches `PICK_CHARACTER_EVENT` for the header's account button to switch (with a toast when nothing answers). Names show on hover or focus; read-only characters carry `data-locked`. A messenger tofu, decorative, appears when «Pendiente de ti» has rows.
- **Card art.** `RoomArt` and `CutArt` draw a diagonal cut of a place with a character for the account cards (the import card on Personajes, Suscripción).

## Characters

A character is a `member_profile` row. A free member may have one (`PROFILE_LIMIT`), a Premium member up to `PREMIUM_PROFILE_LIMIT` (99), and names are at most 40 characters; the rules and the read-only lock are in [Characters and the active character](characters.md). The class (`breedId`) must be one of the DofusDB classes in `src/lib/members/breeds.ts`, which also maps each class and sex (`m` or `f`) to a 64px head in `public/img/game/cabezas`. The server must be one of the Dofus 3 servers players can create characters on today (`src/lib/members/servers.ts`); profiles keep a server that later leaves the list.

- `POST /api/personajes` creates a character, or answers 403 `profile_limit` when a free member already has one (`premium_profile_limit` at the Premium cap).
- `PATCH /api/personajes/[id]` updates the member's own character (404 for an unknown id or someone else's, 403 `profile_read_only` for a free member's non-writable one).

Both go through `memberRoute` (`profiles-http.ts`), with the same check order as progress sync, cheapest first: accounts on (404), same-site `Origin` (403), session (401), the shared rate limit (429), id (404), content type and a 1 KiB body (415, 413), body fields (400 `invalid_name`, `invalid_breed`, `invalid_gender`, `invalid_server`), then the database: own character (404), a class without a server (400 `missing_server`, checked before the character limit on POST) and the limit (403). Responses are `private, no-store`.

## Account picture

`/api/cuenta/avatar` (`avatar-http.ts`, through `memberRoute`; the image work is in `avatar.ts`) stores one uploaded picture per member in Postgres (`member_avatar`), not R2: it is small, deleted in cascade with the account and works the same in development and tests.

- `POST` takes the raw image bytes (PNG, JPEG or WebP, up to 2 MB, streamed and cut off past the limit). `sharp` checks the real format regardless of the header, caps input at 40 million pixels, applies the camera orientation, crops to a 256px square and writes WebP at quality 82 without metadata; animated images keep the first frame. It answers with the new versioned URL.
- `GET` serves the picture only to its owner. With the current version in `?v=` it is `private, max-age=31536000, immutable`; without it, `no-store`.
- `DELETE` removes it, and the account falls back to the character's class head.

POST and DELETE check the `Origin` (403), the session (401) and a limit of 10 changes per 10 minutes (429). The identity card's button uploads straight after choosing a file, refreshes the page and dispatches `ACCOUNT_CHANGED_EVENT` so the header fetches the account again.

## Data export and deletion

`src/lib/members/account-http.ts` handles both, plus the code they ask for (SA-03): a session alone is not enough to download or delete an account. All three routes are POST, `force-dynamic` and `private, no-store`, and go through `memberRoute` with `freshSession`: they read the session without the cookie cache, so a session closed minutes ago is not trusted, check that the member row still exists, and send an account deleted mid-request to 401 through `replyToFailure`.

**One-time code.** `POST /api/cuenta/codigo` with `{ action: 'export' | 'delete' }` checks accounts on (404), same-site `Origin` (403), a session (401) and the send limits (3 per 10 minutes and 10 a day per member, 429 with `Retry-After`), then mails a six-digit code to the account's address (`export-code` or `delete-code`, see [Member accounts and sign-in](accounts-and-auth.md#member-email)) and answers `{ challenge }`, a 32-character token only the requesting page holds. `account-code.ts` keeps one row per member and action in `member_verification` (`account-code:<action>:<id>`, 10 minutes), storing HMACs of the code and the challenge under the Better Auth secret, never the code itself. The new code is stored next to the previous one before its email is sent, so no email ever carries a code that is not saved; if the send fails it is removed and the previous code stays valid. Once the email went out, `saveAccountCode` leaves only the new one in one transaction under an advisory lock (of two concurrent requests, the last email sent wins), and keeps none if the account was deleted meanwhile. An action is accepted only with both the code and its challenge: `consumeAccountCode` deletes the matching, unexpired row in the same statement that checks it, so two requests never spend one code twice and a wrong code does not spend the right one. Every check counts against 5 per 10 minutes and 20 a day per member (429), and a wrong or expired code answers 403 `code_invalid`.

In the Privacidad tab, `useAccountCode` (`AccountCode.tsx`) drives this for both cards: «Enviarme el código» names the address, the field takes only six digits, «Enviar otro código» asks again, and the action button stays disabled until the code is complete.

**`POST /api/cuenta/exportar`** with `{ code, challenge }` returns a JSON download named `torrente-arcano-mis-datos-<date>.json` (5 per minute). The export (`account-data.ts`, format version 7) is an allowlist: each query names the columns that leave, so a new column is never published by accident. It holds the member's name, email and dates, the uploaded picture as base64, linked providers without tokens, sessions with user agent and IP, characters with their progress, the account's step notes (guide, step and text; notes belong to the account, not a character, see [Step notes](step-notes.md)), the guides saved for offline reading with when each was saved and last opened, the browsers the member signed up or signed in from (`devices`: whether it signed up there, first and last seen, never the device or IP HMACs), entitlements, the member's quest comments (hidden ones included), the reports they filed, and the checklist groups they are in (`groups`: the checklist, the character, whether they own it and when they joined, nothing about the other members; see [Checklist groups](checklist-groups.md)), the notice board (`board`: their posts and messages, hidden ones included, the conversations they are in and how far they read, their reports and the people they blocked by the character name they saw; see [Notice board](notice-board.md)), soul trades (`trades`: which characters list their spare souls and which ones they hold, their trades with the souls of each round, their messages and steps, their reports and the changes confirmed trades made to their counters, nothing that says who the other person is; see [Soul trades](soul-trades.md)), the daily game challenges (`games`: game, day, rounds answered and points; see [Games and monthly ladder](games-and-ladder.md)) and the Ko-fi support (`support`: the member's code and the donations that gave them Premium, with reference, amount, currency and date; see [Premium through Ko-fi donations](kofi-support.md)). Nothing others wrote leaves. Provider tokens, the password hash and session tokens never leave.

**`POST /api/cuenta/borrar`** with `{ email, code, challenge }` checks, cheapest first: accounts on (404), same-site `Origin` (403), a fresh session (401, also expiring the session cookies), 5 attempts per 10 minutes (429), a JSON body of at most 4 KB (415, 413, 400), the typed email matching the account (400 `email_mismatch`), then the delete code (429, 403 `code_invalid`). The code replaces the earlier password or recent-sign-in check, so an account with only Google or Discord confirms the same way.

`deleteAccountData` then deletes in one transaction, locking the member row and then its characters first (the order `src/lib/members/locks.ts` sets for everything that writes a member's data), so a concurrent write waits instead of deadlocking; if Postgres still cancels it as a deadlock, it retries up to five times. It deletes the member row (sessions, linked accounts, characters, progress, notes, entitlements, the picture and comments go by `on delete cascade`), the verification rows that belong to the member (by email, by id, or OAuth state whose JSON names the email or id, by exact match; the account codes carry the `userId`), the member's rate-limit counters (progress, export, delete, the code send and check counters, picture, saved guides, comments, the notice board, soul trades, the games challenge and the per-email HMAC keys) and the browser sign-up notes recorded for its email (see [Sign-up limits and blocks](sign-up-limits-and-blocks.md)). Repeating it is harmless. Afterwards `endMember` closes the account's open live connections (see [Live channel](../architecture/live-channel.md)). The response expires the session cookies and the `ta-member` session hint, and Sentry receives only an `account_deleted` message with no id or email. The browser then clears its local progress without sending it and returns home. Subscription billing is out of scope while Premium is on hold.

## Tests

- Unit: `resumen` and `resumen-rows` (the Resumen cards, rows and locks), `resumen-aventuras`, `resumen-stories` and `member-adventures` (the adventures and the checklists offered), `account-room-map` and `account-room-party` (the room per theme and who stands in it), `plan-card`, `welcome-gift`, `script-form` (every form without `action` goes through `ScriptForm`), `member-require`, `member-next-path`, `member-layouts`, `member-character`, `appearance-card`, `account-tabs-pending` (the panel skeleton while a tab is pending), `privacidad-components` (the code field and the export and delete cards), `blocked-card` (the blocked people and unblocking), `entrar-destination` (the destination lead on sign-in and sign-up).
- Integration, against Postgres: `member-perfil`, `member-personaje`, `member-profiles`, `member-avatar`, `member-account-data`, `member-account`, `member-deletion-races` (deleting an account while its data is being written), `member-gone` (routes answering 401 for an account deleted mid-request), `member-entrar-links`, `member-access-matrix`, `member-adventures` (the adventures route and its owner check), `member-summary`.
- E2E (`cuentas` project): `cuentas-sala` (the room), `cuentas-resumen`, `cuentas-entrar`, `cuentas-perfil`, `cuentas-personaje`, `cuentas-privacidad`, `cuentas-metadatos` (noindex on every member screen and the tab titles), `cuentas-menu`, `cuentas-cabecera`.

## Related pages

- [Member accounts and sign-in](accounts-and-auth.md)
- [Premium through Ko-fi donations](kofi-support.md)
- [Quest comments](quest-comments.md)
- [Progress sync](progress-sync.md)
- [Theme and mode](../frontend/theme-and-mode.md)
- [Site header, footer and search](../frontend/site-shell-and-search.md)
