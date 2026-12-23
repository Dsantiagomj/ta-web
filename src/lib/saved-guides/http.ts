// Los manejadores de /api/guardadas (PREM-14, S25): GET lista las guías guardadas del miembro,
// PUT /api/guardadas/[id] guarda una y DELETE la quita. Guardar es de Premium; listar y quitar,
// no: con el Premium terminado la lista sigue en la cuenta. Avisos (PREM-13): cada guía lleva
// `updatedAt` y `updated` (Premium y contenido cambiado después de la última vez que la abrió);
// con `updated` sale también `changeNote`. POST /api/guardadas/[id]/visto apaga el aviso.
// Orden de las comprobaciones, de la más barata a la más cara: cuentas encendidas (404), Origin
// en PUT, DELETE y POST (403), sesión (401), límite de peticiones (429), id (404), Premium (403),
// guía publicada (404), tope (409).
// Nada de esto se guarda en una caché: lleva `private, no-store`.

import { guideLevel, guideZone, type GuideDoc } from '@/lib/guides/page'
import { takeLimit } from '@/lib/members/account-http'
import { memberAuthOptions } from '@/lib/members/auth'
import { membersEnabled } from '@/lib/members/flags'
import { replyToFailure } from '@/lib/members/gone'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from '@/lib/members/viewer'

import { markSeen, removeGuide, saveGuide, savedGuidesOf } from './store'

type Env = Record<string, string | undefined>

/** Lo que la lista enseña de cada guía publicada. */
export type SavedGuideInfo = {
  id: number
  slug: string
  title: string
  zone: string | null
  level: number | null
  /** Cuándo Torre cambió el contenido por última vez; null si nunca (o un script). */
  contentUpdatedAt: string | null
  /** La nota «Qué cambió» de esa actualización, si Torre la escribió. */
  changeNote: string | null
}

export type SavedGuidesDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
  /** Las guías publicadas entre esos ids; las demás no salen. */
  guides?: (ids: number[]) => Promise<SavedGuideInfo[]>
}

const NO_STORE = 'private, no-store'
/** Sesenta cambios por minuto: guardar y quitar a mano nunca llega; un bucle, sí. */
export const SAVED_GUIDES_LIMIT = { max: 60, windowMs: 60_000 } as const

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}

/** Un PUT o DELETE vale solo si su Origin es el del sitio: sin Origin o con otro, no (CSRF). */
function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  if (origin === null) return false
  return origin === new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}

/** El id de la ruta, solo si son cifras: «abc» o «1e3» no son guías. */
function guideIdOf(raw: string): number | null {
  if (!/^\d{1,9}$/.test(raw)) return null
  const id = Number(raw)
  return id > 0 ? id : null
}

/** Las guías publicadas de Payload entre esos ids, con su título, zona y nivel. */
async function publishedGuides(ids: number[]): Promise<SavedGuideInfo[]> {
  if (ids.length === 0) return []
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
  ])
  const payload = await getPayload({ config })
  const found = await payload.find({
    collection: 'quest-guides',
    where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
    select: {
      slug: true,
      title: true,
      summary: true,
      quest: true,
      contentUpdatedAt: true,
      changeNote: true,
    },
    populate: { quests: { levelMin: true, zone: true, correction: true } },
    draft: false,
    depth: 1,
    limit: ids.length,
    pagination: false,
  })
  return found.docs.map((doc) => {
    const guide = doc as unknown as GuideDoc
    return {
      id: doc.id,
      slug: doc.slug,
      title: doc.title,
      zone: guideZone(guide) ?? null,
      level: guideLevel(guide) ?? null,
      contentUpdatedAt: doc.contentUpdatedAt ?? null,
      changeNote: doc.changeNote || null,
    }
  })
}

