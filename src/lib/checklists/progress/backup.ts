// Restaurar una copia de seguridad: leer su archivo y escribirla sobre lo que hay. Baja con import()
// al abrir el menú «⋯» (menu-tools.ts); descargarla va con la página y funciona sin conexión.
import {
  ownEntry,
  putEntry,
  BACKUP_APP,
  BACKUP_KIND,
  isObject,
  parseProgress,
  type Progress,
} from './store'
import { undoTo } from './undo'

/**
 * El progreso de una copia de seguridad, o null si no es una copia válida: otra app, otra
 * versión, sin progreso o con alguna entrada que no se entiende. Una copia a medias no se
 * restaura nunca: borraría lo que hay.
 */
export function parseBackup(text: string): Progress | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP || raw.kind !== BACKUP_KIND || raw.v !== 1) {
    return null
  }
  const progress = raw.progress
  if (!isObject(progress) || progress.v !== 1) return null
  const parsed = parseProgress(JSON.stringify(progress))
  const maps = ['quests', 'steps', 'prereqs', 'owned', 'migrated'] as const
  const intact =
    maps.every(
      (name) =>
        isObject(progress[name]) &&
        Object.keys(progress[name] as object).length === Object.keys(parsed[name]).length,
    ) &&
    // Las almas llegaron después: una copia de antes no las lleva y vale igual.
    (progress.souls === undefined ||
      (isObject(progress.souls) &&
        Object.keys(progress.souls).length === Object.keys(parsed.souls).length)) &&
    // Los contadores, igual: sin ellos vale; con alguno que no se entiende, la copia no vale.
    (progress.soulCounts === undefined ||
      (isObject(progress.soulCounts) &&
        Object.keys(progress.soulCounts).length === Object.keys(parsed.soulCounts ?? {}).length))
  return intact ? parsed : null
}

/**
 * `current` como en la copia de seguridad `backup`, escrito en `now`: con sus horas viejas, una marca
 * de borrado ya sincronizada (la de un reinicio) le ganaría y la copia desaparecería de la cuenta.
 * Lleva también sus contadores de almas, que viajan con la hora de la suya. Lo que la copia no tiene
 * se va de este navegador sin marca de borrado: restaurar una copia vieja no borra nada de la cuenta.
 */
export function restoreTo(current: Progress, backup: Progress, now: number): Progress {
  const { soulCounts: _, gone: __, ...next } = undoTo(current, backup, now)
  const counts = backup.soulCounts ?? {}
  const souls = { ...next.souls }
  for (const id of Object.keys(souls)) {
    const same = ownEntry(current.soulCounts, id) === ownEntry(counts, id)
    if (!same) putEntry(souls, id, Math.max(now, souls[id]!))
  }
  return {
    ...next,
    souls,
    ...(current.gone && { gone: current.gone }),
    ...(Object.keys(counts).length > 0 && { soulCounts: counts }),
    migrated: backup.migrated,
  }
}
