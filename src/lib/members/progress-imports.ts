// Las importaciones de progreso como lotes que se pueden deshacer (UX-02; AGENTS.md, Members and
// progress). Empezar una crea el lote; `writeEntries` (progress.ts) apunta en él cómo estaba
// cada fila que cambia; deshacerla devuelve esas filas, con la hora de ahora para que ganen en
// los navegadores, salvo las que alguien cambió después del lote. Se pueden deshacer durante 30
// días; después los borra `sweepExpiredImports`, tras responder a una sincronización de cualquier
// miembro. Sin nadie que sincronice esperan a la siguiente: no hay tarea programada.
import { and, desc, eq, gte, inArray, lt, ne, sql } from '@payloadcms/db-postgres/drizzle'

import { MemberGoneError } from './gone'
import {
  member,
  memberProfile,
  memberProgress,
  memberProgressImport,
  memberProgressImportRow,
} from './schema'
import type { Drizzle } from './viewer'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
/** Cuánto tiempo se puede deshacer una importación. */
export const IMPORT_TTL_MS = 30 * DAY_MS

/**
 * Cuántos lotes guarda cada cuenta: uno más borra el más antiguo (con sus filas). Los vacíos
 * (empezados y aún sin subir) llevan su propio tope igual, para no echar a los que cambiaron algo.
 */
export const MAX_IMPORTS_PER_MEMBER = 10

const cutoff = (now: number) => new Date(now - IMPORT_TTL_MS)

/** Cuándo empezó este proceso su última limpieza; `null` si aún no hizo ninguna. */
let sweptAt: number | null = null

/**
 * Borra los lotes vencidos de todas las cuentas, con sus filas; `member_progress` no se toca.
 * Como mucho una vez por hora en cada proceso, también si falla, para no repetir un borrado que
 * no sale (ni su aviso) en cada sincronización: las demás llamadas no van a la base. El corte es
 * el de `undoImport`, así que ninguno que aún se pueda deshacer se va. Los que otra transacción
 * tiene bloqueados se saltan, sin esperar por ellos, y se los lleva la siguiente limpieza.
 */
export async function sweepExpiredImports(db: Drizzle, now: number): Promise<void> {
  if (sweptAt !== null && Math.abs(now - sweptAt) < HOUR_MS) return
  // Antes de esperar a la base: dos sincronizaciones a la vez limpian una sola vez.
  sweptAt = now
  await db.delete(memberProgressImport).where(
    inArray(
      memberProgressImport.id,
      db
        .select({ id: memberProgressImport.id })
        .from(memberProgressImport)
        .where(lt(memberProgressImport.createdAt, cutoff(now)))
        .for('update', { skipLocked: true }),
    ),
  )
}

/**
 * Empieza una importación en ese personaje (ya comprobado que es del miembro y que guarda).
 * De paso borra los lotes del miembro que ya no se pueden deshacer y los que pasan del tope.
 * Si la cuenta se borró mientras tanto, y el personaje con ella, lanza `MemberGoneError`.
 */
