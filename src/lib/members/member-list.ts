// La lista de todas las cuentas de la web para el panel («Cuentas de la web», /admin/miembros),
// con su Premium y hasta cuándo dura. Como grants.ts, comprueba otra vez que quien llama es
// administrador; solo la llama la vista. Los miembros no son una colección de Payload.
import { and, asc, count, desc, eq, ilike, inArray, or, sql } from '@payloadcms/db-postgres/drizzle'
import type { getPayload } from 'payload'

import { isAdminUser } from '@/collections/editorial-access'

import {
  PAST_DUE_GRACE_MS,
  isPremium,
  type EntitlementSource,
  type EntitlementStatus,
} from './entitlements'
import { GrantError, type GrantActor } from './grants'
import {
  member,
  memberAccount,
  memberBlock,
  memberDevice,
  memberEntitlement,
  memberProfile,
  memberSession,
} from './schema'

type Drizzle = Awaited<ReturnType<typeof getPayload>>['db']['drizzle']

/** Cuántas cuentas lleva cada página. */
export const PAGE_SIZE = 50

export type MemberFilter = 'all' | 'premium' | 'free' | 'blocked'
export type MemberSort = 'newest' | 'oldest' | 'lastSeen' | 'premiumEnd'

export type MemberEntitlementView = {
  id: string
  source: EntitlementSource
  plan: string
  status: EntitlementStatus
  currentPeriodEnd: Date | null
  /** Si este derecho da acceso ahora. */
  active: boolean
}

export type MemberSummary = {
  id: string
  name: string
  email: string
  createdAt: Date
  /** La última vez que entró o usó su sesión; `null` si no queda rastro. */
  lastSeenAt: Date | null
  /** Con qué entra: `google`, `discord`, `credential` (correo y clave). */
  providers: string[]
  /** Los personajes ya creados (con clase). */
  characters: number
  blocked: boolean
  premium: boolean
  /** Hasta cuándo es Premium ahora; `null` si no lo es o si no tiene fin. */
  premiumUntil: Date | null
  entitlements: MemberEntitlementView[]
}

export type MemberList = {
  /** De toda la web, sin mirar la búsqueda ni el filtro. */
  totals: { all: number; premium: number; free: number; blocked: number }
  /** Cuántas cuentas cumplen la búsqueda y el filtro. */
  matches: number
  page: number
  pages: number
  members: MemberSummary[]
}

/** Escapa `%`, `_` y `\` para que el texto buscado valga tal cual dentro de un LIKE. */
const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

