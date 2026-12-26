import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { CHECKLIST_SETTINGS_TEXTS } from '../lib/legal-texts/checklist-settings'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// Lo que guardan los ajustes de las checklists, en la política de privacidad y en la de cookies:
// src/lib/legal-texts/checklist-settings.ts. Como 20261223_120000_legal_texts, solo cambia contenido:
// por eso no lleva .json.
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: CHECKLIST_SETTINGS_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
