import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { LEGAL_TEXTS } from '../lib/legal-texts/content'
import { publishLegalTexts } from '../lib/legal-texts/publish'

// Los textos legales que aprobó el dueño el 2026-12-23 salen con el release: la política de
// privacidad y la de cookies, en src/lib/legal-texts/content.ts. Solo cambia contenido, no el esquema:
// por eso no lleva .json (la siguiente migración compara con el último que hay).
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await publishLegalTexts({ db, logger: payload.logger, texts: LEGAL_TEXTS })
}

/** Nada que deshacer: la versión anterior de cada página está en su historial, en el panel. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