/** Las cuentas que cumplen la búsqueda y el filtro, por páginas. */
export async function listMembers(
  db: Drizzle,
  actor: GrantActor,
  {
    query = '',
    filter = 'all',
    sort = 'newest',
    page = 1,
    now = new Date(),
  }: {
    query?: string
    filter?: MemberFilter
    sort?: MemberSort
    page?: number
    now?: Date
  } = {},
): Promise<MemberList> {
  if (!isAdminUser(actor)) throw new GrantError('forbidden', 'Solo un administrador puede.')

  // La regla de `isPremium`, en SQL: hasta cuándo da acceso cada derecho, y el más largo manda.
  // Filtrar y ordenar por páginas pide que la base la sepa; las pruebas comparan las dos.
  const { status, currentPeriodEnd } = memberEntitlement
  const rights = db
    .select({
      memberId: memberEntitlement.memberId,
      until: sql`max(case
        when ${status} = 'active' and ${currentPeriodEnd} is null then 'infinity'::timestamptz
        when ${status} in ('active', 'canceled') then ${currentPeriodEnd}
        when ${status} = 'past_due'
          then ${currentPeriodEnd} + ${PAST_DUE_GRACE_MS / 1000} * interval '1 second'
      end)`.as('until'),
    })
    .from(memberEntitlement)
    .groupBy(memberEntitlement.memberId)
    .as('rights')
  const sessions = db
    .select({
      memberId: memberSession.userId,
      at: sql`max(${memberSession.updatedAt})`.as('session_at'),
    })
    .from(memberSession)
    .groupBy(memberSession.userId)
    .as('sessions')
  const devices = db
    .select({
      memberId: memberDevice.memberId,
      at: sql`max(${memberDevice.lastSeenAt})`.as('device_at'),
    })
    .from(memberDevice)
    .groupBy(memberDevice.memberId)
    .as('devices')

  const premium = sql<boolean>`coalesce(${rights.until} > ${now.toISOString()}::timestamptz, false)`
  const blocked = sql<boolean>`${memberBlock.memberId} is not null`
  // `greatest` no cuenta los nulos: con un solo rastro, vale ese.
  const lastSeen = sql`greatest(${sessions.at}, ${devices.at})`

  const text = query.trim()
  const matching = and(
    text
      ? or(ilike(member.email, likePattern(text)), ilike(member.name, likePattern(text)))
      : undefined,
    filter === 'premium' ? premium : undefined,
    filter === 'free' ? sql`not ${premium}` : undefined,
    filter === 'blocked' ? blocked : undefined,
  )

  const [[totals], [matched]] = await Promise.all([
    db
      .select({
        all: count(),
        premium: sql<number>`(count(*) filter (where ${premium}))::int`,
        blocked: sql<number>`(count(*) filter (where ${blocked}))::int`,
      })
      .from(member)
      .leftJoin(rights, eq(rights.memberId, member.id))
      .leftJoin(memberBlock, eq(memberBlock.memberId, member.id)),
    db
      .select({ matches: count() })
      .from(member)
      .leftJoin(rights, eq(rights.memberId, member.id))
      .leftJoin(memberBlock, eq(memberBlock.memberId, member.id))
      .where(matching),
  ])
  const all = totals?.all ?? 0
  const premiumCount = totals?.premium ?? 0
  const matches = matched?.matches ?? 0
  const pages = Math.max(1, Math.ceil(matches / PAGE_SIZE))
  const current = Math.min(Math.max(1, page), pages)

  const order = {
    newest: [desc(member.createdAt)],
    oldest: [asc(member.createdAt)],
    lastSeen: [sql`${lastSeen} desc nulls last`],
    // Primero quien es Premium, por el que acaba antes; quien no tiene fin, detrás.
    premiumEnd: [desc(premium), sql`${rights.until} asc nulls last`],
  }[sort]
  const rows = await db
    .select({
      id: member.id,
      name: member.name,
      email: member.email,
      createdAt: member.createdAt,
      lastSeenAt: sql<string | null>`${lastSeen}`,
      blocked,
      premium,
      until: sql<string | null>`case when isfinite(${rights.until}) then ${rights.until} end`,
    })
    .from(member)
    .leftJoin(rights, eq(rights.memberId, member.id))
    .leftJoin(memberBlock, eq(memberBlock.memberId, member.id))
    .leftJoin(sessions, eq(sessions.memberId, member.id))
    .leftJoin(devices, eq(devices.memberId, member.id))
    .where(matching)
    // El id desempata: dos altas del mismo instante no se repiten ni se saltan entre páginas.
    .orderBy(...order, asc(member.id))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE)

  const ids = rows.map((row) => row.id)
  const [entitlements, accounts, characters] = ids.length
    ? await Promise.all([
        db
          .select()
          .from(memberEntitlement)
          .where(inArray(memberEntitlement.memberId, ids))
          .orderBy(asc(memberEntitlement.createdAt), asc(memberEntitlement.id)),
        db
          .selectDistinct({ memberId: memberAccount.userId, provider: memberAccount.providerId })
          .from(memberAccount)
          .where(inArray(memberAccount.userId, ids))
          .orderBy(asc(memberAccount.providerId)),
        db
          .select({ memberId: memberProfile.memberId, total: count(memberProfile.breedId) })
          .from(memberProfile)
          .where(inArray(memberProfile.memberId, ids))
          .groupBy(memberProfile.memberId),
      ])
    : [[], [], []]

  return {
    totals: {
      all,
      premium: premiumCount,
      free: all - premiumCount,
      blocked: totals?.blocked ?? 0,
    },
    matches,
    page: current,
    pages,
    members: rows.map(({ until, lastSeenAt, ...row }) => ({
      ...row,
      lastSeenAt: lastSeenAt ? new Date(lastSeenAt) : null,
      premiumUntil: row.premium && until ? new Date(until) : null,
      providers: accounts.filter((a) => a.memberId === row.id).map((a) => a.provider),
      characters: characters.find((c) => c.memberId === row.id)?.total ?? 0,
      entitlements: entitlements
        .filter((right) => right.memberId === row.id)
        .map((right) => ({
          id: right.id,
          source: right.source,
          plan: right.plan,
          status: right.status,
          currentPeriodEnd: right.currentPeriodEnd,
          active: isPremium([right], now),
        })),
    })),
  }
}
