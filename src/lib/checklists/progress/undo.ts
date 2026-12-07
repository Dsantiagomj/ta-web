// «Deshacer» de una misión marcada o desmarcada: devuelve el progreso a como estaba (`snapshot`)
// sin volver a escribir el pasado. Escribir el progreso de antes tal cual no sirve: lo que el
// marcado añadió desaparecería sin dejar marca de borrado, y una copia que lo tiene lo traería de
// vuelta al mezclar; y lo que el desmarcado quitó volvería con su hora vieja, que una marca de
// borrado ya sincronizada, más nueva, le gana. Así, deshacer es un cambio más: lo que vuelve a
// estar marcado se escribe con la hora de ahora y lo que se quita queda apuntado en `gone`.
import { forget, GONE_KINDS, ownEntry, putEntry, type Progress } from './store'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const fresh = (entry: unknown, now: number) =>
  typeof entry === 'number' ? now : { ...(entry as object), at: now }

/**
 * `current` con lo marcado como en `snapshot`, escrito en `now`. Lo que ya es igual no se toca;
 * sin nada que cambiar devuelve el mismo `current`.
 */
export function undoTo(current: Progress, snapshot: Progress, now: number): Progress {
  const next: Progress = { ...current }
  let changed = false
  for (const kind of GONE_KINDS) {
    const here = current[kind] as Record<string, unknown>
    const want = snapshot[kind] as Record<string, unknown>
    const map: Record<string, unknown> = { ...here }
    const removed: string[] = []
    for (const key of new Set([...Object.keys(here), ...Object.keys(want)])) {
      const was = ownEntry(here, key)
      const wanted = ownEntry(want, key)
      if (same(was, wanted)) continue
      changed = true
      if (wanted === undefined) {
        delete map[key]
        removed.push(key)
      } else {
        putEntry(map, key, fresh(wanted, now))
      }
    }
    Object.assign(next, { [kind]: map })
    forget(next, kind, removed, now)
  }
  return changed ? next : current
}
