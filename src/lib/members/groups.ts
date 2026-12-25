// Checklists en grupo (PREM-7): crear un grupo, invitar con un enlace de 7 días, entrar, salir y
// leer quién va por qué paso. Los lee `groups-http.ts` (/api/grupos) y la página /grupo/<código>;
// solo los importan manejadores de ruta y rutas dinámicas, nunca una página ISR.
//
// Reglas (schema.ts, `memberGroup`): un grupo es de un personaje en una checklist; son 8 como
// máximo, el dueño incluido; una cuenta entra con un solo personaje y un personaje está en un
// solo grupo por checklist. El tope de 8 y el orden de las comprobaciones los hace cumplir este
// módulo (el grupo se bloquea con `FOR UPDATE` mientras se cuenta y se entra); lo demás, los
// índices únicos, que también cierran las carreras.
import { randomBytes } from 'node:crypto'

import { and, asc, desc, eq, inArray, sql } from '@payloadcms/db-postgres/drizzle'

import { breedById, breedImage, isGender } from './breeds'
import { isPremium } from './entitlements'
import { MemberGoneError } from './gone'
import { holdMember } from './locks'
import {
  memberEntitlement,
  memberGroup,
  memberGroupMember,
  memberProfile,
  memberProgress,
} from './schema'
import type { Drizzle } from './viewer'

/** Cuántas personas caben en un grupo, el dueño incluido. */
export const MAX_GROUP_MEMBERS = 8
/** Lo que dura un enlace de invitación desde que se crea o se cambia. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000

/** Un código de invitación: 16 caracteres seguros para una URL de 12 bytes al azar. */
export const newInviteCode = (): string => randomBytes(12).toString('base64url')

/** La forma de un código de invitación; lo demás no se busca en la base. */
export const isInviteCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{16}$/.test(value)

/** Lo que se sabe de una checklist de Payload para un grupo. */
export type ChecklistInfo = { id: number; slug: string; name: string; stepIds: string[] }

export type GroupMemberView = {
  profile: string
  name: string
  head: string | null
  owner: boolean
  you: boolean
  /** Los stepId de esa checklist que tiene hechos, en el orden de la checklist. */
  done: string[]
}

export type GroupView = {
  id: string
  /** Quien mira es el dueño. */
  owner: boolean
  /** El dueño no tiene Premium vigente: nadie nuevo entra y el enlace no se enseña. */
  paused: boolean
  max: typeof MAX_GROUP_MEMBERS
  members: GroupMemberView[]
  /** Solo para el dueño y mientras no está en pausa. */
  invite: { code: string; expiresAt: string } | null
}

/** La cabeza de la clase y el sexo de un personaje; sin clase, `null` (como /api/me). */
export function headOf(breedId: number | null, gender: string | null): string | null {
  const breed = breedById(breedId)
  return breed ? breedImage(breed, isGender(gender) ? gender : null) : null
}

/** Si el miembro tiene Premium en `now`: sus derechos con la misma regla de todo el sitio. */
export async function premiumOf(db: Drizzle, memberId: string, now: Date): Promise<boolean> {
  const rights = await db
    .select({
      status: memberEntitlement.status,
      currentPeriodEnd: memberEntitlement.currentPeriodEnd,
    })
    .from(memberEntitlement)
    .where(eq(memberEntitlement.memberId, memberId))
  return isPremium(rights, now)
}

/** El grupo en que ese personaje está para esa checklist, si lo hay. */
export async function groupIdOfProfile(
  db: Drizzle,
  profileId: string,
  checklistId: number,
): Promise<string | null> {
  const [row] = await db
    .select({ groupId: memberGroupMember.groupId })
    .from(memberGroupMember)
    .where(
      and(
        eq(memberGroupMember.profileId, profileId),
        eq(memberGroupMember.checklistId, checklistId),
      ),
    )
  return row?.groupId ?? null
}

