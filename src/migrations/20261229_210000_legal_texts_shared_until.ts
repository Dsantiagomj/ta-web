import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { publishLegalTexts } from '../lib/legal-texts/publish'
import { SHARED_UNTIL_TEXTS } from '../lib/legal-texts/shared-until'

// Hasta cuándo se sincronizaron las checklists de quien tuvo Premium: una fila en la política de
// privacidad y en la de cookies (src/lib/legal-texts/shared-until.ts). Como
// 20261229_173000_legal_texts_almanax_row, solo cambia contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: SHARED_UNTIL_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
