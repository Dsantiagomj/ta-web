// Los comentarios de las guías de misión en la base (D-16, S20). Solo los importan manejadores
// de ruta (http.ts) y las acciones del panel, nunca una página ISR: leen tablas de miembros.
import { and, desc, eq, inArray, lt, or, sql, type SQL } from '@payloadcms/db-postgres/drizzle'
import type { PgColumn } from '@payloadcms/db-postgres/drizzle/pg-core'

import { endMember } from '@/lib/live/hub'
import { breedById, breedImage, isGender } from '@/lib/members/breeds'
import { MemberGoneError } from '@/lib/members/gone'
import { holdMember, retryDeadlocks } from '@/lib/members/locks'
import { decodeCursor, encodeCursor, isUuid } from '@/lib/members/page-cursor'
import {
  member,
  memberBlock,
  memberComment,
  memberCommentBlock,
  memberCommentReport,
  memberProfile,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'
import { cancelTrades } from '@/lib/trades/cancel'

import {
  AUTO_HIDE_REPORTS,
  COMMENTS_PAGE_SIZE,
  MIN_REPORTER_AGE_MS,
  canEdit,
  type ReportReason,
} from './rules'

type Tx = Parameters<Parameters<Drizzle['transaction']>[0]>[0]

export type CommentAuthor = { name: string; head: string | null }

/** Lo que la guía enseña de un comentario; `mine`, `editable` y `reported` son del lector. */
export type PublicComment = {
  id: string
  author: CommentAuthor
  body: string
  createdAt: string
  editedAt: string | null
  mine: boolean
  editable: boolean
  reported: boolean
}

export type CommentStatus = 'published' | 'hidden'
export type HiddenBy = 'reports' | 'moderator' | 'block'

export const isCommentId = isUuid

/** Con qué nombre sale lo publicado antes de pedir un personaje, mientras su autor no tenga uno. */
const NO_CHARACTER = 'Miembro'

/** Tiene un personaje: el provisional sin clase no cuenta (`hasCharacter`). */
const hasCharacter = (memberId: PgColumn): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${memberProfile} as made where made.member_id = ${memberId} and made.breed_id is not null)`

// El autor firma con su personaje por defecto (nombre y cabeza de clase); `profileName` es `null` si
// no tiene. El nombre de la cuenta no se lee aquí: solo lo pide el panel (`listModeration`).
const authorColumns = {
  profileName: sql<
    string | null
  >`case when ${hasCharacter(member.id)} then ${memberProfile.name} end`,
  breedId: memberProfile.breedId,
  gender: memberProfile.gender,
}
const profileJoin = and(eq(memberProfile.memberId, member.id), eq(memberProfile.isDefault, true))

function toAuthor(
  row: { profileName: string | null; breedId: number | null; gender: string | null },
  noCharacter = NO_CHARACTER,
): CommentAuthor {
  const breed = breedById(row.breedId)
  return {
    name: row.profileName ?? noCharacter,
    head: breed ? breedImage(breed, isGender(row.gender) ? row.gender : null) : null,
  }
}

/** Con qué nombre y cabeza firma un miembro lo que publique, o `null` si aún no tiene personaje. */
export async function commentAuthor(db: Drizzle, memberId: string): Promise<CommentAuthor | null> {
  const [row] = await db
    .select(authorColumns)
    .from(member)
    .innerJoin(memberProfile, profileJoin)
    .where(and(eq(member.id, memberId), hasCharacter(member.id)))
  return row ? toAuthor(row) : null
}

/**
 * Una página de comentarios publicados de una guía, del más nuevo al más viejo (S20.6). Los de
 * alguien bloqueado por el panel no los ve nadie, tampoco su autor.
 */
export async function listGuideComments(
  db: Drizzle,
  guideId: number,
  options: { viewerId?: string; before?: string | null; limit?: number; now: number },
): Promise<{ comments: PublicComment[]; next: string | null }> {
  const limit = options.limit ?? COMMENTS_PAGE_SIZE
  const cursor = decodeCursor(options.before)
  const viewer = options.viewerId ?? null
  const rows = await db
    .select({
      id: memberComment.id,
      memberId: memberComment.memberId,
      body: memberComment.body,
      createdAt: memberComment.createdAt,
      editedAt: memberComment.editedAt,
      reported: viewer
        ? sql<boolean>`exists (select 1 from ${memberCommentReport} where ${memberCommentReport.commentId} = ${memberComment.id} and ${memberCommentReport.reporterId} = ${viewer})`
        : sql<boolean>`false`,
      ...authorColumns,
    })
    .from(memberComment)
    .innerJoin(member, eq(member.id, memberComment.memberId))
    .leftJoin(memberProfile, profileJoin)
    .where(
      and(
        eq(memberComment.guideId, guideId),
        eq(memberComment.status, 'published'),
        sql`not ${barredByPanel(memberComment.memberId)}`,
        cursor
          ? or(
              lt(memberComment.createdAt, cursor.at),
              and(eq(memberComment.createdAt, cursor.at), lt(memberComment.id, cursor.id)),
            )
          : undefined,
      ),
    )
    .orderBy(desc(memberComment.createdAt), desc(memberComment.id))
    .limit(limit + 1)
  const page = rows.slice(0, limit)
  const last = page.at(-1)
  return {
    comments: page.map((row) => {
      const mine = viewer !== null && row.memberId === viewer
      return {
        id: row.id,
        author: toAuthor(row),
        body: row.body,
        createdAt: row.createdAt.toISOString(),
        editedAt: row.editedAt ? row.editedAt.toISOString() : null,
        mine,
        editable: mine && canEdit(row.createdAt, options.now),
        reported: Boolean(row.reported),
      }
    }),
    next: rows.length > limit && last ? encodeCursor(last.createdAt, last.id) : null,
  }
}

/**
 * El turno de una cuenta para publicar algo suyo: `false` si el panel la bloqueó. Bloquear toma el
 * mismo turno, así que nada sale mientras la bloquean.
 */
export async function takeTurn(tx: Tx, memberId: string): Promise<boolean> {
  if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
  return takeHeldTurn(tx, memberId)
}

/** Lo mismo con la cuenta ya sujeta (`holdMember`), para quien necesita algo más entre medias. */
export async function takeHeldTurn(tx: Tx, memberId: string): Promise<boolean> {
  await lockMemberComments(tx, memberId)
  return !(await isBarred(tx, memberId))
}

/**
 * Guarda un comentario ya validado (rules.ts) y lo devuelve como lo ve su autor; `null` si el panel
 * bloqueó a quien escribe.
 */
export function createComment(
  db: Drizzle,
  input: { memberId: string; guideId: number; body: string },
  now: number,
): Promise<{ id: string; createdAt: Date } | null> {
  return db.transaction(async (tx) => {
    if (!(await takeTurn(tx, input.memberId))) return null
    const [row] = await tx
      .insert(memberComment)
      .values({ ...input, createdAt: new Date(now) })
      .returning({ id: memberComment.id, createdAt: memberComment.createdAt })
    if (!row) throw new Error('member_comment insert returned no row')
    return row
  })
}

/** El autor cambia el texto de su comentario publicado dentro de los 15 minutos (S20.4). */
export async function editComment(
  db: Drizzle,
  input: { commentId: string; memberId: string; body: string },
  now: number,
): Promise<'ok' | 'not_found' | 'too_late' | 'blocked'> {
  if (!isCommentId(input.commentId)) return 'not_found'
  return db.transaction(async (tx) => {
    if (!(await takeTurn(tx, input.memberId))) return 'blocked'
    // FOR UPDATE: si lo ocultan a la vez, uno espera al otro y no se edita algo oculto.
    const [row] = await tx
      .select({ createdAt: memberComment.createdAt })
      .from(memberComment)
      .where(
        and(
          eq(memberComment.id, input.commentId),
          eq(memberComment.memberId, input.memberId),
          eq(memberComment.status, 'published'),
        ),
      )
      .for('update')
    if (!row) return 'not_found'
    if (!canEdit(row.createdAt, now)) return 'too_late'
    await tx
      .update(memberComment)
      .set({ body: input.body, editedAt: new Date(now) })
      .where(eq(memberComment.id, input.commentId))
    return 'ok'
  })
}

/** El autor borra su comentario cuando quiera (S20.4). `false` si no era suyo o ya no está. */
export async function deleteOwnComment(
  db: Drizzle,
  input: { commentId: string; memberId: string },
): Promise<boolean> {
  if (!isCommentId(input.commentId)) return false
  const removed = await db
    .delete(memberComment)
    .where(and(eq(memberComment.id, input.commentId), eq(memberComment.memberId, input.memberId)))
    .returning({ id: memberComment.id })
  return removed.length > 0
}

// Las condiciones de los reportes, también las del tablero de anuncios (src/lib/board/).

/** Un reporte que cuenta: el de después de que el panel los descartara. */
export const countsSince = (reportedAt: PgColumn, clearedAt: PgColumn): SQL<boolean> =>
  sql<boolean>`${reportedAt} > coalesce(${clearedAt}, 'epoch'::timestamptz)`

/**
 * El panel lo bloqueó en los comentarios. Solo para la cola del panel, que es donde se quita: qué se
 * ve y quién escribe se pregunta siempre con `barredByPanel` o `isBarred`.
 */
export const blockedByPanel = (memberId: PgColumn): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${memberCommentBlock} where ${memberCommentBlock.memberId} = ${memberId})`

