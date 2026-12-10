// Los perfiles de un miembro (PROG-4). El progreso cuelga de un perfil; todo miembro nace con
// el suyo por defecto (hook de auth.ts), y estas funciones cubren al que, por algún motivo, no
// lo tiene. Solo las importan manejadores de ruta y rutas dinámicas.
import { and, eq } from '@payloadcms/db-postgres/drizzle'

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
