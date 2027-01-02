// Los manejadores de GET y POST /api/progress (PROG-4). Orden de las comprobaciones, de la más
// barata a la más cara: cuentas encendidas (404), Origin en el POST (403), sesión (401), límite
// de peticiones (429), tipo y tamaño del cuerpo (415, 413), cuerpo (400), perfil del miembro
// (404) y, al guardar, el tope de filas del perfil (413 `profile_full`). Ninguna respuesta se guarda en una caché. Las pruebas reciben la sesión y la base.

import { readJsonBody } from '@/lib/http/json'
import { reply } from '@/lib/http/reply'

import { runAfterResponse } from './auth'
import { canWriteProfile, profileOf } from './profiles'
import {
  MAX_BODY_BYTES,
  MAX_ROWS_PER_PROFILE,
  isProgressKind,
  parseEntries,
  readEntries,
  writeEntries,
} from './progress'
import {
  createImport,
  importIsOpen,
  importProfile,
  listImports,
  sweepExpiredImports,
  undoImport,
} from './progress-imports'
import { SHARED_LIMIT, SHARED_READS } from './rate-limit'
import { memberRoute, type RouteDeps } from './route'
import { memberImportOffer } from './schema'
import { sweepSessions } from './session-cleanup'
import type { Drizzle } from './viewer'

export type ProgressDeps = RouteDeps

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const READ = { limit: SHARED_READS }
const WRITE = { origin: true, limit: SHARED_LIMIT }

/** La limpieza de lo vencido de todas las cuentas: sin esperarla, como mucho una vez por hora. */
function runCleanups(db: Drizzle, now: number): void {
  runAfterResponse(sweepExpiredImports(db, now))
  runAfterResponse(sweepSessions(db, now))
}

export function handleProgressGet(request: Request, deps: ProgressDeps = {}): Promise<Response> {
  const params = new URL(request.url).searchParams
  const since = params.get('since')
  const requested = params.get('profile') ?? undefined
  const asked = params.get('kind')
  const kind = asked !== null && isProgressKind(asked) ? asked : null
  let invalid: string | null = null
  if (since !== null && !/^\d{1,15}$/.test(since)) invalid = 'invalid_since'
  else if (requested !== undefined && !UUID.test(requested)) invalid = 'invalid_profile'
  else if (asked !== null && !kind) invalid = 'invalid_kind'

  return memberRoute(request, deps, { ...READ, invalid }, async ({ db, memberId, now }) => {
    const profile = await profileOf(memberId, requested, db)
    if (!profile) return reply(404)

    const from = since === null ? undefined : Number(since)
    const entries = await readEntries(db, profile.id, from, kind ?? undefined)
    runCleanups(db, now)
    return reply(200, { profile: profile.id, now, entries })
  })
}

export function handleProgressPost(request: Request, deps: ProgressDeps = {}): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId, premium, now }) => {
    const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES })
    if (body instanceof Response) return body
    const { profile: requested, entries: raw, import: importId } = body
    if (requested !== undefined && (typeof requested !== 'string' || !UUID.test(requested))) {
      return reply(400, { error: 'invalid_profile' })
    }
    if (importId !== undefined && (typeof importId !== 'string' || !UUID.test(importId))) {
      return reply(400, { error: 'invalid_import' })
    }

    const parsed = parseEntries(raw, now, premium)
    if (!parsed.ok) {
      return parsed.error === 'too_many_entries'
        ? reply(413, { error: 'too_many_entries' })
        : reply(400, { error: 'invalid_entries', indexes: parsed.indexes })
    }
    const profile = await profileOf(memberId, requested, db)
    if (!profile) return reply(404)
    // Sin Premium solo el primer personaje guarda; los demás se leen pero no se escriben (S23).
    if (!(await canWriteProfile(memberId, profile.id, premium, db))) {
      return reply(403, { error: 'profile_read_only' })
    }

    // UX-02: con `import`, el lote tiene que ser del miembro y de este personaje, y seguir abierto.
    if (importId !== undefined && !(await importIsOpen(db, memberId, importId, profile.id, now))) {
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
    runCleanups(db, now)
    return reply(200, { ...result, now })
  })
}

/**
 * POST /api/progress/import-offer (UX-01): el miembro contestó el diálogo de importar en este
 * aparato. Se apunta una vez por cuenta (la primera fecha se queda) y /api/me lo dice desde
 * entonces. Las mismas guardas que el POST de progreso: cuentas encendidas, Origin, sesión y límite.
 */
export function handleImportOfferPost(
  request: Request,
  deps: ProgressDeps = {},
): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId }) => {
    await db.insert(memberImportOffer).values({ memberId }).onConflictDoNothing()
    return reply(204)
  })
}

/**
 * POST /api/progress/imports (UX-02): empieza una importación en el personaje del cuerpo
 * (`{ profile }`; sin él, el principal). 201 con `{ id, profile }`. El personaje tiene que ser del
 * miembro (404) y poder guardar (403 `profile_read_only`, S23).
 */
export function handleImportsPost(request: Request, deps: ProgressDeps = {}): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId, premium, now }) => {
    const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, optional: true })
    if (body instanceof Response) return body
    const requested = body.profile
    if (requested !== undefined && (typeof requested !== 'string' || !UUID.test(requested))) {
      return reply(400, { error: 'invalid_profile' })
    }
    const profile = await profileOf(memberId, requested, db)
    if (!profile) return reply(404)
    if (!(await canWriteProfile(memberId, profile.id, premium, db))) {
      return reply(403, { error: 'profile_read_only' })
    }
    const id = await createImport(db, memberId, profile.id, now)
    return reply(201, { id, profile: profile.id })
  })
}

/** GET /api/progress/imports (UX-02): las importaciones del miembro de los últimos 30 días. */
export function handleImportsGet(request: Request, deps: ProgressDeps = {}): Promise<Response> {
  return memberRoute(request, deps, READ, async ({ db, memberId, now }) => {
    return reply(200, { imports: await listImports(db, memberId, now) })
  })
}

/**
 * POST /api/progress/imports/:id/undo (UX-02): deshace esa importación. 200 con cuántas filas
 * volvieron (`restored`), cuántas se quedaron porque cambiaron después (`kept`) y `now`. 404 si
 * no es del miembro o pasaron 30 días; 409 `already_undone`; 403 `profile_read_only` si el
 * personaje ya no guarda.
 */
export function handleImportUndoPost(
  request: Request,
  id: string,
  deps: ProgressDeps = {},
): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId, premium, now }) => {
    if (!UUID.test(id)) return reply(404)
    const profileId = await importProfile(db, memberId, id, now)
    if (!profileId) return reply(404)
    if (!(await canWriteProfile(memberId, profileId, premium, db))) {
      return reply(403, { error: 'profile_read_only' })
    }
    const result = await undoImport(db, memberId, id, now)
    if (!result.ok) {
      return result.error === 'already_undone'
        ? reply(409, { error: 'already_undone' })
        : reply(404)
    }
    return reply(200, { restored: result.restored, kept: result.kept, now })
  })
}
