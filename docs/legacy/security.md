# Security

Two parts: the threat model for member accounts and Premium (the reference every review of the `cuentas-premium` work checks against), and how we track advisories in our dependencies.

## Member accounts threat model

Written on 2026-12-07, before any member code exists (task SEC-5 of `cuentas-premium`). It states the rules the later tasks implement; when a task needs to break one, it changes this section in the same PR and says why. Task IDs refer to the feature document `odd/tasks/cuentas-premium.md`.

### What we protect

| Asset | Where it lives | Worst case |
|---|---|---|
| Member identity: email, password hash, linked Google and Discord accounts | Postgres, `member*` tables (Better Auth) | Account takeover; leaked emails |
| Sessions | Postgres `member_session`, cookie `ta-session` | Someone acts as the member |
| Progress (quests, steps, items, souls per profile) | Postgres `member_progress`, and the browser's `ta-web:progress` | Lost or overwritten progress |
| Entitlements (Premium) | Postgres `member_entitlement`, written by the panel (manual grants) and the payment webhook | Premium for free, or a paying member locked out |
| Payment events | The merchant of record (Polar, Paddle as plan B); we keep subscription ids and status, never card data | Forged or replayed events changing entitlements |
| The editorial panel | Payload `users`, cookie `payload-token`, `/admin` | Content defaced or deleted |
| The page cache | Railway CDN, Cloudflare, Next's ISR cache | One member's data served to everyone |
| Backups | `db-backup` volume (daily `pg_dump`, 14 kept) | A restore that does not work, or member data in a place nobody protects |

### Trust boundaries

Browser → Cloudflare (proxy, WAF, bot rules) → Railway CDN → the Next app (one Node container) → Postgres on Railway's private network. Outside parties the app talks to: Google and Discord (OAuth), Resend (email), the merchant of record (checkout and webhooks), Sentry (server errors), Umami (page views, self-hosted). Everything that arrives from the browser, from a webhook or from an OAuth callback is untrusted until the server checks it.

### Threats and rules

