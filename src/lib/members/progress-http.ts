// Los manejadores de GET y POST /api/progress (PROG-4). Orden de las comprobaciones, de la más
// barata a la más cara: cuentas encendidas (404), Origin en el POST (403), sesión (401), límite
// de peticiones (429), tipo y tamaño del cuerpo (415, 413), cuerpo (400), perfil del miembro
// (404) y, al guardar, el tope de filas del perfil (413 `profile_full`). Ninguna respuesta se guarda en una caché. Las pruebas reciben la sesión y la base.

import { memberAuthOptions, runAfterResponse } from './auth'
import { membersEnabled } from './flags'
import { replyToFailure } from './gone'
import { canWriteProfile, profileOf } from './profiles'
import {
  MAX_BODY_BYTES,
  MAX_ROWS_PER_PROFILE,
  isProgressKind,
  parseEntries,
  readEntries,
  takeRateLimit,
  writeEntries,
  RATE_LIMIT_WINDOW_MS,
} from './progress'
import {
  createImport,
  importIsOpen,
  importProfile,
  listImports,
  sweepExpiredImports,
  undoImport,
} from './progress-imports'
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

    const kind = params.get('kind') ?? undefined
    if (kind !== undefined && !isProgressKind(kind)) return reply(400, { error: 'invalid_kind' })

    const db = deps.db ?? (await memberDb())
    const who = await memberOf(request, { ...deps, env }, db, now)
    if (who instanceof Response) return who
    const profile = await profileOf(who.memberId, requested, db)
    if (!profile) return reply(404)

    const from = since === null ? undefined : Number(since)
    const entries = await readEntries(db, profile.id, from, kind)
    runAfterResponse(sweepExpiredImports(db, now))
    return reply(200, { profile: profile.id, now, entries })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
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
    const {
      profile: requested,
      entries: raw,
      import: importId,
    } = body as { profile?: unknown; entries?: unknown; import?: unknown }
    if (requested !== undefined && (typeof requested !== 'string' || !UUID.test(requested))) {
      return reply(400, { error: 'invalid_profile' })
    }
    if (importId !== undefined && (typeof importId !== 'string' || !UUID.test(importId))) {
      return reply(400, { error: 'invalid_import' })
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

    // UX-02: con `import`, el lote tiene que ser del miembro y de este personaje, y seguir abierto.
    if (
      importId !== undefined &&
      !(await importIsOpen(db, who.memberId, importId, profile.id, now))
    ) {
      return reply(400, { error: 'invalid_import' })
    }

    const { full, closed, ...result } = await writeEntries(db, profile.id, parsed.entries, {
      ...(importId !== undefined && { importId }),
    })
    // Se deshizo entre la comprobación de arriba y la escritura: no entró nada.
    if (closed) return reply(400, { error: 'invalid_import' })
    // El perfil llegó a su tope de filas: lo que ya existía se guardó (`stored`) y nada nuevo
    // entró. El cliente deja de enviar en vez de reintentar (progress-sync/transport.ts).
    if (full)
      return reply(413, { error: 'profile_full', ...result, limit: MAX_ROWS_PER_PROFILE, now })
    runAfterResponse(sweepExpiredImports(db, now))
    return reply(200, { ...result, now })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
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
    return replyToFailure(error, reply, request, deps)
  }
}

/**
 * POST /api/progress/imports (UX-02): empieza una importación en el personaje del cuerpo
 * (`{ profile }`; sin él, el principal). 201 con `{ id, profile }`. El personaje tiene que ser del
 * miembro (404) y poder guardar (403 `profile_read_only`, S23).
 */
export async function handleImportsPost(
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

    const text = await readBody(request)
    if (text === null) return reply(413, { error: 'too_large' })
    let body: unknown = {}
    if (text.trim() !== '') {
      try {
        body = JSON.parse(text)
      } catch {
        return reply(400, { error: 'invalid_json' })
      }
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return reply(400, { error: 'invalid_body' })
    }
    const requested = (body as { profile?: unknown }).profile
    if (requested !== undefined && (typeof requested !== 'string' || !UUID.test(requested))) {
      return reply(400, { error: 'invalid_profile' })
    }
    const profile = await profileOf(who.memberId, requested, db)
    if (!profile) return reply(404)
    if (!(await canWriteProfile(who.memberId, profile.id, who.premium, db))) {
      return reply(403, { error: 'profile_read_only' })
    }
    const id = await createImport(db, who.memberId, profile.id, now)
    return reply(201, { id, profile: profile.id })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** GET /api/progress/imports (UX-02): las importaciones del miembro de los últimos 30 días. */
export async function handleImportsGet(
  request: Request,
  deps: ProgressDeps = {},
): Promise<Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const who = await memberOf(request, { ...deps, env }, db, now)
    if (who instanceof Response) return who
    return reply(200, { imports: await listImports(db, who.memberId, now) })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/**
 * POST /api/progress/imports/:id/undo (UX-02): deshace esa importación. 200 con cuántas filas
 * volvieron (`restored`), cuántas se quedaron porque cambiaron después (`kept`) y `now`. 404 si
 * no es del miembro o pasaron 30 días; 409 `already_undone`; 403 `profile_read_only` si el
 * personaje ya no guarda.
 */
export async function handleImportUndoPost(
  request: Request,
  id: string,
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
    if (!UUID.test(id)) return reply(404)
    const profileId = await importProfile(db, who.memberId, id, now)
    if (!profileId) return reply(404)
    if (!(await canWriteProfile(who.memberId, profileId, who.premium, db))) {
      return reply(403, { error: 'profile_read_only' })
    }
    const result = await undoImport(db, who.memberId, id, now)
    if (!result.ok) {
      return result.error === 'already_undone'
        ? reply(409, { error: 'already_undone' })
        : reply(404)
    }
    return reply(200, { restored: result.restored, kept: result.kept, now })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}
