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
import { reply } from '@/lib/http/reply'
import { memberRoute, type RouteDeps } from '@/lib/members/route'
import type { Drizzle } from '@/lib/members/viewer'
import { VISITOR } from '@/lib/site/read-access'

import { markSeen, removeGuide, saveGuide, savedGuidesKey, savedGuidesOf } from './store'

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

export type SavedGuidesDeps = RouteDeps & {
  /** Las guías publicadas entre esos ids; las demás no salen. */
  guides?: (ids: number[]) => Promise<SavedGuideInfo[]>
}

/** Sesenta cambios por minuto: guardar y quitar a mano nunca llega; un bucle, sí. */
export const SAVED_GUIDES_LIMIT = { key: 'saved-guides', max: 60, windowMs: 60_000 } as const
const WRITE = { origin: true, limit: SAVED_GUIDES_LIMIT }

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
    ...VISITOR,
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

export type SavedGuide = Omit<SavedGuideInfo, 'contentUpdatedAt'> & {
  savedAt: string
  updatedAt: string | null
  /** Con Premium, Torre la cambió después de la última vez que la abrió. */
  updated: boolean
}

/** Las guías guardadas publicadas de un miembro, la más reciente primero. */
export async function listSavedGuides(
  db: Drizzle,
  { memberId, premium }: { memberId: string; premium: boolean },
  guidesOf = publishedGuides,
): Promise<SavedGuide[]> {
  const rows = await savedGuidesOf(db, memberId)
  const info = await guidesOf(rows.map((row) => row.guideId))
  const byId = new Map(info.map((guide) => [guide.id, guide]))
  return rows.flatMap((row) => {
    const guide = byId.get(row.guideId)
    if (!guide) return []
    const changedAt = guide.contentUpdatedAt ? new Date(guide.contentUpdatedAt) : null
    const updated = premium && changedAt !== null && changedAt > row.seenAt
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
}

/**
 * GET /api/guardadas: el plan, las guías guardadas publicadas, la más reciente primero, y la clave
 * de esa lista, la misma que da /api/me.
 */
export function handleSavedGuidesGet(
  request: Request,
  deps: SavedGuidesDeps = {},
): Promise<Response> {
  return memberRoute(request, deps, {}, async ({ db, viewer }) => {
    const guides = await listSavedGuides(db, viewer, deps.guides)
    return reply(200, { plan: viewer.plan, key: savedGuidesKey(guides), guides })
  })
}

/** PUT /api/guardadas/[id]: guarda la guía (201 la primera vez, 200 si ya estaba). */
export function handleSavedGuidePut(
  request: Request,
  rawId: string,
  deps: SavedGuidesDeps = {},
): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId, premium, now }) => {
    const guideId = guideIdOf(rawId)
    if (guideId === null) return reply(404, { error: 'unknown_guide' })
    if (!premium) return reply(403, { error: 'premium_required' })
    const [published] = await (deps.guides ?? publishedGuides)([guideId])
    if (!published) return reply(404, { error: 'unknown_guide' })
    const outcome = await saveGuide(db, memberId, guideId, new Date(now))
    if (outcome === 'limit') return reply(409, { error: 'saved_limit' })
    return reply(outcome === 'created' ? 201 : 200, { id: guideId })
  })
}

/** DELETE /api/guardadas/[id]: quita la guía de la lista; repetirlo no falla. */
export function handleSavedGuideDelete(
  request: Request,
  rawId: string,
  deps: SavedGuidesDeps = {},
): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId }) => {
    const guideId = guideIdOf(rawId)
    if (guideId === null) return reply(404, { error: 'unknown_guide' })
    await removeGuide(db, memberId, guideId)
    return reply(204)
  })
}

/** POST /api/guardadas/[id]/visto: el miembro abrió la guía; sin la fila, no hace nada. */
export function handleSavedGuideSeen(
  request: Request,
  rawId: string,
  deps: SavedGuidesDeps = {},
): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId, now }) => {
    const guideId = guideIdOf(rawId)
    if (guideId === null) return reply(404, { error: 'unknown_guide' })
    await markSeen(db, memberId, guideId, new Date(now))
    return reply(204)
  })
}
