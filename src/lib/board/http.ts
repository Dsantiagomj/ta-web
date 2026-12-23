// Los manejadores de /api/tablero (C1). Todos piden cuenta: sin sesión no se sabe ni que el tablero
// existe. Mismo orden que las demás rutas de miembros, de lo más barato a lo más caro: interruptor
// (404), Origin en las escrituras (403), sesión (401), lo que se pide (415, 413, 400), límite (429)
// y la base. Nada se guarda en una caché. Quién ve qué lo decide store.ts y quién puede qué,
// write.ts dentro de su transacción; aquí no se filtra nada después de leer.
import { captureException } from '@sentry/nextjs'

import { originIsOurs, readJson } from '@/lib/comments/http'
import { isReportReason } from '@/lib/comments/rules'
import { takeLimit } from '@/lib/members/account-http'
import { replyToFailure } from '@/lib/members/gone'
import { decodeCursor, isUuid } from '@/lib/members/page-cursor'
import { isServer } from '@/lib/members/servers'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from '@/lib/members/viewer'

import { announce, boardAnnouncer } from './announce'
import { boardEnabled } from './flag'
import {
  findTargets,
  matchingTargets,
  parsePlace,
  placesOf,
  placeView,
  targetInfo,
  targetKey,
  type BoardPlaces,
  type TargetInfo,
} from './places'
import {
  BOARD_LIMITS,
  TARGET_KINDS,
  parseLevel,
  parseMessageBody,
  parseNeeded,
  parsePostBody,
  parseTarget,
  type Target,
} from './rules'
import { mutePerson, mutedPeople, report, unmutePerson } from './safety'
import {
  listPosts,
  myPosts,
  openTargets,
  readConversation,
  readPost,
  serverOf,
  summarize,
  boardNews,
  type PostCard,
  type PostFilter,
} from './store'
import {
  changePost,
  createPost,
  deletePost,
  markRead,
  sendMessage,
  sweep,
  type Outcome,
  type PostChange,
  type Refusal,
} from './write'

type Env = Record<string, string | undefined>

export type BoardDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
  /** Lo publicado; por defecto, de la caché (places-cache.ts). */
  places?: () => Promise<BoardPlaces>
}

type Context = {
  db: Drizzle
  memberId: string
  now: number
  /** La hora de verdad en cada momento: una escritura la mira con sus cerrojos ya puestos. */
  clock: () => number
  places: () => Promise<BoardPlaces>
}

const NO_STORE = 'private, no-store'
const MAX_SEARCH = 100
const MAX_TARGETS = 12

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}
const badRequest = () => reply(400, { error: 'bad_request' })
const notFound = () => reply(404, { error: 'not_found' })

const cachedPlaces = async () => (await import('./places-cache')).readPlaces()

const SWEEP_EVERY_MS = 60 * 60_000
let nextSweep = 0

/**
 * La limpieza de lo viejo va con el uso, como mucho una vez por hora y proceso: así lo que toca
 * borrar se borra aunque nadie publique, sin un servicio aparte. Si falla, no estropea la petición.
 */
async function sweepNowAndThen(db: Drizzle, now: number): Promise<void> {
  if (now < nextSweep) return
  nextSweep = now + SWEEP_EVERY_MS
  try {
    await sweep(db, now)
  } catch (error) {
    captureException(error, { tags: { operation: 'board-sweep' } })
  }
}