/**
 * El grupo como lo ve `viewerMemberId`: el dueño primero y luego por entrada, cada uno con
 * cuáles de `stepIds` tiene hechos. Un paso cuenta si su fila `step` no está borrada y vale
 * `{ done: true }`; las filas de otras checklists o de otros tipos nunca salen. `null` si el
 * grupo no existe.
 */
export async function readGroupView(
  db: Drizzle,
  groupId: string,
  viewerMemberId: string,
  stepIds: readonly string[],
  now: Date,
): Promise<GroupView | null> {
  const [group] = await db.select().from(memberGroup).where(eq(memberGroup.id, groupId))
  if (!group) return null
  const [rows, paused] = await Promise.all([
    db
      .select({
        profile: memberGroupMember.profileId,
        memberId: memberGroupMember.memberId,
        name: memberProfile.name,
        breedId: memberProfile.breedId,
        gender: memberProfile.gender,
      })
      .from(memberGroupMember)
      .innerJoin(memberProfile, eq(memberProfile.id, memberGroupMember.profileId))
      .where(eq(memberGroupMember.groupId, groupId))
      .orderBy(asc(memberGroupMember.joinedAt), asc(memberGroupMember.profileId)),
    premiumOf(db, group.ownerMemberId, now).then((premium) => !premium),
  ])
  rows.sort(
    (a, b) =>
      Number(b.profile === group.ownerProfileId) - Number(a.profile === group.ownerProfileId),
  )

  const done = new Map<string, Set<string>>()
  if (stepIds.length > 0 && rows.length > 0) {
    const progress = await db
      .select({
        profileId: memberProgress.profileId,
        key: memberProgress.key,
        value: memberProgress.value,
      })
      .from(memberProgress)
      .where(
        and(
          inArray(
            memberProgress.profileId,
            rows.map((row) => row.profile),
          ),
          eq(memberProgress.kind, 'step'),
          eq(memberProgress.removed, false),
          inArray(memberProgress.key, [...stepIds]),
        ),
      )
    for (const row of progress) {
      if ((row.value as { done?: unknown } | null)?.done !== true) continue
      const keys = done.get(row.profileId)
      if (keys) keys.add(row.key)
      else done.set(row.profileId, new Set([row.key]))
    }
  }

  const isOwner = group.ownerMemberId === viewerMemberId
  return {
    id: group.id,
    owner: isOwner,
    paused,
    max: MAX_GROUP_MEMBERS,
    members: rows.map((row) => ({
      profile: row.profile,
      name: row.name,
      head: headOf(row.breedId, row.gender),
      owner: row.profile === group.ownerProfileId,
      you: row.memberId === viewerMemberId,
      done: stepIds.filter((id) => done.get(row.profile)?.has(id)),
    })),
    invite:
      isOwner && !paused
        ? { code: group.inviteCode, expiresAt: group.inviteExpiresAt.toISOString() }
        : null,
  }
}

// Las restricciones únicas de `member_group_member` (migración member_groups).
const PROFILE_CHECKLIST_INDEX = 'member_group_member_profile_checklist_idx'
const GROUP_MEMBER_INDEX = 'member_group_member_group_member_idx'
const GROUP_PROFILE_KEY = 'member_group_member_group_id_profile_id_pk'

/** El nombre de la restricción única que Postgres dice haber roto, o `null` si fue otro error. */
function uniqueViolation(error: unknown): string | null {
  for (let current = error; typeof current === 'object' && current !== null;) {
    const { code, constraint, cause } = current as {
      code?: unknown
      constraint?: unknown
      cause?: unknown
    }
    if (code === '23505') return typeof constraint === 'string' ? constraint : ''
    current = cause
  }
  return null
}

export type CreateGroupResult =
  { ok: true; groupId: string } | { ok: false; error: 'already_in_group' }

/**
 * Crea el grupo del personaje en la checklist, con el dueño dentro y un enlace nuevo de 7 días.
 * Un personaje que ya está en un grupo de esa checklist no crea otro: `already_in_group`.
 */
