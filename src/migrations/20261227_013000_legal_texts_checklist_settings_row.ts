import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { CHECKLIST_SETTINGS_ROW_TEXTS } from '../lib/legal-texts/checklist-settings-row'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// La fila de los ajustes de las checklists, corregida: también la escriben el filtro de pasos y el
// Dofus Ocre, y dura hasta que la borras. src/lib/legal-texts/checklist-settings-row.ts. Como
// 20261227_000500_legal_texts_checklist_settings, solo cambia contenido: por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: CHECKLIST_SETTINGS_ROW_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
