// Las notas personales de los pasos de una guía (PREM-12): una por (miembro, guía, paso). Son de
// la cuenta: se ven y se cambian igual con cualquier personaje.
// Las reglas son puras y la base entra por parámetro, como en progress.ts.
//
// Antes eran del personaje (`member_step_note`). Mientras esa tabla exista, la versión anterior de
// la web puede seguir escribiendo en ella: los minutos de un despliegue, o tras una vuelta atrás. Y
// una página abierta antes del cambio sigue guardando la nota de un solo personaje (`profile`).
// Ningún texto se pierde por eso: todo texto de `member_step_note` está también en la nota de la
// cuenta. Cada lectura junta el que falte (`adoptCharacterNotes`), y guardar copia la nota a todos
// los personajes, para que la versión anterior también la vea.
import { and, asc, count, desc, eq, isNull, or, sql } from '@payloadcms/db-postgres/drizzle'

import { member, memberNote, memberProfile, memberStepNote } from './schema'
import type { Drizzle } from './viewer'

/** Lo más que cabe en una nota, en caracteres Unicode (puntos de código, no unidades UTF-16). */
export const NOTE_MAX = 500

/** La clave reservada de la nota de toda la guía; los pasos usan el id de su bloque. */
export const GUIDE_NOTE_KEY = 'guia'

/**
 * Cuántas notas guarda una cuenta. Con 500 caracteres cada una son 2,5 M como mucho: lo que
 * una guía con muchos pasos pide de sobra, y un tope por si alguien escribe a mano.
 */
export const MAX_NOTES_PER_ACCOUNT = 5000

/**
 * El id de un bloque de Payload (`baseIDField`: un ObjectId en hexadecimal, 24 caracteres en
 * minúscula) o la clave `guia`. La posición del paso nunca es una clave (`paso-3` no vale).
 */
const BLOCK_ID = /^[0-9a-f]{24}$/

export function isStepKey(value: unknown): value is string {
  return typeof value === 'string' && (value === GUIDE_NOTE_KEY || BLOCK_ID.test(value))
}

/**
 * El texto limpio de una nota (sin espacios a los lados) o `null` si no vale. La cadena vacía
 * es válida y significa «borrar la nota». Rechaza los caracteres de control salvo el salto de
 * línea, los separadores de línea y de párrafo y los controles bidireccionales (como
 * `parseProfileName`), y lo que pase de `NOTE_MAX` caracteres Unicode.
 */
export function parseNoteText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if ([...text].length > NOTE_MAX) return null
  if (/[^\P{Cc}\n]|[\p{Zl}\p{Zp}]/u.test(text)) return null
  if (/[‪-‮⁦-⁩]/u.test(text)) return null
  return text
}

/** Lo que separa los textos de una nota juntada. */
const BETWEEN = '\n\n'

/** Si `part` es la nota entera o uno de los textos que se juntaron en ella. */
const holds = (note: string, part: string) =>
  `${BETWEEN}${note}${BETWEEN}`.includes(`${BETWEEN}${part}${BETWEEN}`)

/** Junta textos en una nota, en el orden dado, sin repetir uno que ya esté. */
function joinTexts(texts: string[]): string {
  return texts.reduce((note, text) => {
    if (!text || holds(note, text)) return note
    return !note || holds(text, note) ? text : `${note}${BETWEEN}${text}`
  }, '')
}

/** La nota sin uno de sus textos. */
function withoutText(note: string, part: string): string {
  const framed = `${BETWEEN}${note}${BETWEEN}`
  const start = framed.indexOf(`${BETWEEN}${part}${BETWEEN}`)
  if (start < 0) return note
  const rest = framed.slice(0, start) + framed.slice(start + BETWEEN.length + part.length)
  return rest === BETWEEN ? '' : rest.slice(BETWEEN.length, -BETWEEN.length)
}

type Tx = Parameters<Parameters<Drizzle['transaction']>[0]>[0]

/** Las notas de una cuenta se escriben de una en una: bloquea al miembro hasta el final. */
const lockMember = (tx: Tx, memberId: string) =>
  tx.select({ id: member.id }).from(member).where(eq(member.id, memberId)).for('no key update')

