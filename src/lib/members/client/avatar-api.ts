// La imagen de la cuenta desde el navegador (S6): subirla y quitarla con /api/cuenta/avatar. El
// tamaño y los tipos son los del servidor (avatar.ts los toma de aquí): el navegador avisa antes
// para no mandar un archivo que se va a rechazar.
import { ACCOUNT_CHANGED_EVENT } from '@/lib/site/account-events'

export { ACCOUNT_CHANGED_EVENT }

/** Lo más que pesa una imagen subida, antes de reducirla. */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

/** Los formatos que se aceptan; el servidor los vuelve a comprobar decodificando la imagen. */
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const

export type AvatarFailure =
  'unsupported_type' | 'too_large' | 'invalid_image' | 'rate_limited' | 'unauthorized' | 'generic'

/** Lo que se sabe sin subir el archivo: su tipo y su peso. */
export function checkAvatarFile(file: { type: string; size: number }): AvatarFailure | null {
  if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) return 'unsupported_type'
  if (file.size > AVATAR_MAX_BYTES) return 'too_large'
  return null
}

function failureOf(status: number): AvatarFailure {
  if (status === 415) return 'unsupported_type'
  if (status === 413) return 'too_large'
  if (status === 400) return 'invalid_image'
  if (status === 429) return 'rate_limited'
  if (status === 401) return 'unauthorized'
  return 'generic'
}

async function send(init: RequestInit): Promise<AvatarFailure | null> {
  try {
    const response = await fetch('/api/cuenta/avatar', { ...init, cache: 'no-store' })
    return response.ok ? null : failureOf(response.status)
  } catch {
    return 'generic'
  }
}

/** Sube el archivo tal cual (el cuerpo es la imagen); `null` si quedó guardada. */
export function uploadAvatar(file: File): Promise<AvatarFailure | null> {
  const local = checkAvatarFile(file)
  if (local) return Promise.resolve(local)
  return send({ method: 'POST', headers: { 'content-type': file.type }, body: file })
}

/** Quita la imagen subida: la cuenta vuelve a la cabeza del personaje. */
export function removeAvatar(): Promise<AvatarFailure | null> {
  return send({ method: 'DELETE' })
}

/** Avisa a la cabecera para que vuelva a pedir /api/me y pinte la imagen o el personaje nuevos. */
export function announceAccountChange(): void {
  window.dispatchEvent(new Event(ACCOUNT_CHANGED_EVENT))
}