/** Origin, sesión y límite: lo común a guardar y quitar. */
async function prepare(request: Request, deps: SavedGuidesDeps) {
  const env = deps.env ?? process.env
  if (!originIsOurs(request, env)) return reply(403)
  const db = deps.db ?? (await memberDb())
  const now = (deps.now ?? Date.now)()
  const viewer = await getViewer(request.headers, { auth: deps.auth, db, now: new Date(now) })
  if (!viewer.signedIn) return reply(401)
  if (!(await takeLimit(db, `saved-guides:${viewer.memberId}`, SAVED_GUIDES_LIMIT, now))) {
    return reply(
      429,
      { error: 'rate_limited' },
      { 'Retry-After': String(SAVED_GUIDES_LIMIT.windowMs / 1000) },
    )
  }
  return { viewer, db, now }
}

/** GET /api/guardadas: el plan y las guías guardadas publicadas, la más reciente primero. */
export async function handleSavedGuidesGet(
  request: Request,
  deps: SavedGuidesDeps = {},
): Promise<Response> {
  if (!membersEnabled(deps.env ?? process.env)) return reply(404)
  try {
    const db = deps.db ?? (await memberDb())
    const now = new Date((deps.now ?? Date.now)())
    const viewer = await getViewer(request.headers, { auth: deps.auth, db, now })
    if (!viewer.signedIn) return reply(401)
    const rows = await savedGuidesOf(db, viewer.memberId)
    const info = await (deps.guides ?? publishedGuides)(rows.map((row) => row.guideId))
    const byId = new Map(info.map((guide) => [guide.id, guide]))
    const guides = rows.flatMap((row) => {
      const guide = byId.get(row.guideId)
      if (!guide) return []
      const changedAt = guide.contentUpdatedAt ? new Date(guide.contentUpdatedAt) : null
      const updated = viewer.premium && changedAt !== null && changedAt > row.seenAt
      const { contentUpdatedAt, changeNote, ...shown } = guide
      return [
        {
          ...shown,
          savedAt: row.savedAt.toISOString(),
          updatedAt: contentUpdatedAt,
          updated,
          changeNote: updated ? changeNote : null,
        },
      ]
    })
    return reply(200, { plan: viewer.plan, guides })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** PUT /api/guardadas/[id]: guarda la guía (201 la primera vez, 200 si ya estaba). */
export async function handleSavedGuidePut(
  request: Request,
  rawId: string,
  deps: SavedGuidesDeps = {},
): Promise<Response> {
  if (!membersEnabled(deps.env ?? process.env)) return reply(404)
  try {
    const ready = await prepare(request, deps)
    if (ready instanceof Response) return ready
    const guideId = guideIdOf(rawId)
    if (guideId === null) return reply(404, { error: 'unknown_guide' })
    if (!ready.viewer.premium) return reply(403, { error: 'premium_required' })
    const [published] = await (deps.guides ?? publishedGuides)([guideId])
    if (!published) return reply(404, { error: 'unknown_guide' })
    const outcome = await saveGuide(ready.db, ready.viewer.memberId, guideId, new Date(ready.now))
    if (outcome === 'limit') return reply(409, { error: 'saved_limit' })
    return reply(outcome === 'created' ? 201 : 200, { id: guideId })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** DELETE /api/guardadas/[id]: quita la guía de la lista; repetirlo no falla. */
export async function handleSavedGuideDelete(
  request: Request,
  rawId: string,
  deps: SavedGuidesDeps = {},
): Promise<Response> {
  if (!membersEnabled(deps.env ?? process.env)) return reply(404)
  try {
    const ready = await prepare(request, deps)
    if (ready instanceof Response) return ready
    const guideId = guideIdOf(rawId)
    if (guideId === null) return reply(404, { error: 'unknown_guide' })
    await removeGuide(ready.db, ready.viewer.memberId, guideId)
    return reply(204)
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** POST /api/guardadas/[id]/visto: el miembro abrió la guía; sin la fila, no hace nada. */
export async function handleSavedGuideSeen(
  request: Request,
  rawId: string,
  deps: SavedGuidesDeps = {},
): Promise<Response> {
  if (!membersEnabled(deps.env ?? process.env)) return reply(404)
  try {
    const ready = await prepare(request, deps)
    if (ready instanceof Response) return ready
    const guideId = guideIdOf(rawId)
    if (guideId === null) return reply(404, { error: 'unknown_guide' })
    await markSeen(ready.db, ready.viewer.memberId, guideId, new Date(ready.now))
    return reply(204)
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}
