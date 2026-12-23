import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { BOARD_TEXTS } from '../lib/legal-texts/board'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// Lo que dicen del tablero de anuncios la política de privacidad y la de cookies, aprobado por el
// dueño el 2026-12-23, en src/lib/legal-texts/board.ts. Como 20261223_120000_legal_texts, solo cambia
// contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: BOARD_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
