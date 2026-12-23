// El progreso de un perfil en el servidor (PROG-4): validar lo que llega, guardarlo con la misma
// regla de mezcla que el navegador (`mergeProgress`) y leer lo cambiado desde una hora. Solo lo
// importan manejadores de ruta y rutas dinámicas (AGENTS.md, Members and progress).
import { randomUUID } from 'node:crypto'

import { and, asc, count, eq, gt, inArray, sql } from '@payloadcms/db-postgres/drizzle'

import { clampFutureTimes, mergeProgress } from '@/lib/checklists/progress/merge'
import { isQuestId } from '@/lib/checklists/progress/legacy'
import {
  emptyGone,
  emptyProgress,
  ownEntry,
  ownedParts,
  PREREQUISITE_PART,
  isSoulCount,
  type Progress,
  type QuestEntry,
} from '@/lib/checklists/progress/store'
import { isPlannerKey, plannerValue, plannerWins } from '@/lib/planner/entries'

import { MemberGoneError } from './gone'
import {
  memberProfile,
  memberProgress,
  memberProgressImport,
  memberProgressImportRow,
  memberRateLimit,
  MEMBER_PROGRESS_KINDS,
} from './schema'
import type { Drizzle } from './viewer'

export type ProgressKind = (typeof MEMBER_PROGRESS_KINDS)[number]

/** Cuántas entradas y cuántos bytes admite una petición `POST /api/progress`. */
export const MAX_ENTRIES = 500
export const MAX_BODY_BYTES = 64 * 1024
/**
 * Cuántas filas puede tener un perfil, marcas de borrado incluidas (una fila por tipo y clave).
 * Sin tope, una cuenta verificada metía unas 60 000 filas por minuto (500 por petición, 120
 * peticiones por minuto) y las claves `prereq` y `owned` casi no se validan. Lo que cabe de
 * verdad: las misiones de DofusDB (menos de 4 000), los pasos de las checklists (decenas por
 * checklist, centenares con todas), lo conseguido (unos pocos objetos por paso) y las almas
 * (menos de 1 500); aun contando todo marcado a la vez, no llega a 20 000.
 */
export const MAX_ROWS_PER_PROFILE = 20_000

/** El límite de peticiones por miembro: una ventana fija, GET y POST juntos. */
export const RATE_LIMIT_MAX = 120
export const RATE_LIMIT_WINDOW_MS = 60_000

const MAX_KEY_LENGTH = 200

/** Una entrada lista para guardar. `value` es `true` en los tipos sin datos y `{}` en un borrado. */
export type ProgressEntry = {
  kind: ProgressKind
  key: string
  value: unknown
  at: number
  removed: boolean
}

export type ParsedEntries =
  | { ok: true; entries: ProgressEntry[] }
  | { ok: false; error: 'too_many_entries' }
  | { ok: false; error: 'invalid_entries'; indexes: number[] }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** Las claves, por tipo, con las reglas con que el cliente las escribe (./checklists/progress). */
function keyIsValid(kind: ProgressKind, key: string): boolean {
  // Sus claves tienen su propio tope: llevan los ID de varias misiones.
  if (kind === 'planner') return isPlannerKey(key)
  if (key.length === 0 || key.length > MAX_KEY_LENGTH) return false
  switch (kind) {
    case 'quest':
      return isQuestId(key)
    case 'step':
      return UUID.test(key)
    case 'soul':
      return /^\d+$/.test(key)
    case 'prereq': {
      // «<ID de la checklist>:<clave>»
      const colon = key.indexOf(':')
      return colon > 0 && colon < key.length - 1
    }
    case 'owned': {
      // El objeto («<ID de DofusDB>», con «@apartado» si lo lleva, o «x:<texto>») y, tras el
      // último «#», el paso: un stepId o `pre` (el de los prerrequisitos).
      const [object, step] = ownedParts(key)
      if (!/^(?:\d+(?:@.*)?|x:.+)$/s.test(object)) return false
      return step === undefined || step === PREREQUISITE_PART || UUID.test(step)
    }
  }
}

/**
 * El valor de una entrada marcada, con solo los campos que lee el cliente; `undefined` si no vale.
 * El contador de un alma (`{ n }`) solo se guarda con Premium: sin él se guarda marcada, sin
 * error, para que un dispositivo con el Premium vencido no rompa la sincronización.
 */
