// La clasificación del mes: por cada juego, la suma de los retos del día. Sale el personaje
// principal, nunca la cuenta. Quien no ha creado personaje, o fue bloqueado desde el panel, no sale
// ni ocupa puesto.
import { and, asc, eq, gt, isNotNull, lte, not, or, sql } from '@payloadcms/db-postgres/drizzle'

import { barredByPanel } from '../comments/store'
import { headOf } from '../members/groups'
import { memberGame, memberProfile } from '../members/schema'
import type { Drizzle } from '../members/viewer'
import { gameDay } from './day'
import type { Ladder, LadderRow } from './protocol'
import { GAMES, type Game } from './rules'

/** Los primeros que se enseñan de cada juego; quien mira sale también si va más abajo. */
export const LADDER_TOP = 10

const perGame = <Value>(value: (game: Game) => Value) =>
  Object.fromEntries(GAMES.map((game) => [game, value(game)])) as Record<Game, Value>

export async function readLadder(db: Drizzle, memberId: string | null, now: Date): Promise<Ladder> {
  const today = gameDay(now)
  const month = today.slice(0, 7)
  const sums = db
    .select({
      game: memberGame.game,
      memberId: memberGame.memberId,
      points: sql<number>`sum(${memberGame.points})::int`.as('month_points'),
      days: sql<number>`count(*)::int`.as('month_days'),
    })
    .from(memberGame)
    .where(
      and(
        gt(memberGame.points, 0),
        sql`${memberGame.day} >= ${`${month}-01`}::date`,
        lte(memberGame.day, today),
      ),
    )
    .groupBy(memberGame.game, memberGame.memberId)
    .as('sums')
  const places = db
    .select({
      game: sums.game,
      memberId: sums.memberId,
      points: sums.points,
      days: sums.days,
      name: memberProfile.name,
      server: memberProfile.server,
      breedId: memberProfile.breedId,
      gender: memberProfile.gender,
      // Con los mismos puntos, el mismo puesto; delante en la lista, quien los hizo en menos retos.
      place:
        sql<number>`(rank() over (partition by ${sums.game} order by ${sums.points} desc))::int`.as(
          'place',
        ),
      line: sql<number>`(row_number() over (partition by ${sums.game} order by ${sums.points} desc, ${sums.days}, ${memberProfile.name}, ${sums.memberId}))::int`.as(
        'line',
      ),
    })
    .from(sums)
    .innerJoin(
      memberProfile,
      and(eq(memberProfile.memberId, sums.memberId), memberProfile.isDefault),
    )
    .where(and(isNotNull(memberProfile.breedId), not(barredByPanel(sums.memberId))))
    .as('places')
  const [rows, mine, played] = await Promise.all([
    db
      .select()
      .from(places)
      .where(or(lte(places.line, LADDER_TOP), memberId ? eq(places.memberId, memberId) : undefined))
      .orderBy(asc(places.game), asc(places.line)),
    memberId
      ? db
          .select({ id: memberProfile.id })
          .from(memberProfile)
          .where(
            and(
              eq(memberProfile.memberId, memberId),
              memberProfile.isDefault,
              isNotNull(memberProfile.breedId),
            ),
          )
      : [],
    memberId
      ? db
          .select({ game: memberGame.game, round: memberGame.round, points: memberGame.points })
          .from(memberGame)
          .where(and(eq(memberGame.memberId, memberId), eq(memberGame.day, today)))
      : [],
  ])
  return {
    month,
    games: perGame((game) =>
      rows
        .filter((row) => row.game === game)
        .map(({ place, name, server, breedId, gender, points, days, ...row }): LadderRow => ({
          place,
          name,
          server,
          head: headOf(breedId, gender),
          points,
          days,
          ...(row.memberId === memberId && { mine: true }),
        })),
    ),
    me: memberId
      ? {
          character: mine.length > 0,
          today: perGame((game) => {
            const row = played.find((one) => one.game === game)
            return row ? { round: row.round, points: row.points } : null
          }),
        }
      : null,
  }
}
