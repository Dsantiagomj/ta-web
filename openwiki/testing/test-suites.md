---
type: testing
title: Test suites
description: The seven test suites (unit, integration, import golden pages, E2E, dev-gate E2E, smoke and the Lighthouse CI budgets), what each one covers, how each provisions its database and app server, and the guards that keep tests away from real databases.
tags: [testing, vitest, playwright, integration, e2e]
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-5e753d9d77984cb67aae1517
    resource: repo://playwright.config.ts
  - id: openwiki-source-e97ce5e3668d477e63c70413
    resource: repo://playwright.dev-gate.config.ts
  - id: openwiki-source-49a3f2924c546eb3f169168b
    resource: repo://scripts/ci/coverage-summary.ts
  - id: openwiki-source-79d3d2760afd733db53a957b
    resource: repo://scripts/dev-database-process.ts
  - id: openwiki-source-f0b0dfee6a793bb5e8050714
    resource: repo://scripts/lhci-env.ts
  - id: openwiki-source-b8d2cb44b5c8224f8b87d0ce
    resource: repo://scripts/seed-e2e.ts
  - id: openwiki-source-92d3ab1ac58352db5a7208ba
    resource: repo://tests/e2e-dev-gate/analitica.spec.ts
  - id: openwiki-source-b7bd22dad74cd163547ea010
    resource: repo://tests/e2e/ancho.spec.ts
  - id: openwiki-source-15d81576125ffd9d62dc8605
    resource: repo://tests/e2e/app-server.ts
  - id: openwiki-source-df563b1c48e3697f45171c21
    resource: repo://tests/e2e/brand.spec.ts
  - id: openwiki-source-465c7e625d67dea56657419a
    resource: repo://tests/e2e/buscar.spec.ts
  - id: openwiki-source-427eacf7850519fc2b6f8403
    resource: repo://tests/e2e/cabecera.spec.ts
  - id: openwiki-source-bc400952eaff1d229474b5d7
    resource: repo://tests/e2e/cache-paginas.spec.ts
  - id: openwiki-source-7bdfd1e280a0f7acbb93545d
    resource: repo://tests/e2e/checklist-hielos.spec.ts
  - id: openwiki-source-288ad9891b2c39dd489ccb9b
    resource: repo://tests/e2e/checklist-migracion.spec.ts
  - id: openwiki-source-afa72ff3c5a7f2e5a3f125de
    resource: repo://tests/e2e/checklist-ocre.spec.ts
  - id: openwiki-source-6212fdd267ee82835596b325
    resource: repo://tests/e2e/checklist-progreso.spec.ts
  - id: openwiki-source-ae814eafa72f4753869aeeb8
    resource: repo://tests/e2e/checklist-silvestre.spec.ts
  - id: openwiki-source-e563370eccb4ef7bba56d00d
    resource: repo://tests/e2e/checklist-tramos.spec.ts
  - id: openwiki-source-e658a4e440d3afffbd1102c8
    resource: repo://tests/e2e/checklist.spec.ts
  - id: openwiki-source-3bd66ce842612aa5530166a6
    resource: repo://tests/e2e/checklists-index.spec.ts
  - id: openwiki-source-dc95e5dd62ceee7c357b5ad5
    resource: repo://tests/e2e/cloudflare-access.spec.ts
  - id: openwiki-source-a691469d98d0246cdda073e4
    resource: repo://tests/e2e/cloudflare-access.ts
  - id: openwiki-source-5ee695624fc63f00c807b515
    resource: repo://tests/e2e/csp.spec.ts
  - id: openwiki-source-372de17f6ced02c0a11189e0
    resource: repo://tests/e2e/cuentas-almanax.spec.ts
  - id: openwiki-source-de435833d996b8ffbcc2a20b
    resource: repo://tests/e2e/cuentas-anuncio.spec.ts
  - id: openwiki-source-5d04393be3bf1d072a6d3576
    resource: repo://tests/e2e/cuentas-apoyo.spec.ts
  - id: openwiki-source-08ca9e9b373eff4c3507dfcf
    resource: repo://tests/e2e/cuentas-cabecera.spec.ts
  - id: openwiki-source-5293c8bb32ff4d0f1dd93ef7
    resource: repo://tests/e2e/cuentas-comentarios.spec.ts
  - id: openwiki-source-ccdec18a68fa89d53befd3c3
    resource: repo://tests/e2e/cuentas-correo.spec.ts
  - id: openwiki-source-4e5ca7e55c0ad8aa638807fa
    resource: repo://tests/e2e/cuentas-csp.spec.ts
  - id: openwiki-source-d65b74cb3a90dc935af54e43
    resource: repo://tests/e2e/cuentas-encima.spec.ts
  - id: openwiki-source-a715c7135b4fa6af4833af4e
    resource: repo://tests/e2e/cuentas-entrar.spec.ts
  - id: openwiki-source-675418a561804e65c5cbb0da
    resource: repo://tests/e2e/cuentas-grupo.spec.ts
  - id: openwiki-source-c50a57513f59b2880d73a4d2
    resource: repo://tests/e2e/cuentas-guardadas.spec.ts
  - id: openwiki-source-4f69092c9867674e93a2cf0e
    resource: repo://tests/e2e/cuentas-hechas.spec.ts
  - id: openwiki-source-88de730f47aa0410d59ba408
    resource: repo://tests/e2e/cuentas-juegos.spec.ts
  - id: openwiki-source-9431d0c40a0f982f9c701096
    resource: repo://tests/e2e/cuentas-mapa.spec.ts
  - id: openwiki-source-64ba0d3d13170eb61d9608c9
    resource: repo://tests/e2e/cuentas-menu.spec.ts
  - id: openwiki-source-6bff3003f54e260ac87ce891
    resource: repo://tests/e2e/cuentas-metalogros.spec.ts
  - id: openwiki-source-b706e13c9b7247e66909685f
    resource: repo://tests/e2e/cuentas-nombres.spec.ts
  - id: openwiki-source-fe6eca3ecfc74e0ec5cf01ce
    resource: repo://tests/e2e/cuentas-ofrendas.spec.ts
  - id: openwiki-source-9a9c3c1b4c705e84bda3d7e7
    resource: repo://tests/e2e/cuentas-perfil.spec.ts
  - id: openwiki-source-2d6b8e32d3bb4d56bf5093cc
    resource: repo://tests/e2e/cuentas-personaje.spec.ts
  - id: openwiki-source-943b7f93275d1a45a0fa519c
    resource: repo://tests/e2e/cuentas-portada.spec.ts
  - id: openwiki-source-626b7f33ddb20ce798a54c04
    resource: repo://tests/e2e/cuentas-privacidad.spec.ts
  - id: openwiki-source-f91ec81d775830fbae059291
    resource: repo://tests/e2e/cuentas-sala.spec.ts
  - id: openwiki-source-1e3a164e16d65dcf047233d9
    resource: repo://tests/e2e/fixtures/cuentas-premium.ts
  - id: openwiki-source-292e3a6b24d79c0e1e6ab5b5
    resource: repo://tests/e2e/fixtures/cuentas-server.ts
  - id: openwiki-source-cc34e3775e7f111efb5c2741
    resource: repo://tests/e2e/flaky-reporter.ts
  - id: openwiki-source-29d77f6ec30639b62aac4359
    resource: repo://tests/e2e/fonts.spec.ts
  - id: openwiki-source-4af9177ef2ad1493cff018f5
    resource: repo://tests/e2e/guia-ruta.spec.ts
  - id: openwiki-source-870648cc3288ecf5c87bb3a4
    resource: repo://tests/e2e/guia.spec.ts
  - id: openwiki-source-0541138ab33ba7b069dd2d9c
    resource: repo://tests/e2e/guias-dofus.spec.ts
  - id: openwiki-source-f2beaf80b1decf5de1f10e4c
    resource: repo://tests/e2e/hojas-de-estilo.spec.ts
  - id: openwiki-source-f282069309be3e71d0f9abfa
    resource: repo://tests/e2e/layout-lint.ts
  - id: openwiki-source-9484de14d1905b6558564507
    resource: repo://tests/e2e/maquetacion.spec.ts
  - id: openwiki-source-0d3ca97f277fd81c10735a75
    resource: repo://tests/e2e/movimiento.spec.ts
  - id: openwiki-source-8678a106da2f0cdc8cdcbe91
    resource: repo://tests/e2e/needs-layout.ts
  - id: openwiki-source-741f4a20c77cb539b17b58f1
    resource: repo://tests/e2e/novedades.spec.ts
  - id: openwiki-source-025383f616fe74d5a699ccea
    resource: repo://tests/e2e/pagina-404.spec.ts
  - id: openwiki-source-ef4a447ce11f4de8f5d83d33
    resource: repo://tests/e2e/paginas.spec.ts
  - id: openwiki-source-b64702b83579d77dfa9a4750
    resource: repo://tests/e2e/panel-a11y.spec.ts
  - id: openwiki-source-917df3566f10f5610ff758b4
    resource: repo://tests/e2e/panel-aviso.spec.ts
  - id: openwiki-source-4e6acc3200a4ffc6c0dc4cc2
    resource: repo://tests/e2e/panel-comentarios.spec.ts
  - id: openwiki-source-bf51634fabe85c63e00d3500
    resource: repo://tests/e2e/panel-csp.spec.ts
  - id: openwiki-source-627e78b53ddd1ca56967a800
    resource: repo://tests/e2e/panel-navegacion.spec.ts
  - id: openwiki-source-0e959ffb83b41d7aae982abe
    resource: repo://tests/e2e/panel-objetos.spec.ts
  - id: openwiki-source-555fe60f70722da3d8252927
    resource: repo://tests/e2e/panel-ola2.spec.ts
  - id: openwiki-source-558d32d2c7f599abb54614a4
    resource: repo://tests/e2e/panel-papeles.spec.ts
  - id: openwiki-source-1bc5af2febe9e570a8ba86eb
    resource: repo://tests/e2e/panel-plantilla.spec.ts
  - id: openwiki-source-993f89ea470e9a6cd87d8250
    resource: repo://tests/e2e/panel-refrescos.spec.ts
  - id: openwiki-source-ea417dee8b5fd3c2b35d3972
    resource: repo://tests/e2e/panel.spec.ts
  - id: openwiki-source-cf5b98e1bd3f88dc420e4679
    resource: repo://tests/e2e/pie-directo.spec.ts
  - id: openwiki-source-c04b26872daa30d9d3f5983e
    resource: repo://tests/e2e/robots.spec.ts
  - id: openwiki-source-22571714391cf8b566f6ad43
    resource: repo://tests/e2e/seed/achievements.ts
  - id: openwiki-source-852937c3162cc100d2860b7b
    resource: repo://tests/e2e/seed/almanax.ts
  - id: openwiki-source-57882e039abf8b13e0b204d3
    resource: repo://tests/e2e/seed/checklist-cards.ts
  - id: openwiki-source-a9ba4f37c99dcf623c31a1f3
    resource: repo://tests/e2e/seed/checklists-index.ts
  - id: openwiki-source-2b41d7c025a0d947e6c1bbda
    resource: repo://tests/e2e/seed/checklists.ts
  - id: openwiki-source-f067f46680161e7515e65802
    resource: repo://tests/e2e/seed/dofus-guides.ts
  - id: openwiki-source-bd7392d65e8fc186a24c242a
    resource: repo://tests/e2e/seed/guides.ts
  - id: openwiki-source-2ce529f43cbd0bbbbfb93ae7
    resource: repo://tests/e2e/seed/pages.ts
  - id: openwiki-source-910a214cfde17480543ab29d
    resource: repo://tests/e2e/seed/redirects.ts
  - id: openwiki-source-8b0b9cc5ebf1012175c3d759
    resource: repo://tests/e2e/sistema.spec.ts
  - id: openwiki-source-153af485acd1231d85069139
    resource: repo://tests/e2e/smoke-acceso.spec.ts
  - id: openwiki-source-ed6de3dfacd8392cdffee62f
    resource: repo://tests/e2e/smoke-cache-cuentas.spec.ts
  - id: openwiki-source-8c939ecc0a193e86436aea76
    resource: repo://tests/e2e/smoke-panel.spec.ts
  - id: openwiki-source-a493eb920ff6a7f8859a6c69
    resource: repo://tests/e2e/smoke.spec.ts
  - id: openwiki-source-9c65b52c433aba335735dff5
    resource: repo://tests/e2e/temas.spec.ts
  - id: openwiki-source-ffbd2a66dcd49833dd7094eb
    resource: repo://tests/fixtures/dofusdb/items-unreferenced.json
  - id: openwiki-source-ba3f0fcedbfe897756d56965
    resource: repo://tests/fixtures/dofusdb/quests-steps.json
  - id: openwiki-source-f771f456156fbf6bde7862c2
    resource: repo://tests/fixtures/dofusdb/quests.json
  - id: openwiki-source-e57aa8deceed5152aa47af8a
    resource: repo://tests/integration/achievement-page-queries.test.ts
  - id: openwiki-source-4d4ac9e1e628bf6a685e4bf2
    resource: repo://tests/integration/achievement-pages.test.ts
  - id: openwiki-source-94af8b2504fe0807df781931
    resource: repo://tests/integration/cache-dependents.test.ts
  - id: openwiki-source-add53939213eca5f97813265
    resource: repo://tests/integration/comment-moderators.test.ts
  - id: openwiki-source-6c075afc076ebc8f82b84f46
    resource: repo://tests/integration/content-date.test.ts
  - id: openwiki-source-d91e399f54dd697aec2316f3
    resource: repo://tests/integration/correo-alertas.test.ts
  - id: openwiki-source-06010d6a24d5265d09a0000a
    resource: repo://tests/integration/database-disconnect.test.ts
  - id: openwiki-source-7da6adea234eeecb4f217f67
    resource: repo://tests/integration/delete-references.test.ts
  - id: openwiki-source-ba0c02c20c1203ccdd8a9159
    resource: repo://tests/integration/env.ts
  - id: openwiki-source-ff50f021366362730c72a7ac
    resource: repo://tests/integration/field-locks.test.ts
  - id: openwiki-source-0d562f55cf233f6efe20812a
    resource: repo://tests/integration/fixtures/database-disconnect.ts
  - id: openwiki-source-b8fa03948f9cc200c6b58fca
    resource: repo://tests/integration/fixtures/member-auth-harness.ts
  - id: openwiki-source-46cbabf1b3d2b7c36423da7e
    resource: repo://tests/integration/game-data-access.test.ts
  - id: openwiki-source-5f993b38460ffea34c1bef05
    resource: repo://tests/integration/game-items.test.ts
  - id: openwiki-source-450b6a23d7e25100eadc359f
    resource: repo://tests/integration/global-setup.ts
  - id: openwiki-source-c1a763f1b73857b38a438dd8
    resource: repo://tests/integration/guide-page-queries.test.ts
  - id: openwiki-source-9b9aa19981ab4e92bc16c5d6
    resource: repo://tests/integration/guide-route.test.ts
  - id: openwiki-source-1c14916aa5d794dc90f1b2c7
    resource: repo://tests/integration/guide-search-index.test.ts
  - id: openwiki-source-8f0065e4504cfadc651f72a5
    resource: repo://tests/integration/guide-single-quest-migration.test.ts
  - id: openwiki-source-a05ef2a55d368fdb59f7a36e
    resource: repo://tests/integration/item-picker.test.ts
  - id: openwiki-source-46074baefd663461719c4244
    resource: repo://tests/integration/legal-texts-migration.test.ts
  - id: openwiki-source-ac4e7288ab3ba74b8c2eb11c
    resource: repo://tests/integration/live-slugs.test.ts
  - id: openwiki-source-9b2d64af2f2fa6f4c44f8880
    resource: repo://tests/integration/member-access-matrix.test.ts
  - id: openwiki-source-cd74c8ccf19e6ce809aafb09
    resource: repo://tests/integration/member-account-data.test.ts
  - id: openwiki-source-382ffcf2155cdfb1f7c7f480
    resource: repo://tests/integration/member-adventures.test.ts
  - id: openwiki-source-314ca17217536b4987320a42
    resource: repo://tests/integration/member-avatar.test.ts
  - id: openwiki-source-460367b00ea2cb9194c29f50
    resource: repo://tests/integration/member-beta-panel.test.ts
  - id: openwiki-source-fa355ca59774981929db8729
    resource: repo://tests/integration/member-comments.test.ts
  - id: openwiki-source-faf638a075fad6fd1c320068
    resource: repo://tests/integration/member-deletion-races.test.ts
  - id: openwiki-source-d11cef09b8a521a394488934
    resource: repo://tests/integration/member-email-password.test.ts
  - id: openwiki-source-37fdeb92150390069bb60e93
    resource: repo://tests/integration/member-gone.test.ts
  - id: openwiki-source-b3a81193213c83a20403ab42
    resource: repo://tests/integration/member-grants.test.ts
  - id: openwiki-source-c2fc509e624d07f112d66375
    resource: repo://tests/integration/member-group-adversarial.test.ts
  - id: openwiki-source-f6ea0524621c21d0f974749d
    resource: repo://tests/integration/member-group-export.test.ts
  - id: openwiki-source-ec398b7197c9c294a160e275
    resource: repo://tests/integration/member-group.test.ts
  - id: openwiki-source-a4a4a226db3a99a91d7e7e14
    resource: repo://tests/integration/member-import-offer.test.ts
  - id: openwiki-source-50a7629935f98d2467da444d
    resource: repo://tests/integration/member-progress-imports.test.ts
  - id: openwiki-source-d138168f43730fbac7d504df
    resource: repo://tests/integration/member-progress.test.ts
  - id: openwiki-source-ed193abf846540e8248b57b0
    resource: repo://tests/integration/member-session-hint.test.ts
  - id: openwiki-source-02e332a67ede84efa25b8499
    resource: repo://tests/integration/member-session-limit.test.ts
  - id: openwiki-source-4176847578ce86d116aeaa13
    resource: repo://tests/integration/member-signup-atomic.test.ts
  - id: openwiki-source-89966f8ccf6159b14feb371e
    resource: repo://tests/integration/member-social.test.ts
  - id: openwiki-source-89dfd873787681d38c06ef6b
    resource: repo://tests/integration/member-step-note-drop.test.ts
  - id: openwiki-source-61ff029c8d4ef9925338d1c5
    resource: repo://tests/integration/member-team-checklists.test.ts
  - id: openwiki-source-14abdc4c8ac51f6b027b5572
    resource: repo://tests/integration/member-team.test.ts
  - id: openwiki-source-a6cdaab0cfeb9dcfe8511d62
    resource: repo://tests/integration/migrations.test.ts
  - id: openwiki-source-6021ce640693dcec468af31c
    resource: repo://tests/integration/need-key-sql-parity.test.ts
  - id: openwiki-source-5753af90697570a0ebcd954f
    resource: repo://tests/integration/needs-list-migration.test.ts
  - id: openwiki-source-af04d6dd2bdf9fdf9c68bf97
    resource: repo://tests/integration/panel-roles.test.ts
  - id: openwiki-source-fa1d682936b8d1cfebad59a7
    resource: repo://tests/integration/panel-search.test.ts
  - id: openwiki-source-dbcd0524c9464e05f7f54ade
    resource: repo://tests/integration/payload.ts
  - id: openwiki-source-978e127c73376b1f1968f44a
    resource: repo://tests/integration/planner-queries.test.ts
  - id: openwiki-source-2fcf072a4347fe9108d516d5
    resource: repo://tests/integration/public-revalidation.test.ts
  - id: openwiki-source-eed230c95a687b982688e308
    resource: repo://tests/integration/quest-guide-step-template.test.ts
  - id: openwiki-source-7b27bf36255a812248aa50e8
    resource: repo://tests/integration/quest-guides-access.test.ts
  - id: openwiki-source-cd6b88c691322659e364fdbf
    resource: repo://tests/integration/quest-guides-autofill.test.ts
  - id: openwiki-source-a1ceebf6ddd8d9e71ec23176
    resource: repo://tests/integration/refresh-achievements.test.ts
  - id: openwiki-source-1d413a1c9f24b6810283a923
    resource: repo://tests/integration/refresh-game-images.test.ts
  - id: openwiki-source-b851e65e44a5d48a33bfb854
    resource: repo://tests/integration/refresh-npcs.test.ts
  - id: openwiki-source-cbffdb2343060c99a7477cfa
    resource: repo://tests/integration/refresh-quests.test.ts
  - id: openwiki-source-be8f9db21c6131d562f9ffe1
    resource: repo://tests/integration/refresh-script-errors.test.ts
  - id: openwiki-source-298528b36bd97573076646d2
    resource: repo://tests/integration/remove-step-title-migration.test.ts
  - id: openwiki-source-d0257a6c432bf357aa672f18
    resource: repo://tests/integration/rest-limits.test.ts
  - id: openwiki-source-f4f637fe7c0ff45ea1a88a59
    resource: repo://tests/integration/site-counts.test.ts
  - id: openwiki-source-4dd973999113071907aa1dda
    resource: repo://tests/integration/support-kofi.test.ts
  - id: openwiki-source-4244ac2d5001271bd2048f96
    resource: repo://tests/integration/table-block.test.ts
  - id: openwiki-source-cb15629b981f292fdc846429
    resource: repo://tests/integration/users-lockout.test.ts
  - id: openwiki-source-5bc1bf3e63433094c2d46303
    resource: repo://tests/integration/zone-background.test.ts
  - id: openwiki-source-2d8ede14f19a3d075537d22e
    resource: repo://tests/integration/zone-backgrounds-script.test.ts
  - id: openwiki-source-c97208349d3670e6859982e4
    resource: repo://tests/unit/account-button.test.tsx
  - id: openwiki-source-6cc88d9a752f672929e67e87
    resource: repo://tests/unit/account-room-map.test.tsx
  - id: openwiki-source-fc0373d390a5c7f6162936b3
    resource: repo://tests/unit/achievement-map.test.ts
  - id: openwiki-source-9c14f95dbdd9ad40456ae276
    resource: repo://tests/unit/actions-pinned.test.ts
  - id: openwiki-source-27fb2b214f03db2bc38d493e
    resource: repo://tests/unit/billing-paddle.test.ts
  - id: openwiki-source-30c4951accc7105aba794b21
    resource: repo://tests/unit/billing-polar.test.ts
  - id: openwiki-source-d00bc1a8220306cbef7cfd3d
    resource: repo://tests/unit/blocked-crawlers-proxy.test.ts
  - id: openwiki-source-dd18b17836813a0482532d7e
    resource: repo://tests/unit/changelog-prs.test.ts
  - id: openwiki-source-32d243fc1b3c75f6d8fa3f97
    resource: repo://tests/unit/checklist-compact.test.ts
  - id: openwiki-source-23b0194389ae97f53b5c35d3
    resource: repo://tests/unit/checklist-overlay.test.tsx
  - id: openwiki-source-5725e0d36321b0c5eee90e65
    resource: repo://tests/unit/checklist-prerequisite-card.test.ts
  - id: openwiki-source-6fa90806f898567a1eb0ca24
    resource: repo://tests/unit/checklist-progress-tombstones.test.ts
  - id: openwiki-source-73ea7bfda884bee99bf9f111
    resource: repo://tests/unit/checklist-reset.test.ts
  - id: openwiki-source-6d6f143e311d323c60e6ebb7
    resource: repo://tests/unit/ci-workflow.test.ts
  - id: openwiki-source-12674467bec497be52f26749
    resource: repo://tests/unit/comment-rules.test.ts
  - id: openwiki-source-f43e89efd734c139c822e2f8
    resource: repo://tests/unit/compressed-cache.test.ts
  - id: openwiki-source-3fc2c02c456e1e51768c4446
    resource: repo://tests/unit/concurrency.test.ts
  - id: openwiki-source-48f917b48620153448bf28bb
    resource: repo://tests/unit/contrast.test.ts
  - id: openwiki-source-87e696b71aa72ac7a59e9139
    resource: repo://tests/unit/correo-webhook.test.ts
  - id: openwiki-source-66ee8c4949e282b4b8752ad3
    resource: repo://tests/unit/csp.test.ts
  - id: openwiki-source-3952946ec9612fea51e9bf6c
    resource: repo://tests/unit/data-cache-revalidate.test.ts
  - id: openwiki-source-bda8f3b4da96daa08b708e94
    resource: repo://tests/unit/dofus-index-page.test.tsx
  - id: openwiki-source-8e4c77b6d5256824de086256
    resource: repo://tests/unit/dofus-overlay.test.tsx
  - id: openwiki-source-a3f84ee2ce8ac19d2cd8550e
    resource: repo://tests/unit/dofus-shared-dungeons.test.ts
  - id: openwiki-source-6d0b180da63cba2175722ea9
    resource: repo://tests/unit/dofus-travel.test.tsx
  - id: openwiki-source-a4e8e375bf1e860ccc1fd9a1
    resource: repo://tests/unit/dofus-way.test.tsx
  - id: openwiki-source-5abe1ccdc91bc1443cbb73d2
    resource: repo://tests/unit/dofusdb-criterion.test.ts
  - id: openwiki-source-1a4d893bc4ddfe68ab2aff11
    resource: repo://tests/unit/dofusdb-map-quest.test.ts
  - id: openwiki-source-5168230ef1521672cbb49873
    resource: repo://tests/unit/dofusdb-quest-needs.test.ts
  - id: openwiki-source-3da4b4a0b727301694dfca60
    resource: repo://tests/unit/dofusdb-quest-rewards.test.ts
  - id: openwiki-source-e73350ef868f2379d51909ed
    resource: repo://tests/unit/dofusdb-write-concurrency.test.ts
  - id: openwiki-source-44d0dc3d1e7e424e92b0e8a7
    resource: repo://tests/unit/dofusdude-fetch-quest-data.test.ts
  - id: openwiki-source-f77cb11a8832f15f71885c51
    resource: repo://tests/unit/dofusdude-release.test.ts
  - id: openwiki-source-7753273eb94df389508b4ab7
    resource: repo://tests/unit/entrar-forms.test.tsx
  - id: openwiki-source-cc096a84abffdd7c7914f9c4
    resource: repo://tests/unit/flaky-reporter.test.ts
  - id: openwiki-source-a43a9e5ed45afaa192ecca23
    resource: repo://tests/unit/fonts.test.ts
  - id: openwiki-source-1858bf80cc470a797126e487
    resource: repo://tests/unit/footer-live.test.tsx
  - id: openwiki-source-0dce08d52a9be6f19ead446b
    resource: repo://tests/unit/game-components.test.tsx
  - id: openwiki-source-cd37c5a886e3aa1e214dad74
    resource: repo://tests/unit/game-data-collections.test.ts
  - id: openwiki-source-b0c03f191207160d51c403df
    resource: repo://tests/unit/game-data-revalidate.test.ts
  - id: openwiki-source-d830aa3f9e259fa24d550cd1
    resource: repo://tests/unit/game-items-endpoint.test.ts
  - id: openwiki-source-5b455bc07a2ea5b753758818
    resource: repo://tests/unit/group-ui.test.ts
  - id: openwiki-source-bb0747d86ef5cecbc4d85241
    resource: repo://tests/unit/guide-autofill.test.ts
  - id: openwiki-source-a245227c3cb5565abdfcd27a
    resource: repo://tests/unit/guide-form-fill.test.ts
  - id: openwiki-source-b7edf0af4f4ea6c94570e1ca
    resource: repo://tests/unit/guide-overlay-slot.test.tsx
  - id: openwiki-source-d0bb03e37a11a0837dbc448a
    resource: repo://tests/unit/guide-page-data.test.ts
  - id: openwiki-source-dd5291a4982829f40c5ff8af
    resource: repo://tests/unit/guide-rich-text-lists.test.tsx
  - id: openwiki-source-370a28394853aa759ef3e677
    resource: repo://tests/unit/guide-route.test.ts
  - id: openwiki-source-85e63acb1252624b63be77af
    resource: repo://tests/unit/guide-summary.test.ts
  - id: openwiki-source-10273bd8a50f9793cd32bad1
    resource: repo://tests/unit/header-scenes.test.ts
  - id: openwiki-source-19cc7586a735dfddff60c63a
    resource: repo://tests/unit/hidden-has-css.test.ts
  - id: openwiki-source-2ef6e78de90da7d2ae0cc4d0
    resource: repo://tests/unit/import-checklist-progression-anchors.test.ts
  - id: openwiki-source-422d380dc9769f33f3d795bf
    resource: repo://tests/unit/import-checklist-progression-numbering.test.ts
  - id: openwiki-source-ae709d63dfb187509d920ed6
    resource: repo://tests/unit/import-checklist-progression.test.ts
  - id: openwiki-source-4f4ba6ac64f958915ab4b1da
    resource: repo://tests/unit/inline-css.test.ts
  - id: openwiki-source-7b961fe237cfc0a28f12a46d
    resource: repo://tests/unit/item-picker-model.test.ts
  - id: openwiki-source-fa116a65b4372e5ed4e7b701
    resource: repo://tests/unit/legal-page.test.tsx
  - id: openwiki-source-76b373a8d442ad4c95cdc9d3
    resource: repo://tests/unit/lost-letters.test.ts
  - id: openwiki-source-c27b276344b04dcf9b8e5864
    resource: repo://tests/unit/media-file-redirect.test.ts
  - id: openwiki-source-0cc02dca328adfc6121cfee5
    resource: repo://tests/unit/member-auth-options.test.ts
  - id: openwiki-source-564c1ec95394687b2677d25c
    resource: repo://tests/unit/member-client-ip.test.ts
  - id: openwiki-source-dbbb20c371c29b232fe012ab
    resource: repo://tests/unit/member-email-outbox.test.ts
  - id: openwiki-source-351aee394ed501509f4a7624
    resource: repo://tests/unit/member-entitlements.test.ts
  - id: openwiki-source-8a3a47413ad6f3cf5533f321
    resource: repo://tests/unit/member-flags.test.ts
  - id: openwiki-source-23c863bf699b3defbd3a8007
    resource: repo://tests/unit/member-group-join.test.tsx
  - id: openwiki-source-5bed12481037f3afc5e951c6
    resource: repo://tests/unit/member-group.test.ts
  - id: openwiki-source-0459752c34878b3a1bcd0a74
    resource: repo://tests/unit/member-require.test.ts
  - id: openwiki-source-e296622f948b01c525761655
    resource: repo://tests/unit/metalogros-anchor.test.ts
  - id: openwiki-source-ba586d7ff18fe69fca7e3c65
    resource: repo://tests/unit/need-notes.test.ts
  - id: openwiki-source-eddcee4227f155d67646a349
    resource: repo://tests/unit/news-seen.test.tsx
  - id: openwiki-source-67452f235b82747d7c619026
    resource: repo://tests/unit/offline-sw.test.ts
  - id: openwiki-source-ad1aae41bcb391b9cf3a47d9
    resource: repo://tests/unit/overlay-search.test.tsx
  - id: openwiki-source-9442adba24f85ce68f819990
    resource: repo://tests/unit/page-outline.test.ts
  - id: openwiki-source-c37468b2cd395ca6f92ba8f6
    resource: repo://tests/unit/panel-writing-kit.test.tsx
  - id: openwiki-source-db40b679c6b9755b69868403
    resource: repo://tests/unit/payload-form-helpers-patch.test.ts
  - id: openwiki-source-4099f4e6326fbad2b7a0aa08
    resource: repo://tests/unit/perfil-island.test.tsx
  - id: openwiki-source-1d5876346c3b49efb9a70584
    resource: repo://tests/unit/personaje-imports.test.tsx
  - id: openwiki-source-79be0c8bccb12992b5208e24
    resource: repo://tests/unit/planner-before.test.ts
  - id: openwiki-source-2e8b43de992f931b8a241a14
    resource: repo://tests/unit/planner-shopping.test.ts
  - id: openwiki-source-6dc0247a93b3c932be6710b1
    resource: repo://tests/unit/progress-import.test.ts
  - id: openwiki-source-c96364b0d8e6a4735227ae1b
    resource: repo://tests/unit/progress-imports-client.test.ts
  - id: openwiki-source-5c8d21eddde18b91e19a7b12
    resource: repo://tests/unit/progress-sync-guest.test.ts
  - id: openwiki-source-fbf6b6396261c9123e914a15
    resource: repo://tests/unit/progress-sync.test.ts
  - id: openwiki-source-e2201f7458144d68c4449dfc
    resource: repo://tests/unit/proxy-csp.test.ts
  - id: openwiki-source-b1b1ea133706af1135d07339
    resource: repo://tests/unit/public-change.test.ts
  - id: openwiki-source-a8cc125d278c5124cc6c782a
    resource: repo://tests/unit/quest-end-card.test.tsx
  - id: openwiki-source-ae7421f61722d14d3413a918
    resource: repo://tests/unit/quest-guide-blocks.test.ts
  - id: openwiki-source-1970468d3fcc651d5071b312
    resource: repo://tests/unit/quest-guides-collection.test.ts
  - id: openwiki-source-6678095e74d244708e64ddd4
    resource: repo://tests/unit/quests-collection.test.ts
  - id: openwiki-source-6d7290acd85912e8a5ebb6cc
    resource: repo://tests/unit/railway-config.test.ts
  - id: openwiki-source-1351e09db98ec93252501857
    resource: repo://tests/unit/section-pages-panel.test.ts
  - id: openwiki-source-a768e820e78cd4215f3d23bb
    resource: repo://tests/unit/security-headers.test.ts
  - id: openwiki-source-76c8c671f368baddd4f36987
    resource: repo://tests/unit/sentry-scrub.test.ts
  - id: openwiki-source-51387f5a418e2fa616a7212f
    resource: repo://tests/unit/shared-until.test.ts
  - id: openwiki-source-8ee204bac961797c52d4814a
    resource: repo://tests/unit/shot-coordinates.test.ts
  - id: openwiki-source-a2796d58a6f59336ef40d234
    resource: repo://tests/unit/site-live.test.ts
  - id: openwiki-source-252aed3da80ab24fac288bb7
    resource: repo://tests/unit/site-shell.test.tsx
  - id: openwiki-source-29c8bcc6063bca00dd49ae09
    resource: repo://tests/unit/smoke-access.test.ts
  - id: openwiki-source-5aa24ca81d57174a70968ace
    resource: repo://tests/unit/start-script.test.ts
  - id: openwiki-source-56eed4e45701ea6820d33662
    resource: repo://tests/unit/test-database-env.test.ts
  - id: openwiki-source-ca22a46c7864184d49dc01b8
    resource: repo://tests/unit/theme.test.ts
  - id: openwiki-source-d06948302d69517a1c352582
    resource: repo://tests/unit/title-links.test.ts
  - id: openwiki-source-ec6f86966a8f8c08cdb73603
    resource: repo://tests/unit/ui-components.test.tsx
  - id: openwiki-source-362e53ee10b95ea02f1d730b
    resource: repo://tests/unit/vitest-coverage.test.ts
  - id: openwiki-source-3cc3bac17c893a0f803fb3a1
    resource: repo://tests/unit/wait-for-database.test.ts
  - id: openwiki-source-79f2d498d0839f503374095e
    resource: repo://tests/unit/world-map-camera.test.ts
  - id: openwiki-source-b58f839a189d87a7e1f37d39
    resource: repo://vitest.config.mts
  - id: openwiki-source-d90bc5964fd6602315ea2005
    resource: repo://vitest.coverage.mts
  - id: openwiki-source-57da85ca1bb457973a5594ff
    resource: repo://vitest.integration.config.mts