function liveValue(kind: ProgressKind, key: string, value: unknown, premium: boolean): unknown {
  if (kind === 'planner') return plannerValue(key, value)
  if (kind === 'quest') {
    if (!isObject(value)) return undefined
    const { o, by } = value as Partial<QuestEntry>
    if (o !== 'done' && !(typeof o === 'number' && Number.isInteger(o) && o >= 0)) return undefined
    if (by === undefined) return { o }
    if (!isObject(by)) return undefined
    const { c, s } = by
    if (typeof c !== 'number' && typeof c !== 'string') return undefined
    if (s !== undefined && typeof s !== 'string') return undefined
    return { o, by: s === undefined ? { c } : { c, s } }
  }
  if (kind === 'step') {
    if (!isObject(value) || typeof value.done !== 'boolean') return undefined
    return value.auto === true ? { done: value.done, auto: true } : { done: value.done }
  }
  if (kind === 'soul' && isObject(value)) {
    const keys = Object.keys(value)
    if (keys.length !== 1 || keys[0] !== 'n' || !isSoulCount(value.n)) return undefined
    return premium ? { n: value.n } : true
  }
  // prereq y owned no llevan datos, y el alma solo su contador: están o no están.
  return value === undefined || value === true ? true : undefined
}

const KINDS: readonly string[] = MEMBER_PROGRESS_KINDS

/** Si un texto es un tipo de entrada. */
export const isProgressKind = (value: string): value is ProgressKind => KINDS.includes(value)

/** La hora, con la misma corrección que `mergeProgress` espera: nunca más de cinco minutos adelante. */
function clampAt(at: number, now: number): number {
  const probe = { ...emptyProgress(), souls: { t: at } }
  return clampFutureTimes(probe, now).souls.t!
}

function parseEntry(raw: unknown, now: number, premium: boolean): ProgressEntry | undefined {
  if (!isObject(raw)) return undefined
  const { kind, key, at, value, removed } = raw
  if (typeof kind !== 'string' || !isProgressKind(kind)) return undefined
  if (typeof key !== 'string' || !keyIsValid(kind as ProgressKind, key)) return undefined
  if (typeof at !== 'number' || !Number.isSafeInteger(at) || at < 0) return undefined
  if (removed !== undefined && typeof removed !== 'boolean') return undefined
  if (removed === true) {
    if (value !== undefined) return undefined
    return { kind: kind as ProgressKind, key, value: {}, at: clampAt(at, now), removed: true }
  }
  const stored = liveValue(kind as ProgressKind, key, value, premium)
  if (stored === undefined) return undefined
  return { kind: kind as ProgressKind, key, value: stored, at: clampAt(at, now), removed: false }
}

/**
 * Las entradas de una petición: todas válidas o ninguna (se dicen las posiciones que fallan).
 * `premium`: si quien escribe tiene Premium ahora; sin él los contadores de almas se descartan.
 */
export function parseEntries(input: unknown, now: number, premium = false): ParsedEntries {
  if (!Array.isArray(input)) return { ok: false, error: 'invalid_entries', indexes: [] }
  if (input.length > MAX_ENTRIES) return { ok: false, error: 'too_many_entries' }
  const entries: ProgressEntry[] = []
  const indexes: number[] = []
  input.forEach((raw, index) => {
    const entry = parseEntry(raw, now, premium)
    if (entry) entries.push(entry)
    else indexes.push(index)
  })
  return indexes.length > 0
    ? { ok: false, error: 'invalid_entries', indexes }
    : { ok: true, entries }
}

type Slot = Pick<ProgressEntry, 'kind' | 'key' | 'value' | 'at' | 'removed'>
/** Lo que se marca en una checklist, que se mezcla con `mergeProgress`; lo del planificador, no. */
type ChecklistSlot = Slot & { kind: Exclude<ProgressKind, 'planner'> }
const ofChecklist = (slot: Slot): slot is ChecklistSlot => slot.kind !== 'planner'

/**
 * Una entrada como el progreso del cliente de una sola clave, para pasarla por `mergeProgress`.
 * Los campos van siempre en el mismo orden (el de `QuestEntry` y el de los pasos): el desempate
 * de `mergeProgress` compara `JSON.stringify`, y jsonb no guarda el orden de las claves.
 */
function asProgress({ kind, key, value, at, removed }: ChecklistSlot): Progress {
  const p = emptyProgress()
  const put = <T>(map: Record<string, T>, entry: T) =>
    Object.defineProperty(map, key, {
      value: entry,
      enumerable: true,
    })
  if (removed) {
    const gone = emptyGone()
    const map = {
      quest: gone.quests,
      step: gone.steps,
      prereq: gone.prereqs,
      owned: gone.owned,
      soul: gone.souls,
    }[kind]
    put(map, at)
    p.gone = gone
  } else if (kind === 'quest') {
    const { o, by } = value as QuestEntry
    put(p.quests, { o, ...(by && { by: { c: by.c, ...(by.s !== undefined && { s: by.s }) } }), at })
  } else if (kind === 'step') {
    const { done, auto } = value as { done: boolean; auto?: true }
    put(p.steps, { done, at, ...(auto === true && { auto: true as const }) })
  } else {
    put({ prereq: p.prereqs, owned: p.owned, soul: p.souls }[kind], at)
    const n = kind === 'soul' && isObject(value) ? value.n : undefined
    if (isSoulCount(n))
      p.soulCounts = Object.defineProperty({}, key, { value: n, enumerable: true })
  }
  return p
}

