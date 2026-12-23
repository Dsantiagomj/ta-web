// La imagen de cuenta que sube el miembro (S6). Se guarda en Postgres (`member_avatar`), no en
// R2: es una sola imagen pequeña por miembro, se borra en cascada con la cuenta y funciona igual
// en desarrollo y en las pruebas. Solo la importan manejadores de ruta.
import { randomBytes } from 'node:crypto'

import { eq } from '@payloadcms/db-postgres/drizzle'
import sharp from 'sharp'

import { memberAvatar } from './schema'
import type { Drizzle } from './viewer'

// El tamaño y los tipos viven en el módulo del navegador, que avisa antes de subir.
export { AVATAR_MAX_BYTES, AVATAR_TYPES } from './client/avatar-api'
/** El lado de la imagen guardada, en píxeles. */
export const AVATAR_SIZE = 256
const FORMATS = new Set(['png', 'jpeg', 'webp'])
/** Un límite de píxeles de entrada: una imagen pequeña en bytes y enorme al abrirla no pasa. */
const MAX_INPUT_PIXELS = 40_000_000

/**
 * La imagen lista para guardar: cuadrada de 256px, en WebP y sin metadatos (sharp no copia EXIF
 * ni ICC si no se le pide, y `rotate()` aplica antes la orientación de la cámara). `null` si el
 * contenido no es PNG, JPEG ni WebP, aunque la cabecera lo diga, o si no se puede leer. De una
 * imagen animada se queda el primer fotograma.
 */
export async function processAvatar(input: Buffer): Promise<Buffer | null> {
  try {
    const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
    const { format } = await image.metadata()
    if (!format || !FORMATS.has(format)) return null
    return await image
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' })
      .webp({ quality: 82 })
      .toBuffer()
  } catch {
    // El archivo lo elige el miembro: uno roto no es un fallo del sitio, y recibe su aviso.
    return null
  }
}

/** Guarda (o cambia) la imagen del miembro con una versión nueva, que va en su URL. */
export async function saveAvatar(db: Drizzle, memberId: string, image: Buffer): Promise<string> {
  const version = randomBytes(6).toString('base64url')
  const updatedAt = new Date()
  await db
    .insert(memberAvatar)
    .values({ memberId, image, version, updatedAt })
    .onConflictDoUpdate({ target: memberAvatar.memberId, set: { image, version, updatedAt } })
  return version
}

/** Quita la imagen del miembro; la cuenta vuelve a la cabeza de su personaje. */
export async function deleteAvatar(db: Drizzle, memberId: string): Promise<void> {
  await db.delete(memberAvatar).where(eq(memberAvatar.memberId, memberId))
}

/** La versión de la imagen del miembro, o `null` si no subió ninguna. */
export async function avatarVersionOf(db: Drizzle, memberId: string): Promise<string | null> {
  const [row] = await db
    .select({ version: memberAvatar.version })
    .from(memberAvatar)
    .where(eq(memberAvatar.memberId, memberId))
  return row?.version ?? null
}

/** La imagen del miembro con su versión y fecha, o `null` si no subió ninguna. */
export async function avatarOf(
  db: Drizzle,
  memberId: string,
): Promise<{ image: Buffer; version: string; updatedAt: Date } | null> {
  const [row] = await db
    .select({
      image: memberAvatar.image,
      version: memberAvatar.version,
      updatedAt: memberAvatar.updatedAt,
    })
    .from(memberAvatar)
    .where(eq(memberAvatar.memberId, memberId))
  return row ?? null
}

/** La URL de la imagen subida: solo la sirve a su dueño, y la versión rompe la caché al cambiar. */
export const avatarUrl = (version: string): string =>
  `/api/cuenta/avatar?v=${encodeURIComponent(version)}`
