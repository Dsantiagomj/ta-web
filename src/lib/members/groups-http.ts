// Los manejadores de /api/grupos (PREM-7): los grupos de una checklist. Orden de las
// comprobaciones, de la más barata a la más cara, como /api/progress y /api/equipo: cuentas
// encendidas (404), Origin en las escrituras (403), sesión (401), límite compartido de peticiones
// (429) y, ya con el miembro, tipo y tamaño del cuerpo (415, 413), parámetros (400), personaje
// y checklist (404) y las reglas de cada ruta. Los errores son `{ error: '<código>' }` y ninguna
// respuesta se guarda en una caché. Las pruebas reciben la sesión, la base y la checklist.
import { captureException } from '@sentry/nextjs'

import { readTextLimited } from '@/lib/http/body'

import { memberAuthOptions } from './auth'
import { membersEnabled } from './flags'
import {
  createGroup,
  deleteGroup,
  findGroupByCode,
  groupIdOfProfile,
  isGroupOwner,
  isInviteCode,
  joinGroup,
  readGroupView,
  removeMember,
  rotateInvite,
  type ChecklistInfo,
  type JoinError,
} from './groups'
import { canWriteProfile, profileOf } from './profiles'
import { RATE_LIMIT_WINDOW_MS, takeRateLimit } from './progress'
import type { ProgressDeps } from './progress-http'
import { getViewer, memberDb, type Drizzle } from './viewer'

export type GroupsDeps = ProgressDeps & {
  /** La checklist publicada con ese id de Payload, o `null`; por defecto la lee de Payload. */
  checklistOf?: (id: number) => Promise<ChecklistInfo | null>
}

type Env = Record<string, string | undefined>
type Ctx = { db: Drizzle; memberId: string; premium: boolean; now: number }

const NO_STORE = 'private, no-store'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Un cuerpo de estas rutas son dos campos: 1 KiB sobra. */
const MAX_BODY_BYTES = 1024

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}

const notFound = () => reply(404, { error: 'not_found' })
const badRequest = () => reply(400, { error: 'bad_request' })

/** Un POST o DELETE vale solo si su Origin es el del sitio: sin Origin o con otro, no (CSRF). */
function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  return origin !== null && origin === new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}

/** La checklist publicada de Payload con sus stepId, o `null` si no existe o no está publicada. */
export async function readChecklistInfo(id: number): Promise<ChecklistInfo | null> {
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
  ])
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'checklists',
    where: {
      and: [
        { id: { equals: id } },
        { _status: { equals: 'published' } },
        { state: { equals: 'published' } },
      ],
    },
    depth: 0,
    limit: 1,
    pagination: false,
    draft: false,
    select: { name: true, slug: true, steps: { stepId: true } },
  })
  const doc = docs[0]
  if (!doc) return null
  const stepIds = (doc.steps ?? []).flatMap((step) => (step.stepId ? [step.stepId] : []))
  return { id, slug: doc.slug, name: doc.name, stepIds }
}

/**
 * Lo común: cuentas encendidas, Origin (solo escrituras), sesión y límite. Devuelve el miembro
 * con su base y el reloj, o la respuesta que cierra. Un error de dentro es un 500 con su
 * `captureException`.
 */
async function guarded(
  request: Request,
  deps: GroupsDeps,
  mutation: boolean,
  run: (ctx: Ctx) => Promise<Response>,
): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const env = deps.env ?? process.env
    if (mutation && !originIsOurs(request, env)) return reply(403)
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const viewer = await getViewer(request.headers, { auth: deps.auth, db, now: new Date(now) })
    if (!viewer.signedIn) return reply(401)
    if (!(await takeRateLimit(db, viewer.memberId, now))) {
      return reply(
        429,
        { error: 'rate_limited' },
        { 'Retry-After': String(RATE_LIMIT_WINDOW_MS / 1000) },
      )
    }
    return await run({ db, memberId: viewer.memberId, premium: viewer.premium, now })
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}

/** El cuerpo JSON de un objeto con solo estas claves, o la respuesta de error. */
async function readJson(
  request: Request,
  keys: readonly string[],
): Promise<Response | Record<string, unknown>> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return reply(415)
  }
  const text = await readTextLimited(request, MAX_BODY_BYTES)
  if (text === null) return reply(413, { error: 'too_large' })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return badRequest()
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return badRequest()
  if (Object.keys(body).some((key) => !keys.includes(key))) return badRequest()
  return body as Record<string, unknown>
}

/** El id de checklist de Payload: un entero positivo, escrito como número o como texto. */
function parseChecklistId(value: unknown): number | null {
  const id = typeof value === 'string' && /^\d{1,9}$/.test(value) ? Number(value) : value
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? id : null
}

const checklistLoader = (deps: GroupsDeps) => deps.checklistOf ?? readChecklistInfo