export async function createGroup(
  db: Drizzle,
  input: { memberId: string; profileId: string; checklistId: number },
  now: Date,
): Promise<CreateGroupResult> {
  try {
    return await db.transaction(async (tx) => {
      if (await groupIdOfProfile(tx, input.profileId, input.checklistId)) {
        return { ok: false, error: 'already_in_group' } as const
      }
      const [group] = await tx
        .insert(memberGroup)
        .values({
          checklistId: input.checklistId,
          ownerMemberId: input.memberId,
          ownerProfileId: input.profileId,
          inviteCode: newInviteCode(),
          inviteExpiresAt: new Date(now.getTime() + INVITE_TTL_MS),
        })
        .returning({ id: memberGroup.id })
      await tx.insert(memberGroupMember).values({
        groupId: group!.id,
        profileId: input.profileId,
        memberId: input.memberId,
        checklistId: input.checklistId,
      })
      return { ok: true, groupId: group!.id } as const
    })
  } catch (error) {
    // Dos altas a la vez del mismo personaje: gana una y la otra rompe el índice único.
    if (uniqueViolation(error) === PROFILE_CHECKLIST_INDEX) {
      return { ok: false, error: 'already_in_group' }
    }
    throw error
  }
}

/** Si ese miembro es el dueño del grupo. */
export async function isGroupOwner(
  db: Drizzle,
  groupId: string,
  memberId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: memberGroup.id })
    .from(memberGroup)
    .where(and(eq(memberGroup.id, groupId), eq(memberGroup.ownerMemberId, memberId)))
  return row !== undefined
}

/** «Cambiar el enlace»: otro código y 7 días más desde ahora. `null` si no es el dueño. */
export async function rotateInvite(
  db: Drizzle,
  groupId: string,
  ownerMemberId: string,
  now: Date,
): Promise<{ code: string; expiresAt: string } | null> {
  const [row] = await db
    .update(memberGroup)
    .set({ inviteCode: newInviteCode(), inviteExpiresAt: new Date(now.getTime() + INVITE_TTL_MS) })
    .where(and(eq(memberGroup.id, groupId), eq(memberGroup.ownerMemberId, ownerMemberId)))
    .returning({ code: memberGroup.inviteCode, expiresAt: memberGroup.inviteExpiresAt })
  return row ? { code: row.code, expiresAt: row.expiresAt.toISOString() } : null
}

/** Borra el grupo y, por cascada, a todos sus miembros. `false` si no es el dueño. */
export async function deleteGroup(
  db: Drizzle,
  groupId: string,
  ownerMemberId: string,
): Promise<boolean> {
  const removed = await db
    .delete(memberGroup)
    .where(and(eq(memberGroup.id, groupId), eq(memberGroup.ownerMemberId, ownerMemberId)))
    .returning({ id: memberGroup.id })
  return removed.length > 0
}

export type RemoveMemberResult = 'removed' | 'owner_cannot_leave' | 'not_found'

/**
 * El dueño saca a otro personaje, o cualquiera saca al suyo (salir). El personaje del dueño no
 * sale: borra el grupo. Quien no es dueño ni dueño del personaje no ve que exista: `not_found`.
 */
export async function removeMember(
  db: Drizzle,
  groupId: string,
  viewerMemberId: string,
  profileId: string,
): Promise<RemoveMemberResult> {
  const [row] = await db
    .select({
      memberId: memberGroupMember.memberId,
      ownerMemberId: memberGroup.ownerMemberId,
      ownerProfileId: memberGroup.ownerProfileId,
    })
    .from(memberGroupMember)
    .innerJoin(memberGroup, eq(memberGroup.id, memberGroupMember.groupId))
    .where(and(eq(memberGroupMember.groupId, groupId), eq(memberGroupMember.profileId, profileId)))
  if (!row) return 'not_found'
  if (row.ownerMemberId !== viewerMemberId && row.memberId !== viewerMemberId) return 'not_found'
  if (profileId === row.ownerProfileId) return 'owner_cannot_leave'
  await db
    .delete(memberGroupMember)
    .where(and(eq(memberGroupMember.groupId, groupId), eq(memberGroupMember.profileId, profileId)))
  return 'removed'
}

