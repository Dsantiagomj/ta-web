# UI/UX audit backlog: member and Premium views

Date: 2026-12-20. Audit of the member account, the Premium features and the views added since the accounts launch, on `origin/main` at 83bdb2e0. Two reports from the owner opened it (UX-01, UX-02, UX-04); the rest come from the audit.

## How it was run

- A local server built from `origin/main`, with `MEMBERS_ENABLED=1`, on its own database seeded with `pnpm seed:e2e`.
- A Premium member with seven characters, and a free member with one. The names use the 40-character limit (`PROFILE_NAME_MAX`): `Rhea-Xx-La-Destructora-Del-Mundo-Doce-12`, forty `W`, forty `M`, `La Señora de los Cuarenta Caracteres Ok` and an emoji name. Both display names are 40 characters too.
- Widths 390, 768, 1024 and 1440 px, plus 375 × 667 for the account menu. Dark mode, Amakna theme.
- A script that flags horizontal page overflow and elements past the viewport.
- Ads: the local server has no ads, so a fake 100 px bottom anchor (`ins.adsbygoogle[data-anchor-status]`) was injected, and `--ads-bottom: 100px` was set, the way `adsScript()` does. Production served no ads to a headless browser, so real ad sizes were not checked (see UX-18).
- Interactions: the character selector, the account menu, creating and joining a group, the planner with a Dofus selected, the shopping list, and the import dialog on a fresh browser.

Screenshots are in the git-ignored `tmp/shots/ui-audit/` of the `docs/backlog-ui-audit` worktree, named after the row ID.

Not covered: light mode and the other themes, notes on steps, `/sin-conexion`, `/compacto` with real content (the seed has no compact guide), and real devices.

## How to read it

The columns follow [`backlog.md`](backlog.md): Size S, M or L; priority P0 to P3. **Risk** names the AGENTS.md high-risk item when one applies.

## 1. Progress import (data)

| ID | Item | What and why | Size | Pri | Risk | Status |
|---|---|---|---|---|---|---|
| UX-01 | The import dialog shows up on every device | Owner report: «Cada vez que entro en otro dispositivo a mi cuenta me sale lo de importar progreso, cuando eso solo se debe pedir la primera vez que el usuario crea una cuenta.» The decision is per browser, not per account. `startProgressSync` (`src/lib/progress-sync/start.ts:96-117`) opens the dialog whenever this browser has no character bound and `findLocal` finds marks or old silvestre-checklist keys. There are two ways to get there: any anonymous mark made before signing in, and a loop. «No importar» (`openImport.tsx:92`) leaves the old keys in place, and signing out removes `ta-web:progress-sync` (`signout.ts:34`), so the next sign-in on that browser finds the same keys and asks again. Fix: store on the member, server side, that the first-sign-in offer was answered. After that, never open the dialog by itself; offer «Traer el progreso de este navegador» from `/cuenta/personaje` instead. | M | P0 | 1 (new member column and migration) | Done in #484 (released with the next version) |
| UX-02 | Importing overwrote one character with another's progress, with no undo | Owner report: «me sobreescribio el progreso, de un personaje con el progreso de otro, no tengo forma de volver a lo anterior, deberia haberla.» The dialog does not ask where the marks go. It says «Se guarda en tu personaje «{name}».» (`import-strings.ts:9`) and always uses the default character (`defaultProfile`, `start.ts:117`), even for a member with seven. The server keeps whichever entry has the newer timestamp and updates the row in place (`writeEntries`, `src/lib/members/progress.ts:244-307`), with no history. A browser that held another character's marks replaces the default character's progress, and nothing can bring it back. Fix, three parts: (a) the dialog asks which character receives the marks and shows how many of its marks would change; (b) the server saves the rows an import replaces, as one batch per import; (c) «Deshacer la importación» in `/cuenta/personaje` for 30 days. | L | P0 | 1 (stored progress), 6 | In progress: server batches and undo in #492; the client (character choice in the dialog, «Deshacer la importación» and the stash import in `/cuenta/personaje`, «Importarlo y salir») in `fix/ux-02-importar-cliente`. The dialog says which character and that it can be undone, without counts (DESIGN.md forbids counts there) |
| UX-03 | Restore the owner's overwritten progress | Without UX-02 the only copy is the daily `pg_dump` from before the import. Restore the `member_progress` rows of that character from it. This needs the date of the import and which character got overwritten. | S | P0 | 1 (production data) | Done 2026-12-20: Dracona restored from the 05:30 UTC backup (659 rows; the later marks were dropped at the owner's request) |
| UX-14 | Import rows use the slug, not the checklist name | The dialog shows «Checklist dofus de los hielos» and «Checklist nebuloso», built by `slugLabel` (`src/lib/progress-sync/import.ts:110`). Use the checklist's real name. | S | P2 | none | Done (#498) |