/** La forma de lo que hay en la clave tras mezclar, para saber de qué lado salió. */
const slotOf = (p: Progress, { kind, key }: ChecklistSlot): string => {
  const maps = {
    quest: [p.quests, p.gone?.quests],
    step: [p.steps, p.gone?.steps],
    prereq: [p.prereqs, p.gone?.prereqs],
    owned: [p.owned, p.gone?.owned],
    soul: [p.souls, p.gone?.souls],
  }[kind]
  return JSON.stringify([
    ownEntry(maps[0] as Record<string, unknown> | undefined, key) ?? null,
    ownEntry(maps[1] as Record<string, unknown> | undefined, key) ?? null,
    // El contador de un alma viaja con ella: dos entradas de la misma hora se distinguen por él.
    ...(kind === 'soul' ? [ownEntry(p.soulCounts, key) ?? null] : []),
  ])
}

/**
 * Si `incoming` gana a `stored` en la misma clave: la regla es la de `mergeProgress` (o la de
 * `plannerWins` en lo del planificador), la misma del navegador.
 */
function incomingWins(stored: Slot, incoming: Slot): boolean {
  if (!ofChecklist(stored) || !ofChecklist(incoming)) return plannerWins(stored, incoming)
  const merged = slotOf(mergeProgress(asProgress(stored), asProgress(incoming)), incoming)
  return (
    merged === slotOf(asProgress(incoming), incoming) &&
    merged !== slotOf(asProgress(stored), incoming)
  )
}

/**
 * Guarda las entradas en una transacción, una a una y en orden. Por clave gana lo que gana en
 * `mergeProgress` (la hora más reciente; en un empate lo marcado sobre el borrado y, entre dos
 * marcadas, el texto mayor): se inserta sin pisar nada y, si la clave ya estaba, se lee la fila
 * bloqueada y se actualiza solo si la entrada nueva gana. Una escritura vieja o idéntica no toca
 * la fila. Devuelve cuántas cambiaron la fila y cuántas no.
 *
 * El tope de filas del perfil (`MAX_ROWS_PER_PROFILE`): una sola cuenta de filas por escritura,
 * con el perfil bloqueado para que dos peticiones a la vez no la pasen. Si las claves nuevas del
 * envío harían pasar el tope no entra ninguna (`full: true`); lo que ya existe se actualiza o
 * se borra igual, para que un perfil lleno no quede congelado.
 *
 * Con `importId` (UX-02, progress-imports.ts) cada fila que cambia apunta en el lote cómo estaba
 * antes, la primera vez que el lote la toca, y la hora con la que la deja la última vez. Si el
 * lote ya está deshecho (o no existe) no escribe nada y devuelve `closed: true`.
 *
 * Si la cuenta se borró mientras tanto, y el personaje con ella, lanza `MemberGoneError`.
 */