/** Los textos de los personajes que la nota de la cuenta no tiene, el más reciente primero. */
function missingTexts(db: Drizzle | Tx, memberId: string, guideId?: number) {
  const framed = (text: unknown) => sql`${BETWEEN}::text || ${text} || ${BETWEEN}::text`
  return db
    .select({
      guideId: memberStepNote.guideId,
      step: memberStepNote.step,
      text: memberStepNote.text,
      updatedAt: memberStepNote.updatedAt,
      note: memberNote.text,
      noteAt: memberNote.updatedAt,
    })
    .from(memberStepNote)
    .innerJoin(memberProfile, eq(memberProfile.id, memberStepNote.profileId))
    .leftJoin(
      memberNote,
      and(
        eq(memberNote.memberId, memberProfile.memberId),
        eq(memberNote.guideId, memberStepNote.guideId),
        eq(memberNote.step, memberStepNote.step),
      ),
    )
    .where(
      and(
        eq(memberProfile.memberId, memberId),
        guideId === undefined ? undefined : eq(memberStepNote.guideId, guideId),
        or(
          isNull(memberNote.text),
          sql`strpos(${framed(memberNote.text)}, ${framed(memberStepNote.text)}) = 0`,
        ),
      ),
    )
    .orderBy(desc(memberStepNote.updatedAt), asc(memberStepNote.text))
}

/** Pone la nota de la cuenta, nunca más vieja que la que reemplaza. */
const saveNote = (tx: Tx, note: typeof memberNote.$inferInsert & { updatedAt: Date }) =>
  tx
    .insert(memberNote)
    .values(note)
    .onConflictDoUpdate({
      target: [memberNote.memberId, memberNote.guideId, memberNote.step],
      set: { text: note.text, updatedAt: note.updatedAt },
    })

/**
 * Añade a la nota de la cuenta los textos de `member_step_note` que le falten: el más reciente
 * primero, luego lo que ya tenía y sin repetir los iguales. Puede pasar de `NOTE_MAX`. No toca lo
 * viejo, y repetirla no cambia nada. Con `guideId`, solo esa guía.
 */
export async function adoptCharacterNotes(
  db: Drizzle,
  memberId: string,
  guideId?: number,
): Promise<void> {
  // Casi siempre no falta nada: entonces una lectura no bloquea al miembro.
  if ((await missingTexts(db, memberId, guideId).limit(1)).length === 0) return
  await db.transaction(async (tx) => {
    await lockMember(tx, memberId)
    const missing = await missingTexts(tx, memberId, guideId)
    const byStep = new Map<string, typeof missing>()
    for (const row of missing) {
      const key = `${row.guideId}:${row.step}`
      byStep.set(key, [...(byStep.get(key) ?? []), row])
    }
    for (const rows of byStep.values()) {
      const { guideId: guide, step, note, noteAt } = rows[0]!
      const times = [...rows.map((row) => row.updatedAt), ...(noteAt ? [noteAt] : [])]
      await saveNote(tx, {
        memberId,
        guideId: guide,
        step,
        text: joinTexts([...rows.map((row) => row.text), note ?? '']),
        updatedAt: new Date(Math.max(...times.map(Number))),
      })
    }
  })
}

/** Las notas de una cuenta en una guía, por clave de paso. */
export async function readNotes(
  db: Drizzle,
  memberId: string,
  guideId: number,
): Promise<Record<string, string>> {
  await adoptCharacterNotes(db, memberId, guideId)
  const rows = await db
    .select({ step: memberNote.step, text: memberNote.text })
    .from(memberNote)
    .where(and(eq(memberNote.memberId, memberId), eq(memberNote.guideId, guideId)))
  return Object.fromEntries(rows.map((row) => [row.step, row.text]))
}

