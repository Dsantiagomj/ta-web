---
type: architecture
title: Database and migrations
description: How the app picks its Postgres connection (pooled, direct or the embedded dev database), when Payload pushes the schema versus applying committed migrations, and how to change the schema safely.
tags: [database, postgres, neon, migrations, payload]
sources:
  - id: openwiki-source-d60a6f0f1e9b6eab797ff859
    resource: repo://.railway/railway.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-9e9b5d590910f91687420cd8
    resource: repo://scripts/create-migration.ts
  - id: openwiki-source-71c840280649a7620f8e010f
    resource: repo://scripts/db-dev.ts
  - id: openwiki-source-79d3d2760afd733db53a957b
    resource: repo://scripts/dev-database-process.ts
  - id: openwiki-source-95f46342bb37caacc4ce1dbc
    resource: repo://scripts/lhci.ts
  - id: openwiki-source-daca0c6ab730b2b5e2b2ff66
    resource: repo://scripts/migration-snapshots.ts
  - id: openwiki-source-3fe9a34acf3018511853df91
    resource: repo://scripts/reset-dev-database.ts
  - id: openwiki-source-b8d2cb44b5c8224f8b87d0ce
    resource: repo://scripts/seed-e2e.ts
  - id: openwiki-source-329138b63b2cdac2f89c95ad
    resource: repo://scripts/wait-for-db.ts
  - id: openwiki-source-7a2723ea85824e431ff5eb54
    resource: repo://src/collections/QuestGuides.ts
  - id: openwiki-source-2ad419cae2f45e97a3ca23d7
    resource: repo://src/lib/db/database-url.ts
  - id: openwiki-source-ad9e301a598e436556d400c8
    resource: repo://src/lib/db/dev-database.ts
  - id: openwiki-source-7c66f643dce69fb67291a883
    resource: repo://src/lib/db/script-guard.ts
  - id: openwiki-source-a41c2d29d2458115330bad58
    resource: repo://src/lib/db/wait-for-database.ts
  - id: openwiki-source-423668cfd0c110809baf0410
    resource: repo://src/lib/legal-texts/news-seen.ts
  - id: openwiki-source-9f9ab7fadda78af95d1b90c7
    resource: repo://src/lib/legal-texts/publish.ts
  - id: openwiki-source-457fabaadd14c1a96558af3a
    resource: repo://src/lib/members/devices.ts
  - id: openwiki-source-0d30456024aefaadb609beee
    resource: repo://src/lib/members/schema.ts
  - id: openwiki-source-01f990e0303471b855257171
    resource: repo://src/lib/site/data-cache.ts
  - id: openwiki-source-4b2f49d061cc7bd95a39ce1a
    resource: repo://src/migrations/20261103_030359_initial.ts
  - id: openwiki-source-a4ca0c9844f6e5f5c7edac75
    resource: repo://src/migrations/20261104_070541_quests.ts
  - id: openwiki-source-4b8e99ccf872ed7c776196a6
    resource: repo://src/migrations/20261104_124207_quest_guides.ts
  - id: openwiki-source-41c7ddbf5fd75671b00c11c5
    resource: repo://src/migrations/20261104_174941_dofusdb_items_rewards.ts
  - id: openwiki-source-b34ee7a9d4905baeede4b1a2
    resource: repo://src/migrations/20261104_192809_dofusdb_item_supertype.ts
  - id: openwiki-source-85d78bb4cb34c9db9944e4d7
    resource: repo://src/migrations/20261104_195910_needs_list.ts
  - id: openwiki-source-611c09c74fb71abeaf12e825
    resource: repo://src/migrations/20261104_210644_guide_single_quest.ts
  - id: openwiki-source-922da9e2410f4ca8639900d8
    resource: repo://src/migrations/20261105_103713_media_image_sizes.ts
  - id: openwiki-source-5772478547a0acf93b6f488d
    resource: repo://src/migrations/20261106_010549_guide_v4_quest_npcs.ts
  - id: openwiki-source-6cded578ebe9709336be56d3
    resource: repo://src/migrations/20261107_020402_guide_v5_game_images_fight.ts
  - id: openwiki-source-ff63dd6e9c5f43e5fda587e9
    resource: repo://src/migrations/20261107_210926_achievements_game_data.ts
  - id: openwiki-source-fce23fceacb9677eb9f474e0
    resource: repo://src/migrations/20261107_214742_achievement_pages_groups.ts
  - id: openwiki-source-8cee9b8055521507acd77791
    resource: repo://src/migrations/20261110_000232_dofus_guides.ts
  - id: openwiki-source-d462e46422713a0edb8d11fa
    resource: repo://src/migrations/20261110_052805_dofus_guides_import.ts
  - id: openwiki-source-4bfd0e775c12eadebbe4636f
    resource: repo://src/migrations/20261110_131101_dofus_guides_index.ts
  - id: openwiki-source-5adca977fa05d4c902072c3e
    resource: repo://src/migrations/20261113_011531_quest_stages.ts
  - id: openwiki-source-0d658c90872d5b6e2aaf6873
    resource: repo://src/migrations/20261113_232009_quest_guide_dungeon_picks.ts
  - id: openwiki-source-283eae30e65b21a6738bd616
    resource: repo://src/migrations/20261114_011851_users_roles.ts
  - id: openwiki-source-1a044d504442c629d4ee4936
    resource: repo://src/migrations/20261114_022136_checklist_silvestre.ts
  - id: openwiki-source-49d81755861d8cb97ccca5d6
    resource: repo://src/migrations/20261114_122659_checklist_ocre.ts
  - id: openwiki-source-16333d0c8d30d6015b723b83
    resource: repo://src/migrations/20261114_163904_needs_group_select.ts
  - id: openwiki-source-e20f3144beaf2396b53ae227
    resource: repo://src/migrations/20261115_171343_quest_objective_show.ts
  - id: openwiki-source-e7198a0bc174c24caa0ef860
    resource: repo://src/migrations/20261115_182043_game_data_torre_corrections.ts
  - id: openwiki-source-5b463abd84facf2c65782464
    resource: repo://src/migrations/20261115_234449_quest_guide_reward_levels.ts
  - id: openwiki-source-dd0d14c4c0ee3b94d824ef07
    resource: repo://src/migrations/20261116_115937_navigation.ts
  - id: openwiki-source-81c9fdc1fa2e4b7baf4bd6a7
    resource: repo://src/migrations/20261116_122735_class_and_dungeon_pages.ts
  - id: openwiki-source-e4716f4b65204f3ec1e66aaa
    resource: repo://src/migrations/20261117_005146_zone_backgrounds.ts
  - id: openwiki-source-27d6d5405dfbe2a3398a4f2a
    resource: repo://src/migrations/20261118_173121_content_updated_at.ts
  - id: openwiki-source-adb55dc2d87c43c9ca92f903
    resource: repo://src/migrations/20261118_183424_table_block.ts
  - id: openwiki-source-a0dcc61ac4366891f6cca3ba
    resource: repo://src/migrations/20261118_201912_achievement_objectives.ts
  - id: openwiki-source-a331719c7f25e94cf8d965c3
    resource: repo://src/migrations/20261129_164340_checklist_step_sections.ts
  - id: openwiki-source-9ed2977a30be6c8d44f274e9
    resource: repo://src/migrations/20261202_222113_achievement_page_paths.ts
  - id: openwiki-source-13720cfcafd8ac08126784c1
    resource: repo://src/migrations/20261203_145814_checklist_segment_guide.ts
  - id: openwiki-source-6cfbbfb585d01c423cdcb8ed
    resource: repo://src/migrations/20261207_205104_media_alt_optional.ts
  - id: openwiki-source-63e66eb6851e06d87751a13b
    resource: repo://src/migrations/20261209_191407_home_notice.ts
  - id: openwiki-source-8021da0a8360553024f5e6b7
    resource: repo://src/migrations/20261210_133420_member_accounts.ts
  - id: openwiki-source-a1c0c9eb13ef184f3f8abf6e
    resource: repo://src/migrations/20261210_135455_member_rate_limit.ts
  - id: openwiki-source-c6f45d7f3d385c3f0700837f
    resource: repo://src/migrations/20261210_135641_member_profiles.ts
  - id: openwiki-source-479deee26ddf191724dc983c
    resource: repo://src/migrations/20261210_135843_member_entitlements.ts
  - id: openwiki-source-ab1eee5c660ea1e656d87060
    resource: repo://src/migrations/20261210_153249_member_progress_index.ts
  - id: openwiki-source-7a4723a12cddd2d684473459
    resource: repo://src/migrations/20261212_022256_member_character_avatar.ts
  - id: openwiki-source-3c82303399d60d506adf5f09
    resource: repo://src/migrations/20261212_182954_beta_testers.ts
  - id: openwiki-source-cacb35146945277bbc2ce758
    resource: repo://src/migrations/20261212_223031_comments.ts
  - id: openwiki-source-d5c9a635866fb8121dc9eb97
    resource: repo://src/migrations/20261212_223931_comment_moderators.ts
  - id: openwiki-source-22de5ccf41157f5c5fd42248
    resource: repo://src/migrations/20261214_141459_member_devices.ts
  - id: openwiki-source-90624dd855efb167950f7ae4
    resource: repo://src/migrations/20261214_142657_member_block.ts
  - id: openwiki-source-830f6be7111932986acd6335
    resource: repo://src/migrations/20261214_210529_ads.ts
  - id: openwiki-source-683dc1d06b90d6116a74a015
    resource: repo://src/migrations/20261217_165424_member_closed_session.ts
  - id: openwiki-source-7a629d415885d6e238c5d04c
    resource: repo://src/migrations/20261217_191152_member_step_note.ts
  - id: openwiki-source-dd869b3982197e9f4d0ca935
    resource: repo://src/migrations/20261217_213840_saved_guides.ts
  - id: openwiki-source-90f33ecc39224c243d6c4154
    resource: repo://src/migrations/20261217_221948_guide_alerts.ts
  - id: openwiki-source-3b3c06d61f547012bc73ba11
    resource: repo://src/migrations/20261219_180922_member_groups.ts
  - id: openwiki-source-01d02d7e79a54ff3fcedfb71
    resource: repo://src/migrations/20261220_175006_member_import_offer.ts
  - id: openwiki-source-c6d7d67443b8ba92adf47970
    resource: repo://src/migrations/20261220_184541_member_progress_import.ts
  - id: openwiki-source-a84e51252454f3015198eb77
    resource: repo://src/migrations/20261221_140755_necesitaras_grupo_recursos.ts
  - id: openwiki-source-499dae74d8cdf0e5b45f6787
    resource: repo://src/migrations/20261223_024321_member_note.ts
  - id: openwiki-source-5da831bade4501c6c8b3c955
    resource: repo://src/migrations/20261223_053947_member_planner_kind.ts
  - id: openwiki-source-a1fb7196aabd8adf324851ca
    resource: repo://src/migrations/20261223_120000_legal_texts.ts
  - id: openwiki-source-8de6e1af4ff73e2947472264
    resource: repo://src/migrations/20261223_121728_member_board.ts
  - id: openwiki-source-918fbba9d1a74f7076c9913e
    resource: repo://src/migrations/20261223_131211_member_level.ts
  - id: openwiki-source-70bf7101f9118497a16fbeca
    resource: repo://src/migrations/20261223_152221_member_board_left.ts
  - id: openwiki-source-b9406c4fa040370ecfe9426e
    resource: repo://src/migrations/20261223_211341_member_soul_trades.ts
  - id: openwiki-source-4e83036264a12bbe5b830804
    resource: repo://src/migrations/20261223_232320_member_trade_reviews.ts
  - id: openwiki-source-b6c11c2f734d854dfd099563
    resource: repo://src/migrations/20261224_001500_legal_texts_trades.ts
  - id: openwiki-source-072b0b114bd0eebafd80853f
    resource: repo://src/migrations/20261224_155607_member_game.ts
  - id: openwiki-source-025ecfce2772417069c15209
    resource: repo://src/migrations/20261224_181000_legal_texts_games.ts
  - id: openwiki-source-c53da01655d99cfdafd52910
    resource: repo://src/migrations/20261225_012045_indices_nombres_y_personajes.ts
  - id: openwiki-source-1d760aa113f18f27738e4ff7
    resource: repo://src/migrations/20261225_022234_nombres_claves_externas.ts
  - id: openwiki-source-0eeff596fad7eb32d72d486c
    resource: repo://src/migrations/20261226_165241_quitar_member_step_note.ts
  - id: openwiki-source-7f3fe92b23a30e3f7b237eae
    resource: repo://src/migrations/20261227_144941_checklist_step_title.ts
  - id: openwiki-source-41d6afd2784d387a59f58b18
    resource: repo://src/migrations/20261227_203638_items_type_name.ts
  - id: openwiki-source-48464aecb777ee13d40d9c29
    resource: repo://src/migrations/20261227_232952_needs_from_guides.ts
  - id: openwiki-source-ecb8524e9bce8b56d68742fe
    resource: repo://src/migrations/20261229_013004_almanax_days.ts
  - id: openwiki-source-a45ce1a76c4b71c5aa6ca86e
    resource: repo://src/migrations/20261229_120000_legal_texts_almanax.ts
  - id: openwiki-source-584df5e5929fc62719591165
    resource: repo://src/migrations/20261229_121139_home_texts.ts
  - id: openwiki-source-fa7ad6653b01b45d45302c47
    resource: repo://src/migrations/20261229_154939_guide_route_data.ts
  - id: openwiki-source-a5f82f74ef1897744f3fc56f
    resource: repo://src/migrations/20261229_163542_subarea_positions.ts
  - id: openwiki-source-cf23813fb89d0f36f0f9c748
    resource: repo://src/migrations/20261229_173000_legal_texts_almanax_row.ts
  - id: openwiki-source-d05a83b51c482303f1ba8818
    resource: repo://src/migrations/20261229_210000_legal_texts_shared_until.ts
  - id: openwiki-source-1d4bde51661e450c2ba693ad
    resource: repo://src/migrations/20261229_221733_index_checklists_lead.ts
  - id: openwiki-source-ea7c4ad526c9ee835c7a1899
    resource: repo://src/migrations/20261230_020000_legal_texts_dofus_way.ts
  - id: openwiki-source-59aa4033d810dcfe9dd06cc4
    resource: repo://src/migrations/20261230_144422_member_support.ts
  - id: openwiki-source-1b89b7bc08db995e53ce9be6
    resource: repo://src/migrations/20261230_150000_legal_texts_support.ts
  - id: openwiki-source-7d2360a0366e191c9549a638
    resource: repo://src/migrations/20261230_200000_legal_texts_support_minimum.ts
  - id: openwiki-source-0af45cd7066eea608842b459
    resource: repo://src/migrations/20270101_190000_legal_texts_news_seen.ts
  - id: openwiki-source-c306fbe28866186a2df852b4
    resource: repo://src/migrations/index.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-0d562f55cf233f6efe20812a
    resource: repo://tests/integration/fixtures/database-disconnect.ts
  - id: openwiki-source-450b6a23d7e25100eadc359f
    resource: repo://tests/integration/global-setup.ts
  - id: openwiki-source-8f0065e4504cfadc651f72a5
    resource: repo://tests/integration/guide-single-quest-migration.test.ts
  - id: openwiki-source-3a4de3f9f0b55505ef7f20ec
    resource: repo://tests/integration/migration-snapshot.test.ts
  - id: openwiki-source-a6cdaab0cfeb9dcfe8511d62
    resource: repo://tests/integration/migrations.test.ts
  - id: openwiki-source-5753af90697570a0ebcd954f
    resource: repo://tests/integration/needs-list-migration.test.ts
  - id: openwiki-source-b031ce15fe3cb852929a85bf
    resource: repo://tests/unit/database-url.test.ts
  - id: openwiki-source-da43a4e7d1afe009d8ad52b0
    resource: repo://tests/unit/migration-needs-group-select.test.ts
  - id: openwiki-source-4718105fd6758f00202e364c
    resource: repo://tests/unit/migration-snapshots.test.ts
  - id: openwiki-source-6d7290acd85912e8a5ebb6cc
    resource: repo://tests/unit/railway-config.test.ts
  - id: openwiki-source-3cc3bac17c893a0f803fb3a1
    resource: repo://tests/unit/wait-for-database.test.ts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Database and migrations

