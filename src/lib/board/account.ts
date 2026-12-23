// Lo que el tablero guarda de un miembro, para «Descargar mis datos» (AUTH-11). Una lista de
// permitidos: lo que escribieron los demás, quién lo reportó y quién lo bloqueó no salen nunca.
import { asc, eq, isNotNull, sql } from '@payloadcms/db-postgres/drizzle'

import { blockedByPanel } from '@/lib/comments/store'
import {
  memberMute,
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
  memberProfile,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

export async function boardForExport(db: Drizzle, memberId: string) {
  const [posts, conversations, messages, reports, blocked] = await Promise.all([
    db
      .select({
        id: memberPost.id,
        profileId: memberPost.profileId,
        targetKind: memberPost.targetKind,
        targetRef: memberPost.targetRef,
        targetName: memberPost.targetName,
        server: memberPost.server,
        level: memberPost.level,
        needed: memberPost.needed,
        body: memberPost.body,
        status: memberPost.status,
        hidden: sql<boolean>`(${isNotNull(memberPost.hiddenBy)} or ${blockedByPanel(memberPost.memberId)})`,
        createdAt: memberPost.createdAt,
        expiresAt: memberPost.expiresAt,
      })
      .from(memberPost)
      .where(eq(memberPost.memberId, memberId))
      .orderBy(asc(memberPost.createdAt), asc(memberPost.id)),
    db
      .select({
        postId: memberPostPerson.postId,
        profileId: memberPostPerson.profileId,
        joinedAt: memberPostPerson.joinedAt,
        leftAt: memberPostPerson.leftAt,
        lastReadAt: memberPostPerson.lastReadAt,
      })
      .from(memberPostPerson)
      .where(eq(memberPostPerson.memberId, memberId))
      .orderBy(asc(memberPostPerson.lastReadAt), asc(memberPostPerson.postId)),
    db
      .select({
        id: memberPostMessage.id,
        postId: memberPostMessage.postId,
        body: memberPostMessage.body,
        hidden: sql<boolean>`(${isNotNull(memberPostMessage.hiddenBy)} or ${blockedByPanel(memberPostMessage.memberId)})`,
        createdAt: memberPostMessage.createdAt,
      })
      .from(memberPostMessage)
      .where(eq(memberPostMessage.memberId, memberId))
      .orderBy(asc(memberPostMessage.createdAt), asc(memberPostMessage.id)),
    db
      .select({
        postId: memberPostReport.postId,
        messageId: memberPostReport.messageId,
        reason: memberPostReport.reason,
        createdAt: memberPostReport.createdAt,
      })
      .from(memberPostReport)
      .where(eq(memberPostReport.reporterId, memberId))
      .orderBy(asc(memberPostReport.createdAt), asc(memberPostReport.id)),
    // El nombre del personaje por el que la bloqueó, el único que vio.
    db
      .select({ name: memberProfile.name, createdAt: memberMute.createdAt })
      .from(memberMute)
      .leftJoin(memberProfile, eq(memberProfile.id, memberMute.profileId))
      .where(eq(memberMute.memberId, memberId))
      .orderBy(asc(memberMute.createdAt), asc(memberMute.mutedId)),
  ])
  return { posts, conversations, messages, reports, blocked }
}
