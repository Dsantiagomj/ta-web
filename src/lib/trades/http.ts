// Los manejadores de /api/intercambios (C2). Todos piden cuenta. Mismo orden que las del tablero
// (board/http.ts), de lo más barato a lo más caro: interruptor (404), Origin en las escrituras
// (403), sesión (401), lo que se pide (415, 413, 400), límite (429) y la base. Nada se guarda en
// una caché. Quién ve a quién lo decide store.ts en su SQL, y quién puede qué, write.ts dentro de su
// transacción; aquí no se filtra nada después de leer.
import { eq } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'

import { readJson } from '@/lib/comments/http'
import { badRequest, conversationRoute, notFound } from '@/lib/conversations/http'
import { parseMessageBody, parseUntil } from '@/lib/conversations/rules'
import { reply } from '@/lib/http/reply'
import { decodeCursor, isUuid } from '@/lib/members/page-cursor'
import { profileOf, type Profile } from '@/lib/members/profiles'
import { overLimit } from '@/lib/members/rate-limit'
import type { RouteContext, RouteDeps } from '@/lib/members/route'
import { sweeper } from '@/lib/members/sweeper'
import { memberTradeList } from '@/lib/members/schema'

import { announce } from './announce'
import { tradesEnabled } from './flag'
import { markRead, sendMessage } from './messages'
import { myTrades, readTrade } from './mine'
import {
  changeTrade,
  counterOffer,
  makeOffer,
  sweep,
  type OfferOutcome,
  type OfferRefusal,
} from './offers'
import {
  isTradeReportReason,
  parseHold,
  parseNote,
  parseSide,
  SETTLE_ACTIONS,
  TRADE_ACTIONS,
  TRADE_LIMITS,
} from './rules'
import { answersDue, tradeNews } from './news'
import { reportTrade } from './safety'
import { settleTrade } from './settle'
import { FACES, readCursor, matchPeople, readPerson, soulsOf, summarizeSouls } from './store'
import { changeList, type Refusal } from './write'

export type TradeDeps = RouteDeps & {
  /** Las almas que se pueden cambiar; por defecto, de la caché (souls-cache.ts). */
  souls?: () => Promise<number[]>
}

type Context = Pick<RouteContext, 'db' | 'clock'> & {
  memberId: string
  premium: boolean
  now: Date
  souls: number[]
}

// Los topes son los de ./rules; aquí va la clave de cada uno.
const EDITS = { key: 'trade-edits', ...TRADE_LIMITS.edit }
const SEARCHES = { key: 'trade-searches', ...TRADE_LIMITS.search }
const READS = { key: 'trade-reads', ...TRADE_LIMITS.read }
const REPORTS = { key: 'trade-reports', ...TRADE_LIMITS.report }

const unknownSoul = () => reply(404, { error: 'unknown_soul' })

const cachedSouls = async () => (await import('./souls-cache')).readTradeSouls()

const sweepNowAndThen = sweeper('trades-sweep', sweep)

const guarded = (
  request: Request,
  deps: TradeDeps,
  run: (context: Context) => Promise<Response>,
): Promise<Response> =>
  conversationRoute(request, deps, { enabled: tradesEnabled, sweepNowAndThen }, async (context) => {
    const { db, viewer, clock } = context
    const { memberId, premium } = viewer
    const souls = await (deps.souls ?? cachedSouls)()
    return run({ db, memberId, premium, now: new Date(context.now), clock, souls })
  })

/** El personaje que se nombra, suyo, o el principal: `null` si no es suyo, y 400 si no es un id. */
async function characterOf(
  { db, memberId }: Context,
  profileId: string | undefined,
): Promise<Profile | Response> {
  if (profileId !== undefined && !isUuid(profileId)) return badRequest()
  return (await profileOf(memberId, profileId, db)) ?? notFound()
}

const spendsEdit = ({ db, memberId, now }: Context) => overLimit(db, memberId, EDITS, now.getTime())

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
  overLimit(db, memberId, SEARCHES, now.getTime())

const spendsRead = ({ db, memberId, now }: Context) => overLimit(db, memberId, READS, now.getTime())

/**
 * GET /api/intercambios/resumen?profile=: para la lista de almas, cuántas personas ofrecen cada una,
 * con cuántas se encaja y las caras de tres; `waiting`, las ofertas que esperan respuesta, y `kept`,
 * cuántas de cada repetida no ofrece aunque publique su lista (`null` si no la publica). Una petición
 * por página. Sin servidor no es un fallo: `server` va vacío y no hay nadie.
 */
