import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { publishLegalTexts } from '../lib/legal-texts/publish'
import { SUPPORT_MINIMUM_TERMS } from '../lib/legal-texts/support-minimum'

// El mínimo de una donación que da Premium, 4 euros, en los términos
// (src/lib/legal-texts/support-minimum.ts). Como 20261230_150000_legal_texts_support, solo cambia
// contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: SUPPORT_MINIMUM_TERMS })
}

/** Nada que deshacer: la versión anterior de la página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
