// Las notas personales de los pasos de una guía (PREM-12): una por (miembro, guía, paso). Son de
// la cuenta: se ven y se cambian igual con cualquier personaje.
// Las reglas son puras y la base entra por parámetro, como en progress.ts.
import { and, count, eq } from '@payloadcms/db-postgres/drizzle'

import { member, memberNote } from './schema'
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

/** Las notas de una cuenta en una guía, por clave de paso. */
export async function readNotes(
  db: Drizzle,
  memberId: string,
  guideId: number,
): Promise<Record<string, string>> {
  const rows = await db
    .select({ step: memberNote.step, text: memberNote.text })
    .from(memberNote)
    .where(and(eq(memberNote.memberId, memberId), eq(memberNote.guideId, guideId)))
  return Object.fromEntries(rows.map((row) => [row.step, row.text]))
}

/**
 * Guarda la nota (alta o cambio) o, con el texto vacío, la borra. Una nota nueva que haría pasar el
 * tope de la cuenta no se guarda y devuelve `{ full: true }`; cambiar o borrar una que ya existe
 * nunca se rechaza, para que una cuenta llena no quede congelada. Las altas de una cuenta van de
 * una en una (el miembro se bloquea), así que dos a la vez no pasan el tope. `limit` es solo para
 * las pruebas.
 */
export async function writeNote(
  db: Drizzle,
  memberId: string,
  guideId: number,
  step: string,
  text: string,
  now: Date,
  limit: number = MAX_NOTES_PER_ACCOUNT,
): Promise<{ full: boolean }> {
  return db.transaction(async (tx) => {
    const key = and(
      eq(memberNote.memberId, memberId),
      eq(memberNote.guideId, guideId),
      eq(memberNote.step, step),
    )
    if (text === '') {
      await tx.delete(memberNote).where(key)
      return { full: false }
    }
    await tx
      .select({ id: member.id })
      .from(member)
      .where(eq(member.id, memberId))
      .for('no key update')
    const [existing] = await tx.select({ step: memberNote.step }).from(memberNote).where(key)
    if (!existing) {
      const [rows] = await tx
        .select({ total: count() })
        .from(memberNote)
        .where(eq(memberNote.memberId, memberId))
      if ((rows?.total ?? 0) >= limit) return { full: true }
    }
    await tx
      .insert(memberNote)
      .values({ memberId, guideId, step, text, updatedAt: now })
      .onConflictDoUpdate({
        target: [memberNote.memberId, memberNote.guideId, memberNote.step],
        set: { text, updatedAt: now },
      })
    return { full: false }
  })
}