/** El panel bloqueó su cuenta entera (/admin/dispositivos): no entra. */
const accountBlocked = (memberId: PgColumn): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${memberBlock} where ${memberBlock.memberId} = ${memberId})`

/**
 * Cualquiera de los dos: ni escribe ni se ve nada suyo. Anidados: Drizzle quita la tabla a una
 * columna suelta de un `select`.
 */
export const barredByPanel = (memberId: PgColumn): SQL<boolean> =>
  sql<boolean>`(${accountBlocked(memberId)} or ${blockedByPanel(memberId)})`

/**
 * Si el panel bloqueó al miembro, entero o solo en los comentarios. Hace falta mirar los dos: la
 * cookie de una sesión cerrada aún vale 5 minutos.
 */
export async function isBarred(db: Drizzle, memberId: string): Promise<boolean> {
  const [row] = await db
    .select({ barred: barredByPanel(member.id) })
    .from(member)
    .where(eq(member.id, memberId))
  return row?.barred ?? false
}

/**
 * Para el auto-ocultado, el reporte de una cuenta (`member`) con al menos `MIN_REPORTER_AGE_MS`
 * de vida al reportar, para que tres cuentas nuevas no escondan lo de nadie, y que el panel no
 * tenga bloqueada: su reporte se guarda y el panel lo ve, como el de una cuenta nueva.
 */
export const reporterCounts = (reportedAt: PgColumn): SQL<boolean> =>
  sql<boolean>`(${member.createdAt} <= ${reportedAt} - ${MIN_REPORTER_AGE_MS} * interval '1 millisecond' and not ${barredByPanel(member.id)})`

const activeReport = countsSince(memberCommentReport.createdAt, memberComment.reportsClearedAt)
const authorBlocked = blockedByPanel(memberComment.memberId)

/**
 * Un miembro reporta un comentario publicado de otro (S20.1). Con el tercer reporte que
 * cuenta, el comentario se oculta solo (`hidden_by = reports`) hasta que el panel lo mire. Un
 * reporte de una cuenta de menos de 3 días, o bloqueada por el panel, se guarda y el panel lo ve,
 * pero no suma a ese tercero.
 */
export async function reportComment(
  db: Drizzle,
  input: { commentId: string; reporterId: string; reason: ReportReason },
  now: number,
): Promise<'ok' | 'not_found' | 'own' | 'already'> {
  if (!isCommentId(input.commentId)) return 'not_found'
  return db.transaction(async (tx) => {
    // FOR UPDATE: dos reportes a la vez no se saltan el umbral.
    const [target] = await tx
      .select({ memberId: memberComment.memberId })
      .from(memberComment)
      .where(
        and(
          eq(memberComment.id, input.commentId),
          eq(memberComment.status, 'published'),
          sql`not ${barredByPanel(memberComment.memberId)}`,
        ),
      )
      .for('update')
    if (!target) return 'not_found'
    if (target.memberId === input.reporterId) return 'own'
    const inserted = await tx
      .insert(memberCommentReport)
      .values({ ...input, createdAt: new Date(now) })
      .onConflictDoNothing()
      .returning({ commentId: memberCommentReport.commentId })
    if (inserted.length === 0) return 'already'
    const [count] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(memberCommentReport)
      .innerJoin(memberComment, eq(memberComment.id, memberCommentReport.commentId))
      .innerJoin(member, eq(member.id, memberCommentReport.reporterId))
      .where(
        and(
          eq(memberCommentReport.commentId, input.commentId),
          activeReport,
          reporterCounts(memberCommentReport.createdAt),
        ),
      )
    if ((count?.n ?? 0) >= AUTO_HIDE_REPORTS) {
      await tx
        .update(memberComment)
        .set({ status: 'hidden', hiddenBy: 'reports' })
        .where(eq(memberComment.id, input.commentId))
    }
    return 'ok'
  })
}

// ---------- el panel (S20.2, S20.7) ----------

export type ModerationTab = 'reported' | 'hidden' | 'all'

export type ModerationItem = {
  id: string
  memberId: string
  author: CommentAuthor
  guideId: number
  body: string
  status: CommentStatus
  hiddenBy: HiddenBy | null
  createdAt: string
  editedAt: string | null
  /** Reportes que cuentan (los de después del último «Está bien, dejarlo»). */
  reports: number
  reasons: Partial<Record<ReportReason, number>>
  authorBlocked: boolean
}

// Lo que pide la mirada del panel: reportes que cuentan, o un auto-ocultado sin mirar.
const needsReview = or(
  sql`exists (select 1 from ${memberCommentReport} where ${memberCommentReport.commentId} = ${memberComment.id} and ${activeReport})`,
  and(eq(memberComment.status, 'hidden'), eq(memberComment.hiddenBy, 'reports')),
)

/** La cola del panel: Reportados, Ocultos o Todos, del más nuevo al más viejo. */
export async function listModeration(
  db: Drizzle,
  tab: ModerationTab,
  options: { limit?: number; offset?: number } = {},
): Promise<ModerationItem[]> {
  const where =
    tab === 'reported'
      ? needsReview
      : tab === 'hidden'
        ? eq(memberComment.status, 'hidden')
        : undefined
  const rows = await db
    .select({
      id: memberComment.id,
      memberId: memberComment.memberId,
      guideId: memberComment.guideId,
      body: memberComment.body,
      status: memberComment.status,
      hiddenBy: memberComment.hiddenBy,
      createdAt: memberComment.createdAt,
      editedAt: memberComment.editedAt,
      blocked: sql<boolean>`${authorBlocked}`,
      accountName: member.name,
      ...authorColumns,
    })
    .from(memberComment)
    .innerJoin(member, eq(member.id, memberComment.memberId))
    .leftJoin(memberProfile, profileJoin)
    .where(where)
    .orderBy(desc(memberComment.createdAt), desc(memberComment.id))
    .limit(options.limit ?? 50)
    .offset(options.offset ?? 0)
  const ids = rows.map((row) => row.id)
  const reports =
    ids.length === 0
      ? []
      : await db
          .select({
            id: memberCommentReport.commentId,
            reason: memberCommentReport.reason,
            n: sql<number>`count(*)::int`,
          })
          .from(memberCommentReport)
          .innerJoin(memberComment, eq(memberComment.id, memberCommentReport.commentId))
          .where(and(inArray(memberCommentReport.commentId, ids), activeReport))
          .groupBy(memberCommentReport.commentId, memberCommentReport.reason)
  return rows.map((row) => ({
    id: row.id,
    memberId: row.memberId,
    // El panel necesita distinguir a quien no tiene personaje.
    author: toAuthor(row, row.accountName),
    guideId: row.guideId,
    body: row.body,
    status: row.status as CommentStatus,
    hiddenBy: (row.hiddenBy as HiddenBy | null) ?? null,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt ? row.editedAt.toISOString() : null,
    ...tally(reports, row.id),
    authorBlocked: Boolean(row.blocked),
  }))
}

/** Los reportes de una cosa, contados por motivo: cuántos son y de qué. */
export function tally(reports: { id: string; reason: string; n: number }[], id: string) {
  const mine = reports.filter((report) => report.id === id)
  return {
    reports: mine.reduce((sum, report) => sum + report.n, 0),
    reasons: Object.fromEntries(mine.map((report) => [report.reason, report.n])),
  }
}

/** Cuántos comentarios esperan al panel (el número del menú). */
export async function pendingModeration(db: Drizzle): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(memberComment)
    .where(needsReview)
  return row?.n ?? 0
}

export type ModerationAction = 'hide' | 'show' | 'keep' | 'delete'

/** Cómo acabó una acción del panel: hecha, el comentario ya no existe, o su autor está bloqueado. */
export type ModerationOutcome = 'done' | 'missing' | 'blocked'

/**
 * Lo que hace el panel con un comentario: ocultarlo, volver a mostrarlo, «Está bien, dejarlo»
 * (descarta los reportes) o borrarlo. Las tres primeras dan por mirados los reportes que había.
 * Mientras su autor está bloqueado no se vuelve a mostrar nada suyo (`showComment`).
 */
export async function moderateComment(
  db: Drizzle,
  commentId: string,
  action: ModerationAction,
  now: number,
): Promise<ModerationOutcome> {
  if (!isCommentId(commentId)) return 'missing'
  const where = eq(memberComment.id, commentId)
  const cleared = new Date(now)
  if (action === 'show') return showComment(db, commentId, cleared)
  const changed =
    action === 'delete'
      ? await db.delete(memberComment).where(where).returning({ id: memberComment.id })
      : await db
          .update(memberComment)
          .set(
            action === 'hide'
              ? { status: 'hidden', hiddenBy: 'moderator', reportsClearedAt: cleared }
              : { reportsClearedAt: cleared },
          )
          // «Dejarlo» es de lo que se ve: si los reportes lo ocultaron desde que se abrió la cola,
          // no hace nada y pide recargar.
          .where(action === 'keep' ? and(where, eq(memberComment.status, 'published')) : where)
          .returning({ id: memberComment.id })
  return changed.length > 0 ? 'done' : 'missing'
}

/**
 * Bloquear, desbloquear y volver a mostrar se turnan por miembro: sin esto, un «Volver a
 * mostrar» que llega mientras otro bloquea no ve el bloqueo aún sin confirmar y publica el
 * comentario de alguien bloqueado. El cerrojo se suelta al acabar la transacción.
 */
export const lockMemberComments = (tx: Tx, memberId: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`member-comments:${memberId}`}))`)

