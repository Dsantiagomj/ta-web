---
type: workflow
title: Progression checklist import (level 1-200)
description: How pnpm import:checklist-progresion turns the level 1 to 200 progression route written in Markdown into the checklist-progresion checklist, anchoring every step to DofusDB quests with its stops and Necesitarás, and refusing to write when a step does not hold together.
tags: [checklists, import, dofusdb, progression]
sources:
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-db751395da201ec4ebb93586
    resource: repo://scripts/import/checklists/progression-anchors.ts
  - id: openwiki-source-0d62af26c19db0f8a623db4a
    resource: repo://scripts/import/checklists/progression-checks.ts
  - id: openwiki-source-e62409b67028038d44895c56
    resource: repo://scripts/import/checklists/progression-draft.ts
  - id: openwiki-source-e70ab86c0562f86238f56c3b
    resource: repo://scripts/import/checklists/progression-game.ts
  - id: openwiki-source-eb0627709ea94b622cdaa7c3
    resource: repo://scripts/import/checklists/progression-links.ts
  - id: openwiki-source-e3185aad4c596915d9c5058e
    resource: repo://scripts/import/checklists/progression-needs.ts
  - id: openwiki-source-7f7f0168b5f943627bb2cc72
    resource: repo://scripts/import/checklists/progression-numbering.ts
  - id: openwiki-source-9a50b2474198686e8497c71b
    resource: repo://scripts/import/checklists/progression-stops.ts
  - id: openwiki-source-377085fcad21eac9b3e8d134
    resource: repo://scripts/import/checklists/progression.ts
  - id: openwiki-source-e26df9e60d30615aa50a4aa6
    resource: repo://scripts/import/import-checklist-progression.ts
  - id: openwiki-source-8dfe29e0961fb8a041b6eaf3
    resource: repo://tests/unit/import-checklist-progression-needs.test.ts
  - id: openwiki-source-ae709d63dfb187509d920ed6
    resource: repo://tests/unit/import-checklist-progression.test.ts