## 2. Long names break layouts

| ID | Item | What and why | Size | Pri | Risk | Status |
|---|---|---|---|---|---|---|
| UX-04 | «Editar personaje» squeezes the name on mobile | Owner report, with a screenshot: the button «es muy grande y rompe los nombres». At 390 px the name column is about 50 px wide: «Draconana» breaks into three lines and a 40-character name into twenty. Fix: a 40 px pencil icon button labelled «Editar personaje» (`aria-label`, with a tooltip on desktop). Keep the name to two lines with an ellipsis (`.mb-char__name`, `src/components/members/members.css:1442`; `PersonajeCard.tsx:67-80`). | S | P1 | none | Done (#481) |
| UX-05 | The quest «¿Terminaste la misión?» card overflows the page | The character chips under «Tus otros personajes» do not shrink. On a quest guide at 390 px, the page scrolls sideways to 556 px. The chip with forty `W` runs past the card, and so does the line «Sale hecha también en tus checklists…». The wide page also misplaces the account menu, which opens past the right edge. Fix: chips get `max-width: 100%` and `min-width: 0`, and labels get an ellipsis (`.tm-pj`, `src/components/game/team.css:38`; `.qd__note`, `src/components/game/game.css:2089`). | S | P1 | none | Done (#482) |
| UX-06 | «Comentas como {name}» overflows | A free member whose display name is forty `M` widens the quest page to 652 px at 390 px (`.cmt-compose__as`, `src/components/game/comments/comments.css:194`). Fix: break or truncate the name. Check the author line of posted comments with the same name; it was not checked here. | S | P1 | none | Done (#483) |
| UX-07 | Group chips do not truncate | «En el grupo»: at 390 px the long chip runs past the checklist card and hides its percentage. At 1024 px the chips in the step detail push the step title and the guide text past the panel (`.ck-dh__title` ends at 1166 px; `.gr-dh`, `src/components/checklist/group.css:828`). Fix: ellipsis on the name, always keep the percentage, and `min-width: 0` on the flex rows. | S | P1 | none | Done (#485) |
| UX-12 | A long display name takes four lines in the account card | At 390 px «Aventurera Legendaria de los Doce Dioses» wraps to four lines next to the Premium badge on `/cuenta`. Keep it to two lines with an ellipsis. | S | P3 | none | Done (#495) |
| UX-13 | Truncated names in the selectors cannot be read in full | The checklist character selector and the account menu cut long names («Rhea-Xx-La-Destru…», «La Señora de los Cu…»), and give no way to read the rest. Names that share a beginning look the same. Fix: two lines before the ellipsis, or a `title`. | S | P2 | none | Done (#488) |
| UX-19 | No test covers 40-character names | No E2E spec uses a name of the maximum length. Add one with a 40-character character name and display name, checked at 390 and 1024 px for no horizontal overflow. Cover `/cuenta/personaje`, a quest guide (done card and comments), a checklist in a group, the account menu and the selector. Reuse the viewport helpers in `tests/e2e/maquetacion.spec.ts`. | M | P2 | none | Done (#488) |

## 3. Mobile layout and overlays

| ID | Item | What and why | Size | Pri | Risk | Status |
|---|---|---|---|---|---|---|
| UX-08 | The group pop-up is cut off at the top on mobile | At 390 px the «Hacer en grupo» pop-up opens upward, on top of the site header. After «Crear el grupo» its title («Grupo creado») sits above the viewport, and the management pop-up is cut the same way. It also hides the button that opened it. Fix: a bottom sheet under 600 px, inside the viewport and above `--ads-bottom` (`src/components/checklist/group.css:737`). Cause found: the sheet already existed, but with two or more characters the button lives in «Progreso de» (`.ck-who`), whose entrance animation filled `both` with a transform, so the fixed sheet was positioned against `.ck-who` instead of the screen. | M | P1 | none | Done (#486) |
| UX-09 | The access rows in Perfil overlap at 390 px | The email gets about 45 px and breaks letter by letter under the «Verificado» pill. The password help text («Al cambiarla cerramos tus sesiones…») runs under «Cambiar contraseña». Fix: put the actions under the text below about 480 px (`.mb-line`, `.mb-line__main`, `src/components/members/members.css:1291-1316`; `EmailChange.tsx:51-60`). | S | P2 | none | Done (#489) |
| UX-10 | The Ko-fi button covers controls on the right | On mobile the floating button sits on the right column of tool pages. It covers the step checkbox and the group heads in checklists, and the route and shopping-list checkboxes in the planner. With a 100 px ad anchor the button moves up correctly, and together they cover about 160 px at the bottom of an 844 px screen. Fix: hide the button on the planner, on checklists and on `/compacto`, or shrink it while scrolling. Otherwise, leave space below the last control equal to the button's height (`.kofi-fab`, `src/components/game/game.css:2444`). | S | P2 | none | Done (#490) |
| UX-11 | The account tabs cut «Privacidad» with no hint | At 390 px the tab list scrolls sideways and shows «Pri» at the edge, with no fade or arrow (`.mb-tabs__list`, `src/components/members/members.css:87`). Fix: a fade at the edge, and scroll the active tab into view. | S | P2 | none | Done (#491) |
| UX-17 | The checklist search placeholder is cut | At 390 px it reads «Buscar paso por número ‹». Use a shorter placeholder on mobile, «Buscar paso». | S | P3 | none | Done (#493) |

## 4. Premium flows

| ID | Item | What and why | Size | Pri | Risk | Status |
|---|---|---|---|---|---|---|
| UX-15 | For a free member, the planner looks usable but does nothing | `/planificador` shows the Dofus cards with selection circles. A tap does nothing (the cards are inert), and the `PremiumLock` that explains why is below the fold at 390 px. Fix: a tap opens the lock or scrolls to it, or the lock line goes above the cards. | S | P2 | none | Done (#494) |
| UX-16 | The planner cannot change characters | «Progreso de {name}» is plain text (`p.plan-who`). Checklists have a selector there; in the planner, changing characters means going through the account menu. Use the same selector as checklists. | S | P3 | none | Done (#496) |

## 5. Ads

| ID | Item | What and why | Size | Pri | Risk | Status |
|---|---|---|---|---|---|---|
| UX-18 | The bottom ad anchor is never tested | Ads are off in E2E (`ADS_ENABLED=''`, `tests/e2e/app-server.ts`), and production served no ads to a headless browser, so this audit only used a fake anchor. With it, the Ko-fi button and the toasts move up as they should. Add an E2E spec that sets `--ads-bottom` and injects an anchor, then checks that no fixed element overlaps it on a checklist, a quest guide, the planner and a group page. Covered elements: the Ko-fi button, `.toast`, `.ck-toast`, the group panel, the «Deshacer» notices. Check real ad sizes once on a phone with consent given. Covered by `tests/e2e/cuentas-anuncio.spec.ts` (100 px anchor at 390 px: Ko-fi and «Copiado» on a guide, the checklist toast, the planner toast and the group sheet); the real-size check on a phone is still to do by hand. | M | P2 | none | Done (#497) |

## Priority order

1. UX-03, then UX-01 and UX-02: data loss and the dialog that causes it.
2. UX-04, UX-05, UX-06, UX-07, UX-08: what a member with a long name sees on mobile.
3. UX-19 and UX-18 together, so the fixes stay fixed.
4. The P2 and P3 rows.