/** Volver a mostrar: nunca el de alguien bloqueado. */
async function showComment(
  db: Drizzle,
  commentId: string,
  cleared: Date,
): Promise<ModerationOutcome> {
  const where = eq(memberComment.id, commentId)
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ memberId: memberComment.memberId })
      .from(memberComment)
      .where(where)
      .limit(1)
    if (!row) return 'missing'
    await lockMemberComments(tx, row.memberId)
    const changed = await tx
      .update(memberComment)
      .set({ status: 'published', hiddenBy: null, reportsClearedAt: cleared })
      .where(and(where, sql`not ${authorBlocked}`))
      .returning({ id: memberComment.id })
    if (changed.length > 0) return 'done'
    // Ni publicado ni borrado entre medias: lo frena el bloqueo.
    const [still] = await tx
      .select({ id: memberComment.id })
      .from(memberComment)
      .where(where)
      .limit(1)
    return still ? 'blocked' : 'missing'
  })
}

/**
 * Bloquea a un miembro (S20.7): no comenta más y sus comentarios publicados se ocultan
 * (`hidden_by = block`). Lo que tuviera acordado en el intercambio de almas se cancela, y no vuelve
 * al desbloquearlo. Repetirlo no cambia nada.
 */
export async function blockMember(db: Drizzle, memberId: string, by: string): Promise<void> {
  // Sus intercambios se cruzan con el borrado de la cuenta de la otra persona.
  await retryDeadlocks(() =>
    db.transaction(async (tx) => {
      // Antes que el bloqueo y los comentarios (members/locks.ts).
      if (!(await holdMember(tx, memberId))) return
      await lockMemberComments(tx, memberId)
      await tx.insert(memberCommentBlock).values({ memberId, blockedBy: by }).onConflictDoNothing()
      await tx
        .update(memberComment)
        .set({ status: 'hidden', hiddenBy: 'block' })
        .where(and(eq(memberComment.memberId, memberId), eq(memberComment.status, 'published')))
      await cancelTrades(tx, memberId, Date.now())
    }),
  )
  endMember(memberId)
}

