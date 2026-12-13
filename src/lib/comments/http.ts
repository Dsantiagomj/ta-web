// Los manejadores de /api/comentarios (D-16, S20). Leer es público: la guía pide sus
// comentarios desde la isla del navegador (la página sigue siendo ISR). Escribir, editar,
// borrar y reportar piden sesión. Mismo orden de comprobaciones que profiles-http.ts, de la más
// barata a la más cara: cuentas encendidas (404), Origin (403), sesión (401), tipo y tamaño del
// cuerpo (415, 413), cuerpo (400), bloqueo (403), límite (429) y, ya con la base, lo demás.
// Ninguna respuesta se guarda en una caché.
import { captureException } from '@sentry/nextjs'

import { memberAuthOptions } from '@/lib/members/auth'
import { membersEnabled, membersMode } from '@/lib/members/flags'
import { takeLimit } from '@/lib/members/account-http'
import { RATE_LIMIT_WINDOW_MS, takeRateLimit } from '@/lib/members/progress'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from '@/lib/members/viewer'

import {
  COMMENT_LIMIT,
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

/** Un POST, PATCH o DELETE vale solo si su Origin es el del sitio (CSRF). */
function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  if (origin === null) return false
  return origin === new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}

/** El cuerpo JSON como objeto, o la respuesta de error que toca. */
async function readJson(
  request: Request,
  keys: readonly string[],
): Promise<Record<string, unknown> | Response> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return reply(415)
  }
  const declared = request.headers.get('content-length')
  if (declared !== null && Number(declared) > MAX_BODY_BYTES)
    return reply(413, { error: 'too_large' })
  const text = await request.text()
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) return reply(413, { error: 'too_large' })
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

async function guidePublishedInPayload(guideId: number): Promise<boolean> {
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

async function guarded(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work()
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}

/**
 * GET /api/comentarios?guide=<id>&before=<cursor>: una página de comentarios publicados y qué
 * puede hacer quien mira (S20.3: todo el mundo lee; con cuenta, escribe si no está bloqueado).
 * En la beta cerrada solo leen los que tienen sesión.
 */
export function handleCommentsGet(request: Request, deps: CommentsDeps = {}): Promise<Response> {
  return guarded(async () => {
    const env = deps.env ?? process.env
    if (!membersEnabled(env)) return reply(404)
    const params = new URL(request.url).searchParams
    const guideId = parseGuideId(params.get('guide'))
    if (guideId === null) return reply(400, { error: 'invalid_guide' })
    const db = deps.db ?? (await memberDb())
    const viewer = await getViewer(request.headers, { auth: deps.auth, db })
    // La beta es cerrada (AGENTS.md, Members): sin sesión no hay comentarios que leer.
    if (!viewer.signedIn && membersMode(env) === 'beta') return reply(404)
    const now = (deps.now ?? Date.now)()
    const page = await listGuideComments(db, guideId, {
      viewerId: viewer.signedIn ? viewer.memberId : undefined,
      before: params.get('before'),
      now,
    })
    if (!viewer.signedIn) return reply(200, { ...page, viewer: { signedIn: false } })
    const [author, blocked] = await Promise.all([
      commentAuthor(db, viewer.memberId),
      isBlocked(db, viewer.memberId),
    ])
    return reply(200, { ...page, viewer: { signedIn: true, canWrite: !blocked, author } })
  })
}

/** POST /api/comentarios `{guideId, body}`: publica al momento (S20.1). */
export function handleCommentsPost(request: Request, deps: CommentsDeps = {}): Promise<Response> {
  return guarded(async () => {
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
  return guarded(async () => {
    const who = await signedIn(request, deps)
    if (who instanceof Response) return who
    if (!isCommentId(id)) return reply(404)
    if (!(await takeRateLimit(who.db, who.memberId, who.now))) {
      return rateLimited(RATE_LIMIT_WINDOW_MS)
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
  return guarded(async () => {
    const who = await signedIn(request, deps)
    if (who instanceof Response) return who
    if (!isCommentId(id)) return reply(404)
    if (!(await takeRateLimit(who.db, who.memberId, who.now))) {
      return rateLimited(RATE_LIMIT_WINDOW_MS)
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
  return guarded(async () => {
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
