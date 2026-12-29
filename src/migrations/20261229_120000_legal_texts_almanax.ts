import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { ALMANAX_TEXTS } from '../lib/legal-texts/almanax'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// Lo que guarda la lista de ofrendas del Almanax, en la política de privacidad y en la de cookies:
// src/lib/legal-texts/almanax.ts. Como 20261227_013000_legal_texts_checklist_settings_row, solo
// cambia contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: ALMANAX_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
