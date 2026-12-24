// Los manejadores de /api/cuenta/avatar (S6): GET sirve la imagen subida a su dueño, POST la
// sube (el cuerpo son los bytes de la imagen) y DELETE la quita. Orden de las comprobaciones,
// de la más barata a la más cara: cuentas encendidas (404), Origin en POST y DELETE (403),
// sesión (401), límite de subidas (429), tipo y tamaño (415, 413) y contenido (400). Solo la
// sirve a su dueño: la URL lleva la versión, así que puede quedarse en la caché del navegador.

import { readBytesLimited } from '@/lib/http/body'
import { NO_STORE, reply } from '@/lib/http/reply'

import {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  avatarOf,
  avatarUrl,
  deleteAvatar,
  processAvatar,
  saveAvatar,
} from './avatar'
import { memberRoute, type RouteDeps } from './route'

export type AvatarDeps = RouteDeps

/** Diez cambios cada diez minutos: de sobra para probar varias imágenes, poco para abusar. */
export const AVATAR_LIMIT = { key: 'avatar', max: 10, windowMs: 10 * 60_000 } as const
const WRITE = { origin: true, limit: AVATAR_LIMIT }

/** GET /api/cuenta/avatar: la imagen del miembro de la sesión, o 404 si no subió ninguna. */
export function handleAvatarGet(request: Request, deps: AvatarDeps = {}): Promise<Response> {
  return memberRoute(request, deps, {}, async ({ db, memberId }) => {
    const avatar = await avatarOf(db, memberId)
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
  })
}

/** POST /api/cuenta/avatar: sube la imagen (PNG, JPEG o WebP de hasta 2 MB). */
export function handleAvatarPost(request: Request, deps: AvatarDeps = {}): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId }) => {
    const type = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
    if (!type || !(AVATAR_TYPES as readonly string[]).includes(type)) {
      return reply(415, { error: 'unsupported_type' })
    }
    const bytes = await readBytesLimited(request, AVATAR_MAX_BYTES)
    if (bytes === null) return reply(413, { error: 'too_large' })
    const image = bytes.byteLength > 0 ? await processAvatar(bytes) : null
    if (!image) return reply(400, { error: 'invalid_image' })
    const version = await saveAvatar(db, memberId, image)
    return reply(200, { avatar: avatarUrl(version) })
  })
}

/** DELETE /api/cuenta/avatar: quita la imagen; la cuenta vuelve a la cabeza del personaje. */
export function handleAvatarDelete(request: Request, deps: AvatarDeps = {}): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId }) => {
    await deleteAvatar(db, memberId)
    return reply(204)
  })
}
