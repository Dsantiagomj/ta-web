import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { publishLegalTexts } from '../lib/legal-texts/publish'
import { SUPPORT_TIERS_TERMS } from '../lib/legal-texts/support-tiers'

// Cuánto Premium da cada importe de una donación, en los términos
// (src/lib/legal-texts/support-tiers.ts). Como 20261230_200000_legal_texts_support_minimum, solo
// cambia contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: SUPPORT_TIERS_TERMS })
}

/** Nada que deshacer: la versión anterior de la página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
