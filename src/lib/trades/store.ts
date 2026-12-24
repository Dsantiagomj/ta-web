// El intercambio de almas en la base (C2): qué ofrece cada personaje y con quién encaja. Solo lo
// importan manejadores de ruta, nunca una página ISR.
//
// No hay copia de lo que ofrece nadie: sale de los contadores de almas de `member_progress`, menos
// lo que se guarda (`member_trade_hold`) y lo prometido en cambios aceptados. Quién sale en las
// listas se decide aquí, en el SQL (`listed`): un personaje publicado, del mismo servidor, de otra
// cuenta con Premium que entró hace menos de 14 días, sin un bloqueo entre los dos ni del panel.
//
// De los demás solo sale su personaje, lo que ofrece y qué le falta de lo que le sobra a quien mira:
// nunca su cuenta ni su progreso.
import { and, eq, inArray, sql, type SQL } from '@payloadcms/db-postgres/drizzle'

import { barredByPanel } from '@/lib/comments/store'
import { mutedWith } from '@/lib/conversations/store'
import { breedById } from '@/lib/members/breeds'
import { headOf } from '@/lib/members/groups'
import { isUuid } from '@/lib/members/page-cursor'
import { premiumAt } from '@/lib/members/premium-sql'
import {
  memberDevice,
  memberProfile,
  memberProgress,
  memberSession,
  memberTrade,
  memberTradeHold,
  memberTradeItem,
  memberTradeList,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import {
  LIST_HIDDEN_AFTER_MS,
  offeredCount,
  seenBucket,
  type SeenBucket,
  type TradeSoul,
} from './rules'

export const PEOPLE_PAGE_SIZE = 20
/** Cuántas caras enseña el botón de la lista de almas. */
export const FACES = 3

/** El personaje con el que alguien mira, y si tiene Premium. */
export type TradeViewer = {
  memberId: string
  profileId: string
  server: string
  premium: boolean
}

/** `souls`: las almas que se pueden cambiar, las de la lista del Ocre. */
type Context = { souls: readonly number[]; now: Date }

/** Alguien con quien cambiar: su personaje, nunca su cuenta. */
export type Trader = { id: string; name: string; breed: string | null; head: string | null }
export const toTrader = (profile: {
  id: string
  name: string
  breedId: number | null
  gender: string | null
}): Trader => ({
  id: profile.id,
  name: profile.name,
  breed: breedById(profile.breedId)?.name ?? null,
  head: headOf(profile.breedId, profile.gender),
})

export type TradePerson = {
  person: Trader
  seen: SeenBucket
  /** Lo que ofrece y le falta a quien mira. */
  gets: TradeSoul[]
  /** Lo que le sobra a quien mira y a esa persona le falta. Solo con Premium. */
  gives: number[]
}

const at = (date: Date) => sql`${date.toISOString()}::timestamptz`
/** Una lista como un solo parámetro: suelta en la plantilla, sería uno por elemento. */
const list = (values: readonly (string | number)[]) => sql.param(values.map(String))
const amongKeys = (souls: readonly number[]) => sql`any(${list(souls)}::text[])`
const amongIds = (souls: readonly number[]) => sql`any(${list(souls)}::int[])`

/** Una fila de `member_progress` que es un alma que se tiene. */
const owned = sql`${memberProgress.kind} = 'soul' and not ${memberProgress.removed}`
/** Y de la que se tiene más de una: así la guarda progress.ts, y así es el índice que la busca. */
const repeated = sql`${owned} and ${memberProgress.value} ? 'n'`

/** Lo prometido por cada personaje en un cambio aceptado que él aún no confirmó. */
const promised = (now: Date) => sql`
  select case ${memberTradeItem.side} when 'from' then ${memberTrade.fromProfileId}
      else ${memberTrade.toProfileId} end as profile_id,
    ${memberTradeItem.monsterId} as monster_id, ${memberTradeItem.quantity} as quantity
  from ${memberTrade}
  join ${memberTradeItem} on ${memberTradeItem.tradeId} = ${memberTrade.id}
    and ${memberTradeItem.round} = ${memberTrade.round}
  where ${memberTrade.status} = 'accepted' and ${memberTrade.expiresAt} > ${at(now)}
    and case ${memberTradeItem.side} when 'from' then ${memberTrade.fromConfirmedAt}
      else ${memberTrade.toConfirmedAt} end is null`

/**
 * Lo que ofrecen los personajes de `people` (una consulta de ids): filas `profile_id`, `soul`, `n`.
 * Suma y resta en vez de cruzar tablas: con miles de cambios aceptados, cruzarlas tardaba segundos.
 */
const offersOf = (people: SQL, souls: readonly number[], now: Date) => sql`
  select profile_id, soul, sum(n)::int as n from (
    select ${memberProgress.profileId} as profile_id, ${memberProgress.key} as soul,
      (${memberProgress.value} ->> 'n')::int - 1 as n
    from ${memberProgress}
    where ${repeated} and ${memberProgress.key} = ${amongKeys(souls)}
      and ${memberProgress.profileId} in (${people})
    union all
    select ${memberTradeHold.profileId}, ${memberTradeHold.monsterId}::text,
      -${memberTradeHold.quantity}
    from ${memberTradeHold}
    where ${memberTradeHold.monsterId} = ${amongIds(souls)}
      and ${memberTradeHold.profileId} in (${people})
    union all
    select profile_id, monster_id::text, -quantity from (${promised(now)}) as promised
    where monster_id = ${amongIds(souls)} and profile_id in (${people})
  ) as parts
  group by profile_id, soul having sum(n) > 0`

/** La última vez que se le vio: entrar, usar la web o publicar la lista. */
const seenAt = sql`greatest(${memberTradeList.listedAt},
  (select max(${memberSession.updatedAt}) from ${memberSession}
    where ${memberSession.userId} = ${memberProfile.memberId}),
  (select max(${memberDevice.lastSeenAt}) from ${memberDevice}
    where ${memberDevice.memberId} = ${memberProfile.memberId}))`

/** Los personajes que quien mira puede ver en las listas: filas `id`, `seen_at`. */
const listed = (viewer: Pick<TradeViewer, 'memberId' | 'server'>, now: Date) => sql`
  select ${memberProfile.id} as id, ${seenAt} as seen_at
  from ${memberTradeList}
  join ${memberProfile} on ${memberProfile.id} = ${memberTradeList.profileId}
  where ${memberProfile.server} = ${viewer.server}
    and ${memberProfile.breedId} is not null
    and ${memberProfile.memberId} <> ${viewer.memberId}
    and ${premiumAt(memberProfile.memberId, now)}
    and ${seenAt} > ${at(new Date(now.getTime() - LIST_HIDDEN_AFTER_MS))}
    and not ${barredByPanel(memberProfile.memberId)}
    and not ${mutedWith(viewer.memberId, memberProfile.memberId)}`

/** El personaje de las listas con ese id, o nada si quien mira no lo puede ver. */
export async function findListed(
  db: Drizzle,
  viewer: Pick<TradeViewer, 'memberId' | 'server'>,
  profileId: string,
  now: Date,
): Promise<{ id: string; seen_at: string } | undefined> {
  const [found] = await rowsOf<{ id: string; seen_at: string }>(
    db,
    sql`${listed(viewer, now)} and ${memberProfile.id} = ${profileId}::uuid`,
  )
  return found
}

/** Cuántas ofrece un personaje de cada alma de `souls`. Una sola consulta: sirve en una transacción. */
export async function offeredBy(
  db: Drizzle,
  profileId: string,
  souls: readonly number[],
  now: Date,
): Promise<Map<number, number>> {
  const rows = await rowsOf<{ soul: string; n: number }>(
    db,
    offersOf(sql`select ${profileId}::uuid`, souls, now),
  )
  return new Map(rows.map((row) => [Number(row.soul), row.n]))
}

/** Las almas de `souls` que un personaje tiene marcadas. */
export async function markedBy(
  db: Drizzle,
  profileId: string,
  souls: readonly number[],
): Promise<Set<number>> {
  const rows = await db
    .select({ key: memberProgress.key })
    .from(memberProgress)
    .where(
      and(
        owned,
        eq(memberProgress.profileId, profileId),
        sql`${memberProgress.key} = ${amongKeys(souls)}`,
      ),
    )
  return new Set(rows.map((row) => Number(row.key)))
}

export type SoulCount = { count: number; held: number; promised: number; offered: number }

/** Las almas de `souls` que tiene un personaje, con cuántas se guarda, prometió y ofrece. */
export async function soulsOf(
  db: Drizzle,
  profileId: string,
  souls: readonly number[],
  now: Date,
): Promise<Map<number, SoulCount>> {
  const [counts, holds, reserved] = await Promise.all([
    db
      .select({
        key: memberProgress.key,
        count: sql<number>`coalesce((${memberProgress.value} ->> 'n')::int, 1)`,
      })
      .from(memberProgress)
      .where(
        and(
          owned,
          eq(memberProgress.profileId, profileId),
          sql`${memberProgress.key} = ${amongKeys(souls)}`,
        ),
      )
      .orderBy(memberProgress.key),
    db
      .select({ monsterId: memberTradeHold.monsterId, quantity: memberTradeHold.quantity })
      .from(memberTradeHold)
      .where(eq(memberTradeHold.profileId, profileId)),
    rowsOf<{ monster_id: number; quantity: number }>(
      db,
      sql`select monster_id, sum(quantity)::int as quantity from (${promised(now)}) as promised
        where profile_id = ${profileId} group by monster_id`,
    ),
  ])
  const held = new Map(holds.map((row) => [row.monsterId, row.quantity]))
  const kept = new Map(reserved.map((row) => [row.monster_id, row.quantity]))
  return new Map(
    counts.map(({ key, count }) => {
      const soul = Number(key)
      const parts = { count, held: held.get(soul) ?? 0, promised: kept.get(soul) ?? 0 }
      return [soul, { ...parts, offered: offeredCount(parts) }]
    }),
  )
}

async function rowsOf<Row>(db: Drizzle, query: SQL): Promise<Row[]> {
  return (await db.execute(query)).rows as Row[]
}

/** Lo que le falta a quien mira y lo que le sobra. Sin Premium no hay contador, ni sobrantes. */
async function needsOf(db: Drizzle, viewer: TradeViewer, { souls, now }: Context) {
  const mine = await soulsOf(db, viewer.profileId, souls, now)
  return {
    missing: souls.filter((soul) => !mine.has(soul)),
    spares: viewer.premium ? souls.filter((soul) => (mine.get(soul)?.offered ?? 0) > 0) : [],
  }
}
type Needs = Awaited<ReturnType<typeof needsOf>>

type Position = { rank: string; id: string }
/** El cursor: el puesto y el personaje de la última fila de la página. */
export function readCursor(cursor: string | null | undefined): Position | null {
  const [, rank, id] = /^(\d{1,12})_(.+)$/.exec(cursor ?? '') ?? []
  return rank && isUuid(id) ? { rank, id } : null
}

type Ranked = Position & { seen_at: string; fits: number }

/**
 * Los personajes que encajan, el mejor primero: quien tiene algo que falta y necesita algo que
 * sobra; después quien solo tiene; al final quien solo necesita. Dentro de cada grupo, por cuántas
 * almas se pueden cambiar a la par y luego por el total. Con `soul`, solo quien ofrece esa, y
 * primero a quien le faltan más de las que sobran.
 */
function rankPeople(
  db: Drizzle,
  viewer: TradeViewer,
  { missing, spares }: Needs,
  { now, soul, after, limit }: { now: Date; soul?: number; after?: Position | null; limit: number },
): Promise<Ranked[]> {
  const rank = soul
    ? sql`case when offers_soul then 1 + gives * 10000 + gets else 0 end`
    : sql`case when gets > 0 and gives > 0 then 200000000 + least(gets, gives) * 10000 + gets + gives
        when gets > 0 then 100000000 + gets * 10000
        else gives * 10000 end`
  const fits = soul
    ? sql`offers_soul`
    : sql`gets > 0 and ${viewer.premium ? sql`gives > 0` : sql`true`}`
  return rowsOf<Ranked>(
    db,
    sql`with listed as materialized (${listed(viewer, now)}),
      offers as (
        select profile_id, count(*) filter (where soul = ${amongKeys(missing)})::int as gets,
          bool_or(soul = ${String(soul ?? '')}) as offers_soul
        from (${offersOf(sql`select id from listed`, soul ? [...new Set([...missing, soul])] : missing, now)}) as offered
        group by profile_id
      ),
      already as (
        select ${memberProgress.profileId} as profile_id, count(*)::int as n
        from ${memberProgress}
        where ${owned} and ${memberProgress.key} = ${amongKeys(spares)}
          and ${memberProgress.profileId} in (select id from listed)
        group by ${memberProgress.profileId}
      ),
      matched as (
        select listed.id, listed.seen_at, coalesce(offers.gets, 0) as gets,
          ${spares.length}::int - coalesce(already.n, 0) as gives,
          coalesce(offers.offers_soul, false) as offers_soul
        from listed
        left join offers on offers.profile_id = listed.id
        left join already on already.profile_id = listed.id
      ),
      ranked as (
        select id, seen_at, ${rank} as rank,
          (count(*) filter (where ${fits}) over ())::int as fits
        from matched
      )
      select id, seen_at, rank, fits from ranked
      where rank > 0 ${after ? sql`and (rank, id) < (${after.rank}::bigint, ${after.id}::uuid)` : sql``}
      order by rank desc, id desc limit ${limit}`,
  )
}

/** El personaje, lo que ofrece y las almas de `spares` que le faltan, en el orden de `people`. */
async function describe(
  db: Drizzle,
  people: readonly { id: string; seen_at: string }[],
  { souls, now }: Context,
  { missing, spares }: Needs,
): Promise<(TradePerson & { offers: TradeSoul[] })[]> {
  if (people.length === 0) return []
  const ids = people.map((one) => one.id)
  const [profiles, offers, have] = await Promise.all([
    db
      .select({
        id: memberProfile.id,
        name: memberProfile.name,
        breedId: memberProfile.breedId,
        gender: memberProfile.gender,
      })
      .from(memberProfile)
      .where(inArray(memberProfile.id, ids)),
    rowsOf<{ profile_id: string; soul: string; n: number }>(
      db,
      sql`${offersOf(sql`select unnest(${list(ids)}::uuid[])`, souls, now)} order by soul`,
    ),
    db
      .select({ profileId: memberProgress.profileId, key: memberProgress.key })
      .from(memberProgress)
      .where(
        and(
          owned,
          inArray(memberProgress.profileId, ids),
          sql`${memberProgress.key} = ${amongKeys(spares)}`,
        ),
      ),
  ])
  const wanted = new Set(missing)
  return people.flatMap(({ id, seen_at }) => {
    // Pudo borrar el personaje entre las dos consultas.
    const profile = profiles.find((one) => one.id === id)
    if (!profile) return []
    const theirs = offers
      .filter((row) => row.profile_id === id)
      .map((row) => ({ monsterId: Number(row.soul), quantity: row.n }))
    const has = new Set(have.filter((row) => row.profileId === id).map((row) => Number(row.key)))
    return {
      person: toTrader(profile),
      seen: seenBucket(new Date(seen_at), now.getTime()),
      gets: theirs.filter((soul) => wanted.has(soul.monsterId)),
      gives: spares.filter((soul) => !has.has(soul)),
      offers: theirs,
    }
  })
}

/**
 * Una página de gente con la que cambiar. `fits` es cuánta encaja en total: en los dos sentidos con
 * Premium, y sin él, quien tiene algo que falta. Con `soul`, toda la que ofrece esa alma, y cada
 * persona dice cuántas. Sale de las filas de la página: vale en la primera, que es la que lo pide.
 */
export async function matchPeople(
  db: Drizzle,
  viewer: TradeViewer,
  {
    soul,
    after,
    limit = PEOPLE_PAGE_SIZE,
    ...context
  }: Context & { soul?: number; after?: string | null; limit?: number },
): Promise<{ people: (TradePerson & { offers?: number })[]; next: string | null; fits: number }> {
  const needs = await needsOf(db, viewer, context)
  const ranked = await rankPeople(db, viewer, needs, {
    now: context.now,
    soul,
    after: readCursor(after),
    limit: limit + 1,
  })
  const page = ranked.slice(0, limit)
  const last = page.at(-1)
  const people = await describe(db, page, context, needs)
  return {
    people: people.map(({ offers, ...one }) => ({
      ...one,
      ...(soul && { offers: offers.find((row) => row.monsterId === soul)?.quantity ?? 0 }),
    })),
    next: ranked.length > limit && last ? `${last.rank}_${last.id}` : null,
    fits: ranked[0]?.fits ?? 0,
  }
}

/** Todo lo que ofrece una persona de las listas, o `null` si quien mira no la puede ver. */
export async function readPerson(
  db: Drizzle,
  viewer: TradeViewer,
  profileId: string,
  context: Context,
): Promise<(TradePerson & { offers: TradeSoul[] }) | null> {
  if (!isUuid(profileId)) return null
  const found = await findListed(db, viewer, profileId, context.now)
  if (!found) return null
  const [person] = await describe(db, [found], context, await needsOf(db, viewer, context))
  return person ?? null
}

/**
 * Para la lista del Ocre: cuánta gente ofrece cada alma, cuánta encaja y las caras de tres. `kept`,
 * cuántas de cada repetida se guarda o prometió quien mira; `null` si nadie ve su lista.
 */
export async function summarizeSouls(
  db: Drizzle,
  viewer: TradeViewer,
  context: Context,
): Promise<{
  offers: Record<number, number>
  fits: number
  faces: (string | null)[]
  kept: Record<number, number> | null
}> {
  const { profileId, premium } = viewer
  const [offers, matches, kept] = await Promise.all([
    rowsOf<{ soul: string; people: number }>(
      db,
      sql`with listed as materialized (${listed(viewer, context.now)})
        select soul, count(*)::int as people
        from (${offersOf(sql`select id from listed`, context.souls, context.now)}) as offered
        group by soul`,
    ),
    matchPeople(db, viewer, { ...context, limit: FACES }),
    premium ? keptOf(db, profileId, context) : null,
  ])
  return {
    offers: Object.fromEntries(offers.map((row) => [Number(row.soul), row.people])),
    fits: matches.fits,
    faces: matches.people.slice(0, matches.fits).map((one) => one.person.head),
    kept,
  }
}

async function keptOf(db: Drizzle, profileId: string, { souls, now }: Context) {
  const [published] = await db
    .select({ id: memberTradeList.profileId })
    .from(memberTradeList)
    .where(eq(memberTradeList.profileId, profileId))
  if (!published) return null
  const kept = [...(await soulsOf(db, profileId, souls, now))].flatMap(
    ([soul, { held, promised }]) => (held + promised > 0 ? [[soul, held + promised] as const] : []),
  )
  return Object.fromEntries(kept)
}