/** GET /api/grupos?checklist=<id>&profile=<uuid>: el grupo de ese personaje en esa checklist. */
export function handleGroupsGet(request: Request, deps: GroupsDeps = {}): Promise<Response> {
  return guarded(request, deps, false, async ({ db, memberId, premium, now }) => {
    const params = new URL(request.url).searchParams
    const checklistId = parseChecklistId(params.get('checklist'))
    const requested = params.get('profile')
    if (checklistId === null || requested === null || !UUID.test(requested)) return badRequest()
    const profile = await profileOf(memberId, requested, db)
    if (!profile) return notFound()

    const groupId = await groupIdOfProfile(db, profile.id, checklistId)
    if (!groupId) return reply(200, { premium, group: null })
    const checklist = await checklistLoader(deps)(checklistId)
    const group = await readGroupView(
      db,
      groupId,
      memberId,
      checklist?.stepIds ?? [],
      new Date(now),
    )
    return reply(200, { premium, group })
  })
}

/** POST /api/grupos `{ checklist, profile }`: crea el grupo de ese personaje (solo Premium). */
export function handleGroupsCreate(request: Request, deps: GroupsDeps = {}): Promise<Response> {
  return guarded(request, deps, true, async ({ db, memberId, premium, now }) => {
    const body = await readJson(request, ['checklist', 'profile'])
    if (body instanceof Response) return body
    const checklistId = parseChecklistId(body.checklist)
    const requested = body.profile
    if (checklistId === null || typeof requested !== 'string' || !UUID.test(requested)) {
      return badRequest()
    }
    const profile = await profileOf(memberId, requested, db)
    if (!profile) return notFound()
    if (!(await canWriteProfile(memberId, profile.id, premium, db))) {
      return reply(403, { error: 'profile_read_only' })
    }
    if (!premium) return reply(403, { error: 'premium_required' })
    const checklist = await checklistLoader(deps)(checklistId)
    if (!checklist) return notFound()

    const created = await createGroup(
      db,
      { memberId, profileId: profile.id, checklistId },
      new Date(now),
    )
    if (!created.ok) return reply(409, { error: created.error })
    const group = await readGroupView(
      db,
      created.groupId,
      memberId,
      checklist.stepIds,
      new Date(now),
    )
    return reply(201, { premium, group })
  })
}

/** POST /api/grupos/<id>/enlace: «Cambiar el enlace», solo el dueño y con Premium. */
export function handleGroupInvite(
  request: Request,
  groupId: string,
  deps: GroupsDeps = {},
): Promise<Response> {
  return guarded(request, deps, true, async ({ db, memberId, premium, now }) => {
    if (!UUID.test(groupId) || !(await isGroupOwner(db, groupId, memberId))) return notFound()
    if (!premium) return reply(403, { error: 'premium_required' })
    const invite = await rotateInvite(db, groupId, memberId, new Date(now))
    return invite ? reply(200, { invite }) : notFound()
  })
}

/** DELETE /api/grupos/<id>: borra el grupo, solo el dueño. */
export function handleGroupDelete(
  request: Request,
  groupId: string,
  deps: GroupsDeps = {},
): Promise<Response> {
  return guarded(request, deps, true, async ({ db, memberId }) => {
    if (!UUID.test(groupId)) return notFound()
    return (await deleteGroup(db, groupId, memberId)) ? reply(204) : notFound()
  })
}

/** DELETE /api/grupos/<id>/miembros/<profile>: el dueño saca a otro, o cada uno sale. */
export function handleGroupMemberDelete(
  request: Request,
  groupId: string,
  profileId: string,
  deps: GroupsDeps = {},
): Promise<Response> {
  return guarded(request, deps, true, async ({ db, memberId }) => {
    if (!UUID.test(groupId) || !UUID.test(profileId)) return notFound()
    const result = await removeMember(db, groupId, memberId, profileId)
    if (result === 'removed') return reply(204)
    return result === 'owner_cannot_leave'
      ? reply(400, { error: 'owner_cannot_leave' })
      : notFound()
  })
}

const JOIN_STATUS: Record<JoinError, number> = {
  not_found: 404,
  expired: 410,
  full: 409,
  paused: 403,
  member: 409,
  already_in_group: 409,
}

/** POST /api/grupos/invitacion/<código> `{ profile }`: entra al grupo y devuelve el slug. */
export function handleGroupJoin(
  request: Request,
  code: string,
  deps: GroupsDeps = {},
): Promise<Response> {
  return guarded(request, deps, true, async ({ db, memberId, premium, now }) => {
    const body = await readJson(request, ['profile'])
    if (body instanceof Response) return body
    const requested = body.profile
    if (typeof requested !== 'string' || !UUID.test(requested)) return badRequest()
    if (!isInviteCode(code)) return notFound()
    const group = await findGroupByCode(db, code)
    if (!group) return notFound()
    const profile = await profileOf(memberId, requested, db)
    if (!profile) return notFound()
    // Entrar no pide Premium, pero una cuenta gratis solo escribe en su primer personaje (S23).
    if (!(await canWriteProfile(memberId, profile.id, premium, db))) {
      return reply(403, { error: 'profile_read_only' })
    }
    // Sin checklist publicada no hay página a la que volver: no se entra.
    const checklist = await checklistLoader(deps)(group.checklistId)
    if (!checklist) return notFound()

    const joined = await joinGroup(db, { code, memberId, profileId: profile.id }, new Date(now))
    if (!joined.ok) return reply(JOIN_STATUS[joined.error], { error: joined.error })
    return reply(200, { slug: checklist.slug })
  })
}