/**
 * Guarda la nota de un paso o, con el texto vacío, la borra. Devuelve lo que queda en la cuenta:
 * es más que `text` si había un texto que quien escribe no pudo ver.
 * - Sin `profile`, `text` reemplaza la nota y se copia a todos los personajes. Se queda lo que la
 *   versión anterior haya escrito y ninguna lectura haya mostrado todavía.
 * - Con `profile` escribe una página abierta antes del cambio, que solo enseña la nota de ese
 *   personaje: solo se reemplaza su texto, y lo demás de la cuenta sigue.
 *
 * Una nota nueva que haría pasar el tope de la cuenta no se guarda y devuelve `{ full: true }`;
 * cambiar o borrar una que ya existe nunca se rechaza, para que una cuenta llena no quede
 * congelada. `limit` es solo para las pruebas.
 */
export async function writeNote(
  db: Drizzle,
  memberId: string,
  guideId: number,
  step: string,
  text: string,
  now: Date,
  { profile, limit = MAX_NOTES_PER_ACCOUNT }: { profile?: string; limit?: number } = {},
): Promise<{ full: true } | { full: false; text: string }> {
  return db.transaction(async (tx) => {
    await lockMember(tx, memberId)
    // El mismo bloqueo que toma la versión anterior al guardar: su texto queda entero antes de
    // leerlo abajo, o después de la copia. También espera a que termine de borrarse un personaje.
    const profiles = await tx
      .select({ id: memberProfile.id })
      .from(memberProfile)
      .where(eq(memberProfile.memberId, memberId))
      .orderBy(memberProfile.id)
      .for('no key update')
    const inStep = and(eq(memberStepNote.guideId, guideId), eq(memberStepNote.step, step))
    const old = await tx
      .select({ profileId: memberStepNote.profileId, text: memberStepNote.text })
      .from(memberStepNote)
      .innerJoin(memberProfile, eq(memberProfile.id, memberStepNote.profileId))
      .where(and(eq(memberProfile.memberId, memberId), inStep))
      .orderBy(desc(memberStepNote.updatedAt), asc(memberStepNote.text))
    const key = and(
      eq(memberNote.memberId, memberId),
      eq(memberNote.guideId, guideId),
      eq(memberNote.step, step),
    )
    const [existing] = await tx
      .select({ text: memberNote.text, updatedAt: memberNote.updatedAt })
      .from(memberNote)
      .where(key)
    const current = existing?.text ?? ''

    let kept: string
    let targets = profiles.map(({ id }) => id)
    if (profile === undefined) {
      const unseen = old.filter((row) => !holds(current, row.text)).map((row) => row.text)
      kept = joinTexts([text, ...unseen])
    } else {
      targets = targets.filter((id) => id === profile)
      const mine = old.find((row) => row.profileId === profile)?.text
      // Si otro personaje tiene el mismo texto, también es suyo y se queda.
      const shared = old.some((row) => row.profileId !== profile && row.text === mine)
      const rest = mine !== undefined && !shared ? withoutText(current, mine) : current
      const apart = old.filter(
        (row) => !holds(row.profileId === profile ? current : rest, row.text),
      )
      kept = joinTexts([text, ...apart.map((row) => row.text), rest])
    }

    if (!existing && kept) {
      const [rows] = await tx
        .select({ total: count() })
        .from(memberNote)
        .where(eq(memberNote.memberId, memberId))
      if ((rows?.total ?? 0) >= limit) return { full: true }
    }
    // El reloj de otra instancia puede ir adelantado.
    const updatedAt = existing && existing.updatedAt > now ? existing.updatedAt : now
    if (kept) await saveNote(tx, { memberId, guideId, step, text: kept, updatedAt })
    else await tx.delete(memberNote).where(key)

    // La versión anterior ve la nota de la cuenta; o, con `profile`, la de ese personaje.
    const copy = profile === undefined ? kept : text
    for (const profileId of targets) {
      if (copy) {
        await tx
          .insert(memberStepNote)
          .values({ profileId, guideId, step, text: copy, updatedAt })
          .onConflictDoUpdate({
            target: [memberStepNote.profileId, memberStepNote.guideId, memberStepNote.step],
            set: { text: copy, updatedAt },
          })
      } else {
        await tx.delete(memberStepNote).where(and(eq(memberStepNote.profileId, profileId), inStep))
      }
    }
    return { full: false, text: kept }
  })
}
