// Los perfiles de un miembro (PROG-4). El progreso cuelga de un perfil; todo miembro nace con
// el suyo por defecto (hook de auth.ts), y estas funciones cubren al que, por algún motivo, no
// lo tiene. Solo las importan manejadores de ruta y rutas dinámicas.
import { and, count, eq, sql } from '@payloadcms/db-postgres/drizzle'

import { DEFAULT_PROFILE_NAME } from './auth'
import { memberProfile } from './schema'
import { memberDb, type Drizzle } from './viewer'

export type Profile = typeof memberProfile.$inferSelect

/**
 * El perfil por defecto del miembro; lo crea si falta. Seguro con peticiones a la vez: el
 * índice único parcial `member_profile_one_default_idx` deja pasar un solo insert, y quien
 * pierde la carrera lee el perfil del ganador.
 */
export async function ensureDefaultProfile(memberId: string, db?: Drizzle): Promise<Profile> {
  const conn = db ?? (await memberDb())
  const defaultOf = () =>
    conn
      .select()
      .from(memberProfile)
      .where(and(eq(memberProfile.memberId, memberId), eq(memberProfile.isDefault, true)))
  const [existing] = await defaultOf()
  if (existing) return existing
  await conn
    .insert(memberProfile)
    .values({ memberId, name: DEFAULT_PROFILE_NAME, isDefault: true })
    .onConflictDoNothing()
  const [profile] = await defaultOf()
  if (!profile) throw new Error('El perfil por defecto no existe tras crearlo')
  return profile
}

/**
 * El perfil que la petición nombra, solo si es del miembro: `null` para uno ajeno o
 * desconocido, sin distinguirlos. Sin nombre, el perfil por defecto.
 */
export async function profileOf(
  memberId: string,
  profileId: string | undefined,
  db?: Drizzle,
): Promise<Profile | null> {
  const conn = db ?? (await memberDb())
  if (profileId === undefined) return ensureDefaultProfile(memberId, conn)
  const [profile] = await conn
    .select()
    .from(memberProfile)
    .where(and(eq(memberProfile.id, profileId), eq(memberProfile.memberId, memberId)))
  return profile ?? null
}

/**
 * Cuántos personajes puede tener un miembro (S15). Hoy es 1 para todos; PREM-1 lo subirá para
 * Premium cuando se retome. Premium está en pausa: nada aquí lee derechos.
 */
export const PROFILE_LIMIT = 1

export const PROFILE_NAME_MAX = 40

/**
 * El nombre limpio (sin espacios a los lados, de 1 a 40 caracteres, con algo visible, sin
 * caracteres de control, separadores de línea ni controles bidireccionales) o `null` si no vale. Cuenta caracteres Unicode, no unidades UTF-16.
 */
export function parseProfileName(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const name = value.trim()
  const length = [...name].length
  if (length < 1 || length > PROFILE_NAME_MAX) return null
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(name)) return null
  // Los controles bidireccionales reordenan el texto que los rodea (U+202A–202E, U+2066–2069).
  if (/[\u202a-\u202e\u2066-\u2069]/u.test(name)) return null
  // Debe quedar algo visible: sin caracteres de formato (ancho cero, uniones…) ni espacios.
  if (name.replace(/[\p{Cf}\s]/gu, '') === '') return null
  return name
}

/**
 * Cambia el nombre y/o la clase (`breedId`, o `null` para quitarla) del personaje; lo que no
 * viene no se toca. La propiedad va en el WHERE, no en una lectura previa: el de otro miembro
 * no casa y devuelve `null`, igual que uno que no existe. El id de la clase ya llega validado
 * (`isBreedId`).
 */
export async function updateProfile(
  memberId: string,
  profileId: string,
  changes: { name?: string; breedId?: number | null },
  db?: Drizzle,
): Promise<Profile | null> {
  const conn = db ?? (await memberDb())
  const set: { name?: string; breedId?: number | null } = {}
  if (changes.name !== undefined) set.name = changes.name
  if (changes.breedId !== undefined) set.breedId = changes.breedId
  const [profile] = await conn
    .update(memberProfile)
    .set(set)
    .where(and(eq(memberProfile.id, profileId), eq(memberProfile.memberId, memberId)))
    .returning()
  return profile ?? null
}

/** Renombra el personaje (ver `updateProfile`). */
export const renameProfile = (
  memberId: string,
  profileId: string,
  { name }: { name: string },
  db?: Drizzle,
): Promise<Profile | null> => updateProfile(memberId, profileId, { name }, db)

export type CreateProfileResult =
  { ok: true; profile: Profile } | { ok: false; error: 'profile_limit' }

/**
 * Crea un personaje si el miembro no llegó al límite. Contar y crear van en una transacción
 * que antes bloquea la fila del miembro (`FOR UPDATE`): dos creaciones a la vez se ponen en
 * fila, y la segunda cuenta ya el personaje de la primera. Es más simple que una restricción
 * (el límite cambiará con Premium, y un índice único no admite «N» por plan) y no necesita
 * migración. El primero del miembro es el principal, como el que crea el alta.
 */
export async function createProfile(
  memberId: string,
  { name }: { name: string },
  db?: Drizzle,
): Promise<CreateProfileResult> {
  const conn = db ?? (await memberDb())
  return conn.transaction(async (tx) => {
    const locked = await tx.execute(sql`select id from member where id = ${memberId} for update`)
    if (locked.rows.length === 0) throw new Error('El miembro no existe')
    const [owned] = await tx
      .select({ total: count() })
      .from(memberProfile)
      .where(eq(memberProfile.memberId, memberId))
    if ((owned?.total ?? 0) >= PROFILE_LIMIT) return { ok: false, error: 'profile_limit' } as const
    const [profile] = await tx
      .insert(memberProfile)
      .values({ memberId, name, isDefault: (owned?.total ?? 0) === 0 })
      .returning()
    return { ok: true, profile: profile! } as const
  })
}
