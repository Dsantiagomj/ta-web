import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { publishLegalTexts } from '../lib/legal-texts/publish'
import { SUPPORT_TERMS, SUPPORT_TEXTS } from '../lib/legal-texts/support'

// Las donaciones de Ko-fi que dan Premium: en la política de privacidad y en los términos
// (src/lib/legal-texts/support.ts). Como 20261230_020000_legal_texts_dofus_way, solo cambia
// contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: SUPPORT_TEXTS })
  await publishLegalTexts({ db, logger: payload.logger, texts: SUPPORT_TERMS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