generated: { by: "claude-code", at: "2027-01-02T09:00:25.731Z" }
verified:
  - by: openwiki/0.4.3
    at: 2027-01-02T09:00:25.731Z
---

# Test suites

The repo works test-first (AGENTS.md: strict TDD). There are six suites. All of them run in CI except smoke, which runs after deploys. The seventh, the import golden pages (`pnpm test:import`), left on 2026-12-25 with the Squarespace importer it pinned.

| Suite | Command | Runner | Location | Needs |
|---|---|---|---|---|
| Unit | `pnpm test` | Vitest | `tests/unit/` | Nothing |
| Integration | `pnpm test:integration` | Vitest | `tests/integration/` | Postgres, migrations |
| E2E | `pnpm test:e2e` | Playwright | `tests/e2e/` | Production build, Postgres, migrations |
| Dev environment | `pnpm test:e2e:dev-gate` | Playwright | `tests/e2e-dev-gate/` | Same build, `APP_ENV=dev` |
| Smoke | `pnpm test:smoke` | Playwright (`@smoke` subset) | `tests/e2e/` | A local server, or a deployed URL |
| Budgets | `pnpm test:lhci` | Lighthouse CI (`scripts/lhci.ts`) | `lighthouserc.cjs` | Production build, Postgres, migrations, Chromium |

