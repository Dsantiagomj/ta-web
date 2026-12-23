// Los perfiles (personajes) de un miembro (PROG-4). El progreso cuelga de un perfil. El alta ya
// no crea ninguno: el miembro crea su personaje en /cuenta/bienvenida, y si guarda progreso
// antes, `ensureDefaultProfile` le crea uno provisional sin clase que luego completa. Solo las
// importan manejadores de ruta y rutas dinámicas.
import {
  and,
  asc,
  count,
  desc,
  eq,
  isNotNull,
  isNull,
  sql,
  type SQL,
} from '@payloadcms/db-postgres/drizzle'

import { hasVisibleText } from '@/lib/text/visible'

import { DEFAULT_PROFILE_NAME } from './auth'
import type { Gender } from './breeds'
import { PREMIUM_PROFILE_LIMIT } from './client/character'
import { isPremium } from './entitlements'
import { MemberGoneError } from './gone'
import { memberEntitlement, memberProfile } from './schema'
import type { Server } from './servers'
import { memberDb, type Drizzle } from './viewer'

export type Profile = typeof memberProfile.$inferSelect

/**
 * Bloquea la fila del miembro hasta el final de la transacción y dice si existe. Todo lo que crea
 * personajes la toma antes de tocar `member_profile`: así las creaciones a la vez se ponen en fila
 * y nunca se esperan una a otra.
 */
async function lockMember(tx: Pick<Drizzle, 'execute'>, memberId: string): Promise<boolean> {
  const locked = await tx.execute(sql`select id from member where id = ${memberId} for update`)
  return locked.rows.length > 0
}

/**
 * El perfil por defecto del miembro; lo crea si falta. Seguro con peticiones a la vez, también
 * con `createProfile`: con la fila del miembro bloqueada, el índice único parcial
 * `member_profile_one_default_idx` deja pasar un solo insert, y quien llega después lee el perfil
 * que ya está.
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
  await conn.transaction(async (tx) => {
    if (!(await lockMember(tx, memberId))) throw new MemberGoneError()
    await tx
      .insert(memberProfile)
      .values({ memberId, name: DEFAULT_PROFILE_NAME, isDefault: true })
      .onConflictDoNothing()
  })
  const [profile] = await defaultOf()
  // Recién creado y ya no está: la cuenta se borró entre medias, y el personaje con ella.
  if (!profile) throw new MemberGoneError()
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
 * Cuántos personajes puede crear un miembro sin Premium (S15). Con Premium (S23), hasta
 * `PREMIUM_PROFILE_LIMIT`.
 */
export const PROFILE_LIMIT = 1

/** Si el miembro tiene Premium en `now`, leído de sus derechos con la conexión dada. */
async function premiumAt(conn: Drizzle, memberId: string, now: Date): Promise<boolean> {
  const rights = await conn
    .select({
      status: memberEntitlement.status,
      currentPeriodEnd: memberEntitlement.currentPeriodEnd,
    })
    .from(memberEntitlement)
    .where(eq(memberEntitlement.memberId, memberId))
  return isPremium(rights, now)
}

/**
 * El único personaje en el que el miembro puede escribir sin Premium (S23): el más antiguo, y
 * en un empate de milisegundos el principal. Con Premium no hay uno solo: devuelve `null`
 * (todos se pueden escribir). `null` también si el miembro no tiene personajes.
 */
export async function writableProfileId(
  memberId: string,
  premium: boolean,
  db?: Drizzle,
): Promise<string | null> {
  if (premium) return null
  const conn = db ?? (await memberDb())
  const [first] = await conn
    .select({ id: memberProfile.id })
    .from(memberProfile)
    .where(eq(memberProfile.memberId, memberId))
    // `created_at` guarda milisegundos: en un empate gana el principal, que es el primero creado.
    .orderBy(asc(memberProfile.createdAt), desc(memberProfile.isDefault), asc(memberProfile.id))
    .limit(1)
  return first?.id ?? null
}

/**
 * Si el miembro puede escribir en ese personaje suyo (S23). Con Premium, en todos. Sin Premium
 * (nunca lo tuvo o se le venció), solo en el primero que creó, el más antiguo: los demás quedan
 * de solo lectura hasta que renueve. No comprueba la propiedad; quien llama ya lo hizo.
 */
export async function canWriteProfile(
  memberId: string,
  profileId: string,
  premium: boolean,
  db?: Drizzle,
): Promise<boolean> {
  if (premium) return true
  return (await writableProfileId(memberId, premium, db)) === profileId
}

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
  return hasVisibleText(name) ? name : null
}

/** Lo que se puede cambiar de un personaje; `null` quita la clase, el sexo o el servidor. */
export type ProfileChanges = {
  name?: string
  breedId?: number | null
  gender?: Gender | null
  server?: Server | null
}

/**
 * Un personaje con clase (creado) lleva servidor. Esto es lo que la fila tiene que cumplir para
 * que el cambio la deje así: `undefined` si no hay nada que mirar. Un cambio que no toca la clase
 * ni el servidor pasa siempre: uno de antes de esta regla, sin servidor, se puede renombrar.
 */
function serverRule({ breedId, server }: ProfileChanges): SQL | undefined {
  if (breedId === undefined && server === undefined) return undefined
  // Queda sin clase, o llega con su servidor.
  if (breedId === null || server) return undefined
  if (server === undefined) return isNotNull(memberProfile.server)
  return breedId === undefined ? isNull(memberProfile.breedId) : sql`false`
}