export async function createImport(
  db: Drizzle,
  memberId: string,
  profileId: string,
  now: number,
): Promise<string> {
  // Una a la vez por cuenta: dos inicios simultáneos verían el mismo recuento y el tope quedaría
  // corto o largo. El cerrojo dura lo que la transacción.
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`progress-import:${memberId}`}))`)
    // Primero el miembro, luego el personaje y al final sus lotes: el orden en que los bloquea
    // borrar la cuenta. Al revés (los lotes vencidos antes), cada transacción esperaría a la otra
    // y Postgres cancelaría una, a veces el borrado. `key share` es lo que pide el insert de abajo.
    const [owner] = await tx
      .select({ id: member.id })
      .from(member)
      .where(eq(member.id, memberId))
      .for('key share')
    const [profile] = await tx
      .select({ id: memberProfile.id })
      .from(memberProfile)
      .where(eq(memberProfile.id, profileId))
      .for('key share')
    if (!owner || !profile) throw new MemberGoneError()
    await tx
      .delete(memberProgressImport)
      .where(
        and(
          eq(memberProgressImport.memberId, memberId),
          sql`${memberProgressImport.createdAt} < ${cutoff(now)}`,
        ),
      )
    const [row] = await tx
      .insert(memberProgressImport)
      .values({ memberId, profileId, createdAt: new Date(now) })
      .returning({ id: memberProgressImport.id })
    const id = row!.id
    // Tope por cuenta (cada lote guarda como mucho una fila por clave del perfil): el nuevo y los
    // más recientes se quedan; los demás se borran con sus filas y dejan de poder deshacerse. Los
    // vacíos van aparte: un navegador sin red puede subir horas después con su lote, y mientras
    // no echan a ninguno que cambió algo.
    const hasRows = sql`exists (select 1 from "member_progress_import_row" as "r" where "r"."import_id" = "member_progress_import"."id")`
    for (const kind of [hasRows, sql`not ${hasRows}`]) {
      const older = await tx
        .select({ id: memberProgressImport.id })
        .from(memberProgressImport)
        .where(
          and(eq(memberProgressImport.memberId, memberId), ne(memberProgressImport.id, id), kind),
        )
        .orderBy(desc(memberProgressImport.createdAt), desc(memberProgressImport.id))
        .offset(MAX_IMPORTS_PER_MEMBER - 1)
      if (older.length === 0) continue
      // De los que sobran, uno que se está subiendo o deshaciendo (writeEntries y undoImport lo
      // tienen bloqueado) se salta: borrarlo al terminar se llevaría su deshacer. El siguiente
      // inicio lo recoge. Se bloquea aparte para que los que se quedan no cuenten ni esperen.
      const free = await tx
        .select({ id: memberProgressImport.id })
        .from(memberProgressImport)
        .where(
          inArray(
            memberProgressImport.id,
            older.map((batch) => batch.id),
          ),
        )
        .for('update', { skipLocked: true })
      if (free.length > 0) {
        await tx.delete(memberProgressImport).where(
          inArray(
            memberProgressImport.id,
            free.map((batch) => batch.id),
          ),
        )
      }
    }
    return id
  })
}

/** Si se puede subir con ese lote: es del miembro y de ese personaje, no está deshecho ni caducado. */
export async function importIsOpen(
  db: Drizzle,
  memberId: string,
  importId: string,
  profileId: string,
  now: number,
): Promise<boolean> {
  const [row] = await db
    .select({ undoneAt: memberProgressImport.undoneAt })
    .from(memberProgressImport)
    .where(
      and(
        eq(memberProgressImport.id, importId),
        eq(memberProgressImport.memberId, memberId),
        eq(memberProgressImport.profileId, profileId),
        gte(memberProgressImport.createdAt, cutoff(now)),
      ),
    )
  return row !== undefined && row.undoneAt === null
}

export type ImportSummary = {
  id: string
  profile: { id: string; name: string }
  createdAt: string
  undoneAt: string | null
  /** Cuántas filas cambió (las que deshacer miraría). */
  changed: number
}

/** Las importaciones del miembro que aún se pueden deshacer (o ya deshechas), la más reciente antes. */
export async function listImports(
  db: Drizzle,
  memberId: string,
  now: number,
): Promise<ImportSummary[]> {
  const rows = await db
    .select({
      id: memberProgressImport.id,
      profileId: memberProfile.id,
      profileName: memberProfile.name,
      createdAt: memberProgressImport.createdAt,
      undoneAt: memberProgressImport.undoneAt,
      changed: sql<number>`(select count(*)::int from ${memberProgressImportRow} where ${memberProgressImportRow.importId} = ${memberProgressImport.id})`,
    })
    .from(memberProgressImport)
    .innerJoin(memberProfile, eq(memberProfile.id, memberProgressImport.profileId))
    .where(
      and(
        eq(memberProgressImport.memberId, memberId),
        gte(memberProgressImport.createdAt, cutoff(now)),
      ),
    )
    .orderBy(desc(memberProgressImport.createdAt))
  return rows
    .filter((row) => row.changed > 0)
    .map((row) => ({
      id: row.id,
      profile: { id: row.profileId, name: row.profileName },
      createdAt: row.createdAt.toISOString(),
      undoneAt: row.undoneAt?.toISOString() ?? null,
      changed: row.changed,
    }))
}

/** El personaje de un lote del miembro que aún se puede deshacer; `null` si no hay tal lote. */
export async function importProfile(
  db: Drizzle,
  memberId: string,
  importId: string,
  now: number,
): Promise<string | null> {
  const [row] = await db
    .select({ profileId: memberProgressImport.profileId })
    .from(memberProgressImport)
    .where(
      and(
        eq(memberProgressImport.id, importId),
        eq(memberProgressImport.memberId, memberId),
        gte(memberProgressImport.createdAt, cutoff(now)),
      ),
    )
  return row?.profileId ?? null
}

export type UndoResult =
  | { ok: true; restored: number; kept: number }
  | { ok: false; error: 'not_found' | 'already_undone' }

/**
 * Deshace un lote en una transacción. Cada fila que sigue con la hora que le dejó el lote vuelve
 * a como estaba (una que no existía queda borrada), con la hora `now` o una más que la del lote
 * si esa iba adelantada; las demás cambiaron después y se quedan. El lote queda deshecho: no se
 * vuelve a deshacer ni se sube con él.
 */
export async function undoImport(
  db: Drizzle,
  memberId: string,
  importId: string,
  now: number,
): Promise<UndoResult> {
  return db.transaction(async (tx) => {
    const ofMember = and(
      eq(memberProgressImport.id, importId),
      eq(memberProgressImport.memberId, memberId),
      gte(memberProgressImport.createdAt, cutoff(now)),
    )
    const [found] = await tx
      .select({ profileId: memberProgressImport.profileId })
      .from(memberProgressImport)
      .where(ofMember)
    if (!found) return { ok: false, error: 'not_found' }
    // Primero el perfil y luego el lote, el mismo orden que `writeEntries`: al revés, una subida
    // con el perfil bloqueado y este deshacer con el lote bloqueado se esperarían para siempre.
    await tx
      .select({ id: memberProfile.id })
      .from(memberProfile)
      .where(eq(memberProfile.id, found.profileId))
      .for('no key update')
    // `no key update` no choca con el bloqueo de clave que toma apuntar una fila en el lote.
    const [batch] = await tx
      .select()
      .from(memberProgressImport)
      .where(ofMember)
      .for('no key update')
    if (!batch) return { ok: false, error: 'not_found' }
    if (batch.undoneAt !== null) return { ok: false, error: 'already_undone' }

    const rows = await tx
      .select()
      .from(memberProgressImportRow)
      .where(eq(memberProgressImportRow.importId, importId))
    let restored = 0
    for (const row of rows) {
      const where = and(
        eq(memberProgress.profileId, batch.profileId),
        eq(memberProgress.kind, row.kind),
        eq(memberProgress.key, row.key),
      )
      const [current] = await tx.select().from(memberProgress).where(where).for('update')
      if (!current || current.at !== row.newAt) continue
      const existed = row.prevAt !== null
      // Más nueva que la marca importada, aunque esa llegara con el reloj algo adelantado: si
      // no, los navegadores que la tienen se quedarían con ella al mezclar.
      const at = Math.max(now, row.newAt + 1)
      await tx
        .update(memberProgress)
        .set(
          existed
            ? { value: row.prevValue ?? {}, removed: row.prevRemoved ?? false, at }
            : { value: {}, removed: true, at },
        )
        .where(where)
      restored += 1
    }
    await tx
      .update(memberProgressImport)
      .set({ undoneAt: new Date(now) })
      .where(eq(memberProgressImport.id, importId))
    return { ok: true, restored, kept: rows.length - restored }
  })
}
