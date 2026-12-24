---
type: feature
title: DofusDB item picker in the panel
description: How «Buscar en DofusDB» under an item field lets Torre find any game item by its Spanish name and bring it into the items collection with its icon, through two panel-only endpoints that reuse the import's item writer.
tags: [payload, admin, dofusdb, items, endpoints, panel]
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
  - id: openwiki-source-ce14c5f7946e76d247ac7a7a
    resource: repo://src/endpoints/dofusdb-items.ts
  - id: openwiki-source-0fab52c266af4d550e1f149b
    resource: repo://src/lib/admin/item-picker.ts
  - id: openwiki-source-35adf9ddd0461732aa114ae7
    resource: repo://src/lib/dofusdb/game-images.ts
  - id: openwiki-source-e4f4bdf04b81ed5ccb4bcf63
    resource: repo://src/lib/dofusdb/game-items.ts
  - id: openwiki-source-565145ae141e58b88a55fe5d
    resource: repo://src/lib/dofusdb/item-match.ts
  - id: openwiki-source-3de48d804dd21bf270e42b78
    resource: repo://src/lib/dofusdb/item-picker.ts
  - id: openwiki-source-a7f8ae4b1ea41d8723aba501
    resource: repo://src/lib/dofusdb/item-search.ts
  - id: openwiki-source-dca604e662a0d79c401fba6f
    resource: repo://src/lib/site/csp.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-0e959ffb83b41d7aae982abe
    resource: repo://tests/e2e/panel-objetos.spec.ts
  - id: openwiki-source-b64cf2544ffb3c2400000395
    resource: repo://tests/integration/dofusdb-items-picker.test.ts
  - id: openwiki-source-76d76c0ef907d68d5a7aaac2
    resource: repo://tests/unit/dofusdb-items-endpoint.test.ts
generated: { by: "claude-code", at: "2026-12-08T11:00:21.553Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-24T11:00:20.272Z
---

# DofusDB item picker in the panel

The `items` collection used to hold only what the DofusDB refresh brings: the items that quests ask for or reward. A quest guide, a Dofus guide, an achievement page or a checklist could therefore only link an item some quest already used. The item picker closes that gap: under every item field, «Buscar en DofusDB» searches the whole DofusDB catalog by name and, when Torre picks a result, stores that item (with its icon in Media) and points the field at it.

## Where it shows

`itemPickerComponents` (`src/lib/admin/item-picker.ts`) is the field-level declaration: `admin.components.afterInput` with `ItemPickButton`. A collection adds it to an item relationship field with `admin: { components: itemPickerComponents }`, then runs `pnpm generate:importmap`. Today it sits on:

- quest guide summary items (needs and rewards) in `src/collections/QuestGuides.ts`;
- Dofus guide items in `src/collections/DofusGuides.ts`;
- achievement page rewards in `src/collections/AchievementPages.ts`;
- checklist need items (`needItemFields`) in `src/collections/Checklists.ts`.

`ItemPickButton` (`src/components/admin/item-picker/ItemPickButton.tsx`) hides itself when the field is read-only or disabled. It opens `ItemPicker`, and on a pick it only calls `setValue(item.id)` on the field: the document is not saved, Torre saves it as always.

## The dialog

`ItemPicker.tsx` is a dialog with a search box (`role="combobox"`) and a results list (`role="listbox"`):

- it waits 300 ms after the last keystroke (`SEARCH_DELAY_MS`) and aborts a search the next one replaces;
- arrow keys move through the results and Enter picks the highlighted one (Enter is stopped so it does not submit the document form);
- each row shows the icon, the name and «Nivel N · Tipo» (`itemDetail`), only what DofusDB says;
- when DofusDB answered with a full page it asks Torre to narrow the search (`more`);
- a failed search or a failed save shows a message and keeps the dialog open; closing it, or Esc, aborts a save that has not finished;
- it closes with a 180 ms animation, instant under reduced motion.

The strings live in `src/lib/admin/item-picker-strings.ts`, the URLs in `itemSearchUrl` and `itemImportUrl`, both under Payload's API route.

## Searching DofusDB

`searchDofusDbItemsPage` (`src/lib/dofusdb/item-search.ts`) matches the Spanish name without caring about case or accents:

1. The query is folded (`fold`) into words. With fewer than three letters (`MIN_ITEM_SEARCH_LETTERS`) it does not ask DofusDB at all, because DofusDB then answers with arbitrary rows; the answer is an empty list, not an error.
2. DofusDB returns a single unordered page of 50 rows, so two requests run in parallel: one for the exact name (`itemNamePattern`) and one for names that contain every word in any order (`itemContainsPattern`, one lookahead per word).
3. Results are deduplicated by DofusDB id and filtered again locally so every folded word is in the folded name.
4. They are sorted by closeness (exact name, then names that start with the query, then names with a word that starts with it, then the rest) and alphabetically in Spanish, and cut to 20 (`ITEM_SEARCH_LIMIT`).
5. `more` is true when the «contains» page came back full, since some match may be missing.

`searchItemsForPicker` (`src/lib/dofusdb/item-picker.ts`) adds what the database already knows: for each result, the Payload `id` when the item is already stored (or `null`), and `iconUrl`, the Media icon when the stored item has one, otherwise DofusDB's PNG (`gameImageUrl`). Only the panel ever loads that remote PNG; the CSP allows `https://api.dofusdb.fr` in `img-src` for it (see [Security headers and CSP](../operations/security-headers-and-csp.md)).

## Bringing an item in

`importPickedItem` delegates to `gameItems(...).ensureItem(dofusId)` in `src/lib/dofusdb/game-items.ts`, the same writer the Dofus guide import uses, so an item is never stored twice:

- an item already stored is reused, and only gets its icon if it had none (the refresh imports icons only for what quests show);
- a new item is fetched by id from DofusDB, its icon imported into Media keyed by `gameAsset`, and created with `overrideAccess: true`;
- two picks of the same item at once (a double click) share one promise, and if the unique `dofusId` still collides, the writer reads the row the other request created instead of failing;
- an item DofusDB does not know creates nothing and returns `null`.

## The endpoints

Both are registered in `src/payload.config.ts` and defined in `src/endpoints/dofusdb-items.ts`. They answer with `Cache-Control: no-store`, because the result is what DofusDB says now.

| Endpoint | Input | Answers |
|---|---|---|
| `GET /api/dofusdb-items/search?q=` | a query of at most 80 characters | 200 `{ items, more }`; 400 for a missing or overlong query; 502 when DofusDB fails |
| `POST /api/dofusdb-items/import` | `{ dofusId }`, a positive integer up to 99,999,999 | 200 `{ id, dofusId, name }`; 400 for anything else; 404 when DofusDB does not know it; 502 when DofusDB or the save fails |

Without a panel account both answer 401 before touching DofusDB. Errors are logged on the server with `payload.logger.error` and the client only gets a Spanish message, never the internal error.

## Tests

- `tests/unit/dofusdb-items-endpoint.test.ts`: the response builders: panel session only, invalid queries and bodies, no-store, an empty answer for a short query, 404 and 502 without leaking the error.
- `tests/integration/dofusdb-items-picker.test.ts`: against Postgres with a fake DofusDB: storing an item with its icon, an item without icon, reuse without another file or request, an icon added to a stored item, an unknown item, two simultaneous picks leaving one item, the search reporting stored items and icons, no request under three letters, and a visitor without a session neither searching nor importing.
- `tests/e2e/panel-objetos.spec.ts`: in the real panel: search by name, pick with the keyboard and the field pointing at the stored item; a failed save; DofusDB down and Esc; the «narrow your search» note and closing during a save.
