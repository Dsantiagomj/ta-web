// Las notas personales de los pasos de una guía (PREM-12): una por (personaje, guía, paso).
// Las reglas son puras y la base entra por parámetro, como en progress.ts.
import { and, count, eq } from '@payloadcms/db-postgres/drizzle'

import { memberProfile, memberStepNote } from './schema'
import type { Drizzle } from './viewer'

/** Lo más que cabe en una nota, en caracteres Unicode (puntos de código, no unidades UTF-16). */
export const NOTE_MAX = 500

/** La clave reservada de la nota de toda la guía; los pasos usan el id de su bloque. */
export const GUIDE_NOTE_KEY = 'guia'

/**
 * Cuántas notas guarda un personaje. Con 500 caracteres cada una son 2,5 M como mucho: lo que
 * una guía con muchos pasos pide de sobra, y un tope por si alguien escribe a mano.
 */
export const MAX_NOTES_PER_PROFILE = 5000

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

/** Las notas de un personaje en una guía, por clave de paso. */
export async function readNotes(
  db: Drizzle,
  profileId: string,
  guideId: number,
): Promise<Record<string, string>> {
  const rows = await db
    .select({ step: memberStepNote.step, text: memberStepNote.text })
    .from(memberStepNote)
    .where(and(eq(memberStepNote.profileId, profileId), eq(memberStepNote.guideId, guideId)))
  return Object.fromEntries(rows.map((row) => [row.step, row.text]))
}

/**
 * Guarda la nota (alta o cambio) o, con el texto vacío, la borra. Una nota nueva que haría
 * pasar el tope del personaje no se guarda y devuelve `{ full: true }`; cambiar o borrar una
 * que ya existe nunca se rechaza, para que un personaje lleno no quede congelado. Las
 * escrituras de un personaje van de una en una (el perfil se bloquea), así que dos a la vez
 * no pasan el tope. `limit` es solo para las pruebas.
 */
export async function writeNote(
  db: Drizzle,
  profileId: string,
  guideId: number,
  step: string,
  text: string,
  now: Date,
  limit: number = MAX_NOTES_PER_PROFILE,
): Promise<{ full: boolean }> {
  return db.transaction(async (tx) => {
    const key = and(
      eq(memberStepNote.profileId, profileId),
      eq(memberStepNote.guideId, guideId),
      eq(memberStepNote.step, step),
    )
    if (text === '') {
      await tx.delete(memberStepNote).where(key)
      return { full: false }
    }
    await tx
      .select({ id: memberProfile.id })
      .from(memberProfile)
      .where(eq(memberProfile.id, profileId))
      .for('no key update')
    const [existing] = await tx
      .select({ step: memberStepNote.step })
      .from(memberStepNote)
      .where(key)
    if (!existing) {
      const [rows] = await tx
        .select({ total: count() })
        .from(memberStepNote)
        .where(eq(memberStepNote.profileId, profileId))
      if ((rows?.total ?? 0) >= limit) return { full: true }
    }
    await tx
      .insert(memberStepNote)
      .values({ profileId, guideId, step, text, updatedAt: now })
      .onConflictDoUpdate({
        target: [memberStepNote.profileId, memberStepNote.guideId, memberStepNote.step],
        set: { text, updatedAt: now },
      })
    return { full: false }
  })
}