/**
 * Desbloquea a un miembro: puede volver a comentar y vuelven a verse los comentarios que ocultó
 * el bloqueo. Los que ocultaron los reportes o el panel siguen ocultos. Repetirlo no cambia nada.
 */
export async function unblockMember(db: Drizzle, memberId: string): Promise<void> {
  await db.transaction(async (tx) => {
    // Antes que el bloqueo y los comentarios (members/locks.ts).
    if (!(await holdMember(tx, memberId))) return
    await lockMemberComments(tx, memberId)
    await tx.delete(memberCommentBlock).where(eq(memberCommentBlock.memberId, memberId))
    await tx
      .update(memberComment)
      .set({ status: 'published', hiddenBy: null })
      .where(and(eq(memberComment.memberId, memberId), eq(memberComment.hiddenBy, 'block')))
  })
}

/** Lo que exporta la cuenta (AUTH-11): sus comentarios y sus reportes, sin quién reportó los suyos. */
export async function commentsForExport(db: Drizzle, memberId: string) {
  const comments = await db
    .select({
      id: memberComment.id,
      guideId: memberComment.guideId,
      body: memberComment.body,
      status: sql<CommentStatus>`case when ${barredByPanel(memberComment.memberId)} then 'hidden' else ${memberComment.status} end`,
      createdAt: memberComment.createdAt,
      editedAt: memberComment.editedAt,
    })
    .from(memberComment)
    .where(eq(memberComment.memberId, memberId))
    .orderBy(desc(memberComment.createdAt))
  const reports = await db
    .select({
      commentId: memberCommentReport.commentId,
      reason: memberCommentReport.reason,
      createdAt: memberCommentReport.createdAt,
    })
    .from(memberCommentReport)
    .where(eq(memberCommentReport.reporterId, memberId))
    .orderBy(desc(memberCommentReport.createdAt))
  return { comments, reports }
}