## Unit

`vitest.config.mts` runs `tests/unit/**/*.test.{ts,tsx}` in the Node environment, with `vite-tsconfig-paths` so `@/…` imports work. Unit tests target the pure resolvers and builders that take an `env` record, which is why most server logic is written that way:

- configuration: `database-url` (including `isLocalDatabaseUrl`), `media-storage`, `sentry-options`, `railway-config` (evaluates `.railway/railway.ts` for each environment, including the `Postgres` 17 service, sleeping in dev and never in production, the web's `DATABASE_URL` reference without a direct URL, and the production `db-backup` cron with its 5000 MB backups volume, whose whole script it runs in a temporary folder with fake `pg_dump` and `curl`: the dump, the upload to R2 with its retries, the pending uploads of the two previous days, and the Sentry check-in on success and on every failure), `next-config`, `test-database-env`;
- behavior: `health` (the liveness check never touches the database), `ready` (the database check, with a fake pool and timers), `dev-gate` (dev detection and the proxy's `noindex`), `robots` (including the sitemap pointer), `site-origin` (`siteUrl`), `css-units` (rem sizes and data-only inline styles across `src`), `ci-scope` (which CI jobs a change selects), `theme`, `mode-script`, `mode-toggle-strings`, `users-collection` (the pinned login lockout), `media-collection` (sizes and `gameAsset`), `media-regenerate` (`pnpm media:sizes`: refusals and where originals are read from), `quests-collection` (including the zone, achievement, `rewards` and `needs` groups), `game-data-collections` (the `items`, `monsters` and `npcs` fields, including the optional `superTypeId` on items, the imported `image` on items and monsters, and the «Corrección de Torre» wrapper with `correctableAccess`; `subareas` read by anyone, edited only by an administrator, with its zone background fields and `scopeSubAreaWrite`), `script-guard` (`databaseScriptRefusal`: local runs, `--production` and `--remote`);
- quest guides: `quest-guides-collection` (fields in order, with the single, optional `quest` relationship first and in the main area, the needs group and the note components, versions, the `fillFromQuest` hook, `validateGuideTitle`, `validateGuideSlug`, `validateSlug`, the access functions and `dropEmptyStepsOnPublish` as the last `beforeValidate` hook), `quest-step-template` (the 15 empty steps a new guide starts with and which of them publishing drops), `quest-guide-blocks` (each body block's fields, `validateVideoUrl`, which accepts only YouTube video links, the fight block, and the step block without a title and with `validateStepCoordinate`), `guide-slug` (reserved slugs), `guide-preview` (preview URLs and origin), `revalidate-guides` (the cache-expiring hooks), `guide-summary` (Torre's summary format checked against the parsed Squarespace pages of quests 1977, 1976 and 1433, the minimum level read only from a `PL>` the criterion always requires, the needed items without quest items, the fill rules and every note state), `guide-form-fill` (the live form fill planned from the empty fields, and only the fields still empty after the slug check filled, so what Torre types meanwhile stays) and `guide-autofill` (slugs, slug suffixes, the SEO templates and the 160-character cut, never touching written fields, and `linkedQuestId`). See [Writing a quest guide](../cms/guide-authoring.md#tests);
- guide page: `guide-page-data` (header data with "Misión k de n", a «Necesitarás» note that repeats a shown item left out, or merged into one row with the note's quantity when Torre wrote another, the body split into introduction, steps and closing, image priority, the next quest card, SEO), `guide-step-nav` (anchors and the step pin) and `guide-body` (`.test.tsx`: rich text rendering, blocks, fights and steps, and how each screenshot shows: boxed, tall or, when very small or very wide, as it is). See [Public quest guide page](../frontend/guide-page.md#tests);
- achievements: `achievement-game-collections` and `achievement-editorial-collections` (the four collections' fields, access, drafts, state, hooks and panel notes), `achievement-dofusdb-values` (`groupSection`, `fillFromValues`, the note text), `dofusdb-values-endpoint` (status codes of `/api/dofusdb-values`), `achievement-page` (the achievement page view model), `achievement-components` (`.test.tsx`: its parts), `metalogros-index` and `metalogros-search` (the index view model and its search). See [Achievement data model](../achievements/achievement-data.md#tests), [Achievement page](../achievements/achievement-page.md#tests) and [Metalogros index](../achievements/metalogros-index.md#budget-and-tests);
- site shell and home: `site-search` (the shared search engine, its limits, highlighting, one index request and the lazy `import()` boundary), `search-index-endpoint` (gzip and cache headers), `site-shell` (`.test.tsx`: the nav data, header and footer, including the «Próximamente» sections left out of the header, the phone menu and the footer, the Dofus in preparation, the «Ver todas las guías de Dofus» link, and the Checklists scene and phone menu listing the checklists in the home's order), `site-live` (`liveState`), `home-hero` and `home-sections` (`.test.tsx`: the home page: the world map with each zone's card in the HTML, the guide example, the class picker, each published checklist in the lineup's order with its sheet, the tools and the live strip). See [Site header, footer and search](../frontend/site-shell-and-search.md#tests) and [Home page](../frontend/home-page.md#tests);
- game data refresh: `dofusdude-release` (the newest complete dofusdude release, skipping one published halfway such as 3.8.3.7 and saying so, failing with no complete release or when GitHub fails to answer about a file; a file downloaded from its release, a 503 or a network cut retried with a longer wait each time, no retry on a 404, and giving up after the default or the asked `retries`), `dofusdude-game-rows` (`gameRows` reading each row with its class, unconfused by braces, brackets, quotes or slashes inside a text, failing when a field is missing, the file has no rows or is cut; `gameTexts` giving the Spanish text of an ID or null), `dofusdude-fetch-quest-data` (quests with their name, levels, criterion and staged rewards, objective texts assembled in the game's order, what a quest asks for from recipes without counting an ingredient twice, only the NPCs and maps a quest names, items with their type and supertype, monsters' boss and archmonster bits and sorted subareas), `dofusdude-quest-need` (`questNeed` not asking for a piece the quest itself has you craft, counting once an item of the start criterion that is also delivered, leaving out the game's internal marks), `dofusdude-images` (`tarFiles` and the release's icons fetched in one download, repeated whole when cut, failing and naming the missing archive; `itemIcons` asking dofusdude's API for each item's icon), `game-data-lost-rows` (`lostRowsError`: a run stops when more than 2 % of a collection, or more than 5 rows of a small one, would no longer come from the game, and rows already missing do not add up), `dofusdb-criterion` (`requiredTerms`: the terms joined by `&` at the top level or inside `&`-only brackets, nothing from a level with `|`, nothing for an empty criterion), `dofusdb-map-quest` (names, start positions, zone, achievement, rewards and needs from the steps, and the prerequisite rule), `dofusdb-quest-rewards` (the level-200 XP and kamas formula against Torre's and dofusdb.fr's figures, the XP range, per-step flooring, the last reward entry, items and IDs), `dofusdb-npc-render` (render URLs and keys), `dofusdb-quest-needs` (which objectives count, the larger-quantity rule between `need.items` and deliveries, `walksMaps`), `dofusdb-map-achievement` (objectives, alternatives, the experience of Torre's pages, rewards for level 200, `countsFor`), `dofusdb-game-images` (the 128 px image URL and the per-image key) and `dofusdb-write-concurrency` (`DOFUSDB_WRITE_CONCURRENCY`: empty gives the default, which stays below pg's pool of 10, a positive integer is read, and `0`, `-2`, `1.5` and `ocho` throw);
- shared helpers: `concurrency` (`mapWithConcurrency` keeps input order, never runs more than `limit` tasks, runs them one by one with `limit` 1, rejects with the first error once running tasks settle without starting more, handles an empty list, and rejects a `limit` below 1 or not an integer);
- what is left of the Squarespace importer: `import-dom` (`releaseDom`, used by the checklist import) and `import-rich-text` (HTML to Lexical through Payload's editor). The importer's own unit tests (page parsing, the page-to-guide conversion, fight lists, image downloads) were retired with it on 2026-12-25;
- design system: `ui-components` and `game-components` (`.test.tsx` files that render each component with `renderToStaticMarkup` and check its markup, accessible names, hit targets and empty states; see [Design system components](../frontend/design-system-components.md)), `amount` (`.test.tsx`: the U+202F thousands separator), `coordinates`, `display-format` and `video-url` (the guide display helpers), `theme-css` (every semantic token is re-declared for nested `data-theme`/`data-mode`), `fonts` (Rowdies as the only preload, Montserrat's weights from one variable file loaded without preload, Lilita One on demand, with `next/font/local` mocked, and no file importing `next/font/google`), `emblem` (`.test.tsx`: the emblem, its standalone SVG and the committed favicon) and `design-catalog` (when `/sistema` opens);
- Dofus guides: `dofus-guides-collection` and `dofus-guides-index-global` (fields, access, the shared slug space, the hidden import snapshot, the global's intro), `dofus-guide-page` (the view model), `dofus-index-view`, `dofus-index-page` and `dofus-index-progress` (`.test.tsx`) and `dofus-nav` (the index scene and cards, filters, search and menu items), `dofus-shared-dungeons` and `dofus-scene-ready`, the guide's path (`dofus-way`, `dofus-path-view`, `dofus-path-start`, `dofus-path-progress`, `dofus-steps`, `dofus-trail`, `dofus-places`, `dofus-guide-markup` and `dofus-travel`, which carries the egg, its place and its name from the index to the guide), `dofus-overlay` (`.test.tsx`: the path over the game) and `revalidate-guides` (which cache tags each hook expires). See [Dofus guide data model](../dofus-guides/dofus-guide-data.md).
- checklists: `checklists-collection`, `checklist-page`, `checklist-components` and `checklist-island` (`.test.tsx`), `checklist-details` and `checklist-details-query`, `checklist-list` and `checklists-index`, `checklist-progress`, `checklist-progress-parity` (the same results as the old app's engine), `checklist-legacy` and `legacy-objective-indices` (old browser keys), `checklist-step-ids`, `checklist-segment-rules`, `checklist-weights`, `checklist-quest-graph`, `checklist-helpers`, `checklist-backup-age`, `derive-checklist`, `dofusdb-quest-stages` and `import-checklist-map` (the checklists import); `tests/unit/helpers/nebuloso.ts` builds the shared Nebuloso data. See [Checklist data and import](../checklists/checklist-data.md), [Checklist page and index](../checklists/checklist-page.md) and [Checklist progress engine](../checklists/progress.md);
- panel: `admin-panel-config`, `admin-components` (`.test.tsx`), `admin-row-labels`, `admin-locked-row`, `admin-references`, `admin-slug-problem`, `delete-guard` and `users-first-account` (roles, labels, custom components, locked fields and the delete guards). See [Admin panel](../cms/admin-panel.md);
- redirects and SEO: `redirect-table`, `legacy-redirects-proxy`, `stub-redirects` and `sitemap`. See [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md);
- achievement additions: `achievement-dungeons` (dungeon bosses in «Necesitarás en total»);
- motion: `view-transition` (`smoothUpdate` with a type, without view transitions, with reduced motion and with a callback-only browser; see [Styles, tokens and site shell](../frontend/styles-and-shell.md#motion)), `tilt` (the shared tilt of posters and Dofus cards) and `ambience` (the particle layer);
- newer features: `pages-collection` and `site-pages` (standalone pages); `site-copy`, `site-copy-globals`, `site-copy-seed` and `index-texts` (the site copy globals); `slug-redirects`; `torre-correction`, `game-data-refresh-endpoint`, `refresh-game-data-summary` and `refresh-row-failures` (corrections and refresh runs); `checklist-road`, `checklist-road-ui`, `checklist-progress-todos`, `import-checklist-todos` and `checklist-souls-nav` (the rush checklist and souls navigation; the Dofus road also on a single-Dofus checklist, in the strip only); `dofus-egg` and `dofus-index-island` (the `/guias-dofus` island's import graph); `admin-block-thumbnails`; and `playwright-projects` (panel specs run in their own one-worker project).
- color design and themes: `theme` and `mode-script` (Amakna and Arcano free, Bonta, Brâkmar and Ocre falling back to Amakna without the entitlement, Amakna by default, both cookies and the separate Premium hint cookie), `theme-picker` (`.test.tsx`), `theme-color` (the browser bar color per theme and mode), `theme-css` (hue and token contrast), `callout-fill` (each callout keeps its hue and its ink passes 4.5:1), `achievement-sheet-rule` (the sheet's rule at 3:1 in every theme and mode), `admin-colors` (the panel's Arcano colors match `theme.css`), `dofus-egg-line` (the Dofus card borders at 3:1), `meta-parts` (`.test.tsx`), `print-css` (the print stylesheet), `error-pages` (`.test.tsx`) and `checklist-progress-state` (`data-ck-state`). See [Theme and mode](../frontend/theme-and-mode.md) and [Styles, tokens and site shell](../frontend/styles-and-shell.md);
- zone background: `zone-background` (subarea, map pick, watermark crop), `zone-background-layer` (`.test.tsx`), `zone-background-fields` and `zone-veil` (text and rule contrast over the veil). See [Zone background](../frontend/zone-background.md);
- tooling: `commit-msg` (runs the git hook script), `gga-review-hook` (the gga hook pins the review model), `review-release` (the `pnpm review:release` planning: file selection, batches, prompt, verdict and report; see [Release review](../workflows/release-review.md)), `lighthouse-ci` (the `lighthouserc.cjs` assertions, `LHCI_PORT` and `lhciEnv`; see [Performance budgets](performance-budgets.md)), `release-workflow` (what `release.yml` deploys) and `next-compression` (Next gzips route handlers).
- sharing and dates: `share-card`, `share-card-image`, `json-ld`, `content-date` and `updated-date` (`.test.tsx`). See [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md#tests);
- analytics and links: `umami` (see [Analytics with Umami](../operations/analytics.md#how-the-tests-keep-it-off)); `site-links` (`resolveSiteLink`) and `external-links` (`.test.tsx`: links to other sites open in a new tab);
- newest pages and blocks: `guide-table` and `guide-table-render` (`.test.tsx`: the table block), `search-page` (`.test.tsx`: `/buscar`), `checklist-search`, `checklist-search-placeholder` (the long or short search placeholder) and `media-static-dir` (the media folder of each test database).
- ISR, proxy and panel (2026-12): `static-pages` (the home page and indexes render nothing at build time and answer 404 below their own address), `canonical-host-proxy`, `proxy-unknown-slug`, `public-image-headers`, `clear-data-cache`, `copy-build`, `preview-bar` (`.test.tsx`), `cache-size` and `cache-size-documents` (every cached document read warns before Next's 2 MB limit), `panel-nav`, `panel-search`, `list-columns`, `list-cells` (`.test.tsx`), `achievement-paths`, `achievement-route-model`, `achievement-pages-editor`, `quest-place`, `quest-picker-search` and `quest-pick-button`. See [Request pipeline](../architecture/request-pipeline.md), [Admin panel](../cms/admin-panel.md) and [Achievement data model](../achievements/achievement-data.md).
- latest additions: `import-checklist-progression`, `import-checklist-progression-anchors`, `-checks`, `-links`, `-needs` and `-numbering` (the progression checklist import; see [Progression checklist import](../data/progression-checklist-import.md)), `lost-letters` (slugs that lost their «ñ»; see [Redirects and SEO](../operations/redirects-and-seo.md#tests)), `shot-coordinates` (coordinates moved onto their screenshots; see [Guide page](../frontend/guide-page.md)), `checklist-compact` (the checklist page's cached data stays under 1.5 MB for a 300-step checklist, renders the same as the full data and keeps only what the prerequisite cards draw of the achievement icons; see [Checklist page](../checklists/checklist-page.md)) and `metalogros-anchor` (old metalogro anchors; see [Metalogros index](../achievements/metalogros-index.md#budget-and-tests)).
- panel writing aids, caches and operations (2026-12-04): `panel-writing-kit` (`.test.tsx`: tab help lines, the «Datos técnicos» fold, the context card's lines), `site-copy-fields` (the copy fields' state under each field and where each home group shows), `section-pages-panel`, `site-pages-preview` and `page-admin` (`.test.tsx`: the editor shared by standalone, class and dungeon pages and its Google and address previews; see [Standalone pages](../pages/standalone-pages.md#tests)), `checklist-admin-collection`, `checklist-admin-helpers` and `checklist-admin-components` (`.test.tsx`: the checklist form's tabs, segment kind help and the NPC slider), `dofus-admin-editor` and `dofus-admin-card` (`.test.tsx`: the Dofus guide form and its card preview), `achievement-groups-panel` and `metalogro-admin` (`.test.tsx`: the metalogro form and its representative art), `quest-admin` and `game-data-admin` (`.test.tsx`: where a quest is used and `DofusDbSays`; see [Torre corrections to DofusDB data](../data/torre-corrections.md)), `checklist-page` (the checklist header's title, egg, color and breadcrumb), `data-cache-revalidate` (the data cache lasts a day for every tagged read) and `game-data-revalidate` (a saved Torre correction and the end of «Traer ahora» expire the list and data tags of the pages that show game data, while a script without an account expires nothing), `blocked-crawlers-proxy` (the 403 for blocked crawlers; see [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md#tests)), `media-file-redirect` (the 301 from `/api/media/file`; see [Media storage](../media/storage.md)) and `start-script` (the options of `pnpm start`; see [Deployment and releases](../operations/deployment.md)).
- additions since 2026-12-04: `checklist-prerequisite-card` (`prerequisiteParts` splits Torre's prerequisite text into zone, title, detail and optional without changing it; `prerequisiteLook` picks the quest, achievement, jobs or spell icon and the guide or achievement page it links), `alignment-quest-numbers` (`numberAlignmentLists` takes «Bonta:» or «Brakmar:» out of its list and numbers the quests from the page's first number, leaves other lists alone and changes nothing on a second pass; `ALIGNMENT_FIRST_NUMBER` splits each side's 100 quests ten per rank page; see [Achievement page](../achievements/achievement-page.md)) and `guide-rich-text-lists` (`.test.tsx`: a numbered list keeps its start and the digit count of its largest number; see [Design system components](../frontend/design-system-components.md)).
- additions of 2026-12-07 and 2026-12-08: `title-links`, `rich-title-links` and `links-audit` (published-title links, own-site links and the production links audit; see [Published-title links and links audit](../frontend/title-links.md#tests)); `need-notes` (`needKey` ignoring punctuation, quotes and extra spaces but not numbers) and `dofus-data-note-items` (the Dofus guide's reward items surviving the JSON round trip of `unstable_cache`); `guide-rich-text-cities` (`.test.tsx`, happy-dom: «Bonta:» and «Brakmar:» paragraphs with a list below drawn as city panels, and text left as written otherwise); `checklist-progress-tombstones` (unmarking a quest, prerequisite, item, soul or step, or resetting, leaves a timed removal mark that is saved, read and carried in the backup file, so merging with an older copy in any order never brings it back; marking again later wins, a tie goes to the mark, reads ignore the marks, progress saved before them reads and saves byte for byte, keys such as `__proto__` stay plain keys, and undo restores exactly what it removed; see [Checklist page](../checklists/checklist-page.md)); `game-items-endpoint` and `item-picker-model` (the panel's item picker: `GET /api/game-items/search` and `POST /api/game-items/pick` answer only a panel session and keep a database failure out of the response; see [Item picker](../cms/dofusdb-item-picker.md#tests)); `security-headers`, `csp` and `proxy-csp` (the security headers and the blocking policy, with Turnstile only on `/entrar`; see [Security headers and Content-Security-Policy](../operations/security-headers-and-csp.md#tests)); `sentry-scrub` (the Sentry scrubber, including the tokens of reset and verification links, which become «[token]»; see [Error monitoring](../operations/error-monitoring.md#tests)); `smoke-access` (`accessHeaders`, `isAppRequest` and `withoutAccessSecret`: the Access token sent complete or not at all, only to the site's own origin, and its secret kept out of what is logged); and `wait-for-database` (the pre-deploy wait for the database; see [Deployment and releases](../operations/deployment.md)).
- members, billing and caches (2026-12-10): `member-flags`, `member-auth-options`, `member-auth-route`, `member-auth-cache`, `member-me-route`, `member-api-reserved`, `member-client-ip`, `member-social`, `member-migration`, `member-viewer-isr` and `sign-up-consent` (`.test.tsx`) (the accounts behind `MEMBERS_ENABLED`; see [Member accounts and sign-in](../members/accounts-and-auth.md)); `member-email`, `member-email-outbox`, `member-email-resend` and `member-email-e2e-projects` (the mail transports, and that each `cuentas-*.spec.ts` runs only in its own Playwright project); `member-entitlements`, `member-grants-actions`, `member-grants-config`, `member-grants-view` (`.test.tsx`), `billing-config`, `billing-paddle` and `billing-polar` (see [Premium entitlements and billing](../members/premium-and-billing.md)); `member-progress-entries`, `progress-sync`, `progress-sync-entries`, `progress-sync-start`, `progress-sync-signout`, `progress-import`, `progress-import-dialog` (`.test.tsx`), `progress-imports-client` (the client of the import batch routes), `progress-sync-guest` (the browser's set-aside progress), `checklist-progress-merge` and `checklist-progress-write-listener` (see [Account progress sync](../members/progress-sync.md)); `account-button` and `account-slot` (`.test.tsx`: the header's account entry); `public-change` (what a save changes for a visitor and which cache tags it expires; see [Cache revalidation on publish](../architecture/cache-revalidation.md)); `home-notice` (Torre's notice on the home page); and `payload-form-helpers-patch`, `payload-ui-getdata-patch` and `admin-form-state-selectors` (the patched Payload form helpers return exactly what the originals did, and the checklist form's selectors walk the form once per state).
- member screens, comments and email (2026-12-11 to 2026-12-13): `member-require`, `member-next-path`, `member-layouts`, `member-auth-api`, `entrar-api`, `entrar-validation`, `entrar-forms` and `entrar-recovery` (`.test.tsx`, with `tests/unit/helpers/entrar-dom.tsx`) (the guards, the safe `next` path and the `/entrar` screens; see [Member screens](../members/member-screens.md)); `perfil-rules`, `perfil-island`, `profile-name`, `member-character`, `breeds`, `personaje-card`, `personaje-imports` (`.test.tsx`: the «Importaciones» section), `privacidad-components` and `privacidad-device` (the `/cuenta` tabs, the character and the sessions list); `member-beta-testers` (the panel's beta list); `comment-rules`, `comments-island-logic`, `comments-section`, `comment-actions`, `admin-comments-queue`, `comments-view` and `comments-queue-overlap` (`.test.tsx` where they render) (comments and their moderation queue; see [Quest guide comments](../members/quest-comments.md)); `correo-quota`, `correo-webhook` and `http-body` (the Resend quota alerts, the signed bounce webhook and the size-limited body reader); `analytics-track` (`track()` dropping values with `@`; see [Analytics](../operations/analytics.md)); and `mode-system` and `appearance-card` (`.test.tsx`) (the system mode preference and the «Apariencia» card; see [Theme and mode](../frontend/theme-and-mode.md)).
- ads, panel host, sign-up limits and CDN purge (2026-12-14 and 2026-12-15): `ads`, `ad-networks`, `ads-global`, `ads-layout`, `ads-txt-route` and `ads-migration` (the ads loader script, the networks list and its script parsing, the «Publicidad» global, the layout tag and `/ads.txt`; see [Advertising](../operations/advertising.md)); `panel-host`, `panel-host-proxy` and `panel-host-users` (the panel on its own host; see [Panel host](../operations/panel-host.md)); `member-signup-cap` and `admin-devices-view` (`.test.tsx`; see [Sign-up limits and account blocks](../members/sign-up-limits-and-blocks.md)); `cdn-purge` (emptying the CDN after a save); `same-secret` (`sameSecret` refuses another value of any length or an empty one); and `actions-pinned` (every third-party action a file under `.github/` uses is pinned to a full commit SHA, not a movable tag).
- Premium features (2026-12-16 to 2026-12-18): `premium-lock`, `premium-page` and `plan-card` (`.test.tsx`: the lock that sends to `/premium`, the plan page and the «Suscripción» card), `account-tabs-premium`, `sessions-card-plan` (`.test.tsx`), `session-limit-config`, `member-session-limit` and `member-closed-sessions` (the device limit on free accounts and the closed-session note; see [Premium entitlements and billing](../members/premium-and-billing.md)); `personajes-list`, `account-button-characters`, `checklist-character-ui` and `progress-sync-switch` (the character list and switching characters; see [Characters](../members/characters.md)); `checklist-souls-counter` (`.test.tsx`: the Premium soul counter); `quest-done`, `quest-done-island`, `account-button-hechas`, `resume-record` and `resume-island` (marking a quest as done from its guide, and «Seguir donde ibas»); `compact-mode` and `guide-overlay` (`.test.tsx`; see [Compact mode and the in-game overlay](../frontend/compact-mode-and-overlay.md)); `offline-assets`, `offline-copies`, `offline-sw`, `offline-sync`, `saved-guides-page` and `saved-guides-ui` (saved guides and the copies `public/sw.js` serves without a connection; see [Saved guides and offline reading](../members/saved-guides-and-offline.md)); `member-notes` and `member-notes-island` (see [Step notes](../members/step-notes.md)); `member-team-query`, `team-island` and `account-button-equipo` (see [Team progress](../members/team-progress.md)); and `planner-client-logic`, `planner-entry-points`, `planner-island`, `planner-route` and `dofus-quest-rows` (see [Dofus planner](../members/dofus-planner.md)).
- Premium features (2026-12-18 to 2026-12-20): `member-group`, `group-migration`, `group-ui`, `group-ui-start` and `member-group-card` (`.test.tsx`) (checklist groups: the rules and codes, the migration, the group layer on a checklist and the account card; see [Checklist groups](../members/checklist-groups.md)); `planner-shopping`, `planner-before` and `dofus-guide-dungeon-entries` (the planner's shopping list, the «Antes de empezar» stop and the dungeons a Dofus guide asks for; see [Dofus planner](../members/dofus-planner.md)); `quest-end-card` (`.test.tsx`: the quest guide's end card with «Hecha») and `guide-overlay-slot` (`.test.tsx`: the «Encima del juego» slot in the guide header; see [Quest guide page](../frontend/guide-page.md)).
- 2026-12-21: `checklist-overlay` (`.test.tsx`: «Encima del juego» on a checklist, from the strip's slot and who gets the button to what the window reads, where it moves and how it marks through the page; see [Compact mode and the in-game overlay](../frontend/compact-mode-and-overlay.md#on-a-checklist)), `footer-live` (`.test.tsx`: the footer's live card and its inline script) and `site-live`, which also covers `liveResponse`, the `/api/directo` answer (see [Site header, footer and search](../frontend/site-shell-and-search.md)).
- 2026-12-22 and 2026-12-23: checklist steps and items on demand (`checklist-step-url`, `checklist-step-redirect`, `checklist-steps-on-demand`, `checklist-totals-on-demand`, `checklist-early-pick`, `checklist-load-still`, `checklist-places`, `checklist-stamp`, `checklist-captures` and `import-checklist-captures`, `import-checklist-route`; see [Checklist page and index](../checklists/checklist-page.md)); members (`me`, `session-hint`, `account-metadata`, `account-tabs-pending`, `character-list`, `personajes-tope`, `premium-metadata`, `quest-mark`, `comments-thread`, `comments-call`, `metalogros-progress`, `achievement-completion`; see [Account progress sync](../members/progress-sync.md) and [Quest guide comments](../members/quest-comments.md)); the site and operations (`not-found-page`, `page-skeletons`, `focus-after-paint`, `salida-sin-codigo`, `edge-cache`, `sitemap-route`, `slug-snapshot`, `rest-limits`, `read-all-docs`, `boot-checks`, `instrumentation`, `script-errors`, `zone-read` and `published-paths`; see [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md) and [Error monitoring](../operations/error-monitoring.md)).
- 2026-12-25 to 2026-12-27: the checklist settings (`checklist-settings`, `checklist-step-settings` and `checklist-step-settings-load`), the account's «Resumen» (`resumen` and `resumen-rows`), the community landings (`community-landing`), the planner page (`planner-page`), notices (`use-notices`), the proxy's form-field redirect and raw query (`form-fields`, `proxy-form-fields`, `raw-query`), the compressed page cache (`compressed-cache`), the game data refresh task (`refresh-game-data-task`, `fresh-script`), CI job timeouts (`ci-timeouts`), and `item-match` (`sameItem` and `singularForms`), `offline-start`, `root-icons`, `same-content` and `script-form`.
- 2026-12-28 and 2026-12-29: the Almanax (`almanax` for the Paris day, the calendar and the bonus groups; `almanax-search` for the search, the free example and the iCalendar file; `almanax-plan`, `almanax-http`, `almanax-page`, `almanax-finder`, `almanax-planner` and `dofusdude-almanax`; see [Almanax page](../pages/almanax.md#tests)); the checklist reset (`checklist-reset` for `resetAll`, whose removal marks keep a merged copy from bringing anything back, and `checklist-reset-ui` for this checklist by default, everything behind its checkbox, cancel and backups); «Encima del juego» additions (`overlay-search` for the guide window's search, its keyboard and «Anterior» back to the previous guide; `guide-overlay` for going on to the next quest; `souls-overlay`, `checklist-souls-region` and `checklist-regions-route` for the Ocre list over the game and the Premium «Por región» view served uncached by `/api/regiones/<slug>`); `shared-read` (concurrent cache misses read once, a failure fails for every waiter, a read started before a publish is not handed to later callers); `warm-up` (the Railway warm-up pages, never outside Railway and never past its limit); `release-gate` and `ci-workflow` (the release gate and the reduced CI on `main`).
- 2026-12-29 and 2026-12-30: the quest guide's route (`guide-route`, `guide-route-view`, `quest-route` and `guide-worlds`), the world map (`world-map-camera`, `home-world`), the achievement map (`achievement-map`, `achievement-map-stops`, `achievement-chain` and `achievement-progress`), the account's room and team (`account-room-map`, `account-room-party`, `team-pick`, `checklists-team`, `checklist-apart` and `progress-sync-when-apart`), the header scenes (`header-scenes`, `header-almanax`), the checklists index (`checklist-lineup`, `checklist-routes`, `checklists-finder`, `checklists-windows-ui` and `checklists-progress-ui`), the metalogros index (`metalogros-island`, `metalogros-levels`, `metalogros-load`), `inline-css` (`inlineCss`), `contrast` (`contrastRatio` and `contrastedColor`), `shared-until` (`sharedUntil`) and `changelog-prs` (`mergedPullRequests` searching from the oldest `main` commit's day).
- 2026-12-31: Ko-fi donations (`support-kofi`: the 4-euro minimum and other currencies, 30 days that stack, reading a Ko-fi notice and finding the member code in its message; `kofi-support`: the Suscripción section and its end date in Spain's time), `hidden-has-css` (no stylesheet hides rows by watching `hidden` from the whole page, the rule that froze Safari), and the Metalogros zones: `metalogros-hide` («Ocultar los hechos»), `metalogros-cities` and `metalogros-city-progress` (the alignment achievements' quests per city), `achievement-cities` and `achievement-cities-view` (the city quests read from Torre's text and an achievement page with one path per city), `class-quests` and `metalogros-class` (the class quest picker) and `city-memory` (the city chosen during the visit).
- 2027-01-01: the news page and header (`news`: the latest day large over its place scene, the path by month and the latest news in the header and on the home page; `news-seen`: the two days kept in `ta-web:novedades-vistas`, the dot and the «Nuevo» marks), the legal texts (`legal-page`: the tabs, the JSON-LD breadcrumb and «En esta página» with its scroll script; `page-outline`: the heading anchors), the group invitation's island and seat (`member-group-card`, `member-group-join`), the 404 and error scenes (`not-found-page`, `error-pages`), the redesigned `/buscar` (`search-page`) and the news strip in the header and phone menu (`site-shell`).

## Integration

Real Payload (`getPayload`) against a real Postgres with the committed migrations applied. They check rules that only exist at runtime, such as collection access.

- `vitest.integration.config.mts` runs `tests/integration/**/*.test.ts` with a global setup, `fileParallelism: false` (all files share one database), a 30 s test timeout and a 120 s hook timeout.
- `integrationEnv` sets the environment: `DATABASE_URL` from the shell or the embedded `ta_web_integration` database, `DATABASE_URL_DIRECT` forced to the same URL, a dummy `PAYLOAD_SECRET` when none is set, and every `S3_*` and `MEDIA_BASE_URL` blanked so uploads go to `./media`.
- `tests/integration/global-setup.ts`: with no `DATABASE_URL`, it starts `pnpm db:dev` if port 54329 is closed (and stops it afterwards, or on setup failure), recreates `ta_web_integration`, then runs `pnpm migrate`. With `DATABASE_URL` (CI's empty Postgres service) it only migrates. Starting and stopping Postgres goes through `ensureDevDatabase` and `stopProcess` in `scripts/dev-database-process.ts`, shared with `pnpm test:lhci`.
- Helpers in `tests/integration/payload.ts`: `startPayload`, `tinyPng` (a 1×1 PNG in memory) and `createPanelUser` (creates and logs in a panel user, returning what Payload puts in `req.user`).
- Access tests call the local API with `overrideAccess: false`; omitting `user` makes the call anonymous. See [Collections and access](../cms/collections.md).
- `quest-guides-access.test.ts` goes further than the other access tests: besides who may read and write, it checks that anonymous reads hide drafts, that a panel user can publish a draft and get a version, and that a guide with its [body blocks](../cms/blocks.md), its linked quest, a summary with needs notes and an image saves and reads back. When it finishes it deletes every guide, quest and media document in the integration database.
- `quest-guides-autofill.test.ts` saves guides as a panel user with only a quest linked and checks the fill on save: title, slug, SEO and the summary from DofusDB (quest items left out of the needs list, notes empty), a `-2` slug on collision, written fields and needs lists kept, a guide without title and quest rejected with the Spanish message, an imported guide keeping its slug on edit, and a summary field emptied on update filled again. It deletes every guide, quest and item afterwards. See [Writing a quest guide](../cms/guide-authoring.md#tests).
- `users-lockout.test.ts` checks that five wrong passwords lock a panel account, even for the right password, and that four do not.
- `guide-page-queries.test.ts` runs the guide page queries: published guide with its quest populated, item icons and fight monster images, no draft for a visitor, no result for unknown, malformed or reserved slugs, drafts only in preview with a user, links only to published prerequisite guides, the quest giver with its renders, and the next quest with its published guide.
- `achievement-pages.test.ts`, `achievement-page-queries.test.ts` and `refresh-achievements.test.ts` cover the achievement collections: values from DofusDB, sections, the pages the refresh creates (idempotent), Torre's edits surviving, the shared slug space, the public page and preview queries, a guide's achievement page and position, the metalogros index read and the achievement and metalogro rows of the search index (`readSearchIndex`), and the DofusDB refresh of categories and achievements. See [Achievement data model](../achievements/achievement-data.md#tests).
- `refresh-game-images.test.ts` imports item and monster images once with their key, reuses files, retries failures and collects the targets from quests, achievements, achievement pages and metalogros. See [Game data refresh](../data/dofusdb-refresh.md#game-images).
- `item-picker.test.ts` searches and picks items against Postgres: accents and case ignored, every word required, the level, type and dofusdude icon shown until the item's icon is in Media, one file for two simultaneous picks, and the endpoints answering only a panel account. `game-items.test.ts` covers `gameItems`, which finds the items a checklist names by game ID or name (repeated names only when they are the same item, a plural tried in singular) and gives a missing icon once. `old-game-images.test.ts` checks which icons that came from DofusDB may be deleted (used by no row, text or old version, and their replacement at least 30 days old), and `refresh-checklist-icons.test.ts` that checklist steps still on a DofusDB icon move to the release's file, versions included, and that a second run changes nothing.
- `guide-search-index.test.ts` checks the header search index holds only published guides, their published version, each once and sorted by title; `site-counts.test.ts` checks the header counts as a visitor.
- `dofus-guides.test.ts` and `dofus-guide-queries.test.ts` cover the Dofus guides: access and the shared slug space, and what the page queries load and hide from visitors. See [Dofus guide page](../dofus-guides/dofus-guide-page.md#tests).
- `remove-step-title-migration.test.ts` runs the step title migration and checks each title becomes a bold first block of its step. See [Public quest guide page](../frontend/guide-page.md#tests).
- `refresh-npcs.test.ts` runs `refreshNpcs` with a fake renderer: renders imported trimmed with the name as alt, nothing downloaded on a rerun, an unlinked render in `media` reused, a new look adding renders and keeping the old ones, no look meaning no request, and a failing renderer retried on the next run. See [Game data refresh](../data/dofusdb-refresh.md#npcs-and-their-renders).
- `game-data-access.test.ts` checks `items`, `monsters`, `achievements` and `achievement-categories` at runtime: an anonymous request can `find` and `findByID`; a panel user gets `Forbidden` on create and delete, and on update for achievement categories, while on the collections Torre corrects an update saves but leaves the DofusDB data unchanged.
- `refresh-quests.test.ts` runs `refreshQuests` three times against the integration database: the first run creates the fixture quests and skips missing prerequisites, a second run with the same data changes nothing and keeps `refreshedAt`, and a third run updates only what changed and links a prerequisite that now exists. A second block does the same for rewards and needs: it creates the fixture items and monsters and links rewards and needs by Payload ID, a rerun changes nothing, and a third run updates only the renamed item and the changed quest and skips an item DofusDB did not return. A third block runs the refresh over both fixtures with 1 write at a time and then, after deleting the rows, with 8, and expects the same counts and the same stored data, with relationships compared by DofusDB ID. A fourth block feeds the whole fixture catalog, including items no quest names, and checks that every item is created with its `superTypeId` and that a second run writes no item and keeps `refreshedAt`. It deletes its fixture quests, items and monsters before and after. See [Game data refresh](../data/dofusdb-refresh.md).
- `database-disconnect.test.ts` runs `tests/integration/fixtures/database-disconnect.ts` with `corepack pnpm payload run` (25 s limit), with `127.0.0.1` in `DATABASE_URL` rewritten to `localhost`, and expects `RECOVERY_OK` on stdout. The fixture saves a quest guide draft and an image in one transaction, kills that transaction's own Postgres backend from a `media` `beforeChange` hook, and checks that the save fails, no transaction session and neither document is left, and the next transaction saves both, which is what the `onConnect` handler in `src/payload.config.ts` keeps from taking the process down. Because it injects faults, the fixture asks `faultInjectionRefusal` (`tests/integration/env.ts`) first: it accepts any local database the integration suite uses, whatever its name (each worktree may use its own), and refuses a non-local URL, the `pnpm db:dev` database (`ta_web` on port 54329) and any run outside `pnpm test:integration`, which `integrationEnv` marks with `TA_WEB_INTEGRATION=1`. `tests/unit/test-database-env.test.ts` pins those rules, and three more cases run the fixture against a remote URL, a local database outside the suite and the `pnpm db:dev` database and expect each refusal.
- `migrations.test.ts` checks that the migrations roll back and re-apply: it runs the Payload CLI (`pnpm payload migrate:down`, which reverts the last batch, every migration in the test database, then `pnpm payload migrate`) with `integrationEnv` and `DATABASE_CONNECTION=direct`, leaving the database as it was, and asserts the output names the latest migration. Before that it saves a checklist with a «Nota» segment and an achievement row «Hasta una misión», enum values later migrations added, so a `down` that cannot drop a value in use fails here. It starts the CLI twice, so it has its own 180 s timeout instead of the suite's 30 s. See [Database and migrations](../data/database.md#migrations).
- `needs-list-migration.test.ts` calls the `20261104_195910_needs_list` migration's `down` and `up` directly on a guide with notes, writes text into the old columns of the guide and its version in between, and checks that after `up` both read it as `summary.needs.notes` with an empty item list. `up` runs in a `finally` so the database never stays on the old schema.
- Newer files: `checklists.test.ts`, `checklist-page-queries.test.ts`, `checklist-list-queries.test.ts` and `import-checklists.test.ts` (the checklists collection, its page and index reads, and the import); `panel-roles.test.ts`, `users-access.test.ts`, `users-roles-migration.test.ts`, `delete-references.test.ts` and `field-locks.test.ts` (roles, the last-admin guard, refused deletes, including a quest guide a checklist step's text links, and locked fields; `createPanelUser` takes a role and defaults to an administrator); `legacy-slugs.test.ts` (no slug shadowed by the redirect table), `sitemap-read.test.ts` (the sitemap read as a visitor) and `preview-target.test.ts` (`findPreviewSlug`); `dungeon-report.test.ts` and `refresh-subareas.test.ts`; `pages.test.ts` (standalone pages, see [Standalone pages](../pages/standalone-pages.md)); `site-copy.test.ts` (see [Site settings and index texts](../cms/site-copy.md)); `slug-redirects.test.ts` (old slugs answering with a 308); `site-search-content.test.ts` (the search index's `content` rows); `torre-corrections.test.ts`, `refresh-game-data.test.ts` and `game-data-refresh-runs.test.ts` (Torre's corrections, the whole refresh and its run rows; see [Torre corrections to DofusDB data](../data/torre-corrections.md) and [Game data refresh](../data/dofusdb-refresh.md)) and `ambience-migration.test.ts`.
- Newest files: `content-date.test.ts` (the `contentUpdatedAt` hook), `table-block.test.ts` (the table block saved alone and inside a step, read as a visitor, and its validation) and `live-slugs.test.ts` (`readLiveSlugs`).
- `guide-single-quest-migration.test.ts` calls the `20261104_210644_guide_single_quest` migration's `down` and `up` directly on a guide linked to one quest. After `down` it checks the quest is a relation row for the guide and its version, then adds a second quest behind it; after `up` (in a `finally`) it checks that `quest_id`, `version_quest_id` and Payload's `quest` on the guide and its versions hold the first quest.
- `zone-background.test.ts` and `zone-backgrounds-script.test.ts` cover the zone background with a fake DofusDB source and the fixture renders in `tests/fixtures/zones/`: the endpoint's access, the cropped render stored once per map, the refresh leaving a background alone, a panel save limited to the background, the map picked from a published guide's start, the page's own image winning, and `pnpm zones:backgrounds` listing, filling and changing nothing on a rerun. See [Zone background](../frontend/zone-background.md#tests).
- `panel-search.test.ts` runs the panel search against Postgres: refused without a panel account, odd or long queries, drafts found without accents and with every word, every title of each collection read without a cap, quests without a guide and the shortcuts.
- `need-key-sql-parity.test.ts` checks that `needKey` in JavaScript and the SQL `folded()` of `readNoteItems` give the same key for the same text, so a note that matches an item on the guide page also matches it in the catalog. `panel-roles.test.ts` also checks that a visitor never receives import markers: a media record's or a Dofus guide's `originalUrl` and the `importSnapshot` are hidden without a panel account and readable by an editor.
- Members (2026-12-10): `member-schema`, `member-auth-route`, `member-email-password`, `member-oauth-session`, `member-social`, `member-sessions`, `member-rate-limits`, `member-beta`, `member-account`, `member-profiles`, `member-viewer`, `member-panel-separation` and `member-access-matrix` run Better Auth against Postgres through `tests/integration/fixtures/member-auth-harness.ts`, with the OAuth providers faked at their boundary; `member-grants` covers manual Premium grants, and `member-progress` and `member-progress-sync` the synced checklist progress, `member-progress-imports` the undoable import batches (their routes, the cap and expiry, undo and concurrent writes) and `member-import-offer` the once-per-account import offer. See [Member accounts and sign-in](../members/accounts-and-auth.md), [Premium entitlements and billing](../members/premium-and-billing.md) and [Account progress sync](../members/progress-sync.md).
- Member screens and comments (2026-12-11 to 2026-12-13): `member-signup-terms`, `member-name-rules`, `member-last-method`, `member-entrar-links` and `member-beta-panel` (accepted terms and the member name at sign-up, the last sign-in method cookie, the verification link opening the session and returning to the requested path, and the panel's beta list opening and closing the beta), `member-perfil`, `member-personaje`, `member-avatar` and `member-account-data` (the profile, the character, avatar uploads and the account export and deletion), `member-comments`, `member-comments-http` and `comment-moderators` (comment rules against Postgres, the `/api/comentarios` routes and who may moderate), and `correo-alertas` (the signed Resend webhook alerting Sentry on a bounce without the address, once per delivery). See [Member screens](../members/member-screens.md) and [Quest guide comments](../members/quest-comments.md).
- Ads and sign-up limits (2026-12-14): `ads.test.ts` (the «Publicidad» global: administrator-only access, the default networks when it was never saved, none when it was saved empty), `member-devices.test.ts` (the device cookie and the per-device sign-up limit), `member-signup-cap.test.ts` (the daily, per-IP and per-network email sign-up caps) and `member-device-report.test.ts` (browsers shared by several accounts, blocking and unblocking). See [Advertising](../operations/advertising.md) and [Sign-up limits and account blocks](../members/sign-up-limits-and-blocks.md).
- Premium features (2026-12-16 to 2026-12-18): `member-session-limit.test.ts` (a free account keeps two devices by default, `MEMBERS_FREE_SESSIONS` changes it, Premium keeps all, a lapsed Premium gets the free limit), with `member-session-limit-failure` and `member-closed-session-failure` (sign-in goes on and the error reaches Sentry when trimming or recording a closed session fails); `member-saved-guides.test.ts` (`/api/guardadas`), `member-notes.test.ts` (`/api/notas`: the gates, then Premium writing and reading), `member-team.test.ts` (`/api/equipo`: 401, 403 `premium_required`, the 200-id cap, never another member's progress, 429 with `Retry-After`) and `planner-queries.test.ts` (`buildPlannerData` and `GET /api/planificador`, including that the planner data fits Next's 2 MB cache). `member-group.test.ts`, `member-group-adversarial.test.ts` and `member-group-export.test.ts` (2026-12-18) cover the `/api/grupos` routes against Postgres, the attempts to reach another group or member, and the groups in the account export; see [Checklist groups](../members/checklist-groups.md).
- Cache and editing (2026-12-10): `public-revalidation.test.ts` checks which tags a panel save expires (nothing for a draft, the page alone for its own fields, the pages and lists that show a shared field), `cache-dependents.test.ts` checks that the reverse lookups in `src/collections/revalidate-dependents.ts` expire exactly the pages that show a change (a guide also expires the guides of the quests in its own row), `root-slug-reserved.test.ts` refuses guides and pages named like the member routes, and `quest-guide-step-template.test.ts` checks that a new panel guide saves its 15 empty steps as a draft and drops the unused ones on publish.
- Members and the REST API (2026-12-22 and 2026-12-23): `member-signup-atomic.test.ts` (an email sign-up creates the member and its credential account together or nothing, and two simultaneous sign-ups of one email both get the usual answer), `member-deletion-races.test.ts` (account deletion always finishes whatever another request of the account does at the same time, because writers lock the member row first, in the deletion's order; `tests/integration/fixtures/locks.ts` waits until one transaction blocks on another), `member-gone.test.ts` (a request of an account deleted mid-flight answers 401 and sends nothing to Sentry), `member-limits-cleanup.test.ts` (Better Auth's own cleanup of expired `member_rate_limit` and `member_verification` rows), `member-session-hint.test.ts` (the `ta-member` hint set by every sign-in, cleared on sign-out and restored or removed by `/api/me` from the database, never from the cookie) and `rest-limits.test.ts` (the Payload REST API caps depth and page size for a request without a panel account, through the real handler).
- 2026-12-25 to 2026-12-27: `member-step-note-drop.test.ts` (the migration that drops the old per-character `member_step_note` table, first moving to the account the notes written after the earlier copy), `member-summary.test.ts` (what the account's «Resumen» reads, with each part's own rules of who sees what) and `refresh-script-errors.test.ts` (the weekly refresh script, run as on Railway against a fake Sentry, sends exactly one report wherever it fails).
- 2026-12-28 and 2026-12-29: `almanax-queries.test.ts` (days by date with Torre's corrected item name and their bonus group; the page's range from today to the end of the calendar plus spare days and the last known date) and `refresh-almanax.test.ts` (each day created with its offering linked, a repeat writing nothing, only a changed day rewritten and none deleted, a day whose item is missing skipped and counted, no writes through the API).
- 2026-12-30: `guide-route.test.ts` (`readGuideRoute`: each stop with its subarea, world and NPC, an NPC Torre hid left out, no route for a guide that does not pass through two places, every place of a step and where the quest starts), `member-adventures.test.ts` (`GET /api/cuenta/aventuras`: the percentage and step for Premium without any cache, refused for free and lapsed accounts, 404 for another account's character, 401 signed out, 429 at the shared limit; `readAdventures` reads only that character's progress) and `member-team-checklists.test.ts` (`GET /api/equipo/checklists`: 401, 403 without Premium, 400 for bad ids, and where each own character is, never another account's).
- 2026-12-31: `support-kofi.test.ts` (the Ko-fi webhook against Postgres: code before verified email, a repeated notice and two at once, stacking, the minimum, refusals and their hourly alerts, waiting donations given on sign-in or by the panel, kept 90 days and swept, refunds that pull back stacked periods, a 500 without the donor's data and the data download; see [Premium through Ko-fi donations](../members/kofi-support.md)), and `legal-texts-migration.test.ts` now also covers the Ko-fi texts in the privacy policy and terms, a terms page Torre changed, and the minimum corrected to 4 euros.
- 2027-01-01: `legal-texts-migration.test.ts` also checks that the «hasta qué día se vieron las novedades» row is added to the privacy policy and the cookies page, nothing else, and only once.

## Coverage (informative)

`vitest.config.mts` and `vitest.integration.config.mts` spread `coverageOptions(process.env)` from `vitest.coverage.mts`. Coverage is off unless `COVERAGE` names the part being run (`unit`, `integration-1`…): then V8 coverage over `src/**/*.{ts,tsx}` (without migrations, the generated Payload types and schema, the `(payload)` routes and `.d.ts` files) writes a `json-summary`, and Vitest adds a `blob` reporter that leaves `.vitest-reports/<part>.json`, keeping the GitHub Actions reporter in CI. In CI the unit job and each integration part set `COVERAGE` and upload their blob as an artifact for a day, and the «Cobertura (informativa)» job downloads them all and runs `pnpm coverage:report`: Vitest merges the reports and `scripts/ci/coverage-summary.ts` writes line and branch percentages per folder (`src/lib/<x>` and `src/components/<x>` as their own folders) to the run's summary, listing the parts it merged. The job continues on error, «Pruebas» does not wait for it, and there is no threshold. `tests/unit/vitest-coverage.test.ts` and `tests/unit/coverage-summary.test.ts` cover both halves.

## E2E

`playwright.config.ts` tests the app on the production path, never `next dev`:

1. `pnpm build` (skipped with `E2E_SKIP_BUILD=1`).
2. With no `DATABASE_URL` (a blank or whitespace-only value counts as none, as in `pnpm test:lhci`): start `pnpm db:dev` (reusing a running one) and reset `ta_web_e2e` with `scripts/db-e2e-reset.ts`.
3. `pnpm migrate` on the empty database.
4. `pnpm seed:e2e`: the test guides from `tests/e2e/seed/guides.ts` ("Seis pies bajo tierra" published with an introduction, three steps and a closing, its zone, achievement, XP range and the NPC with renders; its prerequisite's published guide; an unpublished draft), the achievement data from `tests/e2e/seed/achievements.ts` ("La ocasión hace al ladrón" in the Astrub metalogro with the three seeded guides' quests, a published achievement before it and one in preparation after it, and a metalogro with nothing published), the Dofus guides from `tests/e2e/seed/dofus-guides.ts` (the full "Dofus Ocre" with its egg, prerequisites, Necesitarás, the seeded achievement with its quests, a loose quest with Torre's note, the checklist and the video; "Dofawa" published without achievements; "Jyfus" in preparation; and the index intro) the panel users for the preview and panel tests (several, because each sign-in rewrites the account's sessions and specs running at once would log each other out), the checklists from `tests/e2e/seed/checklists.ts` (a trimmed «Dofus Nebuloso» with three real steps, prerequisites and Necesitarás; «Dofus de los Hielos» published, sharing a quest with it, with a generic row and a quest the game finishes on its own; «Silvestre» in preparation linking to Squarespace, with a draft holding what the import brings), the extra index entries from `tests/e2e/seed/checklists-index.ts` (one in preparation with a legacy link, one without, a draft that never shows, and «Almas del Ocre» in preparation with a souls draft) the poster art from `tests/e2e/seed/checklist-cards.ts` (scenes, an NPC and its framing, and the «???» teaser on), the standalone pages from `tests/e2e/seed/pages.ts` (including an emote with Torre's links to his own site, a page here, one only on Squarespace and one that answers 410, the published cookies policy with three numbered sections and the terms, for the footer, the legal tabs and «En esta página», and «Familiares para empezar», a tutorial with a long table) and a slug redirect from `tests/e2e/seed/redirects.ts`, and last ninety Almanax days from `tests/e2e/seed/almanax.ts`. The achievement seed also adds the Alineamiento metalogro with two achievements without quests, and the published guide carries a `contentUpdatedAt` date for «Actualizado el». Before seeding, it empties the database's media folder when the database has no media rows, so leftovers of an earlier run never make Payload rename an upload. Rerunning the seed duplicates nothing. `scripts/seed-e2e.ts` refuses any database that is not local (`isLocalDatabaseUrl`).
5. `scripts/clear-data-cache.ts` empties Next's data cache and the stored ISR pages, so nothing cached by an earlier run hides the fresh database.
6. `pnpm start --port 3100` (`E2E_PORT`), a port of its own so a running `pnpm dev` on 3000 is never reused by mistake.
7. `analyticsWebServer`: a second `pnpm start` on the same database and a copy of the same build (`scripts/copy-build.ts` copies `.next` to `.next-analytics` without its caches and stored pages, and the server runs with `NEXT_DIST_DIR=.next-analytics`, because stored ISR pages keep the environment they were generated with), on `E2E_ANALYTICS_PORT` (default `E2E_PORT` + 2), with Umami pointed at a fake host, for `analitica.spec.ts`. It starts after the main server, which builds, migrates and seeds. See [Analytics with Umami](../operations/analytics.md#how-the-tests-keep-it-off).
8. `cuentasWebServer` (`tests/e2e/fixtures/cuentas-server.ts`): a third `pnpm start` on the same database and its own copy of the build (`.next-analytics/cuentas`) on `E2E_ACCOUNTS_PORT` (default `E2E_PORT` + 6), the only server with `MEMBERS_ENABLED=1`, because the rest of the suite expects `/api/me` to be a 404. `playwright.config.ts` adds Cloudflare's always-passing Turnstile test site key, which the `/entrar` screens read from the process environment when they render, not from the shared build. Both it and the fixture raise `MEMBERS_EMAIL_SIGNUPS_PER_DAY`, because every account spec signs up against the same database on the same day and the default daily cap of 50 refused the later ones with a 403; no E2E spec measures that cap, the integration tests do. It sets `KOFI_WEBHOOK_TOKEN` to a test-only token (`CUENTAS_E2E.kofiToken`) so Ko-fi donations give Premium. It uses test-only secrets, Cloudflare's always-passing Turnstile test secret, no OAuth providers or Resend, and the fake mail transport: every message is written to `MEMBER_EMAIL_OUTBOX`, a folder outside the repository named after the port (`E2E_OUTBOX_DIR`), which a production build allows only with `E2E_OUTBOX_ALLOWED=1`.

`appWebServers` in `tests/e2e/app-server.ts` builds that server list and passes `DATABASE_URL_DIRECT` equal to `DATABASE_URL`, because `pnpm migrate` prefers the direct URL, sets `NEXT_PUBLIC_SITE_URL` to the local origin, which `next start` requires, blanks every `S3_*` variable and `MEDIA_BASE_URL` so the seeded image goes to local disk, in the database's own folder (`MEDIA_STATIC_DIR`, `media/test/<database>`), sets `TWITCH_LIVE_URL` to `off` so no test reaches the network, blanks both Umami variables so no test counts a visit, and blanks `ADS_ENABLED` so no test loads ads and the budgets measure only the site's own JavaScript. A suite's own `env` wins over these. `playwright.config.ts` adds `E2E_DESIGN_CATALOG=1` to the app's environment, which opens the `/sistema` catalog on this production build; no deployed environment sets it. In CI: one worker, one retry, traces on first retry, GitHub and HTML reporters, and `forbidOnly`.

There are three Playwright projects. `chromium` runs everything else in Desktop Chrome. Specs whose file name matches `panel(-…)?.spec.ts` run in the `panel` project, also Desktop Chrome, with one worker even locally: Payload locks a document an account has open, so two files opening the same panel document with different accounts at once would hit «Documento bloqueado». Specs matching `cuentas(-…)?.spec.ts` run in the `cuentas` project against the members server: the email flows through the HTTP API (`request`), and the `/entrar` screens, the `/cuenta` tabs, the header's account entry and the comments in a browser. With `SMOKE_BASE_URL` every project, `cuentas` included, points at that URL. `tests/unit/playwright-projects.test.ts` pins the split and that every project uses `SMOKE_BASE_URL` with no local server, after a project fixed to its own localhost failed every deploy's smoke in v1.14.0.

In CI the suite runs in four parts ("E2E 1/4" to "4/4" in `.github/workflows/ci.yml`), each with its own empty Postgres service and one worker, on the Build job's `.next`, which the `.github/actions/next-build` composite action unpacks (`E2E_SKIP_BUILD=1`), so the run builds once. Playwright's `--shard` splits by test count, and the account specs, which come last, take about four times longer per test, so `PWTEST_SHARD_WEIGHTS=41:33:16:10` gives each part its share of the tests; without the weights the last part took three times as long as the second. The dev-gate suite runs only in the first part. When a change touches only the `/novedades` texts, the matrix is a single «E2E novedades» part that runs `tests/e2e/novedades.spec.ts`. `cuentas-juegos.spec.ts` (project `cuentas`) plays the map's daily challenge with mouse and keyboard and finds the account on the ladder, checks that without an account the challenge asks to sign in while free games stay open, and that a round's answer never reaches the browser before it answers (see [Games and monthly ladder](../members/games-and-ladder.md)).

In CI both Playwright configs add `tests/e2e/flaky-reporter.ts` to the GitHub and HTML reporters, labelled «E2E», «Smoke» or «Modo dev». Playwright retries a failed test once in CI, so a flaky test would pass unseen; the reporter writes to the run's summary a table of every test that passed only on retry, with its file and line, how many times it failed and its first error, or a line saying none needed a retry. It never changes the result (`tests/unit/flaky-reporter.test.ts`).

The members server also turns on the notice board and the soul trades (`BOARD_ENABLED=1`, `TRADES_ENABLED=1`), which stay off on the other servers, and sets `MEMBERS_GIFT_DISABLED=1`, so a new account is free whatever the date instead of getting the Christmas Premium gift.

Specs:

- `smoke.spec.ts`: home renders in Amakna dark, the default theme; the toggle switches to light and the mode survives reload; the egg medallion per mode and its hover state; the head script recovers the mode from `localStorage` without a cookie; the panel hydrates the login form without errors (the seeded panel user exists); `/api/health` is ok without a `db` field and `/api/ready` reports the database `ok`; the security headers and no `X-Powered-By` on `/`, `/api/health` and a public image, the Report-Only policy only on the document, and only `nosniff` on `/_next/static` scripts. `smoke-acceso.spec.ts` checks `/admin` and the panel's security headers, with the Cloudflare Access token when it is set.
- `robots.spec.ts`: outside dev, `robots.txt` allows indexing and disallows `/admin` but not `/entrar` or `/cuenta`, which must stay crawlable so crawlers read their `noindex`, closes the whole site to the blocked crawlers in a second block that never names `*`, Googlebot or bingbot, and the home page has no `X-Robots-Tag`.
- `guia.spec.ts`: the public guide page on the seeded guides (header with Prerrequisitos and Necesitarás side by side, the mobile NPC with «Empieza con» and breadcrumb, the 10 % larger root from 1024px, steps with screenshots filling the row and a lone one under the text, the subtitle breaking between its parts, the header hues and diamond wells, fight block, next quest card, the left-aligned full-width column, the rewards bag by keyboard, without JavaScript and without horizontal scroll, prose-only guide, SEO, 404, reserved routes, viewer, video at 390px, coordinate copy, axe in Arcano dark and light) and draft preview.
- `logro.spec.ts` and `metalogros.spec.ts`: the achievement page and the metalogros index on the seeded achievement data. See [Achievement page](../achievements/achievement-page.md#tests) and [Metalogros index](../achievements/metalogros-index.md#budget-and-tests).
- `guias-dofus.spec.ts`: the Dofus guides index (Torre's intro, the eggs with a guide and those on the way; choosing an egg shows its quests in order in the scene and leads to its guide; the row of eggs walked with the arrow keys; the search moving the scene and opening the guide with Enter; the dungeons the chosen Dofus share; the filters; the scene and every card without JavaScript; no floating egg with reduced motion; axe), the seeded Dofus guide (the arrival with breadcrumbs, «Empezar», the checklist and Torre; the path with the achievement and the quests Torre writes, and a loose stop with its note; the whole row opening its quest guide; a quest opened from the path staying in it, its ending leading to the next; Necesitarás copying item names and each dungeon with its boss; the bar leading to each stop; the step-by-step body; readable without JavaScript; 404 in preparation; axe) and the header's Dofus menu linking the index and each published guide. See [Dofus guides index and menu](../dofus-guides/dofus-guides-index.md#tests) and [Dofus guide page](../dofus-guides/dofus-guide-page.md#tests). `needs-layout.ts` (`expectNeedsColumns`) checks that the quest guide header's Necesitarás puts items in columns with the notes below at 1440, 390 and 320 px; since the Dofus guide moved Necesitarás into its sheet, only `guia.spec.ts` uses it.
- `checklist.spec.ts`, `checklist-progreso.spec.ts`, `checklist-migracion.spec.ts` and `checklists-index.spec.ts`: the checklist page, its progress in the browser (including the notice with «Deshacer» after ticking or unticking a quest, whose flash does not repeat and whose undo goes away when the progress changes), the merge of the old app's keys (`checklist.spec.ts` also covers the Prerrequisitos cards, which a click ticks while their group counts what is done, the Objetos search and the search placeholder that fits on a phone), and the `/checklists` posters (whose progress models carry each checklist's name for the import dialog), plus the header's Checklists scene and phone menu. `checklist-silvestre.spec.ts` and `checklist-ocre.spec.ts` open the Silvestre and Ocre drafts through the panel preview, as they look in dev after the import, while the published documents still lead to Squarespace; `checklist-hielos.spec.ts` checks the generic row and the quest that finishes on its own. See [Checklist page](../checklists/checklist-page.md), [Souls checklist](../checklists/souls-checklist.md), [Checklists index](../checklists/checklists-index.md) and [Checklist progress engine](../checklists/progress.md).
- `panel.spec.ts` and `panel-papeles.spec.ts`: the panel as Torre sees it (menu, including «Clases» and «Mazmorras», labels, the checklist step outline, with each section's title where it starts, and pickers, axe on the edit view and the login), and what an editor and an administrator may do (`panel-papeles.spec.ts` opens the checklist tabs and the «Datos técnicos» fold to reach the locked order and key). `panel-ola2.spec.ts` covers the publish status line, the preview sizes, the dashboard and the panel guide with its own panel account, and `panel-a11y.spec.ts` runs axe (WCAG 2.2 AA) on five panel pages in both modes with no exceptions. `panel-helpers.ts` holds the shared sign-in and navigation. See [Admin panel](../cms/admin-panel.md) and [Panel dashboard and editing aids](../cms/panel-editing-aids.md).
- `maquetacion.spec.ts`: the layout review. It loads every public page type (home, a guide, an achievement page, a Dofus guide, each checklist with every step opened and its Prerrequisitos and Objetos, the Ocre souls page, `/metalogros`, `/checklists`, `/guias-dofus` and `/almanax`) at 390, 768, 1024, 1440 and 2560 px and runs `lintLayout` (`tests/e2e/layout-lint.ts`), a generic check that knows no component. It flags a page wider than the window, an element whose content overflows it, text clipped by `overflow` or cut with an ellipsis without the full text in `aria-label` or `title`, a text of three or more words broken one word per line, a broken text of two or more words in a box narrower than about 8ch, and overlapping siblings. An element with `data-layout-lint-ignore` is skipped with its subtree, only with a comment that says why. Against a deployment (`SMOKE_BASE_URL`) it reads published pages through Payload's API and signs in to the panel for the previews only with `LAYOUT_LINT_PANEL_LOGIN=1` and its credentials; `LAYOUT_LINT_PATHS` adds routes (see [Environment configuration](../architecture/configuration.md)).
- `redirecciones.spec.ts`: legacy redirects and 410s, `/sitemap.xml`, `robots.txt` and the home canonical URL. See [Legacy redirects, sitemap and robots.txt](../operations/redirects-and-seo.md).
- `paginas.spec.ts`: standalone pages (see [Standalone pages](../pages/standalone-pages.md#tests)); `panel-textos.spec.ts`: editing the site copy in the panel and seeing it on the site; `panel-navegacion.spec.ts`: changing the Dofus phrase of the mobile menu in «Navegación» and seeing it on the site, a guide's form not overflowing at 390px, and the panel menu by task with Ctrl K finding a guide and opening it with Enter; `panel-refrescos.spec.ts`: the last refresh in «Refrescos de datos» and the «Traer ahora» button, which only an administrator sees and the API refuses to an editor; `checklist-rush.spec.ts`: the rush checklist's Dofus road; `ambiente.spec.ts`: the ambience particles.
- `hojas-de-estilo.spec.ts`: at most three stylesheets on every page of `lighthouserc.cjs`. See [Styles, tokens and site shell](../frontend/styles-and-shell.md#stylesheets-per-page).
- `movimiento.spec.ts`: motion with and without reduced motion: page view transitions with a still header, panels, the search dialog and results, header scenes entering and leaving with opacity while their background changes height, the phone menu, the viewer, the video player, the home search panel, and the metalogros index (entering a zone, filtering and going back, and the map flying to the zone and back; no view transition with reduced motion). See [Styles, tokens and site shell](../frontend/styles-and-shell.md#motion).
- `cabecera.spec.ts`: the site header, footer and search dialog, including achievements and metalogros in the search, the Dofus scene built from the collection, the Checklists scene, the «Ver todas las guías de Dofus» text link apart from the «Planificador» button, and Clases and Mazmorras, still «Próximamente», left out of the header, the phone menu and the footer's «Explorar» until they have pages. See [Site header, footer and search](../frontend/site-shell-and-search.md#tests).
- `inicio.spec.ts`: the home page and its hero search, including achievements in their own group and the Dofus guides, checklists and pages, «Muy leídas ahora», the dealt cards leading to each section, each character opening its checklist sheet, the games left among the tools without accounts, the world map dropping to a zone, Torre's Discord invitation, everything readable without JavaScript, and the bar over the hero's sky. See [Home page](../frontend/home-page.md#tests).
- `brand.spec.ts`: the favicon SVG, PNG fallback and iOS icon links, the emblem left of the name in the header with the theme colors, 30px on phones, and axe on the header in Arcano dark and light.
- `fonts.spec.ts`: the home page and the guide preload only the Rowdies file, every Montserrat weight comes from its file in one family, the guide title is Rowdies 700 with Lexend part headings, and card titles, buttons and eyebrows are Lexend.
- `temas.spec.ts`: the theme (the server rendering Amakna dark even with other cookies, the Arcano cookie applied before first paint, a Premium theme cookie painting Amakna without the `ta-premium` hint and its own theme with it, the `localStorage` theme applied and its cookie rewritten), the header theme picker (menu, keyboard, click, Escape and outside click, swatches following the mode, the free themes and the locked «Premium» group, the menu inside the viewport) and the browser bar color. See [Theme and mode](../frontend/theme-and-mode.md#tests).
- `fondo-zona.spec.ts`: the zone background behind a seeded guide and achievement page, its veil, the rules and darkened hues over it, and pages without a zone. See [Zone background](../frontend/zone-background.md#tests).
- `pie-directo.spec.ts`: `/api/directo` with the worker off (not live, cached a minute) and the footer's Torre card without and with a stream, the latter through an intercepted request.
- `kofi.spec.ts`: the Ko-fi header button at each width and the floating one, which shows on a guide away from the footer and never on a checklist or tool page (UX-10). See [Site header, footer and search](../frontend/site-shell-and-search.md#tests).
- `ancho.spec.ts`: the full-width frame: the header, content and footer sharing their edges, the side margin at each width, the content capped at 110rem and centered at 2560px with backgrounds reaching the edges, the floating Ko-fi ending where the content ends, no page overflowing, more Dofus cards per row on wide screens, checklist posters starting at the left, columns reaching the right gutter (on achievement pages and Dofus guides the quests reach the sheet), running text not growing with the column, the quest guide's video stopping at 81rem and the Dofus guide's video filling its column up to 81rem.
- `impresion.spec.ts`: a guide in a dark theme prints light, without header or footer. See [Styles, tokens and site shell](../frontend/styles-and-shell.md#print).
- `colores-forzados.spec.ts`: in forced colors, the chosen `/guias-dofus` filter keeps its indicator, and a checklist's checked box, progress bar and open step stay visible.
- `analitica.spec.ts`: no Umami script or request on the main server, and on the analytics server one visit per loaded page and one per App Router route change, with every request intercepted (`analytics-capture.ts`). See [Analytics with Umami](../operations/analytics.md).
- `buscar.spec.ts`: `/buscar` without JavaScript, the query kept in the field, the matches marked and grouped, a short notice for an empty or one-letter query, `noindex` and no JavaScript of its own. See [Site header, footer and search](../frontend/site-shell-and-search.md).
- `compartir.spec.ts`: each page's share card and its cache, the home page's brand card and WebSite JSON-LD, no card for a slug without a page, and the «Actualizado el» line with `<time datetime>`. See [Share cards, JSON-LD and update dates](../operations/share-cards-and-structured-data.md).
- `enlaces-externos.spec.ts`: links to other sites open in a new tab and say so. `logro-sin-misiones.spec.ts`: an Alineamiento achievement page counts objectives instead of quests. `tabla.spec.ts` and `panel-tabla.spec.ts`: the table block on the site (headers, numbers aligned right, sideways scroll at 390px, print) and its «Pegar desde una hoja de cálculo» in the panel. See [Guide body blocks](../cms/blocks.md).
- `sistema.spec.ts`: the `/sistema` component catalog in all five themes and both modes: figures with the narrow no-break thousands space, every component group visible (including the Dofus guide parts), hand-written CSS following each section's theme, coordinate and item name copy, 40px hit targets, icon wells following the mode, no YouTube request before a video click, the 480px screenshot on a phone, the fullscreen image viewer (open, close, focus return, theme), and axe (`@axe-core/playwright`, WCAG 2.2 AA tags) on the open viewer and the whole page. See [Component catalog (/sistema)](../frontend/component-catalog.md).
- `cache-paginas.spec.ts`: the ISR pages. Each public page type answers its second request from the cache with a CDN-cacheable header and no cookies; `/api/health` is never stored, while `/buscar?q=`, `/sitemap.xml` and `/api/search/guides` carry their CDN `s-maxage` and answer the same with or without a member's cookies; with a panel session the public address still never shows a draft; the preview without a session is a 404 that is not stored; invented addresses are each an uncached 404, neither on disk nor in the CDN; `/slug-conocido` answers nobody without its token; publishing, changing an address, redirecting and unpublishing show on the next visit, and changed slugs, unpublished pages and legacy URLs still answer as before; a member's session and `ta-member` hint cookies still get the same cached guide HTML with no `private`, `Vary: Cookie` or `Set-Cookie`; and with the accounts off `/api/me` and the other member routes are uncached 404s (`private, no-store`) and the page shows no sign-in entry. `location.ts` reads a redirect's `Location` header, which a first ISR response repeats.
- `csp.spec.ts` and `panel-csp.spec.ts`: the blocking Content-Security-Policy, and no Report-Only header, on the site and in the panel, stored pages still cached with it, and normal use leaving no violation events (`panel-csp.spec.ts` waits for the live preview frame's `load`, because the panel keeps a connection open and the network never goes idle); `panel-objetos.spec.ts`: the item picker in the real panel; `cloudflare-access.spec.ts`: with two local servers standing in for the site and another origin, the Access token reaches the site and is not carried across a redirect to another origin. See [Security headers and Content-Security-Policy](../operations/security-headers-and-csp.md#tests) and [Item picker](../cms/dofusdb-item-picker.md#tests).
- `cuentas-correo.spec.ts` (project `cuentas`): through the real `/api/auth/*`, `/api/me` and `/api/progress` of a production build, signing up sends the verification link and no session exists until it is opened; an unsolved Turnstile challenge refuses sign-up and sends no mail; a wrong password and an unknown address get the same error; a password reset sets a new password, closes every session and retires the old one, and a reset for an unknown address answers the same and sends nothing; signing out retires the cookie; and a cross-origin request that changes something is refused. `tests/e2e/fixtures/cuentas-api.ts` holds the shared calls and reads the links from the outbox.
- The other `cuentas-*.spec.ts` files (project `cuentas`, in a browser): `cuentas-entrar` (the `/entrar` sign-in, sign-up and recovery screens, with axe), `cuentas-perfil`, `cuentas-personaje` and `cuentas-privacidad` (the `/cuenta` profile, the character created at `/cuenta/bienvenida` and edited at `/cuenta/personaje`, and the sessions, data download and account deletion at `/cuenta/privacidad`), `cuentas-cabecera` and `cuentas-menu` (the header's «Entrar» for visitors when accounts are open, and the account menu with the «Cuenta gratis» plan row linking to `/cuenta/suscripcion`, without «Apariencia»), `cuentas-comentarios` (the comments island loading near its section on the ISR guide) and `cuentas-csp` (the account screens and comments with no `securitypolicyviolation`, Turnstile included). `cuentas-entrar` also checks the note a browser reads at `/entrar` after the device limit closed its session; `cuentas-perfil` that a free member with a forged Premium hint goes back to Amakna and loses the hint, and, at 390 px, the account rows, the tabs that fade and show the active one, and a forty-character display name on two lines (UX-09, UX-11, UX-12); and `cuentas-personaje` that the first-sign-in dialog imports into the chosen character and that the import then shows in «Importaciones» and can be undone (UX-02). `cuentas-nombres` (UX-19) gives the members the longest names allowed and checks that no member view widens the page, breaks a name letter by letter or covers it (the character card, a quest guide with the team, comments, a grouped checklist and its phone sheet, the account menu and the switcher), and `cuentas-anuncio` (UX-18) fakes a bottom ad through `--ads-bottom` and checks that the Ko-fi button, the toasts and the group sheet stay above it. Their fixtures live in `tests/e2e/fixtures/cuentas-*.ts`.
- Premium specs (project `cuentas`): `grantPremium` and `lapsePremium` in `tests/e2e/fixtures/cuentas-premium.ts` write or revoke a manual grant in the test database, `fillCharacters` adds characters straight in the database up to a total, and `premiumWithTeam` in `cuentas-equipo.ts` adds a second character. `cuentas-almas` (the soul counter), `cuentas-compacto` (compact mode and «Encima del juego»), `cuentas-encima` («Encima del juego» on a checklist, quest by quest with each quest's guide), `cuentas-selector` (switching character from a checklist), `cuentas-hechas` (a quest marked in its guide shows as done in the checklist, the achievement and the Dofus pages; the header's «Marcar como hecha» and the ending's button go together, and marking from the header does not move what is below), `cuentas-seguir` («Seguir donde ibas»), `cuentas-guardadas` (saving a guide, reading it offline and the change notice), `cuentas-notas` (step notes), `cuentas-equipo` (marking a quest for the other character), `cuentas-planificador` (the planner route, its shopping list, the «Antes de empezar» dungeons, the lock before the cards on a phone and switching character from the planner) and `cuentas-grupo` (a Premium member creates a checklist group, a free account joins through the link and each sees the other's progress; the invitation asks for an account and refuses once the owner's Premium ends) each check the Premium behavior and the lock a free account or a visitor sees instead. `panel-comentarios.spec.ts` checks that an administrator sees the moderation queue at `/admin/comentarios` with its tabs and no axe errors, and that an editor without «Moderar comentarios» neither sees it in the menu nor uses it by typing the address.
- New specs (2026-12-22 and 2026-12-23): `pagina-404.spec.ts` (the 404 lets a visitor who followed a broken link search, also without JavaScript, or enter through an index), `checklist-paso.spec.ts` (a single checklist step and its items: the page for visitors without JavaScript and the HTML fragment the island asks for), `checklist-capturas.spec.ts` (the Ocre souls captured in another checklist's steps share their box with the Ocre checklist), `cuentas-sesion.spec.ts` (each page asks `/api/me` at most once and never for a browser that never signed in; the server sets and clears the `ta-member` hint), `cuentas-metadatos.spec.ts` (every member screen sends `noindex`, also after a redirect and on an unknown address, and each `/cuenta` tab has its own title) and `cuentas-metalogros.spec.ts` (each character's completed achievements on `/metalogros`, Premium). `tests/e2e/fixtures/hydrated.ts` waits for React to hydrate before a test touches the DOM, `tests/e2e/images.ts` waits until an image has arrived and has pixels, and `tests/e2e/published-paths.ts` picks the published pages the layout spec checks on a deployed site.
- New specs (2026-12-23 and 2026-12-24): the notice board (`cuentas-tablero` on a checklist step and a guide, `cuentas-anuncios` for the board page, `cuentas-unirse` for asking to join a group, `cuentas-vuelta` for the way back to the step and the reply notice, `cuentas-vivo` for two accounts seeing each other's changes live), each test on its own game server because the database is shared; the soul trades end to end with two accounts (`cuentas-intercambios`); `novedades.spec.ts` (reached from the footer, telling what shipped and never the next proposal); `cuentas-peso.spec.ts`, the signed-in JavaScript limits (see [Performance budgets](performance-budgets.md#signed-in-pages)); two tabs marking a checklist almost at once, signed out (`checklist-dos-pestanas`) and signed in with both marks reaching the account (`cuentas-pestanas`); `cuentas-progreso` (progress set aside at sign-in never comes back from an open page), `cuentas-salir` (a mark made just before leaving for another site still reaches the account), `cuentas-lleno` (a truly full browser storage loses no mark on sign-out, import or character change, and says so), and `cuentas-toques` (on a 390px phone every target is at least 44px and no page overflows sideways, signed in or out, menus open). Unit and integration tests for the board (`board-*`), the trades (`trade-*`, `trades-*`), the live channel (`live-*`) and the news page (`news`, `news-plan`) arrived with them.
- `panel-aviso.spec.ts`: Torre's notice written in the «Aviso» tab of «Ajustes del sitio» shows as a bubble over his question on the home page and, once closed, stays closed. `panel-plantilla.spec.ts`: a new quest guide starts with 15 steps of a text and two screenshots, and publishing drops the empty ones without complaining about unchosen screenshots.
- `smoke-cache-cuentas.spec.ts` (`@smoke`): against the deployed URL, `/api/me`, `/api/progress`, `/api/auth/get-session` and `/api/comentarios/miembro` answer `private, no-store` twice with a member cookie and the `ta-member` session hint and never as a Cloudflare HIT, and the home page with that cookie sets no cookie and stays public.
- `checklist-tramos.spec.ts`: the sections of a checklist's step list (titles and steps numbered across the checklist, a section hidden when the filter or search leaves it empty, a checklist without sections), and the step title clear of the sheet's close button on a phone. See [Checklist page](../checklists/checklist-page.md#tests).
- New specs (2026-12-28 and 2026-12-29): `tests/e2e/seed/almanax.ts` seeds ninety Almanax days from yesterday, so the tests pass whatever the Paris day, with offerings taken from the seeded guides' items. `cuentas-almanax` (signed out, the header's access leads to the bonus finder, which searches, filters and downloads; the signed-out JavaScript fits the indexes' budget and the calendar answers once reached) and `cuentas-ofrendas` (the offerings list summing the picked days for one character, one server or 40, and the same list over the game); `checklist-progreso` and `cuentas-progreso` add the reset (another checklist's progress kept by default, everything with its checkbox, including what the account holds that this browser never pulled, and a backup bringing it back); `cuentas-compacto` adds the guide window going on to the next quest and its search; `cuentas-almas` the Ocre list over the game. `/almanax` also joined `cache-paginas`, `ancho`, `maquetacion` and the header and footer link lists.
- New specs (2026-12-30): `guia-ruta` (the quest guide's route map beside the steps on desktop with the camera following the step being read, «Ver toda la ruta» and «Seguir mi paso», the whole route between the first and second step on narrow screens, still with reduced motion, and the same checkbox and camera without JavaScript); `cuentas-portada` (the home's tools cycling until «Pausar», a hero card opening its tool, the sample «Encima del juego» window, the class picked signed out and the links with Premium, axe and no overflow); `cuentas-mapa` (the account map: an example signed out with one link to Premium, where each team member is on the map and in their checklist window, eight characters and how many are left); `cuentas-sala` (the character room: no head or name cut with many characters, empty without characters, clicking one plays with them across tabs, the room following the page theme, and the welcome's text and character uncut).
- New specs (2026-12-31): `cuentas-apoyo` (the code in «Suscripción» copies to the clipboard; a Ko-fi notice for 3.99 euros with that code leaves the account free, the same 4-euro notice sent twice makes it Premium once, and the section then says until when; `/premium` says «desde 4 euros» and «Conseguir Premium» leads to `/entrar` with `next=/cuenta/suscripcion`). `cuentas-metalogros` adds marking an achievement whole from its zone and «Ocultar los hechos», which the achievement page remembers with its own «Ocultar las hechas» switch on. See [Premium through Ko-fi donations](../members/kofi-support.md).
- Specs extended on 2027-01-01: `paginas` (the legal tabs in the footer's order and the outline marking the section being read), `cabecera` (the news speaker opens the latest news and passes axe; the search shows its name from 1400px and its shortcut from 1440px), `novedades` (the latest day large and the others on the path, each with its anchor), `buscar` (the short prompt with the indexes when there is no text), `cuentas-guardadas` (the zaap art saved for offline and «Ha vuelto la conexión» opening the page that was asked for), `cuentas-grupo` (both members on the island, the guest in the free seat), `cuentas-cabecera` («Entrar» ends at the page margin from 1200px) and `ancho` (the news page and the 404 scene reaching the window edge).

## Dev environment

`playwright.dev-gate.config.ts` starts one instance of the same build with `APP_ENV=dev` on port 3101 (`E2E_DEV_GATE_PORT`), seeded like the E2E app. With `E2E_SKIP_BUILD=1` it reuses the E2E build, which works because the proxy reads the environment at startup, not at build. It also sets both Umami variables, and `tests/e2e-dev-gate/analitica.spec.ts` checks that dev still renders no script and sends no visit. The other cases (public pages, `noindex` everywhere, no basic-auth challenge, `robots.txt`) are in [Dev environment](../operations/dev-gate.md#tests).

## Smoke

`pnpm test:smoke` runs only tests tagged `@smoke` (home, `/admin`, `/api/health`, `/api/ready`, the security headers, the member routes staying private and uncached, and the panel staying off the public host), in every Playwright project. They only read, so they are safe against dev or production.

In production Cloudflare Access guards `/admin`, so the smoke reads a service token from `SMOKE_CF_ACCESS_CLIENT_ID` and `SMOKE_CF_ACCESS_CLIENT_SECRET` (only from the shell, never from `.env`). `tests/e2e/cloudflare-access.ts` sends it only to the tested site's own origin, sends nothing when neither is set, and fails naming the missing one when only one is. `smoke-acceso.spec.ts` turns the Playwright trace off for the whole file, because a retry's trace would keep the headers and CI uploads the report on failure.

When the panel has its own host (`PANEL_URL`), `SMOKE_PANEL_URL` names it: `smoke-acceso.spec.ts` sends the token to that origin and checks `/admin` and its security headers there, and `smoke-panel.spec.ts` checks that the public host answers `/admin` and `/vista-previa` with a 301 or 308 to the same path on the panel and `/api/users/login`, `/api/users/me` and `/api/graphql` with a 404 and no cookie, and that the Payload REST API (`/api/quest-guides`, `/api/globals/navigation`) answers 404 there while `/api/search/guides` still answers 200. Without `SMOKE_PANEL_URL` (dev, local) the panel shares the site's host and `smoke-panel.spec.ts` is skipped. See [Panel host](../operations/panel-host.md). See [Deployment and releases](../operations/deployment.md#reusable-smoke-workflow).

- Without `SMOKE_BASE_URL` it behaves like E2E and starts a local server.
- With `SMOKE_BASE_URL` it tests that URL and starts nothing: no build, no migrations, no database.

## Budgets

`pnpm test:lhci` runs Lighthouse CI against the production path on its own `ta_web_lhci` database, three mobile runs per page against the `DESIGN.md` budgets (LCP, CLS, compressed JavaScript, image size and format). In CI it runs in its own four-part job (`LHCI_SHARD`), each part on the Build job's `.next`. See [Performance budgets](performance-budgets.md).

## Fixtures

`tests/fixtures/dofusdb/` holds real DofusDB rows (`quests.json`, `npcs.json`, `map-positions.json`) shared by the DofusDB unit tests and `refresh-quests.test.ts`. The quests cover a plain criterion, several start positions, alternatives joined by `|` and a `Qa=` term. `quests-steps.json` adds nine quests with their steps, rewards and objectives, and `items.json` and `monsters.json` hold exactly the items and monsters those quests name; they feed the rewards, needs, mapping and refresh tests. `items-unreferenced.json` adds three items no fixture quest names (a sword and two quest items of supertype 14), so the refresh test can check that the whole catalog is stored. `achievements.json` and `achievement-categories.json` hold real DofusDB achievements and categories for the achievement mapping and refresh tests, and `achievements-alignment.json` holds Alineamiento achievements, which DofusDB gives without quests. `tests/fixtures/dofusdude/` holds a small release in the game files' shape (`release.json`) and `fixtureClient`, a dofusdude client that serves it without the network, for the dofusdude reader, zone source, zone background and refresh tests.

The Squarespace page fixtures (`tests/fixtures/squarespace/`, `tests/fixtures/import-golden/` and the saved Dofus guide, standalone, class and dungeon pages) left with the importer on 2026-12-25.

## Guards against touching real data

- Playwright reads only `E2E_PORT`, `E2E_DEV_GATE_PORT`, `E2E_ANALYTICS_PORT` and `E2E_SKIP_BUILD` from `.env` (`loadE2eEnvFromFile`); a `DATABASE_URL` in `.env` never reaches the tests, and the smoke variables come only from the shell. The process environment always wins.
- E2E, integration and Lighthouse CI use their own databases (`ta_web_e2e`, `ta_web_integration`, `ta_web_lhci`), dropped and recreated per run, so local dev data in `ta_web` is untouched.
- All three force `DATABASE_URL_DIRECT` to the test database so `pnpm migrate` cannot follow a direct URL inherited from the shell. `tests/unit/test-database-env.test.ts` pins this for integration and E2E, and that E2E treats a blank `DATABASE_URL` as empty; `tests/unit/lighthouse-ci.test.ts` pins it for `lhciEnv`.

## Related pages

- [CI and quality gates](../workflows/ci-and-quality-gates.md)
- [Member accounts and sign-in](../members/accounts-and-auth.md)
- [Database and migrations](../data/database.md)
- [Dev environment](../operations/dev-gate.md)
- [Public quest guide page](../frontend/guide-page.md)
- [Game data refresh](../data/dofusdb-refresh.md)
- [Collections and access](../cms/collections.md)
- [Guide body blocks](../cms/blocks.md)
- [Writing a quest guide](../cms/guide-authoring.md)
- [Performance budgets](performance-budgets.md)
- [Component catalog (/sistema)](../frontend/component-catalog.md)
