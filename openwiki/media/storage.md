---
type: component
title: Media storage
description: How Payload uploads go to Cloudflare R2 or to local disk, why the S3 settings are all-or-nothing, how public CDN URLs are built, and why the app never resizes images on request.
tags: [media, storage, cloudflare-r2, s3, images]
sources:
  - id: openwiki-source-61649d53b4e160cccf493c3d
    resource: repo://docs/agents/media-analytics-ads.md
  - id: openwiki-source-50a18d054b596a7ed0eeffb0
    resource: repo://next.config.ts
  - id: openwiki-source-2ee21185abc5673b03ea1b3c
    resource: repo://patches/payload%403.97.0.patch
  - id: openwiki-source-40275cb92c3610938f16ade3
    resource: repo://pnpm-workspace.yaml
  - id: openwiki-source-baf8ef0ad43916de8d10e9b0
    resource: repo://scripts/build-mode-eggs.ts
  - id: openwiki-source-52bd7f492006181f268b8ce3
    resource: repo://scripts/media-sizes.ts
  - id: openwiki-source-33ad486717598ac43a299bf8
    resource: repo://scripts/old-game-images.ts
  - id: openwiki-source-b8d2cb44b5c8224f8b87d0ce
    resource: repo://scripts/seed-e2e.ts
  - id: openwiki-source-be63b47a28a2e8db31b2a5e2
    resource: repo://src/app/(frontend)/metalogros/%5B%5B...ruta%5D%5D/page.tsx
  - id: openwiki-source-153285322f1fa0bfb7572570
    resource: repo://src/collections/delete-guard.ts
  - id: openwiki-source-d58a4d3cf178bb2fa2e94831
    resource: repo://src/collections/Media.ts
  - id: openwiki-source-e6cb636dcd28fbd601425b03
    resource: repo://src/collections/text-images.ts
  - id: openwiki-source-7c66f643dce69fb67291a883
    resource: repo://src/lib/db/script-guard.ts
  - id: openwiki-source-35adf9ddd0461732aa114ae7
    resource: repo://src/lib/dofusdb/game-images.ts
  - id: openwiki-source-f560034e1dcf5e1ba4cf9e19
    resource: repo://src/lib/dofusdb/old-game-images.ts
  - id: openwiki-source-09ec39f59a9916ea0a2bf2d6
    resource: repo://src/lib/guides/page.ts
  - id: openwiki-source-7b5c191d267f6b1d8e9a9b0a
    resource: repo://src/lib/media/base-url.ts
  - id: openwiki-source-238961e68d3c736e4d4da44e
    resource: repo://src/lib/media/file-redirect.ts
  - id: openwiki-source-8dfc57c57c9b90054e3c47fe
    resource: repo://src/lib/media/image-asset.ts
  - id: openwiki-source-8b2827e4ec1d6adb07aad1c1
    resource: repo://src/lib/media/regenerate.ts
  - id: openwiki-source-ea297fb6a1a94e91662773e5
    resource: repo://src/lib/media/sizes.ts
  - id: openwiki-source-9271c629a90d2564fb99cc33
    resource: repo://src/lib/media/static-dir.ts
  - id: openwiki-source-47a80445306e82d0ef444872
    resource: repo://src/lib/media/storage.ts
  - id: openwiki-source-069b818e16fe64dcbe2eebbc
    resource: repo://src/lib/site/public-image-headers.ts
  - id: openwiki-source-0ea598c55dee67445d1c39bb
    resource: repo://src/lib/zones/background.ts
  - id: openwiki-source-b294c0a1322121b959884eaf
    resource: repo://src/lib/zones/fill.ts
  - id: openwiki-source-2c42ff828c6d8e213a2f7416
    resource: repo://src/payload.config.ts
  - id: openwiki-source-f34ac1e549d94dc3ac475ae4
    resource: repo://src/proxy.ts
  - id: openwiki-source-e23fdf54a39358c494ec8932
    resource: repo://tests/integration/media-regenerate.test.ts
  - id: openwiki-source-4c9b27d1a40129a469ae6ca5
    resource: repo://tests/integration/media-sizes.test.ts
  - id: openwiki-source-99afafbb003674aa11d4d977
    resource: repo://tests/integration/old-game-images.test.ts
  - id: openwiki-source-1d413a1c9f24b6810283a923
    resource: repo://tests/integration/refresh-game-images.test.ts
  - id: openwiki-source-46725d1a0efabea76f3841c8
    resource: repo://tests/unit/media-collection.test.ts
  - id: openwiki-source-c27b276344b04dcf9b8e5864
    resource: repo://tests/unit/media-file-redirect.test.ts
  - id: openwiki-source-35c9ea6f75f53bd3fad443d0
    resource: repo://tests/unit/media-regenerate.test.ts
  - id: openwiki-source-f6a598d99014d83cbcbd1c18
    resource: repo://tests/unit/media-static-dir.test.ts
  - id: openwiki-source-034e7fb4a132a9270c2ca2d0
    resource: repo://tests/unit/media-storage.test.ts
  - id: openwiki-source-6a2de9393b334cd05466e8f0
    resource: repo://tests/unit/public-image-headers.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# Media storage

