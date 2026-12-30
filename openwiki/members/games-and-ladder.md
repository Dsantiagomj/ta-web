---
type: "Reference"
title: "Games and monthly ladder (/juegos)"
openwiki_generated: true
sources:
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-a9a5246828020bff813ba3c3
    resource: repo://scripts/build-game-images.ts
  - id: openwiki-source-45791451d3d644d21622b3eb
    resource: repo://scripts/dofusdb-art.ts
  - id: openwiki-source-6a85d6d17099418d27b13da9
    resource: repo://src/app/(frontend)/api/juegos/nombres/route.ts
  - id: openwiki-source-21000da0568a7851f60de2a6
    resource: repo://src/app/(frontend)/juegos/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-2e6fee629bc404afc5c7e879
    resource: repo://src/app/(frontend)/juegos/%5Bjuego%5D/page.tsx
  - id: openwiki-source-bee6decb89e691dff9a1b4d1
    resource: repo://src/components/games/api.ts
  - id: openwiki-source-cbf761f75ee4f1a320b4387a
    resource: repo://src/components/games/best.ts
  - id: openwiki-source-fd2f6bef7f331c0f0ad48f96
    resource: repo://src/components/games/Choices.tsx
  - id: openwiki-source-19e2df6b3ba2487f6ed51253
    resource: repo://src/components/games/GameEntry.tsx
  - id: openwiki-source-f974030a334fb2e20c4b9f4a
    resource: repo://src/components/games/use-ladder.ts
  - id: openwiki-source-4546b5f9c31ca4295866e12f
    resource: repo://src/lib/browser-storage/keys.ts
  - id: openwiki-source-9c12f4fc1e44e7e3fb5e3f38
    resource: repo://src/lib/content-date/time-zone.ts
  - id: openwiki-source-01044be5a53378086e9df0d1
    resource: repo://src/lib/games/challenge.ts
  - id: openwiki-source-139ab5ad64e294b1f0bbe4c3
    resource: repo://src/lib/games/day.ts
  - id: openwiki-source-a22d1196d757771d74b9646b
    resource: repo://src/lib/games/deal.ts
  - id: openwiki-source-bf4c507ae504955830b6e534
    resource: repo://src/lib/games/http.ts
  - id: openwiki-source-ba7bdb751b9159a0e5311dd5
    resource: repo://src/lib/games/images.ts
  - id: openwiki-source-485a43cb6b23c8f82775f0a2
    resource: repo://src/lib/games/ladder.ts
  - id: openwiki-source-4a52fd5ffc96ee703a6b450a
    resource: repo://src/lib/games/pool.ts
  - id: openwiki-source-b8c0196aa6a9180282b357c4
    resource: repo://src/lib/games/rules.ts
  - id: openwiki-source-4526032610ffcec95ae00014
    resource: repo://src/lib/games/token.ts
  - id: openwiki-source-0268514ad4e2a4b09cb57bdb
    resource: repo://src/lib/legal-texts/games.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-072b0b114bd0eebafd80853f
    resource: repo://src/migrations/20261224_155607_member_game.ts
  - id: openwiki-source-85db43e3abb492872819d4ef
    resource: repo://tests/integration/games-challenge.test.ts
  - id: openwiki-source-2766e70d7b9c990ff465b0fc
    resource: repo://tests/unit/games-http.test.ts
  - id: openwiki-source-38033346d5ea48759f484a0e
    resource: repo://tests/unit/games-pages.test.tsx
  - id: openwiki-source-852e4e6b4f99a5eaf0a5764d
    resource: repo://tests/unit/games-pool.test.ts
  - id: openwiki-source-69bbfebc69a570e3e9125e72
    resource: repo://tests/unit/games-round.test.tsx
  - id: openwiki-source-0a4646b23ae75a3860a48c2d
    resource: repo://tests/unit/games-rules.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---


# Games and monthly ladder (/juegos)

`/juegos` holds two guessing games built from Dofus data: **Adivina el mapa** (place a pin on the world map where a screenshot was taken) and **Adivina el monstruo** (type the name of a monster whose drawing sharpens from pixels). Each game has two modes (`MODES` in `src/lib/games/rules.ts`):

- **libre**: a free game, open to everyone, with random rounds. The server keeps nothing; the game travels in an encrypted token.
- **reto**: the daily challenge, the same five rounds for everyone that day, playable once. It needs an account, is stored in `member_game`, and its points feed the monthly ladder.

There is no Premium gate anywhere in the games. The section is the sixth entry of the site navigation (see [Site shell and search](../frontend/site-shell-and-search.md)); its address is `GAMES_PATH` (`/juegos`, `src/lib/games/path.ts`), and `juegos` is a reserved guide slug (see [Accounts and auth](accounts-and-auth.md)).

## Rules and scoring

`src/lib/games/rules.ts` has no dependencies so the server (which awards points) and the pages (which run the clock and the drawing) share it:

- Every game has `ROUNDS = 5`, each worth up to `ROUND_POINTS = 1000`.
- A map round lasts 90 seconds, a monster round 30 (`ROUND_SECONDS`).
- Map points: `round(1000 · e^(−distance/22))`, where distance is the straight-line distance between the pinned and the real map cell, rounded to whole maps; no pin scores 0.
- Monster points: from 1000 down by 800 over the 30 seconds, rounded to tens, minus 50 per wrong name, never below 100; running out of time scores 0. A wrong name does not end the round or reveal the answer.
- The monster drawing goes through seven pixel steps (`PIXEL_STEPS`, 5 to 32 squares per side) as the round's seconds pass.
- Names are compared folded (`foldName` in `names.ts`): no accents, case or punctuation.

The game day (`gameDay` in `day.ts`) changes at midnight in Madrid (`TORRE_TIME_ZONE`), like Dofus itself, and is written `2026-12-24`.

## Rounds and catalog

The catalog lives in `src/lib/games/map-pool.json` and `monster-pool.json`, read only on the server by `pool.ts` (`MAPS`, `MONSTERS`) because it holds the answers. `dealRounds` (`deal.ts`) picks five distinct positions of the catalog: at random for a free game, or from `challengeSeed`, an HMAC of `ta-juegos:reto:<game>:<day>` with the auth secret, so every member gets the same challenge each day and the public code cannot predict it.

Round images are never named after their DofusDB ID: `gameImage` (`images.ts`) names each file under `juegos/mapas`, `juegos/monstruos` or `juegos/pixeles` with the first 20 hex characters of a SHA-256, so the URL does not give away the answer. A round shows only that image (`Round` in `protocol.ts`); the answer comes back after answering.

## Free play: the encrypted token

`token.ts` seals the game in progress (`Play`: game, mode, day, round positions, current round, total, misses) with AES-256-GCM, using a key derived by HKDF from `BETTER_AUTH_SECRET` with the label `ta-juegos:partida`. The browser sends the token back with each answer, so it can neither see the coming rounds nor set its own points; a tampered or foreign token opens as `null`. The handlers throw when there is no auth secret.

`src/lib/games/http.ts` handles the free routes without any account check, only a same-site Origin and a JSON body of at most 4096 bytes with only the expected keys:

- `POST /api/juegos/partida` with `{ game }` deals random rounds and answers the first round, its token, the day, the round index, the total and `elapsed: 0`.
- `POST /api/juegos/respuesta` with `{ token, answer, elapsed }` grades the answer (a `[x, y]` cell, clamped to the world map, or a monster name; `null` when time ran out). The browser's `elapsed` decides monster points because it knows when the image was shown. It answers the points, the new total, the real answer and, while rounds remain, the next token and round; after the fifth answer there is no token. A wrong monster name answers `{ ok: false, token }` with one more miss.

A challenge token is refused on the free route, because it would reveal the answer without spending the challenge round. Replaying an old free token only replays that free round, which scores nothing anywhere. The browser keeps its best free or challenge total per game in local storage under `ta-web:juegos` (`best.ts`).

## The daily challenge

The challenge routes go through `memberRoute` with a same-site Origin, a session and the shared rate limit `CHALLENGE_LIMIT` (key `games`, 120 requests a minute for rounds and answers together). In `member_game` the row, not the token, is the source of truth (`challenge.ts`), so a round is answered once, reloading continues where the member was, and the clock keeps running after leaving the page.

