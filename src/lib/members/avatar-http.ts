// Los manejadores de /api/cuenta/avatar (S6): GET sirve la imagen subida a su dueño, POST la
// sube (el cuerpo son los bytes de la imagen) y DELETE la quita. Orden de las comprobaciones,
// de la más barata a la más cara: cuentas encendidas (404), Origin en POST y DELETE (403),
// sesión (401), límite de subidas (429), tipo y tamaño (415, 413) y contenido (400). Solo la
// sirve a su dueño: la URL lleva la versión, así que puede quedarse en la caché del navegador.

import { takeLimit } from './account-http'
import { memberAuthOptions } from './auth'
import {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  avatarOf,
  avatarUrl,
  deleteAvatar,
  processAvatar,
  saveAvatar,
} from './avatar'
import { membersEnabled } from './flags'
import { replyToFailure } from './gone'
import { getViewer, memberDb, type Drizzle, type ViewerDeps } from './viewer'

type Env = Record<string, string | undefined>

export type AvatarDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
}

const NO_STORE = 'private, no-store'
/** Diez cambios cada diez minutos: de sobra para probar varias imágenes, poco para abusar. */
export const AVATAR_LIMIT = { max: 10, windowMs: 10 * 60_000 } as const

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}

/** Un POST o DELETE vale solo si su Origin es el del sitio: sin Origin o con otro, no (CSRF). */
function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  if (origin === null) return false
  return origin === new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}

/** El cuerpo como bytes, sin leer más de `AVATAR_MAX_BYTES`: `null` si se pasa. */
async function readImage(request: Request): Promise<Buffer | null> {
  const declared = request.headers.get('content-length')
  if (declared !== null && Number(declared) > AVATAR_MAX_BYTES) return null
  if (!request.body) return Buffer.alloc(0)
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > AVATAR_MAX_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

/** Origin, sesión y límite: lo común a subir y quitar. */
async function prepare(
  request: Request,
  deps: AvatarDeps,
): Promise<{ memberId: string; db: Drizzle } | Response> {
  const env = deps.env ?? process.env
  if (!originIsOurs(request, env)) return reply(403)
  const db = deps.db ?? (await memberDb())
  const viewer = await getViewer(request.headers, { auth: deps.auth, db })
  if (!viewer.signedIn) return reply(401)
  const now = (deps.now ?? Date.now)()
  if (!(await takeLimit(db, `avatar:${viewer.memberId}`, AVATAR_LIMIT, now))) {
    return reply(
      429,
      { error: 'rate_limited' },
      { 'Retry-After': String(AVATAR_LIMIT.windowMs / 1000) },
    )
  }
  return { memberId: viewer.memberId, db }
}

/** GET /api/cuenta/avatar: la imagen del miembro de la sesión, o 404 si no subió ninguna. */
export async function handleAvatarGet(request: Request, deps: AvatarDeps = {}): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const db = deps.db ?? (await memberDb())
    const viewer = await getViewer(request.headers, { auth: deps.auth, db })
    if (!viewer.signedIn) return reply(401)
    const avatar = await avatarOf(db, viewer.memberId)
    if (!avatar) return reply(404)
    const asked = new URL(request.url).searchParams.get('v')
    return new Response(new Uint8Array(avatar.image), {
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        // Con la versión actual en la URL, la imagen no cambia nunca; sin ella, no se guarda.
        'Cache-Control':
          asked === avatar.version ? 'private, max-age=31536000, immutable' : NO_STORE,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** POST /api/cuenta/avatar: sube la imagen (PNG, JPEG o WebP de hasta 2 MB). */
export async function handleAvatarPost(request: Request, deps: AvatarDeps = {}): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const ready = await prepare(request, deps)
    if (ready instanceof Response) return ready
    const type = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
    if (!type || !(AVATAR_TYPES as readonly string[]).includes(type)) {
      return reply(415, { error: 'unsupported_type' })
    }
    const bytes = await readImage(request)
    if (bytes === null) return reply(413, { error: 'too_large' })
    const image = bytes.byteLength > 0 ? await processAvatar(bytes) : null
    if (!image) return reply(400, { error: 'invalid_image' })
    const version = await saveAvatar(ready.db, ready.memberId, image)
    return reply(200, { avatar: avatarUrl(version) })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** DELETE /api/cuenta/avatar: quita la imagen; la cuenta vuelve a la cabeza del personaje. */
export async function handleAvatarDelete(
  request: Request,
  deps: AvatarDeps = {},
): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const ready = await prepare(request, deps)
    if (ready instanceof Response) return ready
    await deleteAvatar(ready.db, ready.memberId)
    return reply(204)
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}
