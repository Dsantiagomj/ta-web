// La hora de lo que se acaba de marcar. Al mezclar gana la mayor de cada clave, así que una marca con
// una hora igual o menor que la que ya había se perdería: el reloj del equipo fue hacia atrás, o el
// de otro aparato va adelantado. Lo usa la vista (follow.ts), por donde escriben todas las islas.
import { GONE_KINDS, ownEntry, putEntry, type GoneKind, type Progress } from './store'

type Entry = number | { at: number; by?: { s?: string } }

const timeOf = (entry: Entry | undefined) => (typeof entry === 'object' ? entry.at : entry) ?? -1
/** Todo lo que se guarda de una clave, para saber si un cambio la tocó. */
const whole = (p: Progress, kind: GoneKind, key: string) =>
  JSON.stringify([
    ownEntry(marked(p, kind), key),
    ownEntry(p.gone?.[kind], key),
    kind === 'souls' && ownEntry(p.soulCounts, key),
  ])
const marked = (p: Progress, kind: GoneKind) => p[kind] as Record<string, Entry>

/**
 * `next` con lo que se escribió en este cambio (con hora `now` o posterior) siempre después de lo
 * que `current` tenía en esa clave. Solo cambia la hora de lo que lo necesita: subir la de todo el
 * cambio pasaría una hora equivocada a claves que no la tenían. Lo de una copia restaurada conserva
 * la suya. Un paso y las misiones que dejó terminadas van juntos, porque `markFinishedSteps` las
 * reconoce por compartir la hora. Con `floor`, todo lo de este cambio va también después de ella.
 */
export function afterCurrent(current: Progress, next: Progress, now: number, floor = -1): Progress {
  const up = new Map<string, number>()
  const group = (kind: GoneKind, key: string, entry: Entry) => {
    const step = kind === 'steps' ? key : typeof entry === 'object' ? entry.by?.s : undefined
    return step === undefined ? `${kind} ${key}` : `${step} ${timeOf(entry)}`
  }
  /** La hora que tenía la clave si este cambio la tocó y escribió `at` sin pasarla; si no, nada. */
  const passed = (kind: GoneKind, key: string, at: number) => {
    if (at < now) return undefined
    const was = ownEntry(marked(current, kind), key)
    const last = Math.max(floor, timeOf(was), ownEntry(current.gone?.[kind], key) ?? -1)
    return last >= at && whole(current, kind, key) !== whole(next, kind, key) ? last : undefined
  }

  for (const kind of GONE_KINDS) {
    for (const [key, entry] of Object.entries(marked(next, kind))) {
      const last = passed(kind, key, timeOf(entry))
      if (last === undefined) continue
      const id = group(kind, key, entry)
      up.set(id, Math.max(up.get(id) ?? 0, last + 1))
    }
  }
  let changed = up.size > 0
  const out = { ...next }
  const gone = next.gone && { ...next.gone }
  for (const kind of GONE_KINDS) {
    const live = { ...marked(next, kind) }
    for (const [key, entry] of Object.entries(live)) {
      const at = up.get(group(kind, key, entry))
      if (at) putEntry(live, key, typeof entry === 'number' ? at : { ...entry, at })
    }
    out[kind] = live as never
    if (!gone) continue
    gone[kind] = { ...gone[kind] }
    for (const [key, at] of Object.entries(gone[kind])) {
      const last = passed(kind, key, at)
      if (last === undefined) continue
      putEntry(gone[kind], key, last + 1)
      changed = true
    }
  }
  return changed ? { ...out, ...(gone && { gone }) } : next
}