/** Lo común a todas: interruptor, Origin en las escrituras, sesión y la respuesta a un fallo. */
async function guarded(
  request: Request,
  deps: BoardDeps,
  run: (context: Context) => Promise<Response>,
): Promise<Response> {
  const env = deps.env ?? process.env
  if (!boardEnabled(env)) return reply(404)
  try {
    if (request.method !== 'GET' && !originIsOurs(request, env)) return reply(403)
    const db = deps.db ?? (await memberDb())
    const clock = deps.now ?? Date.now
    const now = clock()
    const viewer = await getViewer(request.headers, { auth: deps.auth, db, now: new Date(now) })
    if (!viewer.signedIn) return reply(401)
    await sweepNowAndThen(db, now)
    const places = deps.places ?? cachedPlaces
    return await run({ db, memberId: viewer.memberId, now, clock, places })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** Lo que se busca, con su imagen y los sitios que lo piden; borrado, el nombre que tenía. */
type PostView = Omit<PostCard, 'target'> & { target: Target & TargetInfo }

function withTargets(posts: PostCard[], places: BoardPlaces): PostView[] {
  const info = targetInfo(
    places,
    posts.map(({ target }) => targetKey(target.kind, target.ref)),
  )
  return posts.map((post) => {
    const { kind, ref, name } = post.target
    const known = info.get(targetKey(kind, ref))
    return { ...post, target: { kind, ref, ...(known ?? { name, level: null, places: [] }) } }
  })
}

/**
 * GET /api/tablero?place=&server=&kind=&q=&cursor=: los anuncios abiertos. `place` es
 * `step:<stepId>` o `guide:<slug>`, y la primera página trae también cómo se llama y para qué se
 * puede buscar gente en él; sin él, el tablero entero.
 */
export function handleBoardList(request: Request, deps: BoardDeps = {}): Promise<Response> {
  return guarded(request, deps, async ({ db, memberId, now, places: load }) => {
    const params = new URL(request.url).searchParams
    const server = params.get('server') || undefined
    const kind = TARGET_KINDS.find((one) => one === params.get('kind'))
    const search = params.get('q')?.trim() ?? ''
    const place = parsePlace(params.get('place'))
    const after = decodeCursor(params.get('cursor'))
    if (
      (server && !isServer(server)) ||
      (params.get('kind') && !kind) ||
      search.length > MAX_SEARCH ||
      (params.get('place') && !place) ||
      (params.get('cursor') && !after)
    ) {
      return badRequest()
    }
    const places = await load()
    const filter: PostFilter = { kind, server }
    const here = place && placeView(places, place)
    if (place && !here) return notFound()
    if (here) filter.targets = here.targets
    if (search) {
      const found = matchingTargets(places, await openTargets(db, memberId, now, filter), search)
      filter.targets = found.map(({ targetKind, targetRef }) => ({
        kind: targetKind as Target['kind'],
        ref: targetRef,
      }))
    }
    const { posts, next } = await listPosts(db, memberId, now, { ...filter, after })
    return reply(200, {
      posts: withTargets(posts, places),
      next,
      ...(here && !after && { place: here }),
    })
  })
}

/**
 * GET /api/tablero/destinos?q=: para qué se puede publicar, por su nombre. Es lo que se elige en la
 * página del tablero, donde ningún paso ni guía lo dice.
 */
export function handleBoardTargets(request: Request, deps: BoardDeps = {}): Promise<Response> {
  return guarded(request, deps, async ({ places }) => {
    const search = new URL(request.url).searchParams.get('q')?.trim() ?? ''
    if (!search || search.length > MAX_SEARCH) return badRequest()
    return reply(200, { targets: findTargets(await places(), search, MAX_TARGETS) })
  })
}

/** GET /api/tablero/mios: tus anuncios y las conversaciones en las que estás. */
export function handleBoardMine(request: Request, deps: BoardDeps = {}): Promise<Response> {
  return guarded(request, deps, async ({ db, memberId, now, places }) => {
    const [posts, all] = await Promise.all([myPosts(db, memberId, now), places()])
    return reply(200, { posts: withTargets(posts, all) })
  })
}

/** GET /api/tablero/novedades: cuántas conversaciones tienen algo sin leer y lo último de ellas. */
export function handleBoardNews(request: Request, deps: BoardDeps = {}): Promise<Response> {
  return guarded(request, deps, async ({ db, memberId, now }) =>
    reply(200, await boardNews(db, memberId, now)),
  )
}

/** El anuncio y, solo para su gente, la conversación; `null` si no existe para quien mira. */
async function detail(
  { db, memberId, now, places }: Context,
  id: string,
  before: string | null = null,
) {
  const post = await readPost(db, memberId, id, now)
  if (!post) return null
  const [conversation, all] = await Promise.all([
    readConversation(db, memberId, post.id, before),
    places(),
  ])
  return { post: withTargets([post], all)[0], conversation }
}

/**
 * GET /api/tablero/[id]?before=: el anuncio y, solo para su gente, la conversación. Uno oculto,
 * caducado o de alguien bloqueado responde lo mismo que uno que nunca existió.
 */
export function handleBoardPost(
  request: Request,
  id: string,
  deps: BoardDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const before = new URL(request.url).searchParams.get('before')
    if (before && !decodeCursor(before)) return badRequest()
    const found = await detail(context, id, before)
    return found ? reply(200, found) : notFound()
  })
}

/**
 * GET /api/tablero/resumen?checklist=<slug> o ?guide=<slug>: cuántos buscan gente en cada paso (por
 * su stepId) o en la guía, en el servidor del personaje principal. Una petición por página.
 */
export function handleBoardSummary(request: Request, deps: BoardDeps = {}): Promise<Response> {
  return guarded(request, deps, async ({ db, memberId, now, places }) => {
    const params = new URL(request.url).searchParams
    const [checklist, guide] = [params.get('checklist'), params.get('guide')]
    if (Boolean(checklist) === Boolean(guide)) return badRequest()
    const wanted = placesOf(await places(), checklist ? { checklist } : { guide: guide! })
    if (!wanted) return notFound()
    const server = await serverOf(db, memberId)
    return reply(200, { server, places: await summarize(db, memberId, now, wanted, server) })
  })
}

