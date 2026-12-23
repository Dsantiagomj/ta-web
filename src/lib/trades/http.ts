// Los manejadores de /api/intercambios (C2). Todos piden cuenta. Mismo orden que las del tablero
// (board/http.ts), de lo más barato a lo más caro: interruptor (404), Origin en las escrituras
// (403), sesión (401), lo que se pide (415, 413, 400), límite (429) y la base. Nada se guarda en
// una caché. Quién ve a quién lo decide store.ts en su SQL, y quién puede qué, write.ts dentro de su
// transacción; aquí no se filtra nada después de leer.
import { eq } from '@payloadcms/db-postgres/drizzle'

import { originIsOurs, readJson } from '@/lib/comments/http'
import { takeLimit } from '@/lib/members/account-http'
import { replyToFailure } from '@/lib/members/gone'
import { isUuid } from '@/lib/members/page-cursor'
import { profileOf, type Profile } from '@/lib/members/profiles'
import { memberTradeList } from '@/lib/members/schema'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from '@/lib/members/viewer'

import { tradesEnabled } from './flag'
import { parseHold, TRADE_LIMITS, tradeEditsKey, tradeSearchesKey } from './rules'
import { readCursor, matchPeople, readPerson, soulsOf, summarizeSouls } from './store'
import { changeList, type Refusal } from './write'

type Env = Record<string, string | undefined>

export type TradeDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
  /** Las almas que se pueden cambiar; por defecto, de la caché (souls-cache.ts). */
  souls?: () => Promise<number[]>
}

type Context = {
  db: Drizzle
  memberId: string
  premium: boolean
  now: Date
  /** La hora de verdad en cada momento: una escritura la mira con sus cerrojos ya puestos. */
  clock: () => number
  souls: number[]
}

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': 'private, no-store', ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}
const badRequest = () => reply(400, { error: 'bad_request' })
const notFound = () => reply(404, { error: 'not_found' })
const unknownSoul = () => reply(404, { error: 'unknown_soul' })
const rateLimited = (windowMs: number) =>
  reply(429, { error: 'rate_limited' }, { 'Retry-After': String(Math.ceil(windowMs / 1000)) })

const cachedSouls = async () => (await import('./souls-cache')).readTradeSouls()

/** Lo común a todas: interruptor, Origin en las escrituras, sesión y la respuesta a un fallo. */
async function guarded(
  request: Request,
  deps: TradeDeps,
  run: (context: Context) => Promise<Response>,
): Promise<Response> {
  const env = deps.env ?? process.env
  if (!tradesEnabled(env)) return reply(404)
  try {
    if (request.method !== 'GET' && !originIsOurs(request, env)) return reply(403)
    const db = deps.db ?? (await memberDb())
    const clock = deps.now ?? Date.now
    const now = new Date(clock())
    const viewer = await getViewer(request.headers, { auth: deps.auth, db, now })
    if (!viewer.signedIn) return reply(401)
    const { memberId, premium } = viewer
    const souls = await (deps.souls ?? cachedSouls)()
    return await run({ db, memberId, premium, now, clock, souls })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** El personaje que se nombra, suyo, o el principal: `null` si no es suyo, y 400 si no es un id. */
async function characterOf(
  { db, memberId }: Context,
  profileId: string | undefined,
): Promise<Profile | Response> {
  if (profileId !== undefined && !isUuid(profileId)) return badRequest()
  return (await profileOf(memberId, profileId, db)) ?? notFound()
}

const params = (request: Request) => new URL(request.url).searchParams
const named = (request: Request) => params(request).get('profile') ?? undefined

/**
 * Lo mismo para mirar a otros: con `profile`, ese personaje suyo. Los intercambios son entre
 * personajes de un servidor; sin uno, no hay a quién enseñar (409, y el navegador se lo pregunta).
 */
async function viewerOf(context: Context, request: Request) {
  const profile = await characterOf(context, named(request))
  if (profile instanceof Response) return profile
  if (!profile.server) return reply(409, { error: 'server_required' })
  const { memberId, premium } = context
  return { memberId, premium, profileId: profile.id, server: profile.server }
}

/** Las dos lecturas que buscan entre toda la gente del servidor cuentan juntas. */
const spendsSearch = ({ db, memberId, now }: Context) =>
  takeLimit(db, tradeSearchesKey(memberId), TRADE_LIMITS.search, now.getTime())

/**
 * GET /api/intercambios/resumen?profile=: para la lista de almas, cuántas personas ofrecen cada una,
 * con cuántas se encaja y las caras de tres. Una petición por página. Sin servidor no es un fallo:
 * `server` va vacío y no hay nadie.
 */
export function handleTradeSummary(request: Request, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const profile = await characterOf(context, named(request))
    if (profile instanceof Response) return profile
    const { id: profileId, server } = profile
    if (!server) return reply(200, { server: null, offers: {}, fits: 0, faces: [] })
    if (!(await spendsSearch(context))) return rateLimited(TRADE_LIMITS.search.windowMs)
    const { db, memberId, premium } = context
    const viewer = { memberId, premium, profileId, server }
    return reply(200, { server, ...(await summarizeSouls(db, viewer, context)) })
  })
}