export function handleTradeSummary(request: Request, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const profile = await characterOf(context, named(request))
    if (profile instanceof Response) return profile
    const { id: profileId, server } = profile
    const refused = await spendsSearch(context)
    if (refused) return refused
    const { db, memberId, premium, now } = context
    const [waiting, souls] = await Promise.all([
      answersDue(db, memberId, now, FACES),
      server
        ? summarizeSouls(db, { memberId, premium, profileId, server }, context)
        : { offers: {}, fits: 0, faces: [], kept: null },
    ])
    return reply(200, { server, waiting, ...souls })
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
    const refused = await spendsSearch(context)
    if (refused) return refused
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
    const refused = await spendsRead(context)
    if (refused) return refused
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
    const refused = await spendsRead(context)
    if (refused) return refused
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
    const { db, memberId, clock } = context
    const refused = await spendsEdit(context)
    if (refused) return refused
    if (hold && !context.souls.includes(hold.monsterId)) return unknownSoul()
    const profile = await characterOf(context, profileId)
    if (profile instanceof Response) return profile
    const error = await changeList(db, memberId, profile.id, { listed, hold }, clock)
    return error ? reply(STATUS[error], { error }) : ownList(context, profile)
  })
}

/** GET /api/intercambios/novedades: lo mismo que lleva /api/me, para ponerse al día sin recargar. */
export function handleTradeNews(request: Request, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const refused = await spendsRead(context)
    if (refused) return refused
    return reply(200, await tradeNews(context.db, context.memberId, context.now))
  })
}

/** GET /api/intercambios: los de la cuenta, con cualquiera de sus personajes (`myTrades`). */
export function handleMyTrades(request: Request, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const refused = await spendsRead(context)
    if (refused) return refused
    return reply(200, await myTrades(context.db, context.memberId, context.now))
  })
}

/**
 * GET /api/intercambios/[id]?before=: solo para sus dos personas; para las demás, no existe. Con
 * `before`, lo anterior de su conversación.
 */
export function handleTrade(request: Request, id: string, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const { db, memberId, now } = context
    const before = params(request).get('before')
    if (before && !decodeCursor(before)) return badRequest()
    const refused = await spendsRead(context)
    if (refused) return refused
    const trade = await readTrade(db, memberId, id, now, before)
    return trade ? reply(200, { trade }) : notFound()
  })
}

const OFFER_STATUS: Record<OfferRefusal, number> = {
  not_found: 404,
  blocked: 403,
  character_required: 409,
  server_required: 409,
  server_changed: 409,
  already_open: 409,
  too_many_open: 409,
  offer_limit: 429,
  souls_unavailable: 409,
  same_offer: 409,
  stale_round: 409,
  closed: 409,
  not_now: 409,
  message_limit: 429,
  list_full: 409,
}
/** De los que hacen esperar, cuánto. */
const WAIT_MS: Partial<Record<OfferRefusal, number>> = {
  offer_limit: TRADE_LIMITS.offer.windowMs,
  message_limit: TRADE_LIMITS.message.windowMs,
}

/**
 * La respuesta a una escritura, que si salió se le dice en vivo a la otra persona (announce.ts): el
 * intercambio como queda, también cuando no se pudo, para que la página enseñe lo que hay ahora. Lo guardado, guardado está: si falla leerlo, solo va su `id`,
 * porque repetir la petición lo haría dos veces. `progress`, lo que cambió en su lista: la página lo
 * aplica a su progreso.
 */
async function answer(
  { db, memberId, clock }: Context,
  outcome: OfferOutcome,
  { id = outcome.id, status = 200 }: { id?: string; status?: number } = {},
): Promise<Response> {
  if (outcome.ok && !outcome.quiet) {
    await announce(db, { id: outcome.id, by: memberId, now: clock() })
  }
  const read = async () => {
    if (!id || (!outcome.ok && outcome.error === 'not_found')) return undefined
    try {
      return (await readTrade(db, memberId, id, new Date(clock()))) ?? undefined
    } catch (error) {
      captureException(error, { tags: { operation: 'trade-read-back' } })
      return undefined
    }
  }
  const trade = await read()
  if (outcome.ok) return reply(status, { id: outcome.id, trade, progress: outcome.progress })
  const { error, missing } = outcome
  const wait = WAIT_MS[error]
  const headers = wait ? { 'Retry-After': String(Math.ceil(wait / 1000)) } : undefined
  return reply(OFFER_STATUS[error], { error, missing, trade }, headers)
}

/** Los dos lados y el mensaje de una oferta, o `null` si algo no vale. */
function parseOffer({ souls }: Context, fields: Record<string, unknown>) {
  const tradable = new Set(souls)
  const gives = parseSide(fields.gives, tradable)
  const gets = parseSide(fields.gets, tradable)
  const note = parseNote(fields.note)
  return gives && gets && note !== undefined ? { gives, gets, note } : null
}

const isRound = (value: unknown): value is number => Number.isInteger(value) && Number(value) > 0