export async function writeEntries(
  db: Drizzle,
  profileId: string,
  entries: ProgressEntry[],
  options: { importId?: string } = {},
): Promise<{ stored: number; skipped: number; full: boolean; closed?: true }> {
  const { importId } = options
  let stored = 0
  let full = false
  let closed = false
  let written = entries
  await db.transaction(async (tx) => {
    // Las escrituras de un perfil van de una en una: la cuenta de abajo vale hasta el final.
    const [profile] = await tx
      .select({ id: memberProfile.id })
      .from(memberProfile)
      .where(eq(memberProfile.id, profileId))
      .for('no key update')
    if (!profile) throw new MemberGoneError()
    // Con el perfil bloqueado, deshacer (que lo bloquea primero también) ya terminó o espera:
    // un lote deshecho aquí (o de otro personaje) no recibe filas (`closed`). `key share` hace
    // esperar a quien borre el lote (caducado o pasado del tope) hasta el final: sus filas nunca
    // apuntan a un lote ya borrado.
    if (importId) {
      const [batch] = await tx
        .select({ undoneAt: memberProgressImport.undoneAt })
        .from(memberProgressImport)
        .where(
          and(eq(memberProgressImport.id, importId), eq(memberProgressImport.profileId, profileId)),
        )
        .for('key share')
      if (!batch || batch.undoneAt !== null) {
        closed = true
        return
      }
    }
    const [rows] = await tx
      .select({ total: count() })
      .from(memberProgress)
      .where(eq(memberProgress.profileId, profileId))
    if ((rows?.total ?? 0) + entries.length > MAX_ROWS_PER_PROFILE) {
      const known = await tx
        .select({ kind: memberProgress.kind, key: memberProgress.key })
        .from(memberProgress)
        .where(
          and(
            eq(memberProgress.profileId, profileId),
            inArray(
              memberProgress.key,
              entries.map((entry) => entry.key),
            ),
          ),
        )
      const slot = (entry: { kind: string; key: string }) => `${entry.kind}\0${entry.key}`
      const have = new Set(known.map(slot))
      const fresh = new Set(entries.filter((entry) => !have.has(slot(entry))).map(slot))
      if ((rows?.total ?? 0) + fresh.size > MAX_ROWS_PER_PROFILE) {
        full = true
        written = entries.filter((entry) => have.has(slot(entry)))
      }
    }
    for (const entry of written) {
      const inserted = await tx
        .insert(memberProgress)
        .values({ profileId, ...entry })
        .onConflictDoNothing()
        .returning({ key: memberProgress.key })
      if (inserted.length > 0) {
        stored += 1
        if (importId) await noteImportRow(tx, importId, entry, null)
        continue
      }
      const where = and(
        eq(memberProgress.profileId, profileId),
        eq(memberProgress.kind, entry.kind),
        eq(memberProgress.key, entry.key),
      )
      const [current] = await tx.select().from(memberProgress).where(where).for('update')
      if (current && !incomingWins(current, entry)) continue
      await tx
        .update(memberProgress)
        .set({ value: entry.value, at: entry.at, removed: entry.removed })
        .where(where)
      stored += 1
      if (importId) await noteImportRow(tx, importId, entry, current ?? null)
    }
  })
  if (closed) return { stored: 0, skipped: entries.length, full: false, closed: true }
  return { stored, skipped: entries.length - stored, full }
}

type Tx = Parameters<Parameters<Drizzle['transaction']>[0]>[0]

/**
 * Apunta en el lote una fila que acaba de cambiar: su estado anterior (`before`; `null` si no
 * existía) solo la primera vez, y siempre la hora con que queda, para que deshacer sepa si
 * alguien la cambió después.
 */
async function noteImportRow(
  tx: Tx,
  importId: string,
  entry: ProgressEntry,
  before: { value: unknown; at: number; removed: boolean } | null,
): Promise<void> {
  await tx
    .insert(memberProgressImportRow)
    .values({
      importId,
      kind: entry.kind,
      key: entry.key,
      prevValue: before?.value ?? null,
      prevAt: before?.at ?? null,
      prevRemoved: before?.removed ?? null,
      newAt: entry.at,
    })
    .onConflictDoUpdate({
      target: [
        memberProgressImportRow.importId,
        memberProgressImportRow.kind,
        memberProgressImportRow.key,
      ],
      set: { newAt: entry.at },
    })
}

export type StoredEntry = {
  kind: ProgressKind
  key: string
  value: unknown
  at: number
  removed: boolean
}

/** Lo del perfil con `at` mayor que `since` (todo sin `since`) y de ese tipo (de todos sin `kind`), borrados incluidos. */
export async function readEntries(
  db: Drizzle,
  profileId: string,
  since?: number,
  kind?: ProgressKind,
): Promise<StoredEntry[]> {
  return db
    .select({
      kind: memberProgress.kind,
      key: memberProgress.key,
      value: memberProgress.value,
      at: memberProgress.at,
      removed: memberProgress.removed,
    })
    .from(memberProgress)
    .where(
      and(
        eq(memberProgress.profileId, profileId),
        since === undefined ? undefined : gt(memberProgress.at, since),
        kind === undefined ? undefined : eq(memberProgress.kind, kind),
      ),
    )
    .orderBy(asc(memberProgress.at), asc(memberProgress.kind), asc(memberProgress.key))
}

/**
 * Cuenta una petición del miembro en su ventana fija (`member_rate_limit`, la tabla de Better
 * Auth, con la clave `progress:<miembro>` que Better Auth nunca usa). `true` si aún cabe.
 * Una sola sentencia: sin carreras entre peticiones a la vez.
 */
export async function takeRateLimit(db: Drizzle, memberId: string, now: number): Promise<boolean> {
  const expired = sql`${memberRateLimit.lastRequest} <= ${now - RATE_LIMIT_WINDOW_MS}`
  const [row] = await db
    .insert(memberRateLimit)
    .values({ id: randomUUID(), key: `progress:${memberId}`, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: memberRateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${memberRateLimit.count} + 1 end`,
        lastRequest: sql`case when ${expired} then ${now}::bigint else ${memberRateLimit.lastRequest} end`,
      },
    })
    .returning({ count: memberRateLimit.count })
  return (row?.count ?? 1) <= RATE_LIMIT_MAX
}