| Threat | Rule | Task |
|---|---|---|
| Takeover by account linking: an attacker registers a Discord account with the victim's email, unverified, and signs in as the victim | Automatic linking only when Google says the email is verified: `trustedProviders` is empty, so Better Auth requires a verified provider email, and the `account.create.before` hook (`allowAccountCreate`, `src/lib/members/social.ts`) refuses any other provider that arrives with an existing member's email, even a verified one. Discord, or any second provider, links only from `/cuenta` while signed in, with the same email. An OAuth callback with an unverified provider email creates nothing, neither member nor account nor session nor email (`user.create.before`, `allowUserCreate`): creating the member first would let an attacker pre-register the victim's email with an unverified Discord, wait for the victim to verify it through the email Better Auth sends, and sign in with the already linked account (pre-registration takeover); it never links and never counts as verified (`requireEmailVerification` on each provider stays as a second line); Better Auth also refuses to link a member whose own email is unverified. `tests/integration/member-social.test.ts` covers the takeover attempt (unverified Discord email equal to a member's: no session, no new `member_account` row), the pre-registration attack (no member after the first step, no session after the victim verifies), verified Discord, unverified Google, different emails and the `/cuenta` link | AUTH-4, AUTH-5, AUTH-6 |
| Credential stuffing and password guessing | Minimum 10 characters, the haveibeenpwned check, Better Auth rate limits stored in Postgres (sign-in 5 per minute per IP, sign-up 3 per 10 minutes per IP, reset and verification resend 3 per hour per email). Cloudflare Free has one rate-limit rule and it covers `/api/*` on every host; the panel's sign-in is behind Cloudflare Access. **Done in AUTH-3** (`src/lib/members/auth.ts`, table `member_rate_limit`, on in every environment); reset and verification resend also have a looser per-IP limit (10 per hour). The per-email limits, for both, are a small plugin (`member-email-limit`) because Better Auth keys limits by IP and path only; it stores an HMAC of the email and counts known and unknown emails alike | AUTH-3 |
| Sign-up and reset spam (fake accounts, burning the Resend quota of 100 a day) | Turnstile on sign-up, reset and resending the verification email, verified on the server; email verification required before sign-in; reset and verification resend capped at 3 per hour per email and 10 per hour per IP (accepted tradeoff: someone who solves Turnstile three times an hour can hold a victim's resets and resends at 429 for that hour; sign-in is unaffected); alert at 70 % of the quota. Mail goes out after the response, so with no transport in production sign-up still answers 200 and only Sentry hears about it: `MEMBERS_ENABLED` stays off in production until AUTH-8 sets the transport (OPS-3); the beta list keeps unlisted addresses from receiving any mail. **Turnstile, verification and the caps done in AUTH-3** (a request without a solved challenge is refused before it counts against an email's limit); the quota alert is AUTH-8 | AUTH-3, AUTH-8 |
| Public exposure while the feature is unfinished (code in production before the beta is ready, strangers registering, crawlers finding `/entrar`) | `MEMBERS_ENABLED` is off by default (`/api/auth/*`, `/api/me` and `/api/progress` answer 404 and the header paints nothing). Beta mode is `MEMBERS_ENABLED=1` plus `MEMBERS_BETA=1` or `MEMBERS_BETA_EMAILS` (comma-separated, trimmed, lowercased; any non-blank value is beta, so a list of only commas admits nobody rather than everybody). The list is that variable plus the panel's «Testers de la beta» collection, which only panel accounts read or edit; if the database read fails, the panel list counts as empty (fails closed). In beta: sign-up and OAuth creation of a member are refused for an email not on the list (`allowUserCreate`, `databaseHooks.user.create.before`); no session opens for it (`databaseHooks.session.create.before`), which also covers a member created before the list existed; a session that already existed stops reading as signed in when its email leaves the list (`member-beta` plugin, `/get-session`); password reset and verification mail is not sent to it (`sendToAllowed`, after the response, so neither body nor timing changes). Refusal is identical whether or not the email has an account: sign-in answers Better Auth's own 401 `INVALID_EMAIL_OR_PASSWORD` before looking up the member, and sign-up answers every unlisted email with the response Better Auth gives to an already registered email (200, `token: null`, a synthetic user with a fresh id), from a `hooks.before` that runs after Turnstile, validates the body like Better Auth does, hashes the password (haveIBeenPwned applies, timing matches) and creates nothing; the consequence is that someone really outside the list waits for an email that never arrives; unlisted mail is only silent, never answered differently. The header paints no entry point in beta (no `/entrar` link for visitors or crawlers): `AccountSlot` fetches `/api/me` once and loads the `AccountButton` chunk only when the answer is signed in. `tests/integration/member-beta.test.ts` covers each path | OPS-3 |
| Spoofed client IP to dodge per-IP limits | Better Auth reads the visitor's IP only from `cf-connecting-ip` (`src/lib/members/auth.ts`). AUTH-3 pins that a client-written `x-forwarded-for` is ignored. The Railway origin (`*.up.railway.app`) is public, so a request sent there skips Cloudflare and could carry any `cf-connecting-ip`: `/api/auth` keeps that header only when the request also carries `x-ta-edge` equal to `EDGE_SECRET`, which a Cloudflare Transform Rule adds; otherwise it replaces it with Railway's `X-Real-IP`, and the secret never reaches Better Auth (`src/lib/members/client-ip.ts`, compared in constant time). Production refuses to serve `/api/auth` without `EDGE_SECRET`, so the variable goes into Railway before `MEMBERS_ENABLED=1`. A `cf-connecting-ip` that arrives without a valid secret sends one Sentry warning per process: a missing or mistyped Transform Rule would otherwise make every visitor share a few Cloudflare IPs and their limits. Needs the Transform Rule and the variable in Railway dev and prod (OPS-1) | AUTH-3, OPS-1 |
| Account enumeration | Sign-up, sign-in and reset answer the same for a known and an unknown email; the reset page always says «si existe, te llega un correo». **Done in AUTH-3**: Better Auth already answers a repeated sign-up and an unknown reset like the success case (status and body shape); integration tests pin both. Two sign-ups at the same time with one email get that same answer too (`src/lib/members/sign-up-attempt.ts`). Sign-in with a wrong password gives one error for known and unknown emails. Mail is sent after the response (`advanced.backgroundTasks`), so neither the time nor a failing transport reveals an account; a test holds the transport open and the reset and sign-up responses still arrive | AUTH-3, AUTH-8 |
| Session theft | A stolen session cannot move the account to another email: a verified member's email change first mails a confirmation link to the current address, and the new address gets its link only after that one is opened (`sendChangeEmailConfirmation`). Cookie `ta-session`: `HttpOnly`, `Secure`, `SameSite=Lax`, host-only (no `Domain`), 30 days rolling; cookie cache 5 minutes. A password reset revokes every session (done in AUTH-3; `change-password` revokes the others only when the client asks for it, to be wired with the account UI); the auxiliary cookies `ta-session-data` and `ta-dont-remember` follow the same family; `ta-last-method` (no `HttpOnly`, one year) only says which method signed in last (`email`, `google` or `discord`) for the «Último usado» label and carries no identifier; `/cuenta` lists sessions and signs out everywhere. Sessions are stored server-side, so revoking works at once (after the 5-minute cookie cache). A member without Premium keeps only the newest `MEMBERS_FREE_SESSIONS` sessions (default 2): each new session deletes the older ones in `session.create.after` (`src/lib/members/session-limit.ts`), so a stolen session also dies when the member signs in on enough devices; Premium has no limit; a database error there never blocks the sign-in (reported to Sentry) | AUTH-7, AUTH-3, SESS-1 |
| Extra accounts and quota burn | Email and password sign-up stops for the UTC day at `MEMBERS_EMAIL_SIGNUPS_PER_DAY` (default 50; `SIGN_UP_CLOSED`), so sign-ups cannot use the Resend quota that resets and email changes need. One IP (a /64 for IPv6, the trusted client IP) creates at most `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY` email accounts per UTC day (default 10, same `SIGN_UP_CLOSED`), and the second half of the day is reserved for networks with no email sign-up that day (the IP in IPv4, the /48 in IPv6), one account each, so one address cannot close sign-up for everyone. The place is taken in a transaction when the sign-up starts; a sign-up that fails gives it back, and an already registered or unlisted email, which sends no mail, goes through the same check and counts for its IP and network, not for the day. A browser keeps a `ta-device` cookie (random id, `HttpOnly`, `SameSite=Lax`, 400 days); `member_device` stores only HMACs of that id and of the IP, and a browser with 3 sign-ups in 30 days gets `DEVICE_SIGN_UP_LIMIT`, email and OAuth alike. An email sign-up counts once per email whether or not it created an account; the ones that did not are kept 30 days as HMACs of the device and the email, and go with the account if that email deletes one. Clearing cookies gets around it: no fingerprinting, on purpose. `member_device` rows are deleted with the member and listed in the export. Admins see browsers shared by two or more accounts at `/admin/dispositivos` and can block an account (`member_block`): its sessions are deleted and no new one opens (`MEMBER_BLOCKED`) | limite-cuentas |
| Cross-site request forgery | `SameSite=Lax` plus an `Origin` check on every state-changing member route (Better Auth's trusted origins for `/api/auth/*`, our own check for `/api/progress` and `/api/billing/*` except the webhook). No state change on GET | AUTH-7, PROG-4 |
| Member data in a cached page (S11) | Guide, achievement, metalogro, Dofus guide and checklist pages stay ISR and never read the session. Member state reaches them only through client islands calling `no-store` endpoints (`/api/me`, `/api/progress`). Every member route answers `private, no-store`; the public comment thread (`GET /api/comentarios`) is the one cacheable answer built from member tables, and it never reads the session; neither CDN caches a response that sets a cookie. The readable `ta-member` cookie only tells the browser whether to ask `/api/me`; no route trusts it and it holds no member data. An E2E test proves a guide page still answers the same HTML and `x-nextjs-cache: HIT` with the session and hint cookies present | AUTH-10, OPS-2 |
| One-use email links written to disk by the E2E mail outbox in a real deployment | `MEMBER_EMAIL_OUTBOX=<dir>` makes `sendMemberEmail` write each message (recipient, kind, link) as JSON instead of sending it; it exists only so the E2E server, a separate production-mode process, can be read by the test. With `NODE_ENV=production` it throws unless `E2E_OUTBOX_ALLOWED=1`, which only `tests/e2e/fixtures/cuentas-server.ts` sets, so setting the folder by mistake on Railway stops mail with an error that carries no address or link instead of leaving reset links on disk. A set transport wins over the folder, the folder over `RESEND_API_KEY`. `tests/unit/member-email-outbox.test.ts` pins the guard | AUTH-12 |
| Premium content leaking to visitors without it | Entitlements are checked on the server only, in route handlers and dynamic routes (`getViewer()`); a unit test fails if an ISR route module imports it. Gated content never ships in ISR HTML or an RSC payload: the free page stays the full guide, and the Premium view (`/compacto/*`) is a dynamic, `noindex` route that renders the lock page without the entitlement. Hiding content with CSS or client code does not count | ENT-3, PREM-2, PREM-3 |
| Panel and member confusion | Members are not Payload users. A member session never authenticates `/admin` or Payload REST, and `payload-token` never authenticates a member route; integration tests both ways (`tests/integration/member-panel-separation.test.ts`). The `auth` segment of `/api` belongs to Better Auth: a unit test fails if a Payload collection, global or endpoint is named `auth`. `/admin` sits behind Cloudflare Access for the two editors | AUTH-9, SEC-1 |
| Forged or replayed payment webhooks | Signature checked over the raw body with the provider's secret before parsing; events older than the provider's tolerance rejected; idempotency by the provider's event id (`billing_event`, unique); the entitlement row is derived from the provider's subscription state, never from the checkout redirect. A daily reconciliation compares provider subscriptions with `member_entitlement` | PAY-2, PAY-6 |
| Checkout tampering (another member's id, another price) | The checkout is created on the server for the signed-in member, with prices from config; the webhook trusts only the member id the server put in the checkout metadata | PAY-2 |
| Progress API abuse (huge batches, other members' profiles, clocks in the future) | Member only; profile ownership checked; without Premium only the member's oldest profile accepts writes (403 `profile_read_only`); at most 500 entries and 64 KB per batch (413 over either, checked on `content-length` and again while reading); keys validated by kind with the client's rules; `at` beyond now + 5 minutes clamped to now; `Origin` must equal the site's (403 without it); 120 requests per member per minute (429), counted in `member_rate_limit`; older writes never overwrite newer ones; a profile holds at most 20000 rows, tombstones included (`MAX_ROWS_PER_PROFILE`; a batch whose new keys would pass it inserts none and answers 413 `profile_full`, and the client stops syncing without dropping its queue) (`src/lib/members/progress.ts`) | PROG-3, PROG-4 |
| Lost progress on merge (an untick resurrected by an older copy) | Unticking writes a tombstone with its timestamp, never deletes the key; the merge picks the newer entry per key | PROG-1, PROG-3 |
| Personal data in third parties | Sentry gets no user, cookies, headers, bodies or query strings (already off in `src/lib/monitoring/sentry.ts`), and `beforeSend` removes email-shaped strings from what is left. Umami never receives a member id or an email; a unit test rejects email-shaped event data | SEC-4, ANA-1 |
| Cross-site scripting stealing a session | The session cookie is `HttpOnly`, so script cannot read it; a Content-Security-Policy, Report-Only first and enforced since 2026-12-13. Nonces are out: they force dynamic rendering and break S11 | SEC-2, SEC-2b |
| Data loss | Daily `pg_dump` kept 14 days; a restore drill proves it works and records RPO (24 h) and RTO; the drill is repeated after the member tables exist | SEC-3 |
| Secrets leaking | Secrets live only in Railway variables (`BETTER_AUTH_SECRET`, OAuth, Resend, Turnstile, payment keys), never `NEXT_PUBLIC_`, never in the repo; `.env.example` lists names only | OPS-1 |

### Where Premium is checked

| Place | Checks the entitlement? |
|---|---|
| ISR pages (guides, achievements, metalogros, Dofus guides, checklists, `/premium`) | Never. Same HTML for everyone |
| Client islands | Never decide access; they show what a `no-store` endpoint returned |
| `GET /api/me` | Reports `premium` for display only |
| Route handlers and dynamic routes that serve Premium data or actions (`/compacto/*`, profile limits in `/api/progress`) | Always, on the server, through `getViewer()` |
| Payment webhook | Writes entitlements; checks the signature, not a session |
| Panel view `/admin/miembros` (ENT-2, every account and manual grants) | Only a Payload user with role `admin`, checked on the server on every render and in each server action (`src/lib/members/member-list.ts`, `grants.ts` and `device-report.ts` refuse anyone else); an editor, a member session and an anonymous request are refused. Members are never exposed through Payload REST |

`isPremium` is true for an active entitlement, a canceled one inside its paid period, or one whose renewal failed less than 3 days ago (ENT-1).

### Review checklist

A PR that touches auth, sessions, member data, entitlements or payments answers these in its description:

1. Which rows above does it touch, and does it keep their rule?
2. Does any ISR route import session, entitlement or member code?
3. Does any new response set a cookie or return member data without `private, no-store`?
4. Does any new state-changing route lack the `Origin` check or the rate limit?
5. Can any new log line, Sentry event or Umami event carry an email or a member id?

## Dependency security

How we track advisories in our dependencies, and which ones we accept for now.

### Audit of 2026-11-03

`pnpm audit` reported 22 advisories (3 critical, 9 high, 6 moderate, 4 low). With `--prod`, 21 (3 critical, 9 high, 5 moderate, 4 low).

| Package | Before | After | How |
|---|---|---|---|
| `next`, `eslint-config-next` | 16.3.8 | 16.4.2 | Direct upgrade. Fixes the two critical RCEs (Image Optimization API, `use cache`) and the Server Actions DoS |
| `payload`, `@payloadcms/*` | 3.91.0 | 3.92.1 | Direct upgrade. Brings undici 7.30.1, which closes 9 undici advisories |
| `sharp` | 0.35.4 | 0.35.5 | Direct upgrade (librsvg) |
| `embedded-postgres` | 17.10.0-beta.17 | 17.11.0-beta.19 | Direct upgrade. Postgres 17.11 for `pnpm db:dev` and E2E; CI uses `postgres:17.11` |
| `dompurify` (via `monaco-editor` in the admin) | 3.4.15 | 3.5.1 | Override (3.4.17 until 2026-12-14, when 3.5.0 closed two new advisories, one high) |
| `happy-dom` (via `@lexical/headless`) | 20.14.6 | 21.0.4 | Override, and a direct dev dependency at the same version: the import (`scripts/import/`) parses untrusted Squarespace HTML with it, with scripts and resource loading off |
| `esbuild` (via `drizzle-kit` > `@esbuild-kit/core-utils`) | 0.18.20 | 0.25.12 | Override scoped to `@esbuild-kit/core-utils`. drizzle-kit 0.31.7 declares the old loader but its bundles never load it |
| `minimatch` 10.x (via `typescript-eslint`) | 10.2.6 | 11.0.13 | Override scoped to `minimatch@10` (11.0.1 until 2026-12-14, when 11.0.7 and 11.0.8 closed a high and a moderate advisory) |
| `vite` (via `@sentry/nextjs` > `@sentry/cloudflare`, and `vitest`) | 8.3.5 | 8.3.8 | Override. Closes the critical [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) (network-exposed dev server, below 8.3.7), found on 2026-12-17. The site never runs Vite's dev server; the override keeps the audit job green. Drop it when `@sentry/nextjs` and `vitest` resolve 8.3.7 or later on their own |
| Node | `>=24.0.0` | `>=24.22.1` | `engines.node`; 24.22.1 is a security release |

Overrides live under `overrides:` in `pnpm-workspace.yaml`. pnpm 11 ignores the `pnpm` field of `package.json` and prints a warning saying so.

Some versions are younger than our two-week rule (Payload 3.92.1, embedded-postgres 17.11.0-beta.19, minimatch 11.0.1). Security fixes override that rule. The commits say which.

After the change, `pnpm audit` reports 2 advisories (1 moderate, 1 low) and `pnpm audit --prod` reports 1 (low). They were accepted then and no longer apply: see below.

### Dependabot alerts closed on 2026-12-22

`@sentry/nextjs` and `@lhci/cli` went up a version to bring the fixed `glob` and `basic-ftp`; the fixed `semver` was already inside the declared ranges. None needed an override.

| Package | Before | After | How |
|---|---|---|---|
| `glob` 13.x (via `@sentry/nextjs` > `@sentry/bundler-plugins`, build time) | 13.0.7 | 14.0.9 | `@sentry/nextjs` 11.8.0 to 11.11.0, the first release whose plugins declare glob 14; later ones add more server memory (11.22.0: 4 MB of heap at boot, 11.11.0: 1.5 MB). Closes [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c) |
| `basic-ftp` (via `@lhci/cli` > `proxy-agent` > `get-uri`, dev only) | 5.3.1 | 6.2.6 | `@lhci/cli` 0.16.0 to 0.16.1, which moves to proxy-agent 8. Closes [GHSA-5pm8-86m8-9m6r](https://github.com/advisories/GHSA-5pm8-86m8-9m6r), and GHSA-c475-qrg2-pj4r, accepted until then |
| `semver` (via Babel, ESLint, `typescript-eslint` and `sharp`) | 6.3.1, 7.8.5 | 6.3.2, 7.8.6 | Lockfile only, inside the declared ranges. Closes [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) |

### Advisories closed on 2027-01-02

`pnpm audit` reported 11 advisories, all in packages that run at build time, in development or in lint, none in what production serves. All four are overrides in `pnpm-workspace.yaml`; some versions are younger than the two-week rule, which security fixes override.

| Package | Before | After | How |
|---|---|---|---|
| `glob` 14.x (via `@sentry/nextjs` > `@sentry/bundler-plugins`, build time) | 14.0.9 | 15.0.21 | Override scoped to `glob@14`. The plugins declare `^14`, which has no fixed release; 15.0.14 closes [GHSA-ph72-6qx5-m2gq](https://github.com/advisories/GHSA-ph72-6qx5-m2gq) and [GHSA-w4g8-mp59-hhc3](https://github.com/advisories/GHSA-w4g8-mp59-hhc3). They only call `glob()`, `escape` and `Ignore`. Drop it when the plugins declare glob 15 |
| `minimatch` 10.x and 11.x (via `typescript-eslint` and `glob`) | 11.0.13 | 11.0.33 | The same override, `minimatch@10`, moved up; `glob` 15 brings the same version |
| `ws` 8.x (via `payload`) | 8.23.1 | 8.23.4 | Override scoped to `ws@8`. Payload pins 8.23.1 and opens its WebSocket only in development. Drop it when Payload pins 8.23.4 or later |
| `js-yaml` 4.x (via `payload` > `json-schema-to-typescript`, type generation) | 4.3.2 | 4.3.3 | Override scoped to `js-yaml@4`. Closes [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j) |

### Accepted risks

None since 2026-12-23: `pnpm audit` reports nothing. The last ones left the list like this:

- `deepmerge` 4.3.1 (via `payload`): GitHub withdrew [GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) on 2026-11-16.
- `minimatch` 3.1.5 (via ESLint plugins, dev only): [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) now covers only 7.0.0 to 11.0.0. Never override it to 11.x: `eslint-plugin-react`, `eslint-plugin-jsx-a11y` and `eslint-plugin-import` call `require('minimatch')(…)`, which 11.x no longer allows.
- `glob` 13 and `basic-ftp` 5: fixed, in the table above.

A new row needs the advisory, its severity, where the package comes from, why we accept it and what lets us drop it.

### Dependency updates

`renovate.json` configures Renovate. It works only once the owner installs the Renovate GitHub App on this repo; until then nothing reads it. Check a change to the file with `npx renovate-config-validator --strict renovate.json`.

| Update | What Renovate does |
|---|---|
| Minor and patch, `dependencies` | One grouped PR |
| Minor and patch, `devDependencies` and `packageManager` | One grouped PR |
| GitHub Actions | One grouped PR; keeps the full commit SHA and its version comment |
| Major versions | No PR until someone ticks it in the dependency dashboard issue |
| Next, Payload, Better Auth, Postgres (`embedded-postgres` and the CI image) | By hand: listed in the dashboard, no PR until someone ticks it. Payload carries our own patches (`patches/`), and Postgres follows production's version |
| `overrides` in `pnpm-workspace.yaml`, `happy-dom` (pinned there too), Node and `engines` | Nothing: they change with the advisory or the framework that asks for them |

It runs on Monday mornings, opens at most two PRs, waits until a version is 14 days old (our two-week rule) and never merges. Security alerts stay with Dependabot (`vulnerabilityAlerts` is off here), so an urgent fix does not wait for those 14 days.

### GitHub Actions

Every third-party action is pinned to a full commit SHA, with its version in a comment (`uses: actions/checkout@<sha> # v7.0.1`): a tag can be moved to other code, and `release.yml` holds `RAILWAY_TOKEN`. `tests/unit/actions-pinned.test.ts` fails on a tag or branch reference. Renovate updates the SHA and the comment together. To update an action by hand, resolve the new tag to its commit (`gh api repos/<owner>/<repo>/git/ref/tags/<tag>`, then the tag object's commit if it is annotated) and change the SHA and the comment together.

### CI rule

The `Auditoría` job in `.github/workflows/ci.yml` runs on every PR and push to `main`, and `Pruebas` requires it. It reads `pnpm-lock.yaml` and installs nothing.

- `pnpm audit --prod --audit-level critical` fails the job.
- `pnpm audit --prod --audit-level high` only adds a warning annotation.

A critical advisory published tomorrow blocks every PR, including unrelated ones. We want that: it means production has a known critical hole, and the fix comes first. A high one warns instead, so a new advisory doesn't freeze the repo while we look at it. Dev-only advisories don't count, because they never reach the server.

When an advisory has no fix and we decide to live with it, add it to the table above. If it is critical, also list its GHSA id under `auditConfig.ignoreGhsas` in `pnpm-workspace.yaml` so the job passes again. Remove both when the fix lands.

Run `pnpm audit` (all dependencies) by hand after every dependency upgrade, and record new accepted risks here.
