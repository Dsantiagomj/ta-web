// Los manejadores de GET y POST /api/progress (PROG-4). Orden de las comprobaciones, de la más
// barata a la más cara: cuentas encendidas (404), Origin en el POST (403), sesión (401), límite
// de peticiones (429), tipo y tamaño del cuerpo (415, 413), cuerpo (400), perfil del miembro
// (404) y, al guardar, el tope de filas del perfil (413 `profile_full`). Ninguna respuesta se guarda en una caché. Las pruebas reciben la sesión y la base.
import { captureException } from '@sentry/nextjs'

import { memberAuthOptions } from './auth'
import { membersEnabled } from './flags'
import { canWriteProfile, profileOf } from './profiles'
import {
  MAX_BODY_BYTES,
  MAX_ROWS_PER_PROFILE,
  parseEntries,
  readEntries,
  takeRateLimit,
  writeEntries,
  RATE_LIMIT_WINDOW_MS,
} from './progress'
import { memberImportOffer } from './schema'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from './viewer'

type Env = Record<string, string | undefined>

export type ProgressDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
}

const NO_STORE = 'private, no-store'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}

/**
 * El origen del sitio: el de `BETTER_AUTH_URL` (o `NEXT_PUBLIC_SITE_URL`), el mismo que Better
 * Auth da por de confianza; sin ninguno (desarrollo, pruebas), el de la petición.
 */
function siteOrigin(request: Request, env: Env): string {
  return new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}

/** Un POST vale solo si su Origin es el del sitio: sin Origin o con otro, no (CSRF). */
function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  return origin !== null && origin === siteOrigin(request, env)
}

/** El cuerpo como texto, sin leer más de `MAX_BODY_BYTES`: `null` si se pasa. */
async function readBody(request: Request): Promise<string | null> {
  const declared = request.headers.get('content-length')
  if (declared !== null && Number(declared) > MAX_BODY_BYTES) return null
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** Lo común a los dos métodos: sesión y límite. Devuelve el miembro o la respuesta que cierra. */
async function memberOf(
  request: Request,
  deps: ProgressDeps,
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

export async function handleProgressGet(
  request: Request,
  deps: ProgressDeps = {},
): Promise<Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const now = (deps.now ?? Date.now)()
    const params = new URL(request.url).searchParams
    const since = params.get('since')
    if (since !== null && !/^\d{1,15}$/.test(since)) return reply(400, { error: 'invalid_since' })
    const requested = params.get('profile') ?? undefined
    if (requested !== undefined && !UUID.test(requested))
      return reply(400, { error: 'invalid_profile' })

    const db = deps.db ?? (await memberDb())
    const who = await memberOf(request, { ...deps, env }, db, now)
    if (who instanceof Response) return who
    const profile = await profileOf(who.memberId, requested, db)
    if (!profile) return reply(404)

    const entries = await readEntries(db, profile.id, since === null ? undefined : Number(since))
    return reply(200, { profile: profile.id, now, entries })
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}

export async function handleProgressPost(
  request: Request,
  deps: ProgressDeps = {},
): Promise<Response> {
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
    const text = await readBody(request)
    if (text === null) return reply(413, { error: 'too_large' })
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return reply(400, { error: 'invalid_json' })
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return reply(400, { error: 'invalid_body' })
    }
    const { profile: requested, entries: raw } = body as { profile?: unknown; entries?: unknown }
    if (requested !== undefined && (typeof requested !== 'string' || !UUID.test(requested))) {
      return reply(400, { error: 'invalid_profile' })
    }

    const parsed = parseEntries(raw, now, who.premium)
    if (!parsed.ok) {
      return parsed.error === 'too_many_entries'
        ? reply(413, { error: 'too_many_entries' })
        : reply(400, { error: 'invalid_entries', indexes: parsed.indexes })
    }
    const profile = await profileOf(who.memberId, requested, db)
    if (!profile) return reply(404)
    // Sin Premium solo el primer personaje guarda; los demás se leen pero no se escriben (S23).
    if (!(await canWriteProfile(who.memberId, profile.id, who.premium, db))) {
      return reply(403, { error: 'profile_read_only' })
    }

    const { full, ...result } = await writeEntries(db, profile.id, parsed.entries)
    // El perfil llegó a su tope de filas: lo que ya existía se guardó (`stored`) y nada nuevo
    // entró. El cliente deja de enviar en vez de reintentar (progress-sync/transport.ts).
    if (full)
      return reply(413, { error: 'profile_full', ...result, limit: MAX_ROWS_PER_PROFILE, now })
    return reply(200, { ...result, now })
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}

/**
 * POST /api/progress/import-offer (UX-01): el miembro contestó el diálogo de importar en este
 * aparato. Se apunta una vez por cuenta (la primera fecha se queda) y /api/me lo dice desde
 * entonces. Las mismas guardas que el POST de progreso: cuentas encendidas, Origin, sesión y límite.
 */
export async function handleImportOfferPost(
  request: Request,
  deps: ProgressDeps = {},
): Promise<Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(process.env)) return reply(404)
  try {
    if (!originIsOurs(request, env)) return reply(403)
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const who = await memberOf(request, { ...deps, env }, db, now)
    if (who instanceof Response) return who
    await db.insert(memberImportOffer).values({ memberId: who.memberId }).onConflictDoNothing()
    return reply(204)
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}
