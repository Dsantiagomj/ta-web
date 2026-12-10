// El progreso de un perfil en el servidor (PROG-4): validar lo que llega, guardarlo con la misma
// regla de mezcla que el navegador (`mergeProgress`) y leer lo cambiado desde una hora. Solo lo
// importan manejadores de ruta y rutas dinámicas (AGENTS.md, Members and progress).
import { randomUUID } from 'node:crypto'

import { and, asc, eq, gt, sql } from '@payloadcms/db-postgres/drizzle'

import { clampFutureTimes } from '@/lib/checklists/progress/merge'
import { isQuestId } from '@/lib/checklists/progress/legacy'
import {
  emptyProgress,
  ownedParts,
  PREREQUISITE_PART,
  type QuestEntry,
} from '@/lib/checklists/progress/store'

import { memberProgress, memberRateLimit, type MEMBER_PROGRESS_KINDS } from './schema'
import type { Drizzle } from './viewer'

export type ProgressKind = (typeof MEMBER_PROGRESS_KINDS)[number]

/** Cuántas entradas y cuántos bytes admite una petición `POST /api/progress`. */
export const MAX_ENTRIES = 500
export const MAX_BODY_BYTES = 64 * 1024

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

/** El valor de una entrada marcada, con solo los campos que lee el cliente; `undefined` si no vale. */
function liveValue(kind: ProgressKind, value: unknown): unknown {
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
  // prereq, owned y soul no llevan datos: están o no están.
  return value === undefined || value === true ? true : undefined
}

const KINDS: readonly string[] = ['quest', 'step', 'prereq', 'owned', 'soul']

/** La hora, con la misma corrección que `mergeProgress` espera: nunca más de cinco minutos adelante. */
function clampAt(at: number, now: number): number {
  const probe = { ...emptyProgress(), souls: { t: at } }
  return clampFutureTimes(probe, now).souls.t!
}

function parseEntry(raw: unknown, now: number): ProgressEntry | undefined {
  if (!isObject(raw)) return undefined
  const { kind, key, at, value, removed } = raw
  if (typeof kind !== 'string' || !KINDS.includes(kind)) return undefined
  if (typeof key !== 'string' || !keyIsValid(kind as ProgressKind, key)) return undefined
  if (typeof at !== 'number' || !Number.isSafeInteger(at) || at < 0) return undefined
  if (removed !== undefined && typeof removed !== 'boolean') return undefined
  if (removed === true) {
    if (value !== undefined) return undefined
    return { kind: kind as ProgressKind, key, value: {}, at: clampAt(at, now), removed: true }
  }
  const stored = liveValue(kind as ProgressKind, value)
  if (stored === undefined) return undefined
  return { kind: kind as ProgressKind, key, value: stored, at: clampAt(at, now), removed: false }
}

/** Las entradas de una petición: todas válidas o ninguna (se dicen las posiciones que fallan). */
export function parseEntries(input: unknown, now: number): ParsedEntries {
  if (!Array.isArray(input)) return { ok: false, error: 'invalid_entries', indexes: [] }
  if (input.length > MAX_ENTRIES) return { ok: false, error: 'too_many_entries' }
  const entries: ProgressEntry[] = []
  const indexes: number[] = []
  input.forEach((raw, index) => {
    const entry = parseEntry(raw, now)
    if (entry) entries.push(entry)
    else indexes.push(index)
  })
  return indexes.length > 0
    ? { ok: false, error: 'invalid_entries', indexes }
    : { ok: true, entries }
}

/**
 * Guarda las entradas en una transacción, una a una y en orden. Por clave gana lo más reciente,
 * con el desempate de `mergeProgress`: a igual hora gana lo marcado sobre el borrado y, entre
 * dos marcadas, la de texto mayor (`value::text`, el mismo orden para cualquier copia). Una
 * escritura vieja o idéntica no toca la fila. Devuelve cuántas cambiaron la fila y cuántas no.
 */
export async function writeEntries(
  db: Drizzle,
  profileId: string,
  entries: ProgressEntry[],
): Promise<{ stored: number; skipped: number }> {
  let stored = 0
  await db.transaction(async (tx) => {
    for (const entry of entries) {
      const changed = await tx
        .insert(memberProgress)
        .values({ profileId, ...entry })
        .onConflictDoUpdate({
          target: [memberProgress.profileId, memberProgress.kind, memberProgress.key],
          set: {
            value: sql`excluded.value`,
            at: sql`excluded.at`,
            removed: sql`excluded.removed`,
          },
          setWhere: sql`excluded.at > ${memberProgress.at} or (excluded.at = ${memberProgress.at} and (
            (${memberProgress.removed} and not excluded.removed)
            or (not ${memberProgress.removed} and not excluded.removed
              and excluded.value::text > ${memberProgress.value}::text)))`,
        })
        .returning({ key: memberProgress.key })
      stored += changed.length
    }
  })
  return { stored, skipped: entries.length - stored }
}

export type StoredEntry = {
  kind: ProgressKind
  key: string
  value: unknown
  at: number
  removed: boolean
}

/** Lo del perfil con `at` mayor que `since` (todo sin `since`), borrados incluidos. */
export async function readEntries(
  db: Drizzle,
  profileId: string,
  since?: number,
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
      since === undefined
        ? eq(memberProgress.profileId, profileId)
        : and(eq(memberProgress.profileId, profileId), gt(memberProgress.at, since)),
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
