import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { ALMANAX_ROW_TEXTS } from '../lib/legal-texts/almanax-row'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// La lista de ofrendas del Almanax ya no es de Premium: su fila en la política de privacidad y en la
// de cookies (src/lib/legal-texts/almanax-row.ts). Como 20261229_120000_legal_texts_almanax, solo
// cambia contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: ALMANAX_ROW_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
