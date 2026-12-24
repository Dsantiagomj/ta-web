// El reto del día de un miembro, que sí se guarda (`member_game`): puntúa en la clasificación. La
// fila manda sobre el token del navegador, y así una ronda se contesta una sola vez, recargar sigue
// donde iba y el reloj no se para al salir de la página.
import { and, eq, gt, lt, sql } from '@payloadcms/db-postgres/drizzle'

import type { MemberLimit } from '../members/rate-limit'
import { memberGame } from '../members/schema'
import type { Drizzle } from '../members/viewer'
import { gameDay } from './day'
import { ROUNDS, type Game } from './rules'

/** Lo que un miembro puede pedir del reto, rondas y respuestas juntas. */
export const CHALLENGE_LIMIT: MemberLimit = { key: 'games', max: 120, windowMs: 60_000 }

/** Lo que puede tardar en seguir una partida que pasó de medianoche. */
const LATE_MS = 10 * 60_000

type Key = { memberId: string; game: Game; day: string }

/** La ronda que le toca: cuál es, los puntos que lleva y desde cuándo la tiene delante. */
export type Turn = { day: string; round: number; misses: number; points: number; shownAt: Date }

const rowOf = ({ memberId, game, day }: Key) =>
  and(eq(memberGame.memberId, memberId), eq(memberGame.game, game), eq(memberGame.day, day))

const columns = {
  day: memberGame.day,
  round: memberGame.round,
  misses: memberGame.misses,
  points: memberGame.points,
  shownAt: memberGame.movedAt,
}

// Al enseñar una ronda empieza su reloj; si ya la tenía delante, sigue el que había.
const show = (now: Date) => ({
  open: true,
  movedAt: sql`case when ${memberGame.open} then ${memberGame.movedAt} else ${now.toISOString()}::timestamptz end`,
})

/**
 * Enseña la ronda que toca en el reto de hoy; con `day`, en el de ese día, que se puede acabar si la
 * medianoche lo pilló a medias. `null` si ya lo jugó entero o el de ese día se quedó atrás.
 */
export async function showRound(
  db: Drizzle,
  { memberId, game, day }: Omit<Key, 'day'> & { day?: string },
  now: Date,
): Promise<Turn | null> {
  const today = gameDay(now)
  if (day && day !== today) {
    const late = new Date(now.getTime() - LATE_MS)
    const [turn] = await db
      .update(memberGame)
      .set(show(now))
      .where(
        and(
          rowOf({ memberId, game, day }),
          lt(memberGame.round, ROUNDS),
          gt(memberGame.movedAt, late),
        ),
      )
      .returning(columns)
    return turn ?? null
  }
  const [turn] = await db
    .insert(memberGame)
    .values({ memberId, game, day: today, movedAt: now })
    .onConflictDoUpdate({
      target: [memberGame.memberId, memberGame.game, memberGame.day],
      set: show(now),
      setWhere: lt(memberGame.round, ROUNDS),
    })
    .returning(columns)
  return turn ?? null
}

/** Lo que vale una respuesta: un nombre que no era, o los puntos con los que se cierra la ronda. */
type Graded = { miss: true } | { miss?: undefined; points: number }

/**
 * Apunta una respuesta a la ronda `round`. `grade` la puntúa con los fallos guardados y los segundos
 * que la ronda lleva delante. `null` si esa ronda ya se contestó, o no es la que se le enseñó.
 */
export async function answerRound<Answer extends Graded>(
  db: Drizzle,
  { round, ...key }: Key & { round: number },
  now: Date,
  grade: (misses: number, seconds: number) => Answer,
): Promise<{ graded: Answer; points: number } | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ ...columns, open: memberGame.open })
      .from(memberGame)
      .where(rowOf(key))
      .for('update')
    if (!row?.open || row.round !== round) return null
    const waited = now.getTime() - row.shownAt.getTime()
    if (key.day !== gameDay(now) && waited > LATE_MS) return null
    const graded = grade(row.misses, waited / 1000)
    if (graded.miss) {
      await tx
        .update(memberGame)
        .set({ misses: row.misses + 1 })
        .where(rowOf(key))
      return { graded, points: row.points }
    }
    const points = row.points + graded.points
    await tx
      .update(memberGame)
      .set({ round: round + 1, misses: 0, points, open: false, movedAt: now })
      .where(rowOf(key))
    return { graded, points }
  })
}

/** Los retos de un miembro, para «Descargar mis datos». */
export const gamesForExport = (db: Drizzle, memberId: string) =>
  db
    .select({
      game: memberGame.game,
      day: memberGame.day,
      rounds: memberGame.round,
      points: memberGame.points,
    })
    .from(memberGame)
    .where(eq(memberGame.memberId, memberId))
    .orderBy(memberGame.day, memberGame.game)
