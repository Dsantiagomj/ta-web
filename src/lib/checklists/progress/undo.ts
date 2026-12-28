// «Deshacer» de una misión marcada o desmarcada: devuelve el progreso a como estaba (`snapshot`)
// sin volver a escribir el pasado. Escribir el progreso de antes tal cual no sirve: lo que el
// marcado añadió desaparecería sin dejar marca de borrado, y una copia que lo tiene lo traería de
// vuelta al mezclar; y lo que el desmarcado quitó volvería con su hora vieja, que una marca de
// borrado ya sincronizada, más nueva, le gana. Así, deshacer es un cambio más: lo que vuelve a
// estar marcado se escribe con la hora de ahora y lo que se quita queda apuntado en `gone`.
import { forget, GONE_KINDS, ownEntry, putEntry, type Progress } from './store'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const timeOf = (entry: unknown) =>
  typeof entry === 'number' ? entry : (entry as { at?: unknown } | undefined)?.at
const restamp = (entry: unknown, at: number) =>
  typeof entry === 'number' ? at : { ...(entry as object), at }

/**
 * `current` con lo marcado como en `snapshot`, escrito en `now`. Lo que ya es igual no se toca;
 * sin nada que cambiar devuelve el mismo `current`.
 *
 * Las horas van por grupos: un paso automático y las misiones que dejó terminadas comparten la
 * suya, y `markFinishedSteps` las reconoce por ella al reabrir el paso. Así que cada hora vieja
 * de lo que vuelve pasa a una hora nueva (`now`, `now + 1`… en el mismo orden), y todo lo que en
 * `snapshot` tenía esa hora la recibe también, aunque no haya cambiado (solo pasos y misiones:
 * un objeto o un alma marcados en el mismo momento conservan su hora si no cambian).
 */
export function undoTo(current: Progress, snapshot: Progress, now: number): Progress {
  const maps = new Map<(typeof GONE_KINDS)[number], Record<string, unknown>>()
  const removed = new Map<(typeof GONE_KINDS)[number], string[]>()
  const oldTimes = new Set<number>()
  let changed = false
  for (const kind of GONE_KINDS) {
    const here = current[kind] as Record<string, unknown>
    const want = snapshot[kind] as Record<string, unknown>
    const map: Record<string, unknown> = { ...here }
    const gone: string[] = []
    for (const key of new Set([...Object.keys(here), ...Object.keys(want)])) {
      const was = ownEntry(here, key)
      const wanted = ownEntry(want, key)
      if (same(was, wanted)) continue
      changed = true
      if (wanted === undefined) {
        delete map[key]
        gone.push(key)
      } else {
        putEntry(map, key, wanted)
        const at = timeOf(wanted)
        if (typeof at === 'number') oldTimes.add(at)
      }
    }
    maps.set(kind, map)
    removed.set(kind, gone)
  }
  if (!changed) return current

  const newTime = new Map([...oldTimes].sort((a, b) => a - b).map((at, i) => [at, now + i]))
  const next: Progress = { ...current }
  for (const kind of GONE_KINDS) {
    const map = maps.get(kind)!
    const want = snapshot[kind] as Record<string, unknown>
    // Solo pasos y misiones van en grupo por la hora; un objeto marcado en el mismo momento no.
    const grouped = kind === 'steps' || kind === 'quests'
    for (const key of Object.keys(want)) {
      const wanted = ownEntry(want, key)
      if (!grouped && same(ownEntry(current[kind] as Record<string, unknown>, key), wanted))
        continue
      const at = newTime.get(timeOf(wanted) as number)
      if (at !== undefined && ownEntry(map, key) !== undefined)
        putEntry(map, key, restamp(wanted, at))
    }
    Object.assign(next, { [kind]: map })
    forget(next, kind, removed.get(kind)!, now)
  }
  return next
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
