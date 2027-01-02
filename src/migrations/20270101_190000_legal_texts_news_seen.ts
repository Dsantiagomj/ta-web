import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { NEWS_SEEN_TEXTS } from '../lib/legal-texts/news-seen'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// Hasta qué día se vieron las novedades: una fila en la política de privacidad y en la de cookies
// (src/lib/legal-texts/news-seen.ts). Como 20261230_020000_legal_texts_dofus_way, solo cambia
// contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: NEWS_SEEN_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
