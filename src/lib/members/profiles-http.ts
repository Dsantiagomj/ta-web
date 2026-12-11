// Los manejadores de POST /api/personajes y PATCH /api/personajes/[id] (PROG-9, S15). Mismo
// orden de comprobaciones que progress-http.ts, de la más barata a la más cara: cuentas
// encendidas (404), Origin (403), sesión (401), límite de peticiones (429), id (404), tipo y
// tamaño del cuerpo (415, 413), cuerpo (400) y, ya con la base, personaje propio (404) o límite
// de personajes (403 `profile_limit`). Ninguna respuesta se guarda en una caché.
import { captureException } from '@sentry/nextjs'

import { memberAuthOptions } from './auth'
import { isBreedId } from './breeds'
import { membersEnabled } from './flags'
import { createProfile, parseProfileName, updateProfile, type Profile } from './profiles'
import { RATE_LIMIT_WINDOW_MS, takeRateLimit } from './progress'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from './viewer'

type Env = Record<string, string | undefined>

export type ProfilesDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
}

const NO_STORE = 'private, no-store'
/** Un cuerpo válido es `{"name":"…","breedId":4}`: 40 caracteres caben de sobra en 1 KiB. */
const MAX_BODY_BYTES = 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}

/** Lo que el cliente ve de un personaje. */
const view = ({ id, name, isDefault, breedId }: Profile) => ({ id, name, isDefault, breedId })

/** Un POST o PATCH vale solo si su Origin es el del sitio: sin Origin o con otro, no (CSRF). */
function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  if (origin === null) return false
  return origin === new URL(memberAuthOptions(env).baseURL ?? request.url).origin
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

type Changes = { name?: string; breedId?: number | null }

/**
 * Lo común: Origin, sesión y límite, y luego el cuerpo ya validado: `name` siempre; `breedId`
 * (una clase conocida o `null`) solo si `allowBreed` (el PATCH). Un PATCH lleva al menos uno.
 */
async function prepare(
  request: Request,
  deps: ProfilesDeps,
  options: { checkId?: () => Response | null; allowBreed?: boolean } = {},
): Promise<{ memberId: string; changes: Changes; db: Drizzle } | Response> {
  const env = deps.env ?? process.env
  if (!originIsOurs(request, env)) return reply(403)
  const now = (deps.now ?? Date.now)()
  const db = deps.db ?? (await memberDb())
  const viewer = await getViewer(request.headers, { auth: deps.auth, db })
  if (!viewer.signedIn) return reply(401)
  if (!(await takeRateLimit(db, viewer.memberId, now))) {
    return reply(
      429,
      { error: 'rate_limited' },
      { 'Retry-After': String(RATE_LIMIT_WINDOW_MS / 1000) },
    )
  }
  const badId = options.checkId?.()
  if (badId) return badId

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
  const allowed = options.allowBreed ? ['name', 'breedId'] : ['name']
  if (Object.keys(body).some((key) => !allowed.includes(key))) {
    return reply(400, { error: 'invalid_body' })
  }
  const fields = body as { name?: unknown; breedId?: unknown }
  const changes: Changes = {}
  if (fields.name !== undefined || !('breedId' in fields)) {
    const name = parseProfileName(fields.name)
    if (name === null) return reply(400, { error: 'invalid_name' })
    changes.name = name
  }
  if ('breedId' in fields) {
    if (fields.breedId !== null && !isBreedId(fields.breedId)) {
      return reply(400, { error: 'invalid_breed' })
    }
    changes.breedId = fields.breedId
  }
  return { memberId: viewer.memberId, changes, db }
}

/** PATCH /api/personajes/[id]: cambia el nombre y/o la clase del personaje propio. */
export async function handleProfilePatch(
  request: Request,
  id: string,
  deps: ProfilesDeps = {},
): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const ready = await prepare(request, deps, {
      checkId: () => (UUID.test(id) ? null : reply(404)),
      allowBreed: true,
    })
    if (ready instanceof Response) return ready
    const profile = await updateProfile(ready.memberId, id, ready.changes, ready.db)
    if (!profile) return reply(404)
    return reply(200, { profile: view(profile) })
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}

/** POST /api/personajes: crea el personaje si el miembro no llegó al límite. */
export async function handleProfilePost(
  request: Request,
  deps: ProfilesDeps = {},
): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const ready = await prepare(request, deps)
    if (ready instanceof Response) return ready
    const result = await createProfile(ready.memberId, { name: ready.changes.name! }, ready.db)
    if (!result.ok) return reply(403, { error: result.error })
    return reply(201, { profile: view(result.profile) })
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}