generated: { by: "claude-code", at: "2026-12-01T11:09:53.569Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-01T11:09:53.569Z
---

# Progression checklist import (level 1-200)

The progression checklist is a route from level 1 to 200 that gets every Dofus on the way. It joins Skyzio's level-ordered Dofus 3.0 route with Torre's «Rush de todos los Dofus» checklist. Unlike the other checklists it never existed on Squarespace or in silvestre-checklist: its source is a Markdown file in the repository, `docs/research/checklist-progresion-1-200.md`, and the command below writes it into the `checklists` collection as `checklist-progresion` (see [Checklist data](../checklists/checklist-data.md)).

```
pnpm import:checklist-progresion [--from <file.md>] [--numbering <file.json>] [--apply] [--remote] [--production]
```

`scripts/import/import-checklist-progression.ts` reads the Markdown (`--from`, by default the research file) and the step numbering (`--numbering`, by default `docs/research/checklist-progresion-numeracion.json`). Like the other imports it refuses a remote database without `--remote` and production without `--production` (`databaseScriptRefusal`), and writes nothing without `--apply`.

## Reading the Markdown

`parseProgression` (`scripts/import/checklists/progression.ts`) reads the file without touching the database:

- The `#` title is the checklist's name and the last paragraph before the first `##` is its description. The other introduction paragraphs and bullets do not go to the checklist; the script prints them as left out.
- Each `## Nivel …` heading opens a section («Nivel 1 a 20 · Incarnam») on its first step, with the heading's paragraphs as the section intro. The page groups the step list by these sections (see [Checklist page](../checklists/checklist-page.md)).
- Each `- [ ] **NNN** · Niv. X · Zone. text` line is a step. Its text is kept verbatim without the box and the number; only the bold asterisks go, since the page would show them. «Niv. X · Zone» becomes the step's `zone`. A step out of order or a line it cannot read throws.
- «**Dofus: A y B.**» gives the Dofus the step earns, by item name, for the checklist's Dofus road.
- «Cierra el 065, el 066 y el 067» fills `closes`. A partial close («Cierra el 120 («…»)», «Cierra el 246 salvo…», «… en el alineamiento») is kept apart and only reported.

The checklist has no prerequisites: the route starts at level 1 and each requirement sits in the step that needs it. A `##` heading with no steps would be prerequisites or loose notes, so the parse fails on it.

## Stable step keys

Steps get renumbered as the route is revised. `parseNumbering` (`progression-numbering.ts`) reads the numbering JSON: one row per Markdown step, in order, with the step's number, its stable `key` and the old steps it comes from. The key is the number the step had when it was first imported, or a new one from 301 for the second half of a split step; keys never repeat. The key goes into the step's `legacyNumber`, so `loadChecklists` keeps each step's stepId, and with it the progress of anyone who ticked it, when steps are renumbered, merged or moved. `closes` is also written by key.

## Anchoring steps to quests

The game data comes from the DofusDB collections already in the database (`readGameDocs`, then `gameData` in `progression-game.ts`): quests with their objectives in order, achievements with their quests, monster, NPC and item names, dungeons with their bosses, the Bonta alignment quest series and two dungeon series. Torre's corrected names count as well as DofusDB's, and records he hid are left out.

`anchorProgression` (`progression-anchors.ts`) then reads each step's text and anchors it to DofusDB quests:

- the quests it names in «» (one it only cites, «pide «X» (paso 230)», is not anchored);
- the quests of the achievement it does («Logro «X»», «Termina el logro «X»»): what is left of it, only the named ones, or the stretch «de «A» a «B»»; a row with several quests becomes a generic row;
- the Bonta alignment quests by number («Bonta del 5 al 19»), read from the `Ps=1&Pa=N` start criterion (`bontaNumber`);
- the quests of the dungeon series in `DUNGEON_SERIES` (the «La vuelta al mundo en 27 mazmorras» achievement and the five-achievement tornado chain): each dungeon the step does advances the series quest that asks for it, in series order, and a dungeon out of order is reported;
- the quests a closing step finishes («Cierra el 036»).

A quest goes whole in the last step that works on it. In earlier steps it carries a stop: the objective where it stays («hasta el Director Grunob», «hasta que «X» pida el Nelwynn»), matched by the boss, dungeon, NPC or item the text names, marked `later` because a later step finishes it. Earlier mentions without a stop stay text only. A stop the text cannot name (a zone, a drop, half a step) is listed by hand in `PROGRESSION_STOPS` (`progression-stops.ts`), by step key, DofusDB quest ID and objective index, each with the reason; `overridesByStep` maps those keys to current step numbers and throws on a key that no longer exists.

`stepSegments` (`progression-draft.ts`) cuts the step text by sentences: the sentence that says where to stop becomes a «Detente aquí» segment with its quest and objective (several stops in one sentence go in `more`), and the rest stays plain text, so the segments still join into the whole text.

## Necesitarás, bosses and NPCs

`stepNeeds` (`progression-needs.ts`) builds each step's «Necesitarás» from the objectives of the part of each quest the step does: items delivered are added up, items shown count once at the largest quantity, souls carried become their «Alma capturada: …» item, and where the quest ends DofusDB's `need.items` summary adds what is crafted for it. Only what is gathered for the quest goes in (`isGathered`): quest items (super type 14, plus type 80, the quest items DofusDB files among consumables) are left out because the quest gives and spends them, and so are role bonuses such as blessings (super type 19) and followers (super type 20), which the quest grants or places rather than the player collecting them. Companions stay, since Torre lists them as equipment. A generic row brings none because each of its quests asks for something else. Each item appears once per step with the quests that ask for it, in the category its DofusDB type and super type give (`needCategory`). A quest with more than 20 souls (the Ocre's «La eterna cosecha») gets one text row, since the souls checklist is its full list.

`linkProgression` (`progression-links.ts`) matches what the text names against the database by exact name: bosses by the dungeon the text names or a name in parentheses, and the NPC the step talks to («con Ganymed»), which becomes the step's figure. Only a name that matches a single record is linked; the rest stays text and is reported. None of this changes the step text.

## Checks before writing

Before anything is written the script runs two checks and, if either finds a problem, prints them all and exits 1 without writing:

- `progressionProblems` (`progression-checks.ts`): a step with no quest row (the page would say it has no DofusDB quests), prerequisites, a stop in the text that matches no objective, a «Cierra el N» that closes nothing step N left half done, and a stopped quest that no later step finishes;
- `referenceProblems`: a reference to another step, «X» (paso N), «X» (N) or «Cierra el N («X»)», where step N does not exist or does not carry quest X (as a row, a take-only row or a generic row's alternative).

## Writing

`toProgressionDraft` builds a `NewChecklistDraft` (a checklist draft without `legacy`, since there is no old progress to migrate) with the catalog entry from `progressionEntry`: slug `checklist-progresion`, order 6 after the five checklists of the old hub, and no Squarespace link. The draft goes through the same `loadChecklists` as the ported checklists, so it resolves the same references, creates missing items from DofusDB through `gameItems`, and follows the same rerun rule: a field is rewritten only while it still equals the `importSnapshot`, so what Torre changed stays and is reported. On its first import the checklist is created as a draft «En preparación»; Torre publishes it. There is no art to bring for it.

With `--apply`, `fillCard` then gives the index card, only while it has neither a scene nor a crown, the existing scene `checklist-zones-torres-de-la-hermandad.jpg` from Media and a crown of the first six Dofus guides of its road; after that the card is Torre's. Finally, the script exits 1 if the stored checklist still has prerequisites (Torre added them in the panel), since the route carries none.

The script prints what it anchored (quest rows by kind, stops, achievements, bosses, NPCs and steps with a Dofus), dungeons out of series order, quests that stay text only, names it could not match, the Necesitarás rows and the totals created, updated and unchanged.

## Tests

The pure modules are tested without Payload:

- `tests/unit/import-checklist-progression.test.ts`: the parse (name, description, steps in order with level and zone, verbatim text, sections with their intro, Dofus, the failure on a heading without steps, left-out paragraphs) and the numbering file.
- `tests/unit/import-checklist-progression-anchors.test.ts`: anchoring and stops.
- `tests/unit/import-checklist-progression-needs.test.ts`: Necesitarás, including that followers, blessings and type-80 quest items are left out while a companion stays.
- `tests/unit/import-checklist-progression-links.test.ts`: bosses, NPCs and names.
- `tests/unit/import-checklist-progression-checks.test.ts`: the checks before writing.
- `tests/unit/import-checklist-progression-numbering.test.ts`: `parseNumbering` and `overridesByStep`.