const STATUS: Record<Exclude<Refusal, 'publish_limit' | 'message_limit'>, number> = {
  not_found: 404,
  blocked: 403,
  premium_required: 403,
  character_required: 409,
  character_fixed: 409,
  server_required: 409,
  level_required: 409,
  too_many_open: 409,
  already_posted: 409,
  closed: 409,
  full: 409,
}

const rateLimited = (windowMs: number) =>
  reply(429, { error: 'rate_limited' }, { 'Retry-After': String(Math.ceil(windowMs / 1000)) })

/**
 * La respuesta de una escritura: el `id` del anuncio y cómo quedó, o por qué no se pudo. Ya está
 * escrita: si releerla falla no se dice que falló, porque repetirla la haría dos veces.
 */
async function answer(context: Context, outcome: Outcome, status = 200): Promise<Response> {
  if (!outcome.ok) {
    if (outcome.error === 'publish_limit') return rateLimited(BOARD_LIMITS.publish.windowMs)
    if (outcome.error === 'message_limit') return rateLimited(BOARD_LIMITS.message.windowMs)
    // `post`: el anuncio que ya tiene para lo mismo.
    const { error, id } = outcome
    return reply(STATUS[error], { error, ...(id && { post: id }) })
  }
  const { id } = outcome
  const found = await detail({ ...context, now: context.clock() }, id).catch((error) => {
    captureException(error, { tags: { operation: 'board-read-back' } })
    return null
  })
  return reply(status, { id, ...found })
}

/** Todas las escrituras cuentan aquí, también las que no salen: nadie las prueba sin tope. */
const spendsEdit = ({ db, memberId, now }: Context) =>
  takeLimit(db, `board-edits:${memberId}`, BOARD_LIMITS.edit, now)

/** Un campo opcional: ausente, bien escrito, o `null` si no vale. */
const optional = <T>(value: unknown, parse: (value: unknown) => T | null): T | null | undefined =>
  value === undefined ? undefined : parse(value)
const asText = (value: unknown) => (typeof value === 'string' ? value : null)

/**
 * POST /api/tablero `{ kind, ref, profileId?, level?, needed, body }`: publica, solo con Premium.
 * `level` hace falta mientras el personaje no tenga el suyo guardado; dicho, lo corrige.
 */
export function handleBoardPublish(request: Request, deps: BoardDeps = {}): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['kind', 'ref', 'profileId', 'level', 'needed', 'body'])
    if (fields instanceof Response) return fields
    const target = parseTarget(fields.kind, fields.ref)
    const profileId = optional(fields.profileId, asText)
    const level = optional(fields.level, parseLevel)
    const needed = parseNeeded(fields.needed)
    const body = parsePostBody(fields.body)
    if (!target || profileId === null || level === null || !needed || !body) return badRequest()
    if (!(await spendsEdit(context))) return rateLimited(BOARD_LIMITS.edit.windowMs)
    const known = targetInfo(await context.places(), [targetKey(target.kind, target.ref)])
    const [info] = known.values()
    if (!info) return reply(404, { error: 'unknown_target' })
    const outcome = await createPost(
      context.db,
      context.memberId,
      { profileId, target, targetName: info.name, level, needed, body },
      context.clock,
    )
    return answer(context, outcome, 201)
  })
}

const CHANGES = ['renew', 'full', 'reopen'] as const

function parseChange({ action, personId }: Record<string, unknown>): PostChange | null {
  if (action === 'join' || action === 'remove')
    return typeof personId === 'string' ? { action, personId } : null
  const known = CHANGES.find((one) => one === action)
  return known && personId === undefined ? { action: known } : null
}

/**
 * PATCH /api/tablero/[id] `{ action }`, solo su autor: `renew` (con Premium), `full`, `reopen`,
 * y `join` y `remove` con `personId`, el personaje de alguien que respondió: lo suma al grupo o lo
 * quita sin bloquearlo.
 */
export function handleBoardChange(
  request: Request,
  id: string,
  deps: BoardDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['action', 'personId'])
    if (fields instanceof Response) return fields
    const change = parseChange(fields)
    if (!change) return badRequest()
    if (!(await spendsEdit(context))) return rateLimited(BOARD_LIMITS.edit.windowMs)
    const { db, memberId: by, clock } = context
    const outcome = await changePost(db, by, id, change, clock)
    if (outcome.ok) {
      await announce(db, {
        postId: id,
        by,
        ...('personId' in change && { personId: change.personId }),
      })
    }
    return answer(context, outcome)
  })
}

