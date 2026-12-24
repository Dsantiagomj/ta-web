import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { BOARD_REPORTS_TEXTS } from '../lib/legal-texts/board-reports'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// Lo que dice la política de privacidad de quién ve los reportes del tablero, en
// src/lib/legal-texts/board-reports.ts. Como 20261223_120000_legal_texts, solo cambia contenido: por
// eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: BOARD_REPORTS_TEXTS })
}

/** Nada que deshacer: la versión anterior de la página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
