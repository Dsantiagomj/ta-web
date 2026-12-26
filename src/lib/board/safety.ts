// Lo que protege a la gente en el tablero (C1): reportar un anuncio o un mensaje y bloquear a
// alguien. Los cerrojos van en el orden de write.ts, las cuentas y después los anuncios, sin el turno
// de la cuenta (`lockMemberComments`): aquí no se publica nada suyo que contar ni que ocultar, y
// alguien bloqueado por el panel también puede reportar y bloquear, como en los comentarios; su
// reporte no suma para ocultar (`reporterCounts`).
import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from '@payloadcms/db-postgres/drizzle'

import { AUTO_HIDE_REPORTS, type ReportReason } from '@/lib/comments/rules'
import { barredByPanel, countsSince, reporterCounts } from '@/lib/comments/store'
import { MemberGoneError } from '@/lib/members/gone'
import { holdMember } from '@/lib/members/locks'
import { isUuid } from '@/lib/members/page-cursor'
import {
  member,
  memberMute,
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
  memberProfile,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'
import { cancelTrades } from '@/lib/trades/cancel'

import { postPhase } from './rules'
import { personColumns, toPerson, type BoardPerson } from './store'
import { lockPost } from './write'

type Tx = Parameters<Parameters<Drizzle['transaction']>[0]>[0]

/** Cuántos reportes suman para ocultar un anuncio (`messageId` ausente) o un mensaje suyo. */
async function counted(tx: Tx, postId: string, messageId: string | undefined): Promise<number> {
  const clearedAt = messageId ? memberPostMessage.reportsClearedAt : memberPost.reportsClearedAt
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(memberPostReport)
    .innerJoin(member, eq(member.id, memberPostReport.reporterId))
    .innerJoin(memberPost, eq(memberPost.id, memberPostReport.postId))
    .leftJoin(memberPostMessage, eq(memberPostMessage.id, memberPostReport.messageId))
    .where(
      and(
        eq(memberPostReport.postId, postId),
        messageId ? eq(memberPostReport.messageId, messageId) : isNull(memberPostReport.messageId),
        countsSince(memberPostReport.createdAt, clearedAt),
        reporterCounts(memberPostReport.createdAt),
      ),
    )
  return row?.n ?? 0
}

export type NewReport = { postId: string; messageId?: string; reason: ReportReason }

/**
 * Reporta un anuncio, o un mensaje de su conversación: un anuncio sin caducar, cualquiera; uno
 * caducado y los mensajes, solo su gente. Un bloqueo entre los dos no lo impide: si no, bastaría con
 * bloquear a alguien para que no reporte lo que ya leyó. Con las reglas de los comentarios: uno por
 * persona, y con el tercero que cuenta se oculta hasta que el panel lo mire.
 */
export function report(
  db: Drizzle,
  memberId: string,
  { postId, messageId, reason }: NewReport,
  clock: () => number,
): Promise<'ok' | 'own' | 'not_found'> {
  if (!isUuid(postId) || (messageId !== undefined && !isUuid(messageId))) {
    return Promise.resolve('not_found')
  }
  return db.transaction(async (tx) => {
    if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
    // Con su cerrojo: dos reportes a la vez no se saltan el tercero, y borrarlo espera.
    await lockPost(tx, postId)
    const [post] = await tx
      .select({ author: memberPost.memberId, expiresAt: memberPost.expiresAt })
      .from(memberPost)
      .where(
        and(
          eq(memberPost.id, postId),
          isNull(memberPost.hiddenBy),
          sql`not ${barredByPanel(memberPost.memberId)}`,
        ),
      )
    const now = clock()
    const phase = post && postPhase(post.expiresAt, now)
    if (!post || phase === 'gone') return 'not_found'
    if (messageId || phase === 'closed') {
      const [inside] = await tx
        .select({ postId: memberPostPerson.postId })
        .from(memberPostPerson)
        .where(and(eq(memberPostPerson.postId, postId), eq(memberPostPerson.memberId, memberId)))
      if (!inside) return 'not_found'
    }
    let { author } = post
    if (messageId) {
      const [message] = await tx
        .select({ author: memberPostMessage.memberId })
        .from(memberPostMessage)
        .where(
          and(
            eq(memberPostMessage.id, messageId),
            eq(memberPostMessage.postId, postId),
            isNull(memberPostMessage.hiddenBy),
            sql`not ${barredByPanel(memberPostMessage.memberId)}`,
          ),
        )
        // Si su autor está borrando la cuenta, espera aquí y ya no lo encuentra.
        .for('key share')
      if (!message) return 'not_found'
      author = message.author
    }
    if (author === memberId) return 'own'
    const added = await tx
      .insert(memberPostReport)
      .values({ postId, messageId, reporterId: memberId, reason, createdAt: new Date(now) })
      .onConflictDoNothing()
      .returning({ id: memberPostReport.id })
    if (added.length > 0 && (await counted(tx, postId, messageId)) >= AUTO_HIDE_REPORTS) {
      const hidden = { hiddenBy: 'reports' }
      await (messageId
        ? tx.update(memberPostMessage).set(hidden).where(eq(memberPostMessage.id, messageId))
        : tx.update(memberPost).set(hidden).where(eq(memberPost.id, postId)))
    }
    return 'ok'
  })
}

/**
 * Bloquea a la persona de ese personaje: ninguno ve los anuncios ni los mensajes del otro, y
 * ninguno responde al otro (store.ts, `mutedWith`). No se le dice. Quien iba en un grupo del otro
 * deja su plaza, y el intercambio de almas que tengan en marcha se cancela.
 */
export function mutePerson(
  db: Drizzle,
  memberId: string,
  profileId: string,
  now: number,
): Promise<'ok' | 'own' | 'not_found'> {
  if (!isUuid(profileId)) return Promise.resolve('not_found')
  return db.transaction(async (tx) => {
    if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
    const [person] = await tx
      .select({ memberId: memberProfile.memberId })
      .from(memberProfile)
      .where(eq(memberProfile.id, profileId))
    if (!person) return 'not_found'
    if (person.memberId === memberId) return 'own'
    // Se está borrando: espera aquí, antes de tener ninguna fila que ese borrado necesite.
    if (!(await holdMember(tx, person.memberId))) return 'not_found'
    await tx
      .insert(memberMute)
      .values({ memberId, mutedId: person.memberId, profileId, createdAt: new Date(now) })
      // Ya bloqueada: se queda el personaje por el que se hizo, salvo que ya no exista.
      .onConflictDoUpdate({
        target: [memberMute.memberId, memberMute.mutedId],
        set: { profileId },
        setWhere: isNull(memberMute.profileId),
      })
    const pair = [memberId, person.memberId]
    // Con el cerrojo de los anuncios de los dos: si uno sumaba al otro, ya se ve; si va a hacerlo,
    // encontrará el bloqueo.
    const posts = await tx
      .select({ id: memberPost.id })
      .from(memberPost)
      .where(inArray(memberPost.memberId, pair))
      .orderBy(memberPost.id)
      .for('update')
    const ids = posts.map((post) => post.id)
    if (ids.length > 0) {
      // Sin `leftAt`: una salida anterior ya no cuenta, y bloquear no es quitar del grupo.
      await tx
        .update(memberPostPerson)
        .set({ joinedAt: null, leftAt: null })
        .where(
          and(
            inArray(memberPostPerson.postId, ids),
            inArray(memberPostPerson.memberId, pair),
            isNotNull(memberPostPerson.joinedAt),
          ),
        )
    }
    // Después de los anuncios, como quien escribe en el tablero con uno de sus personajes.
    await cancelTrades(tx, memberId, now, person.memberId)
    return 'ok'
  })
}

// Con qué se quita un bloqueo aunque su personaje ya no exista: sale de sus propios datos, así que no
// cambia, y no dice de qué cuenta es ni se repite entre bloqueos.
const muteId = sql<string>`md5(concat_ws(':', ${memberMute.memberId}, ${memberMute.mutedId}, extract(epoch from ${memberMute.createdAt})))::uuid::text`

/** Deshace un bloqueo, por su id en `mutedPeople` o por el personaje por el que se hizo. */
export async function unmutePerson(db: Drizzle, memberId: string, id: string): Promise<void> {
  if (!isUuid(id)) return
  await db
    .delete(memberMute)
    .where(
      and(
        eq(memberMute.memberId, memberId),
        or(eq(memberMute.profileId, id), eq(muteId, id.toLowerCase())),
      ),
    )
}

/**
 * A quién bloqueó un miembro, el último primero y por el único personaje que se nombra. Si esa persona
 * lo borró, `person` es `null` y el bloqueo sigue: nombrar otro suyo diría de quién es.
 */
export async function mutedPeople(
  db: Drizzle,
  memberId: string,
): Promise<{ id: string; person: BoardPerson | null; at: string }[]> {
  const rows = await db
    .select({ id: muteId, person: personColumns, at: memberMute.createdAt })
    .from(memberMute)
    .leftJoin(memberProfile, eq(memberProfile.id, memberMute.profileId))
    .where(eq(memberMute.memberId, memberId))
    .orderBy(desc(memberMute.createdAt), desc(memberMute.mutedId))
  return rows.map(({ id, person, at }) => ({
    id,
    person: person && toPerson(person),
    at: at.toISOString(),
  }))
}