/** DELETE /api/tablero/[id]: su autor lo borra, con la conversación. */
export function handleBoardDelete(
  request: Request,
  id: string,
  deps: BoardDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    if (!(await spendsEdit(context))) return rateLimited(BOARD_LIMITS.edit.windowMs)
    const { db, memberId: by, clock } = context
    const tellThem = isUuid(id) ? await boardAnnouncer(db, { postId: id, by }) : null
    const outcome = await deletePost(db, by, id, clock)
    if (outcome.ok) tellThem?.()
    return outcome.ok ? reply(204) : notFound()
  })
}

/**
 * POST /api/tablero/[id]/mensajes `{ body, profileId?, level? }`: responde o sigue la conversación.
 * El personaje se elige la primera vez; después se escribe siempre con el mismo.
 */
export function handleBoardMessage(
  request: Request,
  id: string,
  deps: BoardDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['body', 'profileId', 'level'])
    if (fields instanceof Response) return fields
    const body = parseMessageBody(fields.body)
    const profileId = optional(fields.profileId, asText)
    const level = optional(fields.level, parseLevel)
    if (!body || profileId === null || level === null) return badRequest()
    if (!(await spendsEdit(context))) return rateLimited(BOARD_LIMITS.edit.windowMs)
    const outcome = await sendMessage(
      context.db,
      context.memberId,
      id,
      { body, profileId, level },
      context.clock,
    )
    if (outcome.ok) await announce(context.db, { postId: id, by: context.memberId })
    return answer(context, outcome, 201)
  })
}

/**
 * POST /api/tablero/[id]/visto `{ until }`: leída hasta ese momento, el `createdAt` del último
 * mensaje que se enseñó.
 */
export function handleBoardSeen(
  request: Request,
  id: string,
  deps: BoardDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    const fields = await readJson(request, ['until'])
    if (fields instanceof Response) return fields
    const until = typeof fields.until === 'string' ? Date.parse(fields.until) : NaN
    if (!(until > 0)) return badRequest()
    if (!(await spendsEdit(context))) return rateLimited(BOARD_LIMITS.edit.windowMs)
    const { db, memberId, now } = context
    return (await markRead(db, memberId, id, until, now)) ? reply(204) : notFound()
  })
}

/**
 * POST /api/tablero/[id]/reporte `{ reason, messageId? }`: reporta el anuncio o, con `messageId`, un
 * mensaje de su conversación. Repetirlo no cuenta dos veces y responde igual.
 */
export function handleBoardReport(
  request: Request,
  id: string,
  deps: BoardDeps = {},
): Promise<Response> {
  return guarded(request, deps, async ({ db, memberId, now, clock }) => {
    const fields = await readJson(request, ['reason', 'messageId'])
    if (fields instanceof Response) return fields
    const { reason } = fields
    const messageId = optional(fields.messageId, asText)
    if (!isReportReason(reason) || messageId === null) return badRequest()
    if (!(await takeLimit(db, `board-reports:${memberId}`, BOARD_LIMITS.report, now))) {
      return rateLimited(BOARD_LIMITS.report.windowMs)
    }
    return settled(await report(db, memberId, { postId: id, messageId, reason }, clock))
  })
}

/** Reportar o bloquear: hecho (sin decir si ya lo estaba), nada que hacerse a uno mismo, o nadie. */
const settled = (result: 'ok' | 'own' | 'not_found') =>
  result === 'ok' ? reply(204) : result === 'own' ? reply(403, { error: 'own' }) : notFound()

/** GET /api/tablero/bloqueos: a quién bloqueó quien pregunta, el último primero. */
export function handleBoardMutes(request: Request, deps: BoardDeps = {}): Promise<Response> {
  return guarded(request, deps, async ({ db, memberId }) =>
    reply(200, { people: await mutedPeople(db, memberId) }),
  )
}

/** PUT /api/tablero/bloqueos/[personId]: bloquea a la persona de ese personaje. */
export function handleBoardMute(
  request: Request,
  personId: string,
  deps: BoardDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    if (!(await spendsEdit(context))) return rateLimited(BOARD_LIMITS.edit.windowMs)
    const { db, memberId, now } = context
    return settled(await mutePerson(db, memberId, personId, now))
  })
}

/**
 * DELETE /api/tablero/bloqueos/[personId]: deshace ese bloqueo, por el personaje o por el `id` de la
 * lista, que sirve también si lo borraron; responde igual si no lo había.
 */
export function handleBoardUnmute(
  request: Request,
  personId: string,
  deps: BoardDeps = {},
): Promise<Response> {
  return guarded(request, deps, async (context) => {
    if (!(await spendsEdit(context))) return rateLimited(BOARD_LIMITS.edit.windowMs)
    await unmutePerson(context.db, context.memberId, personId)
    return reply(204)
  })
}
