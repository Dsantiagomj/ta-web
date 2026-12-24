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
import { originIsOurs } from '@/lib/http/origin'
import { reply } from '@/lib/http/reply'

import { membersEnabled } from './flags'
import { replyToFailure } from './gone'
import { MAX_NOTES_PER_ACCOUNT, isStepKey, parseNoteText, readNotes, writeNote } from './notes'
import { RATE_LIMIT_WINDOW_MS, takeRateLimit } from './progress'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from './viewer'

type Env = Record<string, string | undefined>

export type NotesDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
  /** Si la guía existe y está publicada; por defecto pregunta a Payload. */
  guidePublished?: (guideId: number) => Promise<boolean>
  /** El tope de notas por cuenta; solo las pruebas lo bajan. */
  noteLimit?: number
}

/** 500 caracteres de 4 bytes y las comillas del JSON caben en 8 KiB. */
const MAX_BODY_BYTES = 8 * 1024
const PUT_KEYS = ['guide', 'step', 'text']

/** Lo común a los dos métodos: sesión y límite. Devuelve el miembro o la respuesta que cierra. */
async function memberOf(
  request: Request,
  deps: NotesDeps,
  db: Drizzle,
  now: number,
): Promise<{ memberId: string; premium: boolean } | Response> {
  const viewer = await getViewer(request.headers, { auth: deps.auth, db, now: new Date(now) })
  if (!viewer.signedIn) return reply(401)
  if (!(await takeRateLimit(db, viewer.memberId, now))) {
    return reply(
      429,
      { error: 'rate_limited' },
      { 'Retry-After': String(RATE_LIMIT_WINDOW_MS / 1000) },
    )
  }
  return { memberId: viewer.memberId, premium: viewer.premium }
}

export async function handleNotesGet(request: Request, deps: NotesDeps = {}): Promise<Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const now = (deps.now ?? Date.now)()
    const params = new URL(request.url).searchParams
    const guide = parseGuideId(params.get('guide'))
    if (guide === null) return reply(400, { error: 'invalid_guide' })

    const db = deps.db ?? (await memberDb())
    const who = await memberOf(request, { ...deps, env }, db, now)
    if (who instanceof Response) return who

    const notes = await readNotes(db, who.memberId, guide)
    return reply(200, { guide, notes, canWrite: who.premium })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

export async function handleNotesPut(request: Request, deps: NotesDeps = {}): Promise<Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(process.env)) return reply(404)
  try {
    if (!originIsOurs(request, env)) return reply(403)
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const who = await memberOf(request, { ...deps, env }, db, now)
    if (who instanceof Response) return who

    const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, keys: PUT_KEYS })
    if (body instanceof Response) return body
    const { guide: rawGuide, step, text: rawText } = body
    const guide = parseGuideId(rawGuide)
    if (guide === null) return reply(400, { error: 'invalid_guide' })
    if (!isStepKey(step)) return reply(400, { error: 'invalid_step' })
    const text = parseNoteText(rawText)
    if (text === null) return reply(400, { error: 'invalid_text' })

    // Sin Premium vigente las notas solo se leen (S8).
    if (!who.premium) return reply(403, { error: 'premium_required' })
    if (!(await (deps.guidePublished ?? guidePublishedInPayload)(guide))) {
      return reply(404, { error: 'unknown_guide' })
    }

    const limit = deps.noteLimit ?? MAX_NOTES_PER_ACCOUNT
    const { full } = await writeNote(db, who.memberId, guide, step, text, new Date(now), limit)
    if (full) return reply(413, { error: 'notes_full', limit })
    return reply(200, { step, text })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}
