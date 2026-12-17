// Los manejadores de GET y PUT /api/notas (PREM-12): las notas personales de los pasos de una
// guía. Mismo orden de comprobaciones que progress-http.ts, de la más barata a la más cara:
// cuentas encendidas (404), Origin en el PUT (403), sesión (401), límite de peticiones (429),
// tipo y tamaño del cuerpo (415, 413), cuerpo (400), perfil del miembro (404), Premium (403),
// guía publicada (404) y, al guardar, el tope de notas del personaje (413 `notes_full`).
// Leer vale con o sin Premium (quien lo dejó sigue viendo sus notas, S4); escribir pide Premium
// en cualquier personaje (S8). Ninguna respuesta se guarda en una caché.
import { captureException } from '@sentry/nextjs'

import { guidePublishedInPayload } from '@/lib/comments/http'
import { parseGuideId } from '@/lib/comments/rules'
import { readTextLimited } from '@/lib/http/body'

import { memberAuthOptions } from './auth'
import { membersEnabled } from './flags'
import { MAX_NOTES_PER_PROFILE, isStepKey, parseNoteText, readNotes, writeNote } from './notes'
import { profileOf } from './profiles'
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
  /** El tope de notas por personaje; solo las pruebas lo bajan. */
  noteLimit?: number
}

const NO_STORE = 'private, no-store'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** 500 caracteres de 4 bytes y las comillas del JSON caben en 8 KiB. */
const MAX_BODY_BYTES = 8 * 1024
const PUT_KEYS = ['guide', 'step', 'text', 'profile']

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}

/** Un PUT vale solo si su Origin es el del sitio: sin Origin o con otro, no (CSRF). */
function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  return origin !== null && origin === new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}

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
    const requested = params.get('profile') ?? undefined
    if (requested !== undefined && !UUID.test(requested)) {
      return reply(400, { error: 'invalid_profile' })
    }

    const db = deps.db ?? (await memberDb())
    const who = await memberOf(request, { ...deps, env }, db, now)
    if (who instanceof Response) return who
    const profile = await profileOf(who.memberId, requested, db)
    if (!profile) return reply(404)

    const notes = await readNotes(db, profile.id, guide)
    return reply(200, { profile: profile.id, guide, notes, canWrite: who.premium })
  } catch (error) {
    captureException(error)
    return reply(500)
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

    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return reply(415)
    }
    const raw = await readTextLimited(request, MAX_BODY_BYTES)
    if (raw === null) return reply(413, { error: 'too_large' })
    let body: unknown
    try {
      body = JSON.parse(raw)
    } catch {
      return reply(400, { error: 'invalid_json' })
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return reply(400, { error: 'invalid_body' })
    }
    if (Object.keys(body).some((key) => !PUT_KEYS.includes(key))) {
      return reply(400, { error: 'invalid_body' })
    }
    const {
      guide: rawGuide,
      step,
      text: rawText,
      profile: requested,
    } = body as Record<string, unknown>
    if (requested !== undefined && (typeof requested !== 'string' || !UUID.test(requested))) {
      return reply(400, { error: 'invalid_profile' })
    }
    const guide = parseGuideId(rawGuide)
    if (guide === null) return reply(400, { error: 'invalid_guide' })
    if (!isStepKey(step)) return reply(400, { error: 'invalid_step' })
    const text = parseNoteText(rawText)
    if (text === null) return reply(400, { error: 'invalid_text' })

    const profile = await profileOf(who.memberId, requested, db)
    if (!profile) return reply(404)
    // Sin Premium vigente no se escribe en ningún personaje, tampoco el primero (S8).
    if (!who.premium) return reply(403, { error: 'premium_required' })
    if (!(await (deps.guidePublished ?? guidePublishedInPayload)(guide))) {
      return reply(404, { error: 'unknown_guide' })
    }

    const limit = deps.noteLimit ?? MAX_NOTES_PER_PROFILE
    const { full } = await writeNote(db, profile.id, guide, step, text, new Date(now), limit)
    if (full) return reply(413, { error: 'notes_full', limit })
    return reply(200, { step, text })
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}