The app uses Postgres through Payload's Postgres adapter. Deployed environments use a Postgres 17 service (`Postgres`, image `postgres-ssl:17`) in the same Railway project as the web, declared in `.railway/railway.ts` and reached over the private network; until 2026-12-04 the database was on Neon. Dev's database sleeps with dev `web` (Railway's `sleepApplication`, added to the database resource's `deploy` because `database()` only takes the region as a deploy option): when dev `web` sleeps it closes its connections, and the next private-network connection wakes the database. Production's database declares no sleep setting (nor does production `web`), so Railway never sleeps it and `railway config plan` proposes no change. Local development and tests use an embedded Postgres 17 started by `pnpm db:dev`, with no Docker and no system install. Our own tables through Drizzle (member progress) are planned and do not exist yet.

## Connection resolution

`resolveDatabaseUrl` in `src/lib/db/database-url.ts` decides the connection string. It has two callers with different needs:

| Caller | URL used | Why |
|---|---|---|
| The running app | `DATABASE_URL` | The app's connection string, with a pooler in front when the database has one |
| `pnpm migrate` (sets `DATABASE_CONNECTION=direct`) | `DATABASE_URL_DIRECT` if set, else `DATABASE_URL` | Migrations need a long session and locks, which a pooler does not support |

Railway's Postgres has no pooler, so Railway declares no `DATABASE_URL_DIRECT` and migrations run on `DATABASE_URL` too, a reference to the `Postgres` service (`${{Postgres.DATABASE_URL}}`).

