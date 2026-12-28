---
type: feature
title: Item picker
description: How «Buscar un objeto» under an item field lets Torre find any game item of the stored catalog by its Spanish name and point the field at it, bringing its icon into Media on the pick, through two panel-only endpoints.
tags: [payload, admin, items, endpoints, panel, game-data]
sources:
  - id: openwiki-source-931b952fdbc6f599d8c88e75
    resource: repo://src/collections/AchievementPages.ts
  - id: openwiki-source-c74463529d89880b13383ea1
    resource: repo://src/collections/Checklists.ts
  - id: openwiki-source-708be0163b21a8d064e79c3c
    resource: repo://src/collections/DofusGuides.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-586fc9acd234a47324019d8e
    resource: repo://src/components/admin/item-picker/ItemPickButton.tsx
  - id: openwiki-source-cc65341292620c097762167f
    resource: repo://src/components/admin/item-picker/ItemPicker.tsx
  - id: openwiki-source-3166ebf8d327df1fe362bce8
    resource: repo://src/components/admin/picker/PickerDialog.tsx
  - id: openwiki-source-724da1d0c207a5544f8bb5d1
    resource: repo://src/endpoints/game-items.ts
  - id: openwiki-source-0fab52c266af4d550e1f149b
    resource: repo://src/lib/admin/item-picker.ts
  - id: openwiki-source-9f2945b34f3ea18750b440ea
    resource: repo://src/lib/dofusdude/images.ts
  - id: openwiki-source-7b0ff57b2e05aab5c7b1f808
    resource: repo://src/lib/game-data/game-items.ts
  - id: openwiki-source-0db6d6758edd7343dcb28946
    resource: repo://src/lib/game-data/item-picker.ts
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-0e959ffb83b41d7aae982abe
    resource: repo://tests/e2e/panel-objetos.spec.ts
  - id: openwiki-source-a05ef2a55d368fdb59f7a36e
    resource: repo://tests/integration/item-picker.test.ts
  - id: openwiki-source-d830aa3f9e259fa24d550cd1
    resource: repo://tests/unit/game-items-endpoint.test.ts