/** El grupo de un código de invitación (sin mirar si caducó), o `null`. */
export async function findGroupByCode(db: Drizzle, code: string) {
  const [group] = await db.select().from(memberGroup).where(eq(memberGroup.inviteCode, code))
  return group ?? null
}

export type JoinError = 'not_found' | 'member' | 'expired' | 'paused' | 'full' | 'already_in_group'
export type JoinResult =
  { ok: true; groupId: string; checklistId: number } | { ok: false; error: JoinError }

/**
 * Entra al grupo del código con ese personaje. Comprueba, en este orden: el código existe; esa
 * cuenta ya está en el grupo (`member`, con cualquier personaje); no caducó; el dueño sigue con
 * Premium (`paused`); queda sitio (`full`); el personaje no está en otro grupo de la checklist.
 * El grupo se bloquea mientras tanto: dos entradas a la vez no pasan de 8. Entrar no pide Premium.
 */
export async function joinGroup(
  db: Drizzle,
  input: { code: string; memberId: string; profileId: string },
  now: Date,
): Promise<JoinResult> {
  try {
    return await db.transaction(async (tx) => {
      const locked = await tx.execute(
        sql`select id from member_group where invite_code = ${input.code} for update`,
      )
      const groupId = (locked.rows[0] as { id: string } | undefined)?.id
      if (!groupId) return { ok: false, error: 'not_found' } as const
      const [group] = await tx.select().from(memberGroup).where(eq(memberGroup.id, groupId))
      if (!group) return { ok: false, error: 'not_found' } as const

      const present = await tx
        .select({ profileId: memberGroupMember.profileId, memberId: memberGroupMember.memberId })
        .from(memberGroupMember)
        .where(eq(memberGroupMember.groupId, groupId))
      if (present.some((row) => row.memberId === input.memberId)) {
        return { ok: false, error: 'member' } as const
      }
      if (group.inviteExpiresAt.getTime() <= now.getTime()) {
        return { ok: false, error: 'expired' } as const
      }
      if (!(await premiumOf(tx, group.ownerMemberId, now))) {
        return { ok: false, error: 'paused' } as const
      }
      if (present.length >= MAX_GROUP_MEMBERS) return { ok: false, error: 'full' } as const
      if (await groupIdOfProfile(tx, input.profileId, group.checklistId)) {
        return { ok: false, error: 'already_in_group' } as const
      }
      // Antes que el personaje, que la clave foránea de la fila miraría primero (locks.ts).
      if (!(await holdMember(tx, input.memberId))) throw new MemberGoneError()
      await tx.insert(memberGroupMember).values({
        groupId,
        profileId: input.profileId,
        memberId: input.memberId,
        checklistId: group.checklistId,
      })
      return { ok: true, groupId, checklistId: group.checklistId } as const
    })
  } catch (error) {
    // Dos entradas a la vez de la misma cuenta o del mismo personaje: el índice único decide.
    const constraint = uniqueViolation(error)
    if (constraint === PROFILE_CHECKLIST_INDEX) return { ok: false, error: 'already_in_group' }
    if (constraint === GROUP_MEMBER_INDEX || constraint === GROUP_PROFILE_KEY) {
      return { ok: false, error: 'member' }
    }
    throw error
  }
}

export type InvitationState = 'open' | 'expired' | 'full' | 'paused' | 'member'

export type Invitation = {
  checklistId: number
  /** El personaje del dueño: quien invita. */
  owner: { name: string; head: string | null }
  /** Las caras de quien ya está, el dueño primero. */
  faces: { name: string; head: string | null }[]
  count: number
  max: typeof MAX_GROUP_MEMBERS
  state: InvitationState
  /** Con qué personaje entró quien mira, si ya está. */
  joinedAs: string | null
}

