---
type: workflow
title: Quest guide rewards
description: How a quest guide stores its rewards as fields Torre edits (XP, minimum XP, kamas, items, level tiers and other rewards) beside the old Squarespace text, and how the guide header picks between them and DofusDB.
tags: [quest-guides, rewards, dofusdb]
sources:
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-018693ba041711bee3e7aaeb
    resource: repo://src/lib/dofusdb/quest-rewards.ts
  - id: openwiki-source-09ec39f59a9916ea0a2bf2d6
    resource: repo://src/lib/guides/page.ts
  - id: openwiki-source-3da4b4a0b727301694dfca60
    resource: repo://tests/unit/dofusdb-quest-rewards.test.ts
  - id: openwiki-source-d0bb03e37a11a0837dbc448a
    resource: repo://tests/unit/guide-page-data.test.ts
generated: { by: "claude-code", at: "2026-12-27T09:00:26.865Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-27T09:00:26.865Z
---

# Quest guide rewards

A quest guide used to keep its rewards only as the text Torre wrote on Squarespace («2 625 000 XP.», «43 980 kamas.», «10 x Perla de las profundidades.»), while the header drew DofusDB's figures. The structured fields let Torre's figures win on the page and keep the old text as a fallback.

## The fields

The collapsible «Recompensas» inside a guide's summary (`src/collections/QuestGuides.ts`) holds:

| Field | Type | Meaning |
|---|---|---|
| `rewardExperience`, `rewardExperienceMin`, `rewardKamas` | numbers, at least 0 | XP, the start of the XP range and kamas. A `0` removes that figure from the page |
| `rewardItems` | array of `{ item, quantity }` | Reward items, in Torre's order |
| `rewardLevels` («Por nivel») | array of tiers `{ levelMin, levelMax, experience, kamas, items }` | Only for quests whose reward changes with the character's level (event quests). The XP and kamas are those of the tier's highest level |
| `rewardNotes` («Otras recompensas») | localized textarea | What is not XP, kamas or a game item («Emote: Facepalm»), one per line; never filled automatically |
| `rewards` («Recompensas en texto») | localized textarea | The Squarespace text as it was |

Every figure and list has a `SummaryNote` under it comparing it with DofusDB, and the «Rellenar desde DofusDB» button or the first save fills the empty ones (see [Writing a quest guide](../cms/guide-authoring.md)). DofusDB's own figures, including `rewards.byLevel` per quest, come from `questRewards` (see [DofusDB game data refresh](dofusdb-refresh.md#rewards-by-level)).

## What the header shows

`questHeaderProps` (`src/lib/guides/page.ts`) decides the «Recompensas» of the guide header (see [Public quest guide page](../frontend/guide-page.md)):

1. **Level tiers first.** `rewardLevels(guide)` takes Torre's tiers when he wrote any, otherwise DofusDB's `byLevel` with their items reversed into Torre's order. With two or more tiers, the header shows one block per tier, plus «Otras recompensas», and nothing else.
2. **Otherwise the figures.** Torre's XP wins and goes with his own minimum, never DofusDB's, because two figures from different sources would not form a range. Without his XP, DofusDB's XP and minimum. Kamas are his or DofusDB's. Items are his rows, or DofusDB's reversed. Only positive figures show.
3. **The text last.** When neither Torre nor DofusDB gives any figure, item or note, the header shows the lines of «Recompensas en texto».

**A note that names an item becomes that item.** `foldRewardNotes` reads each line of «Otras recompensas» (and of «Recompensas en texto» when that is what shows) the way «Necesitarás» reads its notes: the quantity apart, the bracketed detail after the name, and the name matched to the item catalog by `needKey` (case, accents and punctuation folded) through the `noteItems` that `readNoteItems` found for the guide's note names (`rewardNoteNames`). A matching line is shown as that item, with its icon, after the item rows already there, and leaves the notes; an item Torre hid stays a note. When the item already is a reward row, no second row is added: the note's quantity, if it says one, wins over the row's, and its bracket goes after the name. When a second note names the same item with another quantity or bracket, it stays a note so nothing it says is lost. With level tiers the folded items show beside the tiers.

**Links.** `linkRewardItems` gives every reward item (rows, folded notes and each tier's items) whose name is the whole title of a published page a link to that page, never to the guide itself, and `rewardNoteLinks` does the same for a note that is a whole published title (`noteLinks`). Titles come from the site's title index (see [Title links](../frontend/title-links.md)). The weekly refresh imports the icons of items named only in these notes (see [DofusDB refresh](dofusdb-refresh.md)).

## How the fields were filled

The fields arrived after about 1,250 guides existed. A set of one-off scripts filled them from Torre's text and DofusDB, switched figures within 10 % of DofusDB's, fixed item-name typos in the text and rebuilt «Necesitarás» lists the old autofill had summed wrong. Those scripts ran their course and were removed with the Squarespace importer; new values now come from Torre and from the «Rellenar desde DofusDB» button or the first save.

## Tests

- `tests/unit/guide-page-data.test.ts`: the header's rewards: the precedence between tiers, Torre's figures, DofusDB and the text, a single tier of Torre's, hidden items, a reward note shown as its item with icon and quantity, and a note that is a published title carrying its link.
- `tests/unit/dofusdb-quest-rewards.test.ts`: DofusDB's own reward figures per quest, including tiers by level.
