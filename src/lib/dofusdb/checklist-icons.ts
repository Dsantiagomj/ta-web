// El icono de un paso de checklist enlaza el archivo de Media, no el objeto: cambiar el icono del
// objeto no lo cambia. El refresco pasa aquí los que vinieron de DofusDB a los de dofusdude, en
// las checklists y en sus versiones, para que publicar un borrador no devuelva el viejo.
import type { Payload } from 'payload'
import { sql } from '@payloadcms/db-postgres'

import type { FetchGameImages, GameImageKind, ImportCounts } from './game-images'
import { gameImageImporter, oldGameImageKey } from './game-images'

const KINDS: GameImageKind[] = ['item', 'monster', 'achievement']

export async function refreshChecklistIcons(
  payload: Payload,
  options: { fetchImages: FetchGameImages; log?: (message: string) => void },
): Promise<ImportCounts> {
  const db = payload.db.drizzle
  const importer = gameImageImporter(payload, options)
  for (const kind of KINDS) {
    const prefix = oldGameImageKey(kind, 0).slice(0, -1)
    const { rows } = await db.execute<{ id: number; key: string; alt: string | null }>(sql`
      select m.id, m.game_asset as key,
        (select l.alt from media_locales l where l._parent_id = m.id and l._locale = 'es') as alt
      from media m
      where m.game_asset like ${`${prefix}%`} and (
        exists (select 1 from checklists_steps s where s.icon_id = m.id)
        or exists (select 1 from _checklists_v_version_steps v where v.icon_id = m.id)
      )`)
    // Las claves de las semillas de E2E no llevan un ID detrás.
    const old = rows
      .map((row) => ({ ...row, imageId: Number(row.key.slice(prefix.length)) }))
      .filter((row) => Number.isInteger(row.imageId))
    if (old.length === 0) continue
    const files = await importer.media(
      kind,
      new Map(old.map((row) => [row.imageId, row.alt ?? ''])),
    )
    for (const { id, imageId } of old) {
      const file = files.get(imageId) ?? id
      if (file === id) continue
      await db.execute(sql`update checklists_steps set icon_id = ${file} where icon_id = ${id}`)
      await db.execute(
        sql`update _checklists_v_version_steps set icon_id = ${file} where icon_id = ${id}`,
      )
    }
  }
  return importer.counts
}
