// El tablero en el panel (C1): lo que espera revisión, lo oculto y lo que se decide con ello. Quien
// modera ve lo reportado y, de un mensaje, unos pocos de alrededor: nunca la conversación entera ni
// lo que nadie ha reportado. Solo lo importa la moderación del panel, que comprueba el permiso.
import { and, count, eq, inArray, isNull, sql } from '@payloadcms/db-postgres/drizzle'
import { alias, unionAll } from '@payloadcms/db-postgres/drizzle/pg-core'

import type { ReportReason } from '@/lib/comments/rules'
import { blockedByPanel, countsSince, tally, type ModerationAction } from '@/lib/comments/store'
import {
  beside,
  bothSides,
  NEWEST_FIRST,
  queueItems,
  queueRow,
  type Near,
  type PrivateTab,
  type QueuePage,
} from '@/lib/conversations/moderation'
import { headOf } from '@/lib/members/groups'
import { retryDeadlocks } from '@/lib/members/locks'
import { isUuid } from '@/lib/members/page-cursor'
import {
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
  memberProfile,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { announce } from './announce'
import { postPhase } from './rules'
import { awaitsReview, messageAwaits, postAwaits } from './write'

export type BoardItemKind = 'post' | 'message'

export type BoardModerationItem = {
  kind: BoardItemKind
  id: string
  postId: string
  memberId: string
  author: { name: string; head: string | null }
  target: { name: string; server: string }
  body: string
  createdAt: string
  hiddenBy: 'reports' | 'moderator' | null
  /**
   * Ya no lo ve nadie y solo espera la revisión: su autor borró el anuncio, o su conversación
   * terminó. Solo se puede borrar.
   */
  gone: 'deleted' | 'expired' | null
  /** Reportes que cuentan (los de después de la última revisión). */
  reports: number
  reasons: Partial<Record<ReportReason, number>>
  authorBlocked: boolean
  /** De un mensaje, los de justo antes y justo después, en orden. */
  around: Near[]
}

const wanted = (tab: PrivateTab) =>
  tab === 'reported'
    ? { posts: postAwaits, messages: messageAwaits }
    : {
        posts: inArray(memberPost.hiddenBy, ['reports', 'moderator']),
        messages: inArray(memberPostMessage.hiddenBy, ['reports', 'moderator']),
      }

/** La cola del tablero: anuncios y mensajes juntos, del más nuevo al más viejo. */
export async function listBoardModeration(
  db: Drizzle,
  tab: PrivateTab,
  now: number,
  { limit = 50, offset = 0 }: QueuePage = {},
): Promise<BoardModerationItem[]> {
  const where = wanted(tab)
  const found = await unionAll(
    db.select(queueRow<BoardItemKind>('post', memberPost)).from(memberPost).where(where.posts),
    db
      .select(queueRow<BoardItemKind>('message', memberPostMessage))
      .from(memberPostMessage)
      .where(where.messages),
  )
    .orderBy(...NEWEST_FIRST)
    .limit(limit)
    .offset(offset)
  return queueItems<BoardItemKind, BoardModerationItem>(found, {
    post: (ids) => postItems(db, ids, now),
    message: (ids) => messageItems(db, ids, now),
  })
}

type PostRow = Pick<typeof memberPost.$inferSelect, 'hiddenBy' | 'expiresAt'>

const goneBecause = (post: PostRow, now: number): BoardModerationItem['gone'] =>
  post.hiddenBy === 'author'
    ? 'deleted'
    : postPhase(post.expiresAt, now) === 'gone'
      ? 'expired'
      : null

const hiddenOr = (hiddenBy: string | null) =>
  hiddenBy === 'reports' || hiddenBy === 'moderator' ? hiddenBy : null

async function postItems(db: Drizzle, ids: string[], now: number): Promise<BoardModerationItem[]> {
  if (ids.length === 0) return []
  const [rows, reports] = await Promise.all([
    db
      .select({
        post: memberPost,
        name: memberProfile.name,
        breedId: memberProfile.breedId,
        gender: memberProfile.gender,
        blocked: blockedByPanel(memberPost.memberId),
      })
      .from(memberPost)
      .innerJoin(memberProfile, eq(memberProfile.id, memberPost.profileId))
      .where(inArray(memberPost.id, ids)),
    db
      .select({ id: memberPostReport.postId, reason: memberPostReport.reason, n: count() })
      .from(memberPostReport)
      .innerJoin(memberPost, eq(memberPost.id, memberPostReport.postId))
      .where(
        and(
          inArray(memberPostReport.postId, ids),
          isNull(memberPostReport.messageId),
          countsSince(memberPostReport.createdAt, memberPost.reportsClearedAt),
        ),
      )
      .groupBy(memberPostReport.postId, memberPostReport.reason),
  ])
  return rows.map(({ post, ...author }) => ({
    kind: 'post',
    id: post.id,
    postId: post.id,
    memberId: post.memberId,
    author: { name: author.name, head: headOf(author.breedId, author.gender) },
    target: { name: post.targetName, server: post.server },
    body: post.body,
    createdAt: post.createdAt.toISOString(),
    hiddenBy: hiddenOr(post.hiddenBy),
    gone: goneBecause(post, now),
    ...tally(reports, post.id),
    authorBlocked: author.blocked,
    around: [],
  }))
}

async function messageItems(
  db: Drizzle,
  ids: string[],
  now: number,
): Promise<BoardModerationItem[]> {
  if (ids.length === 0) return []
  const [rows, reports, around] = await Promise.all([
    db
      .select({
        message: memberPostMessage,
        post: memberPost,
        name: memberProfile.name,
        breedId: memberProfile.breedId,
        gender: memberProfile.gender,
        blocked: blockedByPanel(memberPostMessage.memberId),
      })
      .from(memberPostMessage)
      .innerJoin(memberPost, eq(memberPost.id, memberPostMessage.postId))
      .innerJoin(memberPostPerson, writerOf(memberPostMessage))
      .innerJoin(memberProfile, eq(memberProfile.id, memberPostPerson.profileId))
      .where(inArray(memberPostMessage.id, ids)),
    db
      .select({ id: memberPostMessage.id, reason: memberPostReport.reason, n: count() })
      .from(memberPostReport)
      .innerJoin(memberPostMessage, eq(memberPostMessage.id, memberPostReport.messageId))
      .where(
        and(
          inArray(memberPostMessage.id, ids),
          countsSince(memberPostReport.createdAt, memberPostMessage.reportsClearedAt),
        ),
      )
      .groupBy(memberPostMessage.id, memberPostReport.reason),
    messagesAround(db, ids),
  ])
  return rows.map(({ message, post, ...author }) => ({
    kind: 'message',
    id: message.id,
    postId: post.id,
    memberId: message.memberId,
    author: { name: author.name, head: headOf(author.breedId, author.gender) },
    target: { name: post.targetName, server: post.server },
    body: message.body,
    createdAt: message.createdAt.toISOString(),
    hiddenBy: hiddenOr(message.hiddenBy),
    gone: goneBecause(post, now),
    ...tally(reports, message.id),
    authorBlocked: author.blocked,
    around: around
      .filter((one) => one.about === message.id)
      .map(({ id, name, body, after }) => ({ id, name, body, after })),
  }))
}

/** Con qué personaje escribe el autor de un mensaje en esa conversación. */
const writerOf = (message: typeof memberPostMessage) =>
  and(eq(memberPostPerson.postId, message.postId), eq(memberPostPerson.memberId, message.memberId))

/** Los mensajes de justo antes y justo después de cada uno, también los ocultos. */
function messagesAround(db: Drizzle, ids: string[]) {
  const about = alias(memberPostMessage, 'about')
  return bothSides((after) =>
    db
      .select({
        about: about.id,
        after: sql<boolean>`${after}::boolean`,
        id: memberPostMessage.id,
        name: memberProfile.name,
        body: memberPostMessage.body,
      })
      .from(about)
      .innerJoin(memberPostMessage, beside(memberPostMessage, about, 'postId', after))
      .innerJoin(memberPostPerson, writerOf(memberPostMessage))
      .innerJoin(memberProfile, eq(memberProfile.id, memberPostPerson.profileId))
      .where(inArray(about.id, ids))
      .orderBy(memberPostMessage.createdAt, memberPostMessage.id),
  )
}

/** Cuántos anuncios y mensajes esperan al panel (se suma al número del menú). */
export async function pendingBoardModeration(db: Drizzle): Promise<number> {
  const [[posts], [messages]] = await Promise.all([
    db.select({ n: count() }).from(memberPost).where(postAwaits),
    db.select({ n: count() }).from(memberPostMessage).where(messageAwaits),
  ])
  return (posts?.n ?? 0) + (messages?.n ?? 0)
}

/**
 * Lo que decide el panel: ocultar, volver a mostrar, «Está bien, dejarlo» (descarta los reportes) o
 * borrar; borrar un anuncio se lleva su conversación. Todo da por mirados los reportes que había.
 * Lo que ya no ve nadie (`gone`) solo se borra: volver a mostrarlo publicaría algo que su autor
 * quitó. Si con esto un anuncio así ya no espera nada más, se borra entero.
 * `post_deleted`: hecho, y el anuncio entero ya no está. `missing`: ya no está, o cambió entre que
 * se leyó la cola y se decidió; «dejarlo» es de lo que se ve, así que tampoco vale si los reportes
 * lo ocultaron mientras tanto.
 */
export async function moderateBoard(
  db: Drizzle,
  item: { kind: BoardItemKind; id: string },
  action: ModerationAction,
  clock: () => number,
): Promise<'done' | 'post_deleted' | 'missing'> {
  if (!isUuid(item.id)) return 'missing'
  // Borrar un mensaje y su anuncio se cruza con quien elimina su cuenta y escribió en él.
  let message: { postId: string; by: string } | undefined
  const outcome = await retryDeadlocks(() =>
    db.transaction(async (tx) => {
      const [found] =
        item.kind === 'post'
          ? [{ postId: item.id, by: null }]
          : await tx
              .select({ postId: memberPostMessage.postId, by: memberPostMessage.memberId })
              .from(memberPostMessage)
              .where(eq(memberPostMessage.id, item.id))
      if (!found) return 'missing'
      const { postId, by } = found
      message = by === null ? undefined : { postId, by }
      // Primero el anuncio, como todo lo que escribe en el tablero (write.ts).
      const [post] = await tx
        .select({ hiddenBy: memberPost.hiddenBy, expiresAt: memberPost.expiresAt })
        .from(memberPost)
        .where(eq(memberPost.id, postId))
        .for('update')
      if (!post) return 'missing'
      const now = clock()
      const gone = goneBecause(post, now) !== null
      if (gone && action !== 'delete') return 'missing'

      const table = item.kind === 'post' ? memberPost : memberPostMessage
      const where = eq(table.id, item.id)
      const changed =
        action === 'delete'
          ? await tx.delete(table).where(where).returning({ id: table.id })
          : await tx
              .update(table)
              .set({
                reportsClearedAt: new Date(now),
                ...(action === 'hide' && { hiddenBy: 'moderator' }),
                ...(action === 'show' && { hiddenBy: null }),
              })
              .where(action === 'keep' ? and(where, isNull(table.hiddenBy)) : where)
              .returning({ id: table.id })
      if (changed.length === 0) return 'missing'
      if (action !== 'delete') return 'done'
      if (item.kind === 'post') return 'post_deleted'
      if (!gone) return 'done'
      const emptied = await tx
        .delete(memberPost)
        .where(and(eq(memberPost.id, postId), sql`not ${awaitsReview}`))
        .returning({ id: memberPost.id })
      return emptied.length > 0 ? 'post_deleted' : 'done'
    }),
  )
  if (message && outcome === 'done' && action !== 'keep') {
    await announce(db, { ...message, moderated: true })
  }
  return outcome
}
