// Lo que la isla de las notas necesita sin React (PREM-12): las mismas reglas que el servidor
// (`src/lib/members/notes.ts`), copiadas porque este módulo no importa nada de `src/lib/members`.

/** El tope de una nota, en caracteres (puntos de código, como cuenta el servidor). */
export const NOTE_MAX = 500

/** La clave reservada de la nota de toda la guía. */
export const GUIDE_NOTE_KEY = 'guia'

/** La clave de un paso: el id de su bloque en Payload. Lo demás (una posición) no se guarda. */
export const isStepKey = (value: string | undefined): value is string =>
  typeof value === 'string' && /^[0-9a-f]{24}$/.test(value)

/** Cuántos caracteres cuenta el servidor: un emoji es uno, no dos. */
export const noteLength = (text: string): number => [...text].length

export interface NotesReply {
  notes: Record<string, string>
  canWrite: boolean
}

/** La respuesta de GET /api/notas; lo que no tenga su forma, `null`. */
export function parseNotesReply(value: unknown): NotesReply | null {
  if (typeof value !== 'object' || value === null) return null
  const { notes, canWrite } = value as Record<string, unknown>
  if (typeof notes !== 'object' || notes === null) return null
  const clean: Record<string, string> = {}
  for (const [key, text] of Object.entries(notes)) if (typeof text === 'string') clean[key] = text
  return { notes: clean, canWrite: canWrite === true }
}

/** Qué se pinta en el hueco de la guía: la nota, la línea con candado de la cuenta gratis o nada. */
export function guideSlot(reply: NotesReply): 'note' | 'locked' {
  // Sin Premium y sin notas: la línea con candado. Con notas (Premium terminado), las notas se
  // leen con su candado y la línea sobra.
  if (!reply.canWrite && Object.keys(reply.notes).length === 0) return 'locked'
  return 'note'
}