/**
 * GET /api/intercambios/gente?profile=&alma=&cursor=: gente con la que cambiar, la que más encaja
 * primero; con `alma`, solo quien ofrece esa. `fits`, cuánta encaja, va en la primera página.
 */
export function handleTradePeople(request: Request, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const wanted = params(request).get('alma')
    const cursor = params(request).get('cursor')
    if ((wanted && !/^\d{1,9}$/.test(wanted)) || (cursor && !readCursor(cursor))) {
      return badRequest()
    }
    const soul = wanted ? Number(wanted) : undefined
    if (soul !== undefined && !context.souls.includes(soul)) return unknownSoul()
    const viewer = await viewerOf(context, request)
    if (viewer instanceof Response) return viewer
    if (!(await spendsSearch(context))) return rateLimited(TRADE_LIMITS.search.windowMs)
    const { souls, now } = context
    const page = await matchPeople(context.db, viewer, { souls, now, soul, after: cursor })
    const { people, next, fits } = page
    return reply(200, { people, next, ...(!cursor && { fits }) })
  })
}

/**
 * GET /api/intercambios/gente/[profileId]?profile=: todo lo que ofrece una persona. Una que quien
 * mira no puede ver responde lo mismo que una que nunca existió.
 */
export function handleTradePerson(
  request: Request,
  profileId: string,
  deps: TradeDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const viewer = await viewerOf(context, request)
    if (viewer instanceof Response) return viewer
    const person = await readPerson(context.db, viewer, profileId, context)
    return person ? reply(200, person) : notFound()
  })
}

/**
 * Las repetidas de un personaje propio: si las ofrece y, de cada una, cuántas tiene, se guarda,
 * prometió y ofrece. Con el Premium terminado siguen aquí, aunque nadie más las vea.
 */
async function ownList({ db, souls, now }: Context, { id, server }: Profile): Promise<Response> {
  const [listed, counts] = await Promise.all([
    db
      .select({ id: memberTradeList.profileId })
      .from(memberTradeList)
      .where(eq(memberTradeList.profileId, id)),
    soulsOf(db, id, souls, now),
  ])
  return reply(200, {
    profileId: id,
    server,
    listed: listed.length > 0,
    souls: souls.flatMap((monsterId) => {
      const soul = counts.get(monsterId)
      return soul && soul.count > 1 ? [{ monsterId, ...soul }] : []
    }),
  })
}

/** GET /api/intercambios/lista?profile=: lo que ofrece un personaje propio. */
export function handleTradeList(request: Request, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const profile = await characterOf(context, named(request))
    return profile instanceof Response ? profile : ownList(context, profile)
  })
}

const STATUS: Record<Refusal, number> = {
  not_found: 404,
  blocked: 403,
  premium_required: 403,
  character_required: 409,
  server_required: 409,
}

/**
 * PUT /api/intercambios/lista `{ profileId?, listed?, hold?: { monsterId, quantity } }`: ofrece o
 * deja de ofrecer las repetidas de un personaje, o se guarda unas cuantas de un alma. Responde cómo
 * queda la lista.
 */
export function handleTradeListChange(request: Request, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['profileId', 'listed', 'hold'])
    if (fields instanceof Response) return fields
    const { profileId, listed } = fields
    const hold = fields.hold === undefined ? undefined : parseHold(fields.hold)
    if (
      (profileId !== undefined && typeof profileId !== 'string') ||
      (listed !== undefined && typeof listed !== 'boolean') ||
      hold === null ||
      (listed === undefined && !hold)
    ) {
      return badRequest()
    }
    const { db, memberId, now, clock } = context
    if (!(await takeLimit(db, tradeEditsKey(memberId), TRADE_LIMITS.edit, now.getTime()))) {
      return rateLimited(TRADE_LIMITS.edit.windowMs)
    }
    if (hold && !context.souls.includes(hold.monsterId)) return unknownSoul()
    const profile = await characterOf(context, profileId)
    if (profile instanceof Response) return profile
    const error = await changeList(db, memberId, profile.id, { listed, hold }, clock)
    return error ? reply(STATUS[error], { error }) : ownList(context, profile)
  })
}