/**
 * POST /api/intercambios `{ profileId?, to, gives, gets, note? }`: ofrece un cambio al personaje `to`.
 * Vale para cualquier cuenta.
 */
export function handleOffer(request: Request, deps: TradeDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['profileId', 'to', 'gives', 'gets', 'note'])
    if (fields instanceof Response) return fields
    const { profileId, to } = fields
    const offer = parseOffer(context, fields)
    if (
      !offer ||
      typeof to !== 'string' ||
      (profileId !== undefined && typeof profileId !== 'string')
    ) {
      return badRequest()
    }
    const refused = await spendsEdit(context)
    if (refused) return refused
    const profile = await characterOf(context, profileId)
    if (profile instanceof Response) return profile
    const { db, memberId, clock } = context
    const wanted = { ...offer, profileId: profile.id, to }
    const outcome = await makeOffer(db, memberId, wanted, clock)
    return answer(context, outcome, { status: 201 })
  })
}

/**
 * POST /api/intercambios/[id]/oferta `{ round, gives, gets, note? }`: una contraoferta a la ronda
 * `round`, de quien tiene el turno.
 */
export function handleCounterOffer(
  request: Request,
  id: string,
  deps: TradeDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['round', 'gives', 'gets', 'note'])
    if (fields instanceof Response) return fields
    const { round } = fields
    const offer = parseOffer(context, fields)
    if (!offer || !isRound(round)) return badRequest()
    const refused = await spendsEdit(context)
    if (refused) return refused
    const { db, memberId, clock } = context
    const outcome = await counterOffer(db, memberId, id, { ...offer, round }, clock)
    return answer(context, outcome, { id })
  })
}

/**
 * POST /api/intercambios/[id]/estado `{ round, action }`: acepta, rechaza, retira o cancela, y ya
 * aceptado, confirma que se hizo, lo deshace o dice que no se hizo. Siempre sobre lo que esa persona
 * vio (`round`).
 */
export function handleTradeState(
  request: Request,
  id: string,
  deps: TradeDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['round', 'action'])
    if (fields instanceof Response) return fields
    const { round } = fields
    const action = TRADE_ACTIONS.find((one) => one === fields.action)
    const settle = SETTLE_ACTIONS.find((one) => one === fields.action)
    if (!isRound(round)) return badRequest()
    const { db, memberId, clock } = context
    const run = action
      ? () => changeTrade(db, memberId, id, { action, round }, clock)
      : settle && (() => settleTrade(db, memberId, id, { action: settle, round }, clock))
    if (!run) return badRequest()
    const refused = await spendsEdit(context)
    if (refused) return refused
    return answer(context, await run(), { id })
  })
}

/** POST /api/intercambios/[id]/mensajes `{ body }`: escribe en la conversación. */
export function handleTradeMessage(
  request: Request,
  id: string,
  deps: TradeDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['body'])
    if (fields instanceof Response) return fields
    const body = parseMessageBody(fields.body)
    if (!body) return badRequest()
    const refused = await spendsEdit(context)
    if (refused) return refused
    const { db, memberId, clock } = context
    return answer(context, await sendMessage(db, memberId, id, body, clock), { id, status: 201 })
  })
}

/**
 * POST /api/intercambios/[id]/visto `{ until }`: leída hasta ese momento, el `at` de lo último que se
 * enseñó.
 */
export function handleTradeSeen(
  request: Request,
  id: string,
  deps: TradeDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['until'])
    if (fields instanceof Response) return fields
    const until = parseUntil(fields.until)
    if (until === null) return badRequest()
    const refused = await spendsEdit(context)
    if (refused) return refused
    const { db, memberId, now } = context
    return (await markRead(db, memberId, id, until, now.getTime())) ? reply(204) : notFound()
  })
}

/**
 * POST /api/intercambios/[id]/reporte `{ reason, eventId? }`: reporta a la otra persona o, con
 * `eventId`, algo que escribió. Repetirlo no cuenta dos veces y responde igual.
 */
export function handleTradeReport(
  request: Request,
  id: string,
  deps: TradeDeps = {},
): Promise<Response> {
  return guarded(request, deps, async ({ db, memberId, now, clock }) => {
    const fields = await readJson(request, ['reason', 'eventId'])
    if (fields instanceof Response) return fields
    const { reason, eventId } = fields
    if (!isTradeReportReason(reason) || (eventId !== undefined && typeof eventId !== 'string')) {
      return badRequest()
    }
    const refused = await overLimit(db, memberId, REPORTS, now.getTime())
    if (refused) return refused
    const result = await reportTrade(db, memberId, { tradeId: id, eventId, reason }, clock)
    if (result === 'own') return reply(403, { error: 'own' })
    return result === 'ok' ? reply(204) : notFound()
  })
}