Uploads to the `media` collection go to Cloudflare R2 when it is configured and to the local `./media` directory otherwise. The switch is `mediaStorage()` in `src/lib/media/storage.ts`, a wrapper around `@payloadcms/storage-s3` (R2 speaks the S3 API), registered as the only plugin in `src/payload.config.ts`.

## Choosing the backend

`readS3Settings(env)` reads six variables:

| Variable | Required | Default |
|---|---|---|
| `S3_ENDPOINT` | yes | |
| `S3_BUCKET` | yes | |
| `S3_ACCESS_KEY_ID` | yes | |
| `S3_SECRET_ACCESS_KEY` | yes | |
| `S3_REGION` | no | `auto` |
| `MEDIA_BASE_URL` | no | none; trailing slashes are stripped |

Blank values count as missing. The four required ones are all-or-nothing:

- **None set** → `null`. The plugin is registered with `enabled: false` and Payload writes to `upload.staticDir`. This is the local and test default.

`upload.staticDir` is `mediaStaticDir()` (`src/lib/media/static-dir.ts`): `./media`, or the folder `MEDIA_STATIC_DIR` names. The E2E and Lighthouse servers set it to `media/test/<database>` (`testMediaDir`), one folder per test database. With one shared `./media`, a database emptied and seeded again found the previous run's files, and Payload renamed every new upload («-1», «-2»…) until two uploads collided. Before uploading anything, `pnpm seed:e2e` empties the folder when the database has no `media` record yet (`staleTestMediaDir`): only a folder directly under `media/test/`, never `./media`, and never with R2 configured.
- **All set** → the plugin uploads to the bucket.
- **Some set** → it throws at startup: `Configuración de R2 incompleta, faltan: …`. A half-configured deploy fails loudly instead of quietly writing to the container's disk, which would lose files on the next deploy.

The plugin always runs with `alwaysInsertFields: true`. It adds its columns (for example `prefix` and `_objectkey` in the `media` table) whether or not R2 is enabled, so the schema and migrations do not depend on the environment.

## File URLs

Without `MEDIA_BASE_URL`, file URLs go through Payload (`/api/media/file/...`), which applies collection access before streaming.