generated: { by: "claude-code", at: "2026-12-28T09:00:29.921Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-28T09:00:29.921Z
---

# Item picker

The game data refresh stores the whole item catalog of the game files (see [Collections](collections.md) and [Game data refresh](../data/dofusdb-refresh.md)), but imports icons only for the items some page shows. Under every item field, «Buscar un objeto» searches that stored catalog by name and, when Torre picks a result, brings its icon into Media if it had none and points the field at it. It used to search DofusDB's API and create the item; since the switch to dofusdude every item is already in the database, so nothing is created and nothing is asked of DofusDB.

## Where it shows

`itemPickerComponents` (`src/lib/admin/item-picker.ts`) is the field-level declaration: `admin.components.afterInput` with `ItemPickButton`. A collection adds it to an item relationship field with `admin: { components: itemPickerComponents }`, then runs `pnpm generate:importmap`. Today it sits on:

- quest guide summary items (needs and rewards) in `src/collections/QuestGuides.ts`;
- Dofus guide items in `src/collections/DofusGuides.ts`;
- achievement page rewards in `src/collections/AchievementPages.ts`;
- checklist need items (`needItemFields`) in `src/collections/Checklists.ts`.

`ItemPickButton` (`src/components/admin/item-picker/ItemPickButton.tsx`) hides itself when the field is read-only or disabled. It opens `ItemPicker`, and on a pick it only calls `setValue(item.id)` on the field: the document is not saved, Torre saves it as always.

## The dialog

`ItemPicker.tsx` is a dialog with a search box (`role="combobox"`) and a results list (`role="listbox"`):

- it waits 300 ms after the last keystroke (`SEARCH_DELAY_MS`), does not ask under three letters (`MIN_ITEM_SEARCH_LETTERS`) and aborts a search the next one replaces;
- arrow keys move through the results and Enter picks the highlighted one (Enter is stopped so it does not submit the document form);
- each row shows the icon, the name and «Nivel N · Tipo» (`itemDetail`), where the type is the item's stored `typeName` («Piel», «Sombrero»), which tells apart items with the same name;
- when there are more matches than fit it asks Torre to narrow the search (`more`: «Hay más objetos con ese nombre: escribe más para afinar.»);
- a failed search or a failed pick shows a message and keeps the dialog open; closing it, or Esc, aborts a pick that has not finished, so an icon that never arrives cannot leave the dialog open;
- it closes with a 180 ms animation, instant under reduced motion.

The strings live in `src/lib/admin/item-picker-strings.ts`, the URLs in `itemSearchUrl` and `itemPickUrl`, both under Payload's API route.

## Searching the catalog

`searchItemsForPicker` (`src/lib/game-data/item-picker.ts`) matches the Spanish name without caring about case or accents, in one SQL query over `items_locales`:

1. The query is reduced to its letters, digits and spaces (`needKey`), so nothing in a `LIKE` needs escaping. With fewer than three letters it answers an empty list without querying.
2. Each stored name is folded the same way (`nameKey` in `src/lib/game-data/name-key.ts`, the expression the `items_locales_name_key_idx` index covers), and a row must contain every word of the query, in any order.
3. Rows are ordered by closeness (the exact name, then names that start with the query, then names with a word that starts with it, then the rest), then alphabetically by the folded name, and cut to 20 (`ITEM_SEARCH_LIMIT`). One extra row is read to know whether there are more.
4. The matching items are read with Payload and returned with their Payload `id`, name, level, `typeName` and `iconUrl`: the Media icon when the item has one, otherwise dofusdude's 128px PNG (`itemIconUrl`, `https://api.dofusdu.de/dofus3/v1/img/item/<iconId>-128.png`). Only the panel ever loads that remote PNG; the CSP allows `https://api.dofusdu.de` in `img-src` for it (see [Security headers and CSP](../operations/security-headers-and-csp.md)).

## Picking an item

`pickItem` reads the item by Payload id and calls `gameItems(...).ensureItem(dofusId)` (`src/lib/game-data/game-items.ts`), the same helper the progression checklist import uses to resolve items (`scripts/import/import-checklist-progression.ts`):

- an item that already has an icon is returned as is;
- an item without one gets its icon downloaded from dofusdude's API (`itemIcons`, one item at a time; the API has no monster or achievement icons), imported into Media keyed by `gameAsset` through `gameImageImporter`, and set on the item with `overrideAccess: true`;
- two picks of the same item at once (a double click) share one promise, so the file is stored once;
- an id that no longer exists returns `null`.

## The endpoints

Both are registered in `src/payload.config.ts` and defined in `src/endpoints/game-items.ts`. They answer with `Cache-Control: no-store`.

| Endpoint | Input | Answers |
|---|---|---|
| `GET /api/game-items/search?q=` | a query of at most 80 characters | 200 `{ items, more }`; 400 for a missing or overlong query; 500 when the search fails |
| `POST /api/game-items/pick` | `{ id }`, a positive integer within Postgres's integer range | 200 `{ id, name }`; 400 for anything else; 404 when the item no longer exists; 500 when the pick fails |

Without a panel account both answer 401 before touching the database. Errors are logged on the server with `payload.logger.error` and the client only gets a Spanish message, never the internal error.

## Tests

- `tests/unit/game-items-endpoint.test.ts`: the response builders: panel session only, invalid queries and bodies, no-store, 404, and 500 without leaking the error.
- `tests/integration/item-picker.test.ts`: against Postgres: case- and accent-blind ranking, every word in any order, level, type and icon (dofusdude's until the item has one in Media), the «more» flag and no search under three letters, the icon added once and then served from Media, two simultaneous picks leaving one file, a missing item, and the endpoints answering only a panel account.
- `tests/e2e/panel-objetos.spec.ts`: in the real panel: search by name, pick with the keyboard and the field pointing at the item; a failed pick; a failed search and Esc; the «narrow your search» note and closing during a pick.