- `POST /api/juegos/reto` with `{ game }` (and the previous answer's `token` to continue the same challenge) calls `showRound`: it inserts today's row or, on conflict, opens the next round while fewer than five were answered. Opening a round starts its clock (`moved_at`) unless it was already open, in which case the old clock stays. The answer includes the seconds already elapsed. A challenge already played answers 409 `played`. A challenge started before midnight can continue on the next day if its last move was less than 10 minutes ago.
- `POST /api/juegos/reto/respuesta` with `{ token, answer, elapsed }` calls `answerRound`, which locks the row `FOR UPDATE` and refuses (409 `stale`) when the round is not the open one, so two concurrent answers count as one. The seconds used are the larger of the browser's and the server's minus a 5-second grace (`GRACE_SECONDS`), and an answer that arrives later than the round length plus the grace plus 5 seconds of travel scores as no answer. A wrong monster name stores one more miss; any other answer adds the points, moves to the next round and closes it until it is asked for.

On the client (`src/components/games/api.ts`), a 409 or 401 during a challenge throws `MovedOn` so the game resumes from the server (for example after continuing in another tab or after the session closed), and `startGame` maps 409 to `played` and 401 to `signin`. The round clock (`use-clock.ts`) counts from wall time, not ticks, and in a challenge forgives up to the same 5 seconds before the image paints.

### `member_game`

One row per member, game and day (primary key `member_id, game, day`; index on `day`; the member foreign key cascades on delete), created by migration `20261224_155607_member_game`. `round` counts answered rounds, `misses` the wrong names in the current one, `points` the challenge total, `open` whether the current round was shown, and `moved_at` when it was shown or the previous one answered. The account export lists each challenge with its game, day, rounds and points (`gamesForExport`), and deleting the account deletes the rows.

## The monthly ladder

`readLadder` (`ladder.ts`) sums, per game and member, the challenge points of the current month up to today in Madrid (rows with points above 0), and counts the challenges. Each line shows the member's default character (name, server and class head), never the account; members without a default character with a class, or barred from the panel, do not appear and take no place. Equal points share a place (`rank()`), and within a tie the line with fewer challenges comes first. The top 10 per game are listed (`LADDER_TOP`), plus the viewer's own line marked `mine` when it is lower.

- `GET /api/juegos/clasificacion` answers 404 unless accounts are fully on, and otherwise the same ladder for everyone with `Cache-Control: public, max-age=0, s-maxage=60` (one minute at the CDN).
- `GET /api/juegos/clasificacion/miembro` needs a session and adds `me`: whether the member has a character with a class and today's challenge progress per game.
- `GET /api/juegos/nombres` is static and answers the sorted monster names for the name suggestions with one hour of browser cache.

The privacy texts gained the challenge and ladder rows through migration `20261224_181000_legal_texts_games`, frozen in `src/lib/legal-texts/games.ts`: the ladder is public, shows the main character, class image, server, points and number of challenges, never the email or account name, and free games are not stored.

## Pages

- `/juegos` (`src/app/(frontend)/juegos/[[...ruta]]/page.tsx`, ISR for a day) renders `GamesPage`: one card per game with its art and `Choices`, plus `Ranking`. The ladder and today's progress are fetched by the browser (`use-ladder.ts`): with a session hint it asks the member route and falls back to the public one on 401, refetching when the tab comes back after more than a minute. With accounts off there is no challenge button or ladder and free play still works. `JoinLadder` invites a visitor to sign in, or a member without a character to create one.
- `/juegos/mapa` and `/juegos/monstruo` (`[juego]/page.tsx`, ISR, generated on first visit; any other game is 404) render `GamePage` with the media base URL (`mediaBaseUrl`, see [Media storage](../media/storage.md)) plus `/juegos`. `GameEntry` shows the intro and downloads the game island (`GamePlay`) only when a mode is chosen; a `?modo=` link from `/juegos` starts it at once and removes the parameter so reloading does not start another game.
- `MapRound` draws the world map on a canvas (`world-map.ts`, with zoom and pan maths in `view.ts` and cell geometry in `src/lib/games/geometry.ts`); `MonsterRound` reveals the pixel strip and suggests names (`suggest.ts`).

## Images

`scripts/build-game-images.ts` (`pnpm games:images [--upload]`) prepares the games once, by hand: the site calls nothing outside while people play. The data and the monster and item drawings come from the latest dofusdude release (its `maps_information`, `areas`, `subareas` and `monsters` tables and its icons, see [Game data refresh](../data/dofusdb-refresh.md)); the map screenshots and the world map still come from DofusDB. It refreshes the map catalog's positions and zones (the maps themselves were chosen by hand, and a map the game no longer has stops the script), selects monsters with a single name excluding archmonsters and quest monsters (by their `m_flags` bits), with the lowest-ID sub-area as the hint when a monster appears in several, writes the round images to `tmp/juegos/` under their `gameImage` names, uploads them with `--upload` to the R2 bucket of the `S3_*` variables under `juegos/` (skipping those already there), and writes the entry art to `public/img/juegos/`. The download (eight at a time, three attempts each, 404 as missing), the existence check and the upload (`uploadFolder`, which lists the prefix first and sends only what is missing) live in `scripts/dofusdb-art.ts`, shared with the other scripts that prepare game drawings for the bucket.

## Tests

- `tests/unit/games-rules.test.ts`: scoring, pixel steps, round dealing, the Madrid day and world-map cells.
- `tests/unit/games-http.test.ts`: free games, grading, the last round and token refusal (challenge token, tampered, foreign or other secret).
- `tests/integration/games-challenge.test.ts`: the challenge (once a day, one answer per round, concurrent answers, reload, server-side seconds, late answers, midnight), that free games store nothing, the ladder (sums, ties, characters and barred members) and the export and deletion.
- `tests/unit/games-pool.test.ts`, `games-names.test.ts`, `games-view.test.ts`, `games-round.test.tsx` and `games-pages.test.tsx`: catalog, suggestions, map view, round clock and resume, and the pages with and without accounts.
- `tests/e2e/cuentas-juegos.spec.ts`: a map challenge with mouse and keyboard and its ladder place, signed-out play, the lazily loaded game island, and that answers never travel before answering.
