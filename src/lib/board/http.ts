// Los manejadores de /api/tablero (C1). Todos piden cuenta: sin sesión no se sabe ni que el tablero
// existe. Mismo orden que las demás rutas de miembros, de lo más barato a lo más caro: interruptor
// (404), sesión (401), lo que se pide (400) y la base. Nada se guarda en una caché. Quién ve qué lo
// decide store.ts; aquí no se filtra nada después de leer.
import { replyToFailure } from '@/lib/members/gone'
import { decodeCursor } from '@/lib/members/page-cursor'
import { isServer } from '@/lib/members/servers'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from '@/lib/members/viewer'

import { boardEnabled } from './flag'
import {
  asTargets,
  matchingTargets,
  parsePlace,
  placesOf,
  placeTargets,
  targetInfo,
  targetKey,
  type BoardPlaces,
  type TargetInfo,
} from './places'
import { TARGET_KINDS, type Target } from './rules'
import {
  listPosts,
  myPosts,
  openTargets,
  readConversation,
  readPost,
  serverOf,
  summarize,
  type PostCard,
  type PostFilter,
} from './store'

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

type Context = { db: Drizzle; memberId: string; now: number; places: () => Promise<BoardPlaces> }

const NO_STORE = 'private, no-store'
const MAX_SEARCH = 100

function reply(status: number, body?: unknown): Response {
  const headers = { 'Cache-Control': NO_STORE }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}
const badRequest = () => reply(400, { error: 'bad_request' })
const notFound = () => reply(404, { error: 'not_found' })

const cachedPlaces = async () => (await import('./places-cache')).readPlaces()

/** Lo común a todas: interruptor, sesión y la respuesta a un fallo. */
async function guarded(
  request: Request,
  deps: BoardDeps,
  run: (context: Context) => Promise<Response>,
): Promise<Response> {
  if (!boardEnabled(deps.env ?? process.env)) return reply(404)
  try {
    const db = deps.db ?? (await memberDb())
    const now = (deps.now ?? Date.now)()
    const viewer = await getViewer(request.headers, { auth: deps.auth, db, now: new Date(now) })
    if (!viewer.signedIn) return reply(401)
    return await run({ db, memberId: viewer.memberId, now, places: deps.places ?? cachedPlaces })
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
 * `step:<stepId>` o `guide:<slug>`; sin él, el tablero entero.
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
    if (place) {
      const keys = placeTargets(places, place)
      if (!keys) return notFound()
      filter.targets = asTargets(keys)
    }
    if (search) {
      const found = matchingTargets(places, await openTargets(db, memberId, now, filter), search)
      filter.targets = found.map(({ targetKind, targetRef }) => ({
        kind: targetKind as Target['kind'],
        ref: targetRef,
      }))
    }
    const { posts, next } = await listPosts(db, memberId, now, { ...filter, after })
    return reply(200, { posts: withTargets(posts, places), next })
  })
}

/** GET /api/tablero/mios: tus anuncios y las conversaciones en las que estás. */
export function handleBoardMine(request: Request, deps: BoardDeps = {}): Promise<Response> {
  return guarded(request, deps, async ({ db, memberId, now, places }) => {
    const [posts, all] = await Promise.all([myPosts(db, memberId, now), places()])
    return reply(200, { posts: withTargets(posts, all) })
  })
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
  return guarded(request, deps, async ({ db, memberId, now, places }) => {
    const before = new URL(request.url).searchParams.get('before')
    if (before && !decodeCursor(before)) return badRequest()
    const post = await readPost(db, memberId, id, now)
    if (!post) return notFound()
    const [conversation, all] = await Promise.all([
      readConversation(db, memberId, post.id, before),
      places(),
    ])
    return reply(200, { post: withTargets([post], all)[0], conversation })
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