/**
 * Lo que enseña /grupo/<código>: quién invita, quién hay y en qué estado está el enlace para
 * quien mira (`viewerProfileIds` son los personajes de su cuenta; sin sesión, ninguno). Mismo orden que `joinGroup`: ya dentro,
 * caducado, en pausa (sin decir por qué), lleno, abierto. `null` si el código no existe.
 */
export async function readInvitation(
  db: Drizzle,
  code: string,
  viewerProfileIds: readonly string[],
  now: Date,
): Promise<Invitation | null> {
  const group = await findGroupByCode(db, code)
  if (!group) return null
  const rows = await db
    .select({
      profile: memberGroupMember.profileId,
      memberId: memberGroupMember.memberId,
      name: memberProfile.name,
      breedId: memberProfile.breedId,
      gender: memberProfile.gender,
    })
    .from(memberGroupMember)
    .innerJoin(memberProfile, eq(memberProfile.id, memberGroupMember.profileId))
    .where(eq(memberGroupMember.groupId, group.id))
    .orderBy(asc(memberGroupMember.joinedAt), asc(memberGroupMember.profileId))
  rows.sort(
    (a, b) =>
      Number(b.profile === group.ownerProfileId) - Number(a.profile === group.ownerProfileId),
  )
  const face = (row: (typeof rows)[number]) => ({
    name: row.name,
    head: headOf(row.breedId, row.gender),
  })
  const ownerRow = rows.find((row) => row.profile === group.ownerProfileId)
  // Una cuenta está dentro con un solo personaje: basta con que uno de los suyos esté.
  const mine = rows.find((row) => viewerProfileIds.includes(row.profile))

  let state: InvitationState = 'open'
  if (mine) state = 'member'
  else if (group.inviteExpiresAt.getTime() <= now.getTime()) state = 'expired'
  else if (!(await premiumOf(db, group.ownerMemberId, now))) state = 'paused'
  else if (rows.length >= MAX_GROUP_MEMBERS) state = 'full'
  return {
    checklistId: group.checklistId,
    owner: ownerRow ? face(ownerRow) : { name: '', head: null },
    faces: rows.map(face),
    count: rows.length,
    max: MAX_GROUP_MEMBERS,
    state,
    joinedAs: mine?.name ?? null,
  }
}

/** Los grupos de una cuenta, con cualquiera de sus personajes; el último en que entró, primero. */
export const groupsOfMember = (
  db: Drizzle,
  memberId: string,
  limit: number,
): Promise<{ groupId: string; checklistId: number }[]> =>
  db
    .select({ groupId: memberGroupMember.groupId, checklistId: memberGroupMember.checklistId })
    .from(memberGroupMember)
    .where(eq(memberGroupMember.memberId, memberId))
    .orderBy(desc(memberGroupMember.joinedAt), desc(memberGroupMember.groupId))
    .limit(limit)

/** Los grupos del miembro para la exportación de su cuenta: nada de los demás miembros. */
export async function groupsForExport(
  db: Drizzle,
  memberId: string,
): Promise<{ checklistId: number; profileId: string; owner: boolean; joinedAt: Date }[]> {
  const rows = await db
    .select({
      checklistId: memberGroupMember.checklistId,
      profileId: memberGroupMember.profileId,
      ownerProfileId: memberGroup.ownerProfileId,
      joinedAt: memberGroupMember.joinedAt,
    })
    .from(memberGroupMember)
    .innerJoin(memberGroup, eq(memberGroup.id, memberGroupMember.groupId))
    .where(eq(memberGroupMember.memberId, memberId))
    .orderBy(asc(memberGroupMember.joinedAt), asc(memberGroupMember.profileId))
  return rows.map((row) => ({
    checklistId: row.checklistId,
    profileId: row.profileId,
    owner: row.profileId === row.ownerProfileId,
    joinedAt: row.joinedAt,
  }))
}
