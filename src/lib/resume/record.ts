// «Seguir donde ibas» (PREM-8; DESIGN.md, Resume card): lo último que tocó cada personaje en
// este navegador. Lo escribe la isla de src/components/game/resume-island.ts (solo con sesión
// Premium) y lo lee la tarjeta del menú de la cuenta. Va por personaje porque el progreso
// también: al cambiar de personaje, la tarjeta es la suya. Solo depende de browser-storage, para
// que el menú lo lea sin bajar nada más.
import { RESUME_KEY } from '@/lib/browser-storage/keys'
import {
  jsonText,
  readKey,
  writeKey,
  type StorageLike,
  type StoredKey,
} from '@/lib/browser-storage/storage'

export { RESUME_KEY }

export type ResumeEntry = {
  kind: 'checklist' | 'guide'
  /** La ruta de la página, sin el ancla: `/checklist-nebuloso`. */
  path: string
  title: string
  /** El paso, en base 1: la página lo abre con `#paso-N`. */
  n: number
  total: number
  /** El nombre del paso (checklist) o el principio de su texto (guía). */
  step: string
  /** Cuándo, en milisegundos. */
  at: number
}

type Stored = { v: 1; by: Record<string, ResumeEntry> }

type ReadStorage = Pick<StorageLike, 'getItem'>
type WriteStorage = Pick<StorageLike, 'getItem' | 'setItem'>

/** El personaje sin id (la cuenta aún no tiene personajes en este navegador). */
const NO_CHARACTER = '-'

const isEntry = (value: unknown): value is ResumeEntry => {
  if (!value || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  return (
    (entry.kind === 'checklist' || entry.kind === 'guide') &&
    typeof entry.path === 'string' &&
    entry.path.startsWith('/') &&
    typeof entry.title === 'string' &&
    typeof entry.step === 'string' &&
    Number.isInteger(entry.n) &&
    Number.isInteger(entry.total) &&
    (entry.n as number) >= 1 &&
    (entry.n as number) <= (entry.total as number) &&
    typeof entry.at === 'number'
  )
}

const resumeKey: StoredKey<Stored> = {
  name: RESUME_KEY,
  parse: jsonText((raw) => {
    const { v, by } = (raw ?? {}) as Partial<Stored>
    return { v: 1, by: v === 1 && by && typeof by === 'object' ? by : {} }
  }),
  text: JSON.stringify,
}

/** Lo último del personaje, o null. */
export function readResume(storage: ReadStorage, character: string | null): ResumeEntry | null {
  const entry = readKey(storage, resumeKey).by[character ?? NO_CHARACTER]
  return isEntry(entry) ? entry : null
}

/** Apunta lo último del personaje; si el navegador no deja, no pasa nada. */
export function writeResume(
  storage: WriteStorage,
  character: string | null,
  entry: ResumeEntry,
): void {
  const stored = readKey(storage, resumeKey)
  stored.by[character ?? NO_CHARACTER] = entry
  // Sin espacio o bloqueado: la tarjeta seguirá con lo anterior.
  writeKey(storage, resumeKey, stored)
}

const relative = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['minute', 60_000],
  ['hour', 3_600_000],
  ['day', 86_400_000],
  ['week', 7 * 86_400_000],
  ['month', 30 * 86_400_000],
  ['year', 365 * 86_400_000],
]

/** «Hace un momento», «Hace 2 horas», «Ayer», «Hace 3 semanas». */
export function sinceText(at: number, now: number): string {
  const ago = Math.max(0, now - at)
  if (ago < 60_000) return 'Hace un momento'
  let unit = STEPS[0]!
  for (const step of STEPS) if (ago >= step[1]) unit = step
  const text = relative.format(-Math.floor(ago / unit[1]), unit[0])
  return text.charAt(0).toUpperCase() + text.slice(1)
}
