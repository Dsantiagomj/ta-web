---
type: concept
title: Step needs from quest guides
description: How a checklist step's «Necesitarás» rows are built from the published guides of its quests plus Torre's stored exceptions, which items count and in which category, the panel tab and endpoint that show guide needs per step, and the migration that keeps older checklists on hand-written rows.
tags: [checklists, needs, quest-guides, payload, panel]
verified:
  - by: openwiki/0.4.3
    at: 2026-12-28T09:00:29.921Z
sources:
  - id: openwiki-source-e3185aad4c596915d9c5058e
    resource: repo://scripts/import/checklists/progression-needs.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-1bf3dc9e1a17428d234830e2
    resource: repo://src/components/checklist-admin/StepGuideNeeds.tsx
  - id: openwiki-source-9590a4560b64dabe63780a03
    resource: repo://src/endpoints/step-guide-needs.ts
  - id: openwiki-source-75ecab8044e35a69c9218ba9
    resource: repo://src/lib/checklists/guide-needs.ts
  - id: openwiki-source-33ccd9efd56dd9e73f2658c0
    resource: repo://src/lib/checklists/need-category.ts
  - id: openwiki-source-64cb67184a332f58fce45aeb
    resource: repo://src/lib/checklists/queries.ts
  - id: openwiki-source-c2f3b095981496198fe4d21b
    resource: repo://src/lib/checklists/read-guide-needs.ts
  - id: openwiki-source-b1e76dc25fc3336d90771c64
    resource: repo://src/lib/checklists/step-guide-needs.ts
  - id: openwiki-source-08cbe0247863351418b06e35
    resource: repo://src/lib/checklists/strings.ts
  - id: openwiki-source-48464aecb777ee13d40d9c29
    resource: repo://src/migrations/20261227_232952_needs_from_guides.ts
generated: { by: "claude-code", at: "2026-12-28T09:00:29.921Z" }
---

# Step needs from quest guides

A quest guide is the only place that says which items a quest asks for and how many (see [Guide authoring](../cms/guide-authoring.md)). A steps checklist with `needsFromGuides` on does not repeat that list: each step stores only Torre's exceptions, and the page joins the two into the same need rows as before, so everything that reads steps (the page, the Objetos totals, progress, the posters) keeps working unchanged. The merge is pure code in `src/lib/checklists/guide-needs.ts`, with no Payload calls.

## The switch

`needsFromGuides` is a hidden checkbox on the checklist (`src/collections/Checklists.ts`). A new checklist starts with it on (`defaultValue: () => true`; a function, so a row written by the previous code during a deploy stays empty, which means off). The migration `20261227_232952_needs_from_guides` adds the column and sets it to `false` on every existing checklist and version: those still store the whole list in their steps and keep it until each one is reduced to its exceptions. The same migration drops the default of `quantity` on step need rows and adds `hidden`.

With the switch off, `readChecklist` skips the guides and the stored rows are the whole list. With it on, it reads the guides' needs for the checklist's quests (`readGuideNeeds`) and passes the steps through `stepsWithGuideNeeds` before compacting the data (see [Checklist page](checklist-page.md)).

## Reading the guides

`readGuideNeeds` (`src/lib/checklists/read-guide-needs.ts`) reads, as a visitor, the published quest guides of the given quests with their `summary.needs`, and the stages of the same quests. It counts each guide the way the guide's own «Necesitarás en total» does, through `guideItemNeeds` from `src/lib/achievements/page.ts`, with the items its notes name (`readNoteItems`) and the items the quest only asks you to bring (`broughtItems`). An item the quest only shows (`shownItems`: a soul stone, a flute) is `held`: it must be in the bag but is not spent. The result maps each quest's Payload id to its `QuestNeed` list: item id, the item (name, image, type, supertype, correction), quantity and `held`.

Only items gathered for a quest count (`isGathered` in `src/lib/checklists/need-category.ts`): quest items (supertype 14, and type 80 among consumables), role bonuses (19) and followers (20) are left out. `needCategory` places an item in a «Necesitarás» group by its game type and supertype: souls, creatures, equipment (which includes Dofus, trophies and mounts), cosmetics, consumables, else resources. The progression import uses the same two functions (`scripts/import/checklists/progression-needs.ts`, see [Progression checklist import](../data/progression-checklist-import.md)). The item's `typeId` and `superTypeId` come from the stored item catalog (see [Game data refresh](../data/dofusdb-refresh.md)).

## Where each item goes

`stepsWithGuideNeeds` places what each quest asks for:

- A step's quests are the rows it does, not the ones it only takes (`kind: 'take'`). A row that stands for several quests («Misión de clase», with alternatives) brings nothing, since each quest asks for something else. A quest repeated in a step counts once, as required if any row requires it.
- A quest's items go in the first step that does it. If that step does it as optional and a later one requires it, they show in both and count in the second; an optional request sharing a row with a required one shows its full quantity but counts only the required part (`countedQuantity`).
- A dungeon key (game type 84) goes in the last step that does the quest, where the boss falls, and is one key even when several quests of the step ask for it.
- Several quests asking for the same item in a step add up, unless every request is held or a key: then the largest one counts. A row whose requests are all held is `reusable`.

## Torre's exceptions

The rows stored in a step (`needs`, with an optional quantity and a «No mostrar» `hidden` checkbox) are exceptions to that list:

- A stored row for an item claims what its quests (or, without quests, the step's quests) ask for of that item in any step: the item shows where the row is stored and not in the quest's step. Without a quantity it takes the guides' total.
- A stored row of an item the guides already put in the same step, without other options or a sub-group, is merged into that row: quantities add (or take the larger when both are held once), and the note and quests join.
- `hidden` removes that request from every step.
- A stored row no guide asks for is added as is.
- Moving an item to another step keeps it reusable when the guides said it is only held.

## In the panel

The step's «Necesitarás» tab starts with «Lo que piden las guías» (`StepGuideNeeds` in `src/components/checklist-admin/StepGuideNeeds.tsx`, a `ui` field that saves nothing). It takes the step's done quests from the form (`doneQuestIds`) and fetches `GET /api/checklists/guide-needs?quests=1,2` whenever they change, listing each quest with «2 × Name» items, «(se conserva)» for held ones, «Sin guía publicada» or «No pide objetos», and a «Reintentar» button when the request fails. Its intro says whether this checklist builds the list on its own («Sale solo en la página…») or still needs one row per item.

The endpoint (`src/endpoints/step-guide-needs.ts`, mounted on the checklists collection) answers 401 without a panel user, 400 unless `quests` is a comma list of up to 100 positive ids within Postgres's integer range, and 500 with a logged error when the read fails, always with `Cache-Control: no-store`. `readStepGuideNeeds` (`src/lib/checklists/step-guide-needs.ts`) reuses `readGuideNeeds` and returns the quests that exist, in the asked order, with Torre's corrected names.

## Cache

The page reads guides inside the checklist's cached read, so a guide change has to expire it: a shared change of a quest guide expires `data:checklists` (see [Cache revalidation on publish](../architecture/cache-revalidation.md)).

## Tests

`tests/unit/checklist-guide-needs.test.ts` covers placement (first doing step, not the taking one; keys in the last step and one per step; optional then required quests; repeated quests; rows for several quests) and the exceptions (moving an item with the guide's quantity, changing the quantity, hiding, adding, «O también» options, merging into a guide row, held items and keys staying one, rows outside the totals, and a list with nothing from the guides staying as stored).
