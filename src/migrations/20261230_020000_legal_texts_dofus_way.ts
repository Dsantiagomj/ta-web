import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { DOFUS_WAY_TEXTS } from '../lib/legal-texts/dofus-way'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// El camino de la guía de Dofus que se abrió: una fila en la política de privacidad y en la de
// cookies (src/lib/legal-texts/dofus-way.ts). Como 20261229_210000_legal_texts_shared_until, solo cambia contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: DOFUS_WAY_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