With `MEDIA_BASE_URL` (the bucket's CDN domain; set in production and, since 2026-12-29, in dev, which reads the same bucket with a read-only token), the plugin config for `media` sets:

- `disablePayloadAccessControl: true`, so Payload does not proxy file downloads;
- `generateFileURL`, which calls `mediaFileUrl(baseUrl, prefix, filename)`.

`mediaFileUrl` joins the base URL, an optional prefix and the filename, dropping empty parts and URL-encoding each path segment while keeping `/` separators, so names with spaces or accents still produce valid URLs. Media is publicly readable anyway (see [Collections and access](../cms/collections.md)), so bypassing Payload for file bytes does not expose anything new.

Old `/api/media/file/<name>` addresses keep working once `MEDIA_BASE_URL` is set, although `storage-s3` stops serving that route: pages still held by the CDN and outside links ask for them. The Next proxy (`src/proxy.ts`) answers a `GET` or `HEAD` there with a 301 to the same file on the CDN domain, built by `mediaFileRedirect` (`src/lib/media/file-redirect.ts`), so neither Payload nor the database sees the request. The redirect drops the query string, reads the base URL through `mediaBaseUrl` (trailing slashes stripped), decodes the name once and re-encodes each segment, so spaces and accents are encoded exactly once. It is exact because no `media` record has a prefix: the bucket key is the file name. It returns `null`, letting the request through to Payload, without `MEDIA_BASE_URL`, for any other path (including `/api/media/file/` with no name) and for a malformed encoding. Other methods are never redirected, so the panel keeps uploading and deleting through Payload's API. The module does not import `storage.ts`, keeping the S3 SDK out of the proxy.

`mediaBaseUrl(env)` (`src/lib/media/base-url.ts`) is that trimmed domain, or an empty string where it is not set (local and tests). It does not import `storage.ts` either, so server components that only draw pass it on without pulling in the S3 SDK: the quest route and the achievement map (`slug-page.tsx`, `AchievementView.tsx`), the metalogros index, the game pages (`/juegos/<juego>`, with `/juegos` appended) and `/sistema` build file URLs from it. `tests/unit/media-file-redirect.test.ts` covers the function and the proxy's answer.

## Browser and CDN caching

Every media file response carries `Cache-Control: public, max-age=86400, stale-while-revalidate=604800` (`MEDIA_CACHE_CONTROL`, set by `modifyResponseHeaders` on the `media` upload config in `src/collections/Media.ts`): a day in the browser and in Railway's CDN, which respects `max-age`, and a week more served stale while it refreshes. Without it every visit asked the web for every image again and the web read it from R2, the bulk of Railway's outbound traffic. It is not `immutable`: `pnpm media:sizes` rewrites the same files, and a new file always gets another name.

The static images in `public/img` (the mode eggs, the game art, the home art) get the same header through `headers: publicImageHeaders` in `next.config.ts` (`src/lib/site/public-image-headers.ts`, source `/img/:path*`), because Next serves `public/` with `max-age=0` and the CDN would not keep them. They are not `immutable` either: their names carry no hash. That is why a changed drawing gets a new file name: under the old one, a visitor who already has it keeps seeing the old picture for a day or more.

## Image sizes: generated on upload, never on request

The app does not optimize images when they are requested. `next.config.ts` sets `images.unoptimized: true`, so there is no Next image optimizer and no per-request resizing bill. Instead Payload generates the variants with `sharp` when a file is uploaded, from the panel or from a script, and stores them next to the original in R2 or on disk.

`mediaImageSizes` (`src/lib/media/sizes.ts`) is the collection's `imageSizes`: every width in `IMAGE_WIDTHS` (480, 800, 1200 and 1600) in AVIF (quality 50) and WebP (quality 80), named `<format>-<width>` (`avif-480`, `webp-1600`). Only the width is fixed, so the height follows the original's proportions. Payload skips a size wider than the original; the 480 size sets `withoutEnlargement`, so even a 96px icon gets one AVIF and one WebP at its own width. The panel thumbnail is the narrowest WebP. Each size adds URL, width, height, MIME type, file size and filename columns on `media` (migration `20261105_103713_media_image_sizes`).

### Animated images

Payload reads a GIF, WebP or TIFF with all its frames. sharp's AVIF encoder (libheif) has no animation, so for a file with more than one frame it would write one tall strip with the frames stacked, and fails with «heifsave: image too large» once that strip passes 16384 px. A pnpm patch, `patches/payload@3.97.0.patch` (redone for Payload 3.97.0 on 2026-12-24), applied through `patchedDependencies` in `pnpm-workspace.yaml`, makes Payload's `createImageSizes` skip every AVIF size of an animated upload and leave it empty. The same patch also carries panel speed fixes unrelated to media (see [Payload configuration](../cms/payload-config.md#patches-to-payload)). The WebP sizes stay animated, with the height of one frame. A single-frame GIF gets its AVIF and WebP like any image. Since an animated file has no AVIF variant, `Picture` writes no AVIF `<source>` for it and the browser takes the animated WebP. When Payload is upgraded, pnpm fails if the patch no longer applies: it must be redone with `pnpm patch` or removed if the new version handles animated files.

`mediaImageAsset(media)` (`src/lib/media/image-asset.ts`) turns a populated media document into the `ImageAsset` that `Picture` and `Figure` render: the widest WebP as the main file with its size, the uploaded file as `original` with its own size (the fullscreen viewer opens it), the widest AVIF, and `srcSet` and `avifSrcSet` lists when a format has more than one width. A record without variants falls back to the original; an unpopulated relation or a file without URL or size gives `null`. See [Design system components](../frontend/design-system-components.md).

### Backfilling missing sizes: `pnpm media:sizes`

Files uploaded before Payload generated sizes have none. `pnpm media:sizes` (`scripts/media-sizes.ts`) pages through `media`, asks `missingImageSizes` which sizes a record should have for its width and MIME type but has no file for, and re-uploads the original through Payload with the same filename and `overwriteExistingFiles`, so Payload creates the sizes and guides that link the file do not change. Records that are complete, or are not images `sharp` converts, are left alone, so the command can be rerun at no cost. Only the file says whether a GIF, WebP or TIFF is animated, so when such a record lacks an AVIF size (`mayBeAnimated`), the command reads the original and checks its frame count with sharp (`isAnimated`) before deciding: an animated file with all its WebP sizes counts as complete and is not re-uploaded, since its AVIF sizes must not exist. It prints counts and exits with code 1 when any file failed. Like every script that writes public content it calls `noticeStalePagesOnExit` before starting Payload, which warns on exit, only when the run saved something public, that pages the server already cached keep the old content (see [Cache revalidation on publish](../architecture/cache-revalidation.md)).

`originalReader` finds each original where it lives, giving each download at most `READ_TIMEOUT_MS` (60 seconds, through an `AbortSignal` on `fetch` and on the S3 `send`), so one hung original fails alone instead of stopping the run:

- with an absolute URL (R2 behind the `MEDIA_BASE_URL` CDN domain), it downloads it;
- with R2 credentials but no `MEDIA_BASE_URL`, the URL is Payload's relative path, so it reads the object from the bucket with the AWS S3 SDK, using `s3ClientConfig` and the key `mediaObjectKey` computes the way `storage-s3` does (the record's prefix and `_objectKey`, sanitized); a failure names the bucket and key but never the credentials;
- otherwise it reads `staticDir/<filename>` from disk, rejecting a filename that would leave that directory.

Before Payload starts, `regenerationRefusal` stops the run in the wrong place. It delegates to `databaseScriptRefusal` (`src/lib/db/script-guard.ts`), the guard the other database scripts share (the checklist captures import, the zone backgrounds, the site copy seed): in production (`APP_ENV`, `RAILWAY_ENVIRONMENT_NAME` or `NODE_ENV` set to `production`) it requires `--production`, and against a `DATABASE_URL` whose host is not local it requires `--remote` (or `--production`), because a remote dev database cannot be told apart from production. An unreadable URL counts as remote. The package script ends in `--`, so `pnpm media:sizes --remote` reaches the script.

### Other generated images

`scripts/build-mode-eggs.ts` turns the two PNG icons in `public/img/mode/` into AVIF (quality 70) and WebP (quality 85) at 28px and 56px for the mode toggle. `scripts/build-catalog-images.ts` produced the AVIF and WebP widths of the `/sistema` sample images, and `scripts/build-icons.ts` the favicon and iOS icon.

## Images from the old site

The guide images brought over from Torre's Squarespace site are ordinary `media` records holding the original file, with `originalUrl` set to the image's old address. The importer that uploaded them, once each, was retired on 2026-12-25 with the rest of the one-off migration scripts; the records stay, with the sizes Payload generated on upload.

## Game art

`pnpm data:refresh` imports game art into `media`, each file once, keyed by the unique `gameAsset`, so the refresh looks the key up before downloading and never stores a file twice:

- NPC renders, keyed by the NPC, the direction and a hash of its look. See [Game data refresh](../data/dofusdb-refresh.md#npcs-and-their-renders).
- Achievement icons, item icons and monster images (including the bosses of every dungeon, which «Necesitarás en total» draws for a dungeon a note names), the PNGs the dofusdude release publishes (128 px for items and monsters, about 58 px for achievements), keyed `dofusdude-<kind>-image:<id>` (`gameImageKey`); items sharing an icon share the file. Until 2026-12 they came from DofusDB under `dofusdb-<kind>-image:<id>` (`oldGameImageKey`): the importer looks up both keys and, while the new file cannot be brought, keeps the old one, which the next refresh replaces. Since 2026-12-07 the items include those Torre names in his notes: Necesitarás notes and reward lines of quest guides and the Recompensas of Dofus guides, resolved to catalog items with `readNoteItems`, and since 2026-12-29 the offering of every Almanax day (`almanax-days`, see [Game data refresh](../data/dofusdb-refresh.md#almanax-days)) (`gameImageTargets`, which reads each collection page by page, 100 documents at a time, because the guides together are too large for one response). `gameImageImporter` uploads one file at a time and, when two requests upload the same key at once (the panel's item picker), reuses the file the other one created instead of losing the image. See [Game data refresh](../data/dofusdb-refresh.md#game-images).
- Zone backgrounds, the render of a DofusDB map with its watermark cropped off, keyed `dofusdb-map-render:{mapId}`. They are not brought by the refresh but by the panel's «Traer fondo del juego» on a subarea and by `pnpm zones:backgrounds`, through the same look-up-then-upload rule (`fillZoneBackground` in `src/lib/zones/fill.ts`). See [Zone background](../frontend/zone-background.md).

Payload generates their sizes on that upload like any other image.

Media records also keep alt text and credits (both localized) and the original Squarespace URL. The alt text is optional since 2026-12-07 (describing every screenshot slowed Torre's uploads; the migration `20261207_205104_media_alt_optional` drops its `NOT NULL`): without it a guide image uses its caption or the guide title. The original URL is readable only by panel accounts (`access.read: isPanelUserField`), so the public API never returns it. Images come from the real game only; nothing loads from DofusDB or Ankama at runtime (AGENTS.md, Media).

## Old game icons

`pnpm media:old-icons` (`scripts/old-game-images.ts`, `src/lib/dofusdb/old-game-images.ts`) deletes the `dofusdb-<kind>-image:<id>` icons nothing uses any more, with their stored files. Deleting cannot be undone, so the script asks for a database and storage backup first and no refresh running. `findOldGameImages` finds every column that can point at Media itself (each foreign key to `media`, plus every `jsonb` column for images inside a text, in rows and in old versions alike), so a table added later is covered. An unused old icon is ready only once its `dofusdude-` replacement has been in Media for 30 days; the rest are counted as waiting or in use. Without `--apply` it only counts; with it, `deleteOldGameImages` deletes four at a time, keeps an icon whose delete the guard refuses with 409 (a page started using it meanwhile) and stops on any other error. It goes through `databaseScriptRefusal` and `noticeStalePagesOnExit` like the other scripts. `tests/integration/old-game-images.test.ts` covers it.

## In the panel

The panel calls the collection «Imágenes» and lists the file name, alt text and last change, searchable by alt and file name. Any panel account can upload and edit; only an administrator can delete. Two `beforeDelete` guards from `src/collections/delete-guard.ts` refuse a delete even then: `refuseGameAssetDelete` keeps game art (a record with `gameAsset`), which only the game data refresh and the zone background fill bring and game data links, from being deleted by any signed-in account, and `refuseReferencedDelete('media')` refuses while anything uses the image, in its published version or its latest draft: a quest guide's or achievement page's own zone background (`background`), a subarea's zone background, a quest guide's body image, a Dofus guide's video poster, egg or body image, a standalone page's body image, a class page's build or body image, a dungeon page's body image, the «Corrección de Torre» image of an NPC, monster, item, achievement or dungeon, a checklist step's figure, icon or banner, a checklist's index card scene or NPC, the scene or egg of the checklists index teaser, or the share image of «Ajustes del sitio»; or an image node or video poster inside any rich text, at any depth, in a collection or a global (a quest guide, an achievement page's or metalogro's prose, the Dofus guides index). Payload cannot query a whole Lexical tree, so `textImageUses` (`src/collections/text-images.ts`) asks Postgres directly with a `jsonb_path_exists` over every rich-text column it finds in the `_locales` tables, including those added later, walking from a block's text up to its document or to that document's latest version, on the running request's own transaction. The `gameAsset` field shows only on game art, and `originalUrl` shows read-only only on imported records. See [Admin panel](../cms/admin-panel.md).

## Tests

- `tests/unit/media-storage.test.ts`: `null` with no variables, full settings, region and base URL handling, the error listing missing variables, blanks treated as missing, `mediaFileUrl` joining and encoding, and `mediaObjectKey` (no prefix, prefix plus `_objectKey`, a `..` prefix kept inside its folder).
- `tests/unit/media-regenerate.test.ts`: `regenerationRefusal` (local runs, `--production` in production, `--remote` for a remote database, an unreadable URL, the flags passed through `--`), `originalReader` reading from the bucket, the public URL or disk, an R2 error that names the key and not the credentials, a hung download cut by the timeout from both the public URL and the bucket, and a filename that leaves its folder.
- `tests/unit/media-collection.test.ts` and `tests/unit/public-image-headers.test.ts`: the one-day, week-stale `Cache-Control` of media files and of `public/img`, neither `immutable`.
- The integration suite forces the disk backend by blanking every `S3_*` variable and `MEDIA_BASE_URL` (`tests/integration/env.ts`), then uploads a 1×1 PNG through the local API.

## Related pages

- [Collections and access](../cms/collections.md)
- [Environment configuration](../architecture/configuration.md)
- [Game data refresh](../data/dofusdb-refresh.md)
- [Public quest guide page](../frontend/guide-page.md)
