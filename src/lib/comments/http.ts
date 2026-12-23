// Los manejadores de /api/comentarios (D-16, S20). Leer es público: la guía pide sus
// comentarios desde la isla del navegador (la página sigue siendo ISR). Escribir, editar,
// borrar y reportar piden sesión. Mismo orden de comprobaciones que profiles-http.ts, de la más
// barata a la más cara: cuentas encendidas (404), Origin (403), sesión (401), tipo y tamaño del
// cuerpo (415, 413), cuerpo (400), bloqueo (403), límite (429) y, ya con la base, lo demás.
// Solo se guarda una respuesta, en la CDN: el hilo público (handleCommentsGet), que no lee la
// cookie. Lo que depende de quién mira sale por handleMemberCommentsGet, `private, no-store`.

import { memberAuthOptions } from '@/lib/members/auth'
import { membersEnabled, membersMode } from '@/lib/members/flags'
import { replyToFailure } from '@/lib/members/gone'
import { readTextLimited } from '@/lib/http/body'
import { takeLimit } from '@/lib/members/account-http'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from '@/lib/members/viewer'

import {
  COMMENT_LIMIT,
  EDIT_LIMIT,
  REPORT_LIMIT,
  isReportReason,
  parseCommentBody,
  parseGuideId,
} from './rules'
import {
  commentAuthor,
  createComment,
  deleteOwnComment,
  editComment,
  isBlocked,
  isCommentId,
  listGuideComments,
  reportComment,
  type PublicComment,
} from './store'

type Env = Record<string, string | undefined>

export type CommentsDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
  /** Si la guía existe y está publicada; por defecto pregunta a Payload. */
  guidePublished?: (guideId: number) => Promise<boolean>
}

const NO_STORE = 'private, no-store'
/**
 * El hilo público en la CDN. El minuto es lo más que un comentario retirado (ocultado, borrado
 * o de alguien bloqueado) sigue saliendo a quien no ha entrado: Railway no vacía una dirección
 * sola, y vaciar el HTML entero (src/lib/site/cdn-purge.ts) tarda unos 40 segundos y no asegura
 * el JSON. Por eso no lleva stale-while-revalidate ni stale-if-error, que alargarían la copia.
 */
const PUBLIC_THREAD = 'public, max-age=0, s-maxage=60'
/** 1000 caracteres de 4 bytes y las comillas del JSON caben en 8 KiB. */
const MAX_BODY_BYTES = 8 * 1024

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}

const rateLimited = (windowMs: number) =>
  reply(429, { error: 'rate_limited' }, { 'Retry-After': String(Math.ceil(windowMs / 1000)) })

/** Un POST, PATCH o DELETE vale solo si su Origin es el del sitio (CSRF). También del tablero. */
export function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  if (origin === null) return false
  return origin === new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}

/** El cuerpo JSON como objeto, o la respuesta de error que toca. También del tablero. */
export async function readJson(
  request: Request,
  keys: readonly string[],
): Promise<Record<string, unknown> | Response> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return reply(415)
  }
  const text = await readTextLimited(request, MAX_BODY_BYTES)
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
  if (Object.keys(body).some((key) => !keys.includes(key))) {
    return reply(400, { error: 'invalid_body' })
  }
  return body as Record<string, unknown>
}

/** Si la guía existe y está publicada en Payload (también la usa /api/notas). */
export async function guidePublishedInPayload(guideId: number): Promise<boolean> {
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
  ])
  const payload = await getPayload({ config })
  const found = await payload.find({
    collection: 'quest-guides',
    where: { and: [{ id: { equals: guideId } }, { _status: { equals: 'published' } }] },
    depth: 0,
    limit: 1,
    pagination: false,
    select: {},
  })
  return found.docs.length > 0
}

/** Lo común de las escrituras: cuentas encendidas, Origin y sesión. */
async function signedIn(
  request: Request,
  deps: CommentsDeps,
): Promise<{ memberId: string; db: Drizzle; now: number; env: Env } | Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(env)) return reply(404)
  if (!originIsOurs(request, env)) return reply(403)
  const db = deps.db ?? (await memberDb())
  const viewer = await getViewer(request.headers, { auth: deps.auth, db })
  if (!viewer.signedIn) return reply(401)
  return { memberId: viewer.memberId, db, now: (deps.now ?? Date.now)(), env }
}

