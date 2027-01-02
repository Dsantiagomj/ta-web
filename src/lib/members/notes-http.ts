// Los manejadores de GET y PUT /api/notas (PREM-12): las notas personales de los pasos de una
// guía, de la cuenta y no de un personaje. Mismo orden de comprobaciones que progress-http.ts, de
// la más barata a la más cara: cuentas encendidas (404), Origin en el PUT (403), sesión (401),
// límite de peticiones (429), tipo y tamaño del cuerpo (415, 413), cuerpo (400), Premium (403),
// guía publicada (404) y, al guardar, el tope de notas de la cuenta (413 `notes_full`).
// Leer vale con o sin Premium (quien lo dejó sigue viendo sus notas, S4); escribir pide Premium
// (S8). Una página abierta antes de que fueran de la cuenta manda `profile` en el PUT: 400, como
// cualquier clave de más. Solo enseña las notas de un personaje, y guardar desde ella pisaría sin
// avisar lo que la nota de la cuenta tenga de otro; con el error conserva lo escrito y hay que
// recargarla. Ninguna respuesta se guarda en una caché.

import { guidePublishedInPayload } from '@/lib/comments/http'
import { parseGuideId } from '@/lib/comments/rules'
import { readJsonBody } from '@/lib/http/json'
import { reply } from '@/lib/http/reply'

import { MAX_NOTES_PER_ACCOUNT, isStepKey, parseNoteText, readNotes, writeNote } from './notes'
import { SHARED_LIMIT, SHARED_READS } from './rate-limit'
import { memberRoute, type RouteDeps } from './route'

export type NotesDeps = RouteDeps & {
  /** Si la guía existe y está publicada; por defecto pregunta a Payload. */
  guidePublished?: (guideId: number) => Promise<boolean>
  /** El tope de notas por cuenta; solo las pruebas lo bajan. */
  noteLimit?: number
}

/** 500 caracteres de 4 bytes y las comillas del JSON caben en 8 KiB. */
const MAX_BODY_BYTES = 8 * 1024
const PUT_KEYS = ['guide', 'step', 'text']
const READ = { limit: SHARED_READS }
const WRITE = { origin: true, limit: SHARED_LIMIT }

export function handleNotesGet(request: Request, deps: NotesDeps = {}): Promise<Response> {
  const guide = parseGuideId(new URL(request.url).searchParams.get('guide'))
  const invalid = guide === null ? 'invalid_guide' : null
  return memberRoute(request, deps, { ...READ, invalid }, async ({ db, memberId, premium }) => {
    const notes = await readNotes(db, memberId, guide!)
    return reply(200, { guide, notes, canWrite: premium })
  })
}

export function handleNotesPut(request: Request, deps: NotesDeps = {}): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId, premium, now }) => {
    const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, keys: PUT_KEYS })
    if (body instanceof Response) return body
    const { guide: rawGuide, step, text: rawText } = body
    const guide = parseGuideId(rawGuide)
    if (guide === null) return reply(400, { error: 'invalid_guide' })
    if (!isStepKey(step)) return reply(400, { error: 'invalid_step' })
    const text = parseNoteText(rawText)
    if (text === null) return reply(400, { error: 'invalid_text' })

    // Sin Premium vigente las notas solo se leen (S8).
    if (!premium) return reply(403, { error: 'premium_required' })
    if (!(await (deps.guidePublished ?? guidePublishedInPayload)(guide))) {
      return reply(404, { error: 'unknown_guide' })
    }

    const limit = deps.noteLimit ?? MAX_NOTES_PER_ACCOUNT
    const { full } = await writeNote(db, memberId, guide, step, text, new Date(now), limit)
    if (full) return reply(413, { error: 'notes_full', limit })
    return reply(200, { step, text })
  })
}