export type UpdateProfileResult =
  { ok: true; profile: Profile } | { ok: false; error: 'not_found' | 'missing_server' }

/**
 * Cambia el nombre, la clase, el sexo y/o el servidor del personaje; lo que no viene no se
 * toca. La propiedad y `serverRule` van en el WHERE, no en una lectura previa, así que dos
 * cambios a la vez tampoco dejan una clase sin servidor. El de otro miembro da `not_found`, igual
 * que uno que no existe. Los valores ya llegan validados (`isBreedId`, `isGender`, `isServer`).
 */
export async function updateProfile(
  memberId: string,
  profileId: string,
  changes: ProfileChanges,
  db?: Drizzle,
): Promise<UpdateProfileResult> {
  const conn = db ?? (await memberDb())
  const set: ProfileChanges = {}
  if (changes.name !== undefined) set.name = changes.name
  if (changes.breedId !== undefined) set.breedId = changes.breedId
  if (changes.gender !== undefined) set.gender = changes.gender
  if (changes.server !== undefined) set.server = changes.server
  const [profile] = await conn
    .update(memberProfile)
    .set(set)
    .where(
      and(
        eq(memberProfile.id, profileId),
        eq(memberProfile.memberId, memberId),
        serverRule(changes),
      ),
    )
    .returning()
  if (profile) return { ok: true, profile }
  const owned = await profileOf(memberId, profileId, conn)
  return { ok: false, error: owned ? 'missing_server' : 'not_found' }
}

/** Renombra el personaje (ver `updateProfile`). */
export const renameProfile = (
  memberId: string,
  profileId: string,
  { name }: { name: string },
  db?: Drizzle,
): Promise<UpdateProfileResult> => updateProfile(memberId, profileId, { name }, db)

export type CreateProfileResult =
  | { ok: true; profile: Profile }
  | { ok: false; error: 'missing_server' | 'profile_limit' | 'premium_profile_limit' }

/**
 * Crea un personaje (nombre y, si vienen, clase, sexo y servidor) si el miembro no llegó al
 * límite de su plan en `now`: uno sin Premium, `PREMIUM_PROFILE_LIMIT` con Premium (S23, SA-10).
 * Quien ya lo pasa conserva todos los suyos; solo no crea otro. Leer los derechos, contar y crear van en una
 * transacción que antes bloquea la fila del miembro (`FOR UPDATE`): dos creaciones a la vez se
 * ponen en fila, y la segunda cuenta ya el personaje de la primera. Es más simple que una
 * restricción (un índice único no admite «N» por plan) y no necesita migración. El primero del
 * miembro es el principal.
 *
 * El provisional sin clase que `ensureDefaultProfile` deja al guardar progreso antes de crear el
 * personaje no cuenta como creado: si llega una clase (lo que hace creado a un personaje) y ese
 * provisional existe, se rellena con estos campos (mismo id, así el progreso guardado queda con
 * el personaje) en vez de negarse por el límite. Sin clase no se reclama: dos altas sin clase a
 * la vez no se pisan una a otra. Con clase hace falta el servidor: sin él, `missing_server`.
 */
export async function createProfile(
  memberId: string,
  fields: ProfileChanges & { name: string },
  db?: Drizzle,
  now: Date = new Date(),
): Promise<CreateProfileResult> {
  if (fields.breedId != null && !fields.server) return { ok: false, error: 'missing_server' }
  const conn = db ?? (await memberDb())
  return conn.transaction(async (tx) => {
    if (!(await lockMember(tx, memberId))) throw new MemberGoneError()
    if (fields.breedId != null) {
      const [placeholder] = await tx
        .select({ id: memberProfile.id })
        .from(memberProfile)
        .where(
          and(
            eq(memberProfile.memberId, memberId),
            eq(memberProfile.isDefault, true),
            isNull(memberProfile.breedId),
          ),
        )
      if (placeholder) {
        const [claimed] = await tx
          .update(memberProfile)
          .set({
            name: fields.name,
            breedId: fields.breedId,
            gender: fields.gender ?? null,
            server: fields.server ?? null,
          })
          .where(eq(memberProfile.id, placeholder.id))
          .returning()
        return { ok: true, profile: claimed! } as const
      }
    }
    const [owned] = await tx
      .select({ total: count() })
      .from(memberProfile)
      .where(eq(memberProfile.memberId, memberId))
    const total = owned?.total ?? 0
    if (total >= PROFILE_LIMIT) {
      if (!(await premiumAt(tx, memberId, now))) {
        return { ok: false, error: 'profile_limit' } as const
      }
      if (total >= PREMIUM_PROFILE_LIMIT) {
        return { ok: false, error: 'premium_profile_limit' } as const
      }
    }
    const [profile] = await tx
      .insert(memberProfile)
      .values({
        memberId,
        name: fields.name,
        breedId: fields.breedId ?? null,
        gender: fields.gender ?? null,
        server: fields.server ?? null,
        isDefault: total === 0,
        // La hora real del insert, ya con el bloqueo, no la del inicio de la transacción
        // (`now()`): así el más antiguo es siempre el primero que pasó, el principal, y
        // `canWriteProfile` no elige otro cuando varias creaciones van a la vez.
        createdAt: sql`clock_timestamp()`,
      })
      .returning()
    return { ok: true, profile: profile! } as const
  })
}