async function guarded(
  request: Request,
  deps: CommentsDeps,
  work: () => Promise<Response>,
): Promise<Response> {
  try {
    return await work()
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/**
 * GET /api/comentarios?guide=<id>&before=<cursor>: una página de comentarios publicados, la misma
 * para todos (S20.3: todo el mundo lee). La CDN la guarda sin mirar la cookie, así que aquí no se
 * lee nunca la sesión, ni para quien la tiene. En la beta cerrada no hay hilo público: 404.
 */
export function handleCommentsGet(request: Request, deps: CommentsDeps = {}): Promise<Response> {
  return guarded(request, deps, async () => {
    if (membersMode(deps.env ?? process.env) !== 'on') return reply(404)
    const params = new URL(request.url).searchParams
    const guideId = parseGuideId(params.get('guide'))
    if (guideId === null) return reply(400, { error: 'invalid_guide' })
    const page = await listGuideComments(deps.db ?? (await memberDb()), guideId, {
      before: params.get('before'),
      now: (deps.now ?? Date.now)(),
    })
    return reply(200, { ...page, viewer: { signedIn: false } }, { 'Cache-Control': PUBLIC_THREAD })
  })
}

/**
 * GET /api/comentarios/miembro?guide=<id>&before=<cursor>: el mismo hilo como lo ve quien ha
 * entrado, sin pasar por ninguna caché: cuáles son suyos y puede editar, cuáles reportó, con qué
 * nombre firma y si puede escribir. Sin sesión, 401.
 */
export function handleMemberCommentsGet(
  request: Request,
  deps: CommentsDeps = {},
): Promise<Response> {
  return guarded(request, deps, async () => {
    if (!membersEnabled(deps.env ?? process.env)) return reply(404)
    const params = new URL(request.url).searchParams
    const guideId = parseGuideId(params.get('guide'))
    if (guideId === null) return reply(400, { error: 'invalid_guide' })
    const db = deps.db ?? (await memberDb())
    const viewer = await getViewer(request.headers, { auth: deps.auth, db })
    if (!viewer.signedIn) return reply(401)
    const [page, author, blocked] = await Promise.all([
      listGuideComments(db, guideId, {
        viewerId: viewer.memberId,
        before: params.get('before'),
        now: (deps.now ?? Date.now)(),
      }),
      commentAuthor(db, viewer.memberId),
      isBlocked(db, viewer.memberId),
    ])
    return reply(200, { ...page, viewer: { signedIn: true, canWrite: !blocked, author } })
  })
}

/** POST /api/comentarios `{guideId, body}`: publica al momento (S20.1). */
export function handleCommentsPost(request: Request, deps: CommentsDeps = {}): Promise<Response> {
  return guarded(request, deps, async () => {
    const who = await signedIn(request, deps)
    if (who instanceof Response) return who
    const fields = await readJson(request, ['guideId', 'body'])
    if (fields instanceof Response) return fields
    const guideId = parseGuideId(fields.guideId)
    if (guideId === null) return reply(400, { error: 'invalid_guide' })
    const body = parseCommentBody(fields.body)
    if (body === null) return reply(400, { error: 'invalid_body' })
    const { db, memberId, now } = who
    if (await isBlocked(db, memberId)) return reply(403, { error: 'blocked' })
    // El límite antes de preguntar a Payload: ids inventados no dan consultas sin tope.
    if (!(await takeLimit(db, `comments:${memberId}`, COMMENT_LIMIT, now))) {
      return rateLimited(COMMENT_LIMIT.windowMs)
    }
    if (!(await (deps.guidePublished ?? guidePublishedInPayload)(guideId))) {
      return reply(404, { error: 'unknown_guide' })
    }
    const [row, author] = await Promise.all([
      createComment(db, { memberId, guideId, body }, now),
      commentAuthor(db, memberId),
    ])
    const comment: PublicComment = {
      id: row.id,
      author: author ?? { name: '', head: null },
      body,
      createdAt: row.createdAt.toISOString(),
      editedAt: null,
      mine: true,
      editable: true,
      reported: false,
    }
    return reply(201, { comment })
  })
}

/** PATCH /api/comentarios/[id] `{body}`: el autor lo edita en sus 15 minutos (S20.4). */
export function handleCommentPatch(
  request: Request,
  id: string,
  deps: CommentsDeps = {},
): Promise<Response> {
  return guarded(request, deps, async () => {
    const who = await signedIn(request, deps)
    if (who instanceof Response) return who
    if (!isCommentId(id)) return reply(404)
    if (!(await takeLimit(who.db, `comment-edits:${who.memberId}`, EDIT_LIMIT, who.now))) {
      return rateLimited(EDIT_LIMIT.windowMs)
    }
    const fields = await readJson(request, ['body'])
    if (fields instanceof Response) return fields
    const body = parseCommentBody(fields.body)
    if (body === null) return reply(400, { error: 'invalid_body' })
    const result = await editComment(
      who.db,
      { commentId: id, memberId: who.memberId, body },
      who.now,
    )
    if (result === 'not_found') return reply(404)
    if (result === 'too_late') return reply(409, { error: 'edit_window_closed' })
    return reply(200, { comment: { id, body, editedAt: new Date(who.now).toISOString() } })
  })
}

/** DELETE /api/comentarios/[id]: el autor lo borra cuando quiera (S20.4). */
export function handleCommentDelete(
  request: Request,
  id: string,
  deps: CommentsDeps = {},
): Promise<Response> {
  return guarded(request, deps, async () => {
    const who = await signedIn(request, deps)
    if (who instanceof Response) return who
    if (!isCommentId(id)) return reply(404)
    if (!(await takeLimit(who.db, `comment-edits:${who.memberId}`, EDIT_LIMIT, who.now))) {
      return rateLimited(EDIT_LIMIT.windowMs)
    }
    const removed = await deleteOwnComment(who.db, { commentId: id, memberId: who.memberId })
    return reply(removed ? 204 : 404)
  })
}

/**
 * POST /api/comentarios/[id]/reporte `{reason}`: reporta el comentario de otro (S20.1, S20.7).
 * Repetirlo no cuenta dos veces y responde igual.
 */
export function handleCommentReport(
  request: Request,
  id: string,
  deps: CommentsDeps = {},
): Promise<Response> {
  return guarded(request, deps, async () => {
    const who = await signedIn(request, deps)
    if (who instanceof Response) return who
    if (!isCommentId(id)) return reply(404)
    const fields = await readJson(request, ['reason'])
    if (fields instanceof Response) return fields
    if (!isReportReason(fields.reason)) return reply(400, { error: 'invalid_reason' })
    if (!(await takeLimit(who.db, `comment-reports:${who.memberId}`, REPORT_LIMIT, who.now))) {
      return rateLimited(REPORT_LIMIT.windowMs)
    }
    const result = await reportComment(
      who.db,
      { commentId: id, reporterId: who.memberId, reason: fields.reason },
      who.now,
    )
    if (result === 'not_found') return reply(404)
    if (result === 'own') return reply(403, { error: 'own_comment' })
    return reply(204)
  })
}