The running app ignores `DATABASE_URL_DIRECT` entirely; having only the direct URL is not enough to start in production.

When no URL is set:

- In production (`NODE_ENV=production`) it throws: `Falta DATABASE_URL: en producción no hay base de datos por defecto`. A deployed app never silently connects to a local database.
- During `next build` (`NEXT_PHASE=phase-production-build`) it returns the dev URL, because the build opens no connections.
- Everywhere else it returns the embedded dev database URL.

A blank or whitespace-only value counts as unset. `tests/unit/database-url.test.ts` covers each branch.

`isLocalDatabaseUrl` answers whether a URL points at this machine (`localhost`, `127.0.0.1` or `[::1]`): the embedded database or CI's service Postgres. `pnpm seed:e2e` refuses to run against any other database, so test guides are never seeded into a real one; a host that only starts with `localhost` or a string that is not a URL fails the check.

Scripts that write editorial data use a stricter guard, `databaseScriptRefusal` (`src/lib/db/script-guard.ts`), checked before Payload starts. The seed, zone background, stub redirect, media regeneration and checklist capture and progression scripts use it. In production (`APP_ENV`, `RAILWAY_ENVIRONMENT_NAME` or `NODE_ENV` set to `production`) the script needs `--production`; against a database on another host it needs `--remote`, because from outside the dev database and the production one cannot be told apart. An empty `DATABASE_URL`, the embedded database, needs no flag.

## The embedded development database

`src/lib/db/dev-database.ts` is the single source for the embedded database settings:

| Setting | Value |
|---|---|
| Host and port | `127.0.0.1:54329` (not 5432, to avoid a system Postgres) |
| User and password | `postgres` / `postgres` |
| App database | `ta_web` |
| E2E database | `ta_web_e2e`, dropped and migrated on every E2E run |
| Integration database | `ta_web_integration`, dropped and migrated on every integration run |
| Lighthouse CI database | `ta_web_lhci`, dropped and migrated on every `pnpm test:lhci` run |
| Data directory | `.postgres/data` (git-ignored) |

`scripts/db-dev.ts` runs `initdb` only when `.postgres/data/PG_VERSION` is missing, starts the server in the foreground, creates `ta_web` if absent, warns when `DATABASE_URL` is set (the app would use that one instead), and stops cleanly on `SIGINT`/`SIGTERM`. `--verbose` prints Postgres's log.

`scripts/reset-dev-database.ts` exports `resetDevDatabase(name)`, which runs `DROP DATABASE IF EXISTS … WITH (FORCE)` and `CREATE DATABASE` for one named database inside that cluster. The E2E, integration and Lighthouse CI setups use it; it never touches `ta_web`.

The module also builds one URL per database: `DEV_DATABASE_URL`, `E2E_DATABASE_URL`, `INTEGRATION_DATABASE_URL` and `LHCI_DATABASE_URL`.

`scripts/dev-database-process.ts` is shared by the suites that need the cluster but are not run by Playwright (integration and Lighthouse CI). `ensureDevDatabase()` checks whether something already listens on the embedded port; if not, it spawns `scripts/db-dev.ts`, waits up to 120 seconds for the port to open, and returns the child process so the caller can stop it afterwards. If the port never opens it stops the child before rethrowing, so no Postgres is left running. `stopProcess(child)` sends `SIGTERM` and resolves on exit, or at once when the process has already exited or been killed by a signal. A Postgres that was already running is reused and left alone. See [Performance budgets](../testing/performance-budgets.md) and [Test suites](../testing/test-suites.md).

To start over locally, stop `pnpm db:dev` and delete `.postgres/`.

## Schema push versus migrations

Payload can either push the schema straight from the collection config or apply versioned migrations. `shouldPushSchema` allows push only when `NODE_ENV` is `development`, which is `next dev`. Payload's own default would push whenever `NODE_ENV` is not `production`, including when it is unset, so the function pins the behavior.

| Context | Schema source |
|---|---|
| `pnpm dev` | Push, kept in sync with the collections automatically |
| Unit and integration tests, E2E, CI, Railway | Committed migrations in `src/migrations/`, applied by `pnpm migrate` |

This means E2E and CI exercise the same path as production: an empty database plus migrations.

## Migrations

Migrations live in `src/migrations/` and are listed in `src/migrations/index.ts`. Each has a `.ts` file with `up` and `down` (raw SQL through `db.execute(sql\`…\`)`). Payload also writes a `.json` snapshot of the schema next to each new migration, but it only reads the newest one to compute the next diff, so the repository keeps only that one: `pnpm migrate:create` (`scripts/create-migration.ts`) runs `payload migrate:create` and then `pruneMigrationSnapshots` (`scripts/migration-snapshots.ts`) deletes every older snapshot. `tests/unit/migration-snapshots.test.ts` fails with more than one snapshot (two branches that each created a migration: the second drops its own, rebases and creates it again), and `tests/integration/migration-snapshot.test.ts` runs the same Drizzle Kit diff as `migrate:create` between the snapshot and the code's schema and expects it to be empty. There are one hundred and twenty-one migrations today:

- `20261103_030359_initial` creates the `users`, `users_sessions`, `media`, `media_variants`, `media_locales` and Payload system tables (`payload_kv`, `payload_locked_documents`, `payload_preferences`, `payload_migrations` and their relation tables).
- `20261104_070541_quests` adds the [quests collection](../cms/collections.md): `quests` with a unique index on `dofus_id`, `quests_locales`, `quests_rels` (for `prerequisites`), `quests_start_positions` and `quests_start_positions_locales`, plus a `quests_id` column on `payload_locked_documents_rels`. Its `down` drops all of them. It does not drop the `payload_locked_documents_rels_quests_fk` constraint separately, because `DROP TABLE "quests" CASCADE` already removes it and a second drop would make the rollback fail.
- `20261104_124207_quest_guides` adds the [quest guides collection](../cms/collections.md): `quest_guides` with a unique index on `slug` and a `_status` enum defaulting to `draft`, `quest_guides_locales`, `quest_guides_rels` (for the guide's quests, later replaced by a single column), one table plus a `_locales` table per [body block](../cms/blocks.md) type (`quest_guides_blocks_rich_text`, `_image`, `_video`, `_callout`), and the matching version tables under `_quest_guides_v*`, plus a `quest_guides_id` column on `payload_locked_documents_rels`. Payload generated its `down` with the same redundant drop of `payload_locked_documents_rels_quest_guides_fk` as the quests migration; it was removed for the same reason, and a comment in the `down` records it.
- `20261104_174941_dofusdb_items_rewards` adds the [items and monsters collections](../cms/collections.md#items-and-monsters-game-catalog-data) and the quests' `rewards` and `needs` groups: `items` and `monsters`, each with a unique index on `dofus_id` and a `_locales` table for `name`; the array tables `quests_rewards_items`, `quests_needs_items` and `quests_needs_monsters`, whose `item_id` or `monster_id` references `items` or `monsters`; `quests_numbers`, where Payload stores the `hasMany` number fields (`emoteIds`, `spellIds`, `titleIds`, `jobIds`) keyed by `path`; and the columns `rewards_experience`, `rewards_kamas` and `needs_walks_maps` on `quests`, plus `items_id` and `monsters_id` on `payload_locked_documents_rels`. Payload generated its `down` with redundant drops of `payload_locked_documents_rels_items_fk` and `payload_locked_documents_rels_monsters_fk`; they were removed because `DROP TABLE "items" CASCADE` and `DROP TABLE "monsters" CASCADE` already remove them, and a comment in the `down` records it.
- `20261104_192809_dofusdb_item_supertype` adds the nullable numeric `super_type_id` column to `items` for the items' DofusDB supertype; its `down` drops the column.
- `20261104_195910_needs_list` turns a quest guide's "Necesitarás" from text into an item list plus notes (see [Collections and access](../cms/collections.md#the-summary-and-its-needs-list)). It creates `quest_guides_summary_needs_items` and its version twin `_quest_guides_v_version_summary_needs_items` (`_order`, `_parent_id`, `item_id` referencing `items` with `ON DELETE set null`, `quantity` defaulting to 1), and renames the localized text column instead of dropping it: `quest_guides_locales.summary_needs` becomes `summary_needs_notes` and `_quest_guides_v_locales.version_summary_needs` becomes `version_summary_needs_notes`. Existing guides and versions keep their text, per locale, as notes. Its `down` drops both list tables and renames the columns back, so the notes return to the old text column but **the item rows are lost**: the earlier schema has nowhere to store them. A comment at the top of the file says so.
- `20261104_210644_guide_single_quest` makes a quest guide link a single quest (see [Collections and access](../cms/collections.md#quest-guides-editorial-guides-with-drafts)). Its `up` adds `quest_guides.quest_id` and `_quest_guides_v.version_quest_id`, copies into them the first linked quest of each guide and each version (the `quest_guides_rels` or `_quest_guides_v_rels` row with the lowest `order`), and only then drops both relation tables. It adds foreign keys from the new columns to `quests` with `ON DELETE set null` and an index on each. Its `down` recreates the two relation tables, writes each linked quest back as a relation row with `order` 1, and drops the columns. A guide that had several quests keeps only the first after `up`, and `down` cannot bring the others back.
- `20261105_103713_media_image_sizes` moves media variants to Payload image sizes: it drops `media_variants` and adds `sizes_<format>_<width>_*` columns (URL, width, height, MIME type, file size and filename, with a filename index) for each AVIF and WebP width on `media`. Its `down` recreates `media_variants` and drops the size columns. See [Media storage](../media/storage.md).
- `20261105_135506_guide_step_block` adds the step block: `quest_guides_blocks_step` with numeric `x` and `y`, its `_locales` table for the title, and the version twins. See [Guide body blocks](../cms/blocks.md#step).
- `20261106_010549_guide_v4_quest_npcs` adds the [NPCs collection](../cms/collections.md#npcs-quest-givers-and-their-renders): `npcs` (with `render_right_id` and `render_left_id` referencing `media` with `ON DELETE set null`) and `npcs_locales`, `media.game_asset`, the quest achievement columns and `rewards_experience_min` on `quests`, `zone` and `achievement_name` on `quests_locales`, and `npcs_id` on `payload_locked_documents_rels`. Its `down` drops all of them.
- `20261107_020402_guide_v5_game_images_fight` adds the fight block, `quest_guides_blocks_fight` with its `quest_guides_blocks_fight_monsters` rows and their version twins, and an `image_id` column on `items` and `monsters` referencing `media` with `ON DELETE set null`, for the game images the refresh imports. See [Guide body blocks](../cms/blocks.md#fight).
- `20261107_143215_remove_step_title` removes the step title. Before dropping `quest_guides_blocks_step_locales` and its version twin, it moves every non-empty title into a new bold first text block of its step, in the guide and all its versions. `tests/integration/remove-step-title-migration.test.ts` checks the move. See [Guide body blocks](../cms/blocks.md#step).
- `20261107_210926_achievements_game_data` adds the DofusDB achievement collections: `achievement_categories` and `achievements`, their `_locales` tables, `achievements_quests`, `achievements_rewards_items`, `achievements_counts_for`, `achievements_rels`, and the matching `payload_locked_documents_rels` columns.
- `20261107_214742_achievement_pages_groups` adds Torre's achievement pages and metalogros: `achievement_pages` and `achievement_groups` with their `_locales`, `_rels`, quest and reward item tables, and the `_achievement_pages_v` and `_achievement_groups_v` version tables. See [Achievement data model](../achievements/achievement-data.md).
- `20261110_000232_dofus_guides` adds Torre's Dofus guides: `dofus_guides` with `_locales` and `_rels`, the Necesitarás group tables, one table (and `_locales` table) per part block and body block, the metalogro rows in `dofus_meta_ach` (a short `dbName`, because the default name of its version index passes Postgres's 63-character limit), and the `_dofus_guides_v` version twins. See [Dofus guide data model](../dofus-guides/dofus-guide-data.md).
- `20261110_052805_dofus_guides_import` adds the columns the import needs: `video_poster_id` (a foreign key to `media`, `ON DELETE set null`) and the `import_snapshot` jsonb, on `dofus_guides` and its version table.
- `20261110_131101_dofus_guides_index` adds the `dofus-guides-index` global: `dofus_guides_index` and `dofus_guides_index_locales` with the localized `intro`.
- `20261113_011531_quest_stages` adds each quest's DofusDB stages and objectives: `quests_stages`, `quests_stages_objectives` and their `_locales` tables.
- `20261113_151549_checklists` adds the [checklists collection](../checklists/checklist-data.md): `checklists` with its steps, segments, prerequisite groups and rows, step achievements and quests, their `_locales`, `_rels`, `_texts` and `_numbers` tables, and the `_checklists_v` version twins.
- `20261113_160051_checklist_needs` adds the steps' «Necesitarás» rows (`checklists_steps_needs` and its locales, with the text label, group and totals flag) and their version twins.
- `20261113_174951_subareas` adds the `subareas` game data collection with its locales.
- `20261113_175047_checklist_step_zone` adds the localized `zone` of each checklist step.
- `20261113_183838_dungeons` adds the `dungeons` game data collection, its locales and `dungeons_rels` for the bosses.
- `20261113_232007_achievement_prose_snapshot` adds `import_snapshot` to `achievement_pages` and its version table, for the retired Squarespace prose import.
- `20261113_232009_quest_guide_dungeon_picks` adds a quest guide's hand-picked dungeons (`quest_guides_summary_needs_dungeons` and its locales) and their version twins.
- `20261114_000512_checklist_owned_moves` adds `legacy.ownedMoves` to checklists, for the progress migration.
- `20261114_003108_users_name` adds a panel account's `name`.
- `20261114_011851_users_roles` adds `users.role` (`admin` or `editor`). It creates the column with default `admin`, so every account that existed then becomes an admin, and then sets the default to `editor` for new accounts. `tests/integration/users-roles-migration.test.ts` checks this. See [Admin panel](../cms/admin-panel.md).
- `20261114_022136_checklist_silvestre` adds what the Silvestre needs: the callout segment kinds (`note`, `tip`, `must`, `includes`), the «Hasta una misión» achievement mode (`upto`), stop options (`later`, `line`, `resumeLine`) and «Más paradas», «Necesitarás» alternatives, sub-groups and reusable rows, and the prerequisite callouts and items.
- `20261114_022458_checklist_hielos` adds generic quest rows (`label`, `alternatives`, `legacy.genericQuests`) and the quests that finish on their own (`completedBy`).
- `20261114_122659_checklist_ocre` adds the checklist `kind` (`steps` or `souls`) and `soulsQuest`, and the monster and dungeon game data the souls page needs (grade levels, boss, archmonster, subarea, dungeon level).
- `20261114_142119_checklist_cards` adds a checklist's index `card` and creates the `checklists_index` global. See [Checklists index](../checklists/checklists-index.md).
- `20261114_163904_needs_group_select` turns a Dofus guide's «Necesitarás» group name from free text into the fixed list (`src/lib/dofus-guides/need-groups.ts`) without losing what Torre wrote: the old name stays as the group's subtitle (the locale column is renamed, not dropped), the group comes from the name («Combates», «1 x Mazmorra» go to their group, anything else to «otros»), a group without a name stays without one, and the copy in `importSnapshot` changes the same way so the import does not think Torre edited every guide. It logs each name and its group before writing, and copies the rule into the migration on purpose so it always does the same thing. `down` restores the names. `tests/unit/migration-needs-group-select.test.ts` checks the rule. See [Dofus guide data model](../dofus-guides/dofus-guide-data.md).
- The fourteen migrations of 2026-11-15 follow one feature each:
  - `20261115_132426_dofus_torre_quest_rows`: the quest rows Torre writes for each achievement and metalogro of a Dofus guide (`dofus_ach_quests`, `dofus_meta_ach_q`, with version twins and `dofus_guides_rels`; see [Dofus guide data model](../dofus-guides/dofus-guide-data.md)).
  - `20261115_151745_pages`: the `pages` collection with its body block tables, locales and `_pages_v` versions (see [Standalone pages](../pages/standalone-pages.md)).
  - `20261115_163339_checklist_step_dofus` and `20261115_174248_checklist_figure_name`: a checklist step's Dofus road and its figure's name (see [Checklist data and import](../checklists/checklist-data.md)).
  - `20261115_171343_quest_objective_show`: adds the `show` objective kind before `fight`, kept apart from `bring`; `down` turns every `show` back into `bring` and rebuilds the enum without it.
  - `20261115_175400_quest_guides_import_snapshot`: a quest guide's `import_snapshot`, written by the Squarespace import retired in December 2026.
  - `20261115_182043_game_data_torre_corrections`: the `correction_*` columns and the `corrected` flag on the game data collections (see [Torre corrections to DofusDB data](torre-corrections.md)).
  - `20261115_191357_editable_missing_fields`: what Torre could not yet edit, such as a quest guide's `summary_zone` and `summary_level`, a Dofus guide's `egg`, a checklist's `ambience`, `soulOverrides` and card crown, and an achievement page's `prerequisites`.
  - `20261115_204940_quest_guide_rewards`, `20261115_234346_quest_rewards_by_level` and `20261115_234449_quest_guide_reward_levels`: a guide's structured rewards and the level tiers of quests and guides (see [Quest guide rewards](guide-rewards.md)). The guide's tier item table is named `qg_reward_level_items` through `dbName`, because the default names of its version tables exceed Postgres's 63 characters.
  - `20261115_211541_slug_redirects`: the `redirects` table (see [Redirects, sitemap and robots](../operations/redirects-and-seo.md)).
  - `20261115_213351_game_data_refreshes`: the refresh log (see [DofusDB game data refresh](dofusdb-refresh.md)).
  - `20261115_215951_site_copy`: the `site_settings` and `index_texts` globals with their locales (see [Site settings and index texts](../cms/site-copy.md)).
  - `20261116_115937_navigation`: the `navigation` global with its `navigation_sections` rows and their locales, and `navigation_rels` for the featured Dofus (see [Site settings, index texts and navigation](../cms/site-copy.md)).
  - `20261116_122735_class_and_dungeon_pages`: the `class_pages` and `dungeon_pages` collections with their build rows, body block tables and version tables (see [Class and dungeon pages](../pages/class-and-dungeon-pages.md)).
  - `20261117_005146_zone_backgrounds`: the zone background columns: `background_id` on `quest_guides` and `achievement_pages` and `version_background_id` on their version tables, `background_id` and `background_map_id` on `subareas`, each `background_id` a foreign key to `media` with `ON DELETE set null` and an index, and `sub_area_id` on `quests_start_positions` (see [Zone background](../frontend/zone-background.md)).
  - `20261118_173121_content_updated_at`: `content_updated_at` on `quest_guides`, `achievement_pages`, `dofus_guides`, `checklists` and `pages` and `version_content_updated_at` on their version tables. Versions do not record who wrote them, so the starting date cannot tell Torre from a script: `backfillContentDate` gives each published document the date of its latest published version (or its own `updated_at` when none is left) and copies it to its versions, so the preview shows the same date. From then on only a person publishing moves it (see [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md)).
  - `20261118_183424_table_block`: the table block's tables (`*_blocks_table`, `_columns`, `_rows` and `_rows_cells`, each with `_locales`, and their version twins) for every collection that offers it (see [Guide body blocks](../cms/blocks.md)).
  - `20261118_201912_achievement_objectives`: `achievements_objectives` and its `_locales` table for the objective names, and a localized `description` column on `achievements_locales` (see [Achievement data model](../achievements/achievement-data.md)).
  - `20261129_164340_checklist_step_sections`: localized `section_title` and `section_intro` columns on `checklists_steps_locales` and its version twin, for the sections of a checklist's step list (see [Checklist data](../checklists/checklist-data.md)).
  - `20261202_222113_achievement_page_paths`: `achievement_pages_paths` and its `_locales` table (each path's localized `name`) with version twins, for the «Vías» of an achievement page (see [Achievement data model](../achievements/achievement-data.md)); its `down` drops the four tables.
  - `20261203_145814_checklist_segment_guide`: a nullable `guide_id` on `checklists_steps_segments` and its version twin, a foreign key to `quest_guides` with `ON DELETE set null` and an index, for the quest guide a step segment links (see [Checklist data](../checklists/checklist-data.md)); its `down` drops the column, key and index.
  - `20261207_205104_media_alt_optional`: drops `NOT NULL` from `media_locales.alt`, so an image can be uploaded without alt text (a guide image then uses its caption or the guide title, see [Collections and access](../cms/collections.md)); its `down` sets it back, which fails while any row has no alt.
  - `20261209_191407_home_notice`: the `notice_*` columns of «Ajustes del sitio» for the home notice (`notice_active`, `notice_url`, `notice_starts_at`, `notice_ends_at`, and `notice_text` and `notice_label` in `site_settings_locales`); it only adds columns (see [Site copy](../cms/site-copy.md)).
  - `20261210_133420_member_accounts`, `20261210_135455_member_rate_limit`, `20261210_135641_member_profiles`, `20261210_135843_member_entitlements` and `20261210_153249_member_progress_index`: the member account tables described below.
  - `20261212_022256_member_character_avatar`: the `member_avatar` table and the `gender` and `server` columns of `member_profile`.
  - `20261212_182954_beta_testers`: the `beta_testers` collection table (unique `email`, optional `note`) and its `payload_locked_documents_rels` column; `up` seeds the list with the panel accounts' emails, trimmed and lowercased, so no address is written in the repository (see [Collections and access](../cms/collections.md)).
  - `20261212_223031_comments`: the `member_comment`, `member_comment_report` and `member_comment_block` tables described below.
  - `20261212_223931_comment_moderators`: the `moderate_comments` checkbox on `users`, `false` by default.
  - `20261214_141459_member_devices` and `20261214_142657_member_block`: the `member_device` and `member_block` tables described below; each `down` drops its table.
  - `20261214_210529_ads`: the `ads` global table (`enabled`, `true` by default) and `ads_networks`, one row per network (name, `active`, `script`, `cross_origin`, `waits_for_consent`, `ads_txt` and `dashboard`), for the «Publicidad» global (see [Advertising](../operations/advertising.md)).
  - `20261217_165424_member_closed_session`, `20261217_191152_member_step_note` and `20261217_213840_saved_guides`: the `member_closed_session`, `member_step_note` (dropped since, see below) and `member_saved_guide` tables described below; each `down` drops its table.
  - `20261217_221948_guide_alerts`: the localized `change_note` column on `quest_guides_locales` (and `version_change_note` on its version twin) for the «Qué cambió» note, and `member_saved_guide.seen_at`, defaulting to now, for the saved-guide update alert.
  - `20261219_180922_member_groups`: the `member_group` and `member_group_member` tables described below; its `down` drops both.
  - `20261220_175006_member_import_offer`: the `member_import_offer` table described below, plus one row for every account that already existed, so no browser offers those accounts the first-sign-in import again; its `down` drops the table.
  - `20261220_184541_member_progress_import`: the `member_progress_import` and `member_progress_import_row` tables described below; its `down` drops both.
  - `20261221_140755_necesitaras_grupo_recursos`: sets `'resources'` as the default `category` of a «Necesitarás» row on `checklists_steps_needs`, `checklists_pre_needs` and their two version tables, matching the field's new `defaultValue` (see [Checklist data](../checklists/checklist-data.md)); its `down` drops the defaults.
  - `20261223_024321_member_note`: the `member_note` table described below. `up` also runs `NOTES_TO_ACCOUNT`, which copies every character's step notes into their account's row, joining notes of the same member, guide and step into one (newest first, identical texts once) and inserting only rows that are missing; `member_step_note` was left unchanged for one release. Its `down` drops `member_note`.
  - `20261223_053947_member_planner_kind`: adds `planner` to the `member_progress_kind` enum for the Dofus planner's entries (see [Dofus planner](../members/dofus-planner.md)). Its `down` does nothing, because Postgres cannot remove an enum value and the previous version works with it in place.
  - `20261223_120000_legal_texts`, `20261223_184500_legal_texts_board`, `20261224_000500_legal_texts_board_reports` and `20261224_001500_legal_texts_trades`: content only, with no `.json` snapshot. Each runs `publishLegalTexts` (`src/lib/legal-texts/publish.ts`) to publish the owner-approved privacy and cookie texts into those standalone pages, all of a set's pages or none, inside a savepoint of the migration's transaction; it never throws, so texts that cannot be published are logged for Torre to publish by hand and never stop a release. Their `down` does nothing: the previous text is in each page's version history.
  - `20261223_121728_member_board` and `20261223_152221_member_board_left`: the notice board tables described below, then `member_post_person.left_at`.
  - `20261223_131211_member_level`: the nullable `level` column on `member_profile`.
  - `20261223_211341_member_soul_trades` and `20261223_232320_member_trade_reviews`: the soul trade tables described below, then `member_trade_report.reviewed_at` with a partial index on the reports not yet reviewed, dropping `member_trade_event.reports_cleared_at`.
  - `20261224_155607_member_game`: the `member_game` table described below; its `down` drops it.
  - `20261224_180000_navegacion_juegos` and `20261224_180100_navegacion_juegos_fila`: the Juegos menu section. The first adds `juegos` to the `navigation_sections` key enum; the second, separate because Postgres does not let a transaction use an enum value it just added, inserts the Juegos row into a «Navegación» already saved (see [Site settings, index texts and navigation](../cms/site-copy.md)).
  - `20261224_181000_legal_texts_games`: content only, like the other legal text migrations, with the games' privacy and cookie texts.
  - `20261225_012045_indices_nombres_y_personajes`: indexes Payload and the member tables did not have: the two name-key expression indexes on `items_locales` (DofusDB name and Torre's corrected name, see [Payload configuration](../cms/payload-config.md)), `monsters_numbers.parent_id`, and `profile_id` on `member_progress_import`, `member_post`, `member_post_person` and `member_mute`, the foreign keys that had no index.
  - `20261225_022234_nombres_claves_externas`: renames foreign keys whose names passed 63 characters. Postgres used to cut them; since Payload 3.94 Payload shortens them itself with a hash suffix. The migration only renames them, instead of dropping and recreating each key as the generated migration did, so the deploy does not check every row again.
  - `20261225_033107_textos_por_defecto_indices`: the new column defaults of the `/metalogros` title and SEO title; text already saved stays.
  - `20261225_084755_navegacion_comunidad` and `20261225_084800_navegacion_comunidad_fila`: the Comunidad section of «Navegación», added in two steps like Juegos (see [Site settings, index texts and navigation](../cms/site-copy.md)).
  - `20261226_165241_quitar_member_step_note`: first copies into `member_note` the notes the previous version wrote to `member_step_note` after the `member_note` copy ran (`LATE_NOTES_TO_ACCOUNT`, joined with the account's note newest first, without repeating a text already there), then drops `member_step_note`. Its `down` recreates the table empty; the rows are not recovered.
  - `20261226_194500_legal_texts_overlay_settings`, `20261227_000500_legal_texts_checklist_settings` and `20261227_013000_legal_texts_checklist_settings_row`: content only, like the other legal text migrations, with the texts for the overlay and checklist settings stored in the browser.
  - `20261227_144941_checklist_step_title`: the localized `title` column of a checklist step («Título del paso») in `checklists_steps_locales` and its version twin; its `down` drops both.
  - `20261227_203638_items_type_name`: the nullable `items.type_name` column, the item type's name the game data refresh copies from the dofusdude release (see [Game data refresh](dofusdb-refresh.md)); its `down` drops it.
  - `20261227_232952_needs_from_guides`: adds `checklists.needs_from_guides` and the step need rows' `hidden` flag («No mostrar»), with their version twins, drops the default of 1 from the need rows' `quantity`, and then sets `needs_from_guides` to false on every saved checklist and version, so the checklists that already store their whole list keep it until each one keeps only its exceptions (see [Needs from guides](../checklists/needs-from-guides.md)). Its `down` restores the default and drops the columns.
  - `20261229_013004_almanax_days`: creates `almanax_days` (a unique index on `date`, `item_id` referencing `items` with `ON DELETE set null`, `quantity`, `kamas`, `refreshed_at`) and `almanax_days_locales` for the localized bonus texts, plus an `almanax_days_id` column on `payload_locked_documents_rels` (see [Almanax](../pages/almanax.md)); its `down` drops them.
  - `20261229_120000_legal_texts_almanax`: content only, like the other legal text migrations, with the privacy and cookie texts for the Almanax offering list stored in the browser.
  - `20261229_042754_navegacion_almanax` and `20261229_042800_navegacion_almanax_fila`: the Almanax section of «Navegación», added in two steps like Juegos: the first adds `almanax` to the key enum before `clases`, the second inserts its row (see [Site settings, index texts and navigation](../cms/site-copy.md)).
  - `20261229_121139_home_texts` and `20261229_221733_index_checklists_lead`: only new column defaults for the redesigned home texts (the checklists title and lead, the author's offline text) and the `/checklists` lead; text already saved stays.
  - `20261229_154939_guide_route_data`: the `enum_quests_repeats` type (`daily`, `weekly`) with the nullable `quests.repeats` column, and the numeric `subareas.world_id`; `20261229_163542_subarea_positions` adds the `subareas.positions` text column. Both feed the world map and guide routes (see [World map and routes](../frontend/world-map-and-routes.md)); each `down` drops what its `up` added.
  - `20261229_160000_navegacion_herramientas`: renames the saved Comunidad row of «Navegación» to «Herramientas», changing its label, title and phrase only where they still hold the old built-in text; its `down` restores them.
  - `20261229_173000_legal_texts_almanax_row`, `20261229_210000_legal_texts_shared_until` and `20261230_020000_legal_texts_dofus_way`: content only, like the other legal text migrations: the Almanax offering list row, now that the list is no longer Premium, how long the checklists of someone who had Premium were synced, and the opened path of a Dofus guide stored in the browser.
  - `20261230_144422_member_support`: the `member_support_payment` and `member_support_link` tables described below, with their indexes; its `down` drops both.
  - `20261230_150000_legal_texts_support` and `20261230_200000_legal_texts_support_minimum`: content only, like the other legal text migrations: the Ko-fi donations that give Premium in the privacy policy and the terms, then the 4-euro minimum in the terms (see [Ko-fi support](../members/kofi-support.md)).
  - `20270101_190000_legal_texts_news_seen`: content only, like the other legal text migrations: the `ta-web:novedades-vistas` row (how far this browser has read the news, to mark what is new) in the privacy and cookie policies, after the Dofus path row (see [News page](../pages/news-page.md)).

### Member account tables

Member accounts are not Payload collections. Their tables are Drizzle definitions in `src/lib/members/schema.ts`, and `withMemberTables`, the Postgres adapter's `afterSchemaInit` hook in `src/payload.config.ts`, adds them and their enums to Payload's schema, so the dev push creates them and `pnpm migrate:create` writes their migrations like any other change:

- `member`, `member_session`, `member_account` and `member_verification`: Better Auth's user, session, credential and verification tables (`member.email` and `member_session.token` unique; indexes on the user id and the verification identifier). See [Member accounts and sign-in](../members/accounts-and-auth.md).
- `member_rate_limit`: Better Auth's rate limit counters in Postgres, one row per unique `key`, so the limits hold across processes.
- `member_profile`: one row per character profile, deleted with its member; a partial unique index (`member_profile_one_default_idx`, `WHERE is_default`) allows at most one default profile per member. `breed_id` is the DofusDB class, `gender` `m` or `f`, `server` the server slug and `level` the character level (1 to 200) the notice board asks for the first time the character posts or answers, null until then; a profile without a class is a character not created yet.
- `member_progress`: one row per profile, `kind` (the `member_progress_kind` enum: `quest`, `step`, `prereq`, `owned`, `soul`, `planner`) and `key`, which form the primary key, with a `jsonb` `value`, `at` (milliseconds of the last write) and a `removed` tombstone; the index on (`profile_id`, `at`) serves `GET /api/progress?since=`. See [Progress sync](../members/progress-sync.md).
- `member_entitlement`: one row per Premium grant or subscription, with `source` and `status` enums, `plan`, `current_period_end` and `provider_ref`; a partial unique index on (`source`, `provider_ref`) where the reference is not null keeps one provider event from creating two rows. See [Premium entitlements and billing](../members/premium-and-billing.md).
- `member_avatar`: the uploaded account picture, one row per member (deleted with it), holding the WebP bytes and a `version` that changes on each upload and goes in the image URL. It lives apart from `member` so Better Auth's session never loads the bytes. See [Member screens](../members/member-screens.md).
- `member_comment`: one row per quest guide comment, deleted with its author, with `guide_id` (the `quest_guides` id, without a foreign key because that table belongs to Payload), `body`, `status` (`published` or `hidden`), `hidden_by` (`reports`, `moderator` or `block`), `edited_at` and `reports_cleared_at`; the index on (`guide_id`, `status`, `created_at`) serves a guide's newest published comments. `member_comment_report` holds one report per comment and reporter (composite primary key), and `member_comment_block` the members the panel blocked, with the panel account id in `blocked_by`. See [Quest comments](../members/quest-comments.md).
- `member_device`: one row per member and browser (`device_hash`, the HMAC of the `ta-device` cookie), with the HMAC of the IP it was seen from, whether the account was created from that browser (`signed_up`) and the first and last time; deleted with the member, indexed by device and date so the sign-up limit counts a browser's recent accounts (see [Sign-up limits and blocks](../members/sign-up-limits-and-blocks.md)).
- `member_block`: one row per blocked member (`member_id` as primary key, `blocked_by` and the date), deleted with the member; a blocked member cannot start a session.
- `member_closed_session`: one row per session the free-account session limit closed, keyed by the SHA-256 of the session token (never the token), with the member, a `reason` and `closed_at`; deleted with the member and indexed by member and date, so `/entrar` can tell the browser that was signed out why (see [Premium entitlements and billing](../members/premium-and-billing.md)).
- `member_note`: one personal note per account, quest guide and step, keyed by (`member_id`, `guide_id`, `step`) and deleted with the member, so a note shows with any of the account's characters. `step` is `guia` for a note on the whole guide or the Payload block id of the step, so reordering the guide does not move notes; `guide_id` has no foreign key (the guide belongs to Payload). `text` may exceed the note limit, because notes from several characters on the same step were joined into one (see [Step notes](../members/step-notes.md)).
- `member_saved_guide`: one row per member and saved quest guide (composite primary key), with `saved_at` and `seen_at`, indexed by member and save date; `guide_id` has no foreign key, so an unpublished guide stays in the list (see [Saved guides and offline copies](../members/saved-guides-and-offline.md)).
- `member_group`: one checklist group, owned by one character (`owner_member_id`, `owner_profile_id`, both cascading) in one checklist (`checklist_id`, the Payload id without a foreign key), with a unique 16-character `invite_code` and its `invite_expires_at`.
- `member_group_member`: who is in each group, the owner included, keyed by (`group_id`, `profile_id`) and cascading with the group, the profile and the member. It copies the group's `checklist_id` so the unique index on (`profile_id`, `checklist_id`) keeps a character in one group per checklist, and the unique index on (`group_id`, `member_id`) lets an account join a group with only one character. The cap of eight per group is enforced in code, not in the table (see [Checklist groups](../members/checklist-groups.md)).
- `member_import_offer`: one row per account that answered the first-sign-in import dialog («Importar lo seleccionado» or «No importar») on any device, keyed by `member_id` (cascading with the member) with `answered_at`; with a row, no browser opens the dialog on its own again (UX-01).
- `member_progress_import`: one undoable progress import batch (UX-02), with its member and target profile (both cascading), `created_at` and `undone_at`, indexed by (`member_id`, `created_at`). `member_progress_import_row` holds, per batch, `kind` and `key` (the composite primary key with `import_id`, cascading with the batch), the `member_progress` row as it was before the batch first changed it (`prev_value`, `prev_at`, `prev_removed`, all null when there was no row) and the `new_at` the batch left; undoing restores only rows that still carry that `new_at`. See [Progress sync](../members/progress-sync.md).
- `member_post`: one notice board post, deleted with its member and character, with its target (`target_kind`, `target_ref`, and `target_name` as it was when posted), the character's `server` and `level`, how many people it `needed`, `body`, `status` (`open` or `full`), `hidden_by` (`reports`, `moderator` or `author`) and `expires_at`, after which it is gone with no job. `member_post_person` lists who is in a post's conversation (the author and those who answered, each with the character they write as) with `joined_at` and `left_at`; `member_post_message` holds the messages; `member_post_report` one report per person and post or message; `member_mute` the people each member blocked on the board, by the character they were blocked through. See [Notice board](../members/notice-board.md).
- `member_game`: one row per member, game and day (the composite primary key), cascading with the member, with the daily challenge's `round`, `misses`, `points`, whether it is still `open` and `moved_at`; the index on `day` serves the monthly ladder. See [Games and ladder](../members/games-and-ladder.md).
- `member_support_payment`: one row per Ko-fi donation that arrives by webhook, unique on (`source`, `ref`) so the same notice twice is one row. `member_id` (cascading with the member) stays null until the payment has an account; `payer_key`, an HMAC of the payer's email, says whose it is, and a partial index on (`source`, `payer_key`) where `member_id` is null finds the payments waiting for an account. `payer_name` lets the panel recognise the payer and is erased when the Premium is given; `amount_cents`, `currency`, `paid_at`, and `keep_until`, after which an unclaimed payment is deleted. `member_support_link` holds each member's unique `code` for the Ko-fi message, keyed by and cascading with the member. See [Ko-fi support](../members/kofi-support.md).
- `member_trade_list`: one row per character that offers its duplicate souls on its server, with no copy of the list (it comes from the `soul` counters in `member_progress`); `member_trade_hold` the duplicates a character keeps back. `member_trade` is one trade between two characters (`status`, whose `turn` it is, the current `round`, `expires_at` and `closed_at`); `member_trade_item` what each side gives in each round, earlier rounds kept; `member_trade_event` the conversation and each step; `member_trade_report` one report per person and trade or message, with `reviewed_at` once the panel looked at it; `member_trade_change` each soul counter change a confirmation made on the member's own character, so it can be undone. See [Soul trades](../members/soul-trades.md).

Every migration must roll back cleanly: if a `down` fails, a bad deploy has no way back. `tests/integration/migrations.test.ts` checks this. It runs the Payload CLI, `pnpm payload migrate:down` and then `pnpm payload migrate`, against the integration database with `DATABASE_CONNECTION=direct`. `migrate:down` reverts the last batch, which in the test database is every migration, newest first, and `migrate` applies them again, so the database ends as it started; the test asserts the output names the latest migration (the last entry in `src/migrations/index.ts`). Before rolling back it saves a checklist with a segment and an achievement row that use enum values added by later migrations (a «Nota» segment, an achievement «Hasta una misión»), because reverting the migration that added a value must not fail on rows that use it. It uses the CLI because Payload imports migration files with Node, not Vitest. It avoids `migrate:refresh`, which in Payload 3.92 rolls back oldest first and fails. When a command fails, the test rethrows with the CLI's stdout and stderr so the Postgres error is visible. Starting the CLI twice can pass the suite's 30 s default on a loaded machine, so this test has its own 180 s timeout.

`tests/integration/needs-list-migration.test.ts` checks the needs list migration on real data rather than an empty schema. It creates a guide with notes, calls that migration's `down` and `up` functions directly on the fully migrated integration database, and in between checks the text is back in `summary_needs` and writes a different text into the old columns of the guide and its versions, as a guide imported before the list would have. After `up`, the guide and its version read that text as `summary.needs.notes`, with an empty item list. `up` runs in a `finally` so a failed assertion never leaves the test database on the old schema.

`tests/integration/guide-single-quest-migration.test.ts` checks the single-quest migration the same way, in both directions. It creates a guide linked to one quest and calls that migration's `down`: the quest is back as a relation row for the guide and for its version. It then adds a second quest with `order` 2 to both and runs `up` in a `finally`. Afterwards `quest_id` and `version_quest_id` hold the first quest, and Payload reads it as `quest` on the guide and on its versions.

In deployed environments, Railway runs `pnpm migrate:deploy` as the pre-deploy command with a 600-second timeout. It first runs `scripts/wait-for-db.ts`, which opens a connection and runs `SELECT 1` every 3 seconds until the database answers, for up to 2 minutes (`waitForDatabase` in `src/lib/db/wait-for-database.ts`, tested in `tests/unit/wait-for-database.test.ts`), and then `pnpm migrate`. Dev's database sleeps with dev web, and before this wait the migration woke it and gave up before Postgres had started. With an awake database the first attempt passes. The wait uses `DATABASE_URL_DIRECT` when set, else `DATABASE_URL`, like `pnpm migrate`. If the wait or the migration fails, the deploy stops and the previous version keeps serving. See [Deployment and releases](../operations/deployment.md).

### Changing the schema

1. Edit the collection (TDD: test first).
2. `pnpm migrate:create <name>` writes the migration for the changes since the last one.
3. `pnpm generate:types` regenerates `src/payload-types.ts`.
4. Commit both with the change. CI fails when the types are stale, and the integration and E2E suites run the migrations from scratch. The integration suite also rolls back and re-applies the latest migration, so a broken `down` fails it.

## Connection resilience

- The pool's `connectionTimeoutMillis` is 5000, so acquiring a connection gives up instead of hanging, and `max` is 10 connections per process, `pg`'s default written out because two web processes share the database during a deploy, with the game-data and backup tasks opening their own.
- Pages read Postgres through `unstable_cache`, and every data cache lasts `DATA_CACHE_REVALIDATE` (`src/lib/site/data-cache.ts`), one day. A page regenerating once a day reads that cache, not the database, so while nobody publishes the database gets no queries. Panel saves expire the cache tags; writes from outside the server (the checklist loaders, the DofusDB refresh run as a script, `pnpm seed:site-copy`) show within a day or at the next deploy, which starts with an empty cache. See [Request pipeline](../architecture/request-pipeline.md).
- An `error` listener on the pool, attached in Payload's `onInit`, logs idle-connection failures (a database restart or a network cut) so they do not crash the process.
- `pg` takes the pool's listener off a client while it is checked out, so `pool.onConnect` gives every client its own `error` listener. A connection lost in the middle of a transaction is logged (`Conexión de Postgres prestada perdida`) instead of crashing the process. The code that owns the transaction gets the error and releases the client, `pg` drops a client that can no longer run queries, and nothing retries the transaction. `tests/integration/database-disconnect.test.ts` proves this against a real backend kill, running `tests/integration/fixtures/database-disconnect.ts` in its own process.
- The health check uses its own short-lived transaction with a local `statement_timeout` and discards connections that fail or time out. See [Health check endpoint](../operations/health-check.md).

## Backups

Railway copies volumes only on the Pro plan, so production has a `db-backup` cron service (`.railway/railway.ts`, image `DB_BACKUP_IMAGE`: a Postgres 17 Debian image pinned by its sha256 digest, so its `pg_dump` matches the server version, curl comes with it and nobody can change what runs with the database credentials). Every day at 05:30 UTC (`DB_BACKUP_CRON`) it runs `DB_BACKUP_SCRIPT`, a shell script exported from `.railway/railway.ts` so the unit tests can run it. The script first writes the volume copy, so nothing later can prevent it: it removes any leftover `.part` and all but the 13 newest dumps (14 with the new one; it deletes by count, not by age, so failing days never delete good dumps and a full volume cannot block the next runs), then runs `pg_dump -Fc --no-owner --no-privileges` of `DATABASE_URL` into `<file>.part` in its own volume `db-backups` (5000 MB, declared so `railway config plan` stops proposing to change it) and renames it to `/backups/ta-web-<UTC timestamp>.dump` when it completes. Then it copies the dumps off Railway: it uploads today's dump, and any dump from the last three days not yet in the bucket, to a Cloudflare R2 bucket with S3 SigV4 signing, using the `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID` and `BACKUP_S3_SECRET_ACCESS_KEY` variables (a token limited to that bucket). It asks R2 first whether each copy is already stored, because the bucket's 30-day object lock refuses to overwrite one and a lifecycle rule deletes each copy 30 days after it arrives; older dumps are never uploaded, so no copy outlives the 30 days the privacy policy promises. An upload R2 answers with a 3xx or 4xx (no permission, or the lock of a copy already there) is not repeated; a transient failure (no answer, 408, 429 or 5xx) is tried again, up to six uploads in all within half an hour and waiting longer each time, and a stalled one is cut after a minute. The first upload that fails ends the run, and the next two runs try again. A failed `pg_dump` still uploads the pending copies and then ends with an error, and missing `BACKUP_S3_*` variables end the run with an error after the volume copy. It sends Sentry cron check-ins to the `db-backup` monitor, built from the web's `SENTRY_DSN` with no new secret: `in_progress` after the dump and, on exit, `ok` or `error`. The first check-in creates the monitor with the same schedule; Sentry also alerts when no check-in arrives within 60 minutes, or when a run that started has not ended 240 minutes after its first check-in. The restore procedure (pointing the same service at `pg_restore` for one run) and its 2026-12-04 test are in `docs/legacy/infra.md`, «Database backups».

## Related pages

- [Environment configuration](../architecture/configuration.md)
- [Local development](../workflows/local-development.md)
- [Test suites](../testing/test-suites.md)
- [Deployment and releases](../operations/deployment.md)
