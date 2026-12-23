// La moderación de los comentarios desde el panel (CMT-4, S20.2 y S20.7). Cada función vuelve a
// comprobar que quien llama puede moderar: el botón escondido en la vista no protege nada, y una
// acción de servidor es un POST que cualquiera puede lanzar a mano. Los miembros no son
// usuarios de Payload: su sesión no abre nada aquí.
import { eq } from '@payloadcms/db-postgres/drizzle'

import { canModerateComments } from '@/collections/editorial-access'
import { boardEnabled } from '@/lib/board/flag'
import {
  listBoardModeration,
  moderateBoard,
  pendingBoardModeration,
  type BoardItemKind,
  type BoardModerationAction,
  type BoardModerationItem,
  type BoardModerationTab,
} from '@/lib/board/moderation'
import {
  blockMember,
  isCommentId,
  listModeration,
  moderateComment,
  pendingModeration,
  unblockMember,
  type ModerationAction,
  type ModerationItem,
  type ModerationTab,
} from '@/lib/comments/store'
import { member } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

/** Quien pide la operación: el usuario del panel que Payload saca de la cookie, o nadie. */
export type Moderator =
  | { id?: number | string; role?: string | null; moderateComments?: boolean | null }
  | null
  | undefined

export type ModerationErrorCode = 'forbidden' | 'invalid' | 'not_found' | 'blocked'

export class ModerationError extends Error {
  constructor(
    readonly code: ModerationErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ModerationError'
  }
}

export const MODERATION_ACTIONS = [
  'hide',
  'show',
  'keep',
  'delete',
] as const satisfies readonly ModerationAction[]
export const MODERATION_TABS = [
  'reported',
  'hidden',
  'all',
] as const satisfies readonly ModerationTab[]
/** Las del tablero: sin «Todos», que serían conversaciones que nadie reportó. */
export const BOARD_TABS = ['reported', 'hidden'] as const satisfies readonly BoardModerationTab[]

export const isModerationAction = (value: unknown): value is ModerationAction =>
  MODERATION_ACTIONS.includes(value as ModerationAction)
export const isModerationTab = (value: unknown): value is ModerationTab =>
  MODERATION_TABS.includes(value as ModerationTab)

function requireModerator(actor: Moderator): void {
  if (!canModerateComments(actor)) {
    throw new ModerationError('forbidden', 'Solo quien modera comentarios puede.')
  }
}

/** La cola de una pestaña. */
export async function queueFor(
  db: Drizzle,
  actor: Moderator,
  tab: ModerationTab,
  options: { limit?: number; offset?: number } = {},
): Promise<ModerationItem[]> {
  requireModerator(actor)
  return listModeration(db, tab, options)
}

type Env = Record<string, string | undefined>

/** Lo que espera en cada cola; la del tablero, `null` con el tablero apagado. */
export async function pendingBySection(
  db: Drizzle,
  actor: Moderator,
  env: Env = process.env,
): Promise<{ comments: number; board: number | null }> {
  if (!canModerateComments(actor)) return { comments: 0, board: null }
  const [comments, board] = await Promise.all([
    pendingModeration(db),
    boardEnabled(env) ? pendingBoardModeration(db) : null,
  ])
  return { comments, board }
}

/** El número del menú: 0 para quien no modera, sin consultar la base. */
export async function pendingFor(
  db: Drizzle,
  actor: Moderator,
  env: Env = process.env,
): Promise<number> {
  const { comments, board } = await pendingBySection(db, actor, env)
  return comments + (board ?? 0)
}

/** La cola del tablero (C1), con el mismo permiso que la de los comentarios. */
export async function boardQueueFor(
  db: Drizzle,
  actor: Moderator,
  tab: BoardModerationTab,
  options: { limit?: number; offset?: number } = {},
): Promise<BoardModerationItem[]> {
  requireModerator(actor)
  return listBoardModeration(db, tab, Date.now(), options)
}

/**
 * Ocultar, volver a mostrar, «Está bien, dejarlo» o borrar un anuncio o un mensaje. `postDeleted`:
 * con esto se fue el anuncio entero, y lo suyo sale también de la lista.
 */
export async function moderateBoardAs(
  db: Drizzle,
  actor: Moderator,
  input: { kind: BoardItemKind; id: string; action: BoardModerationAction },
  env: Env = process.env,
): Promise<{ postDeleted: boolean }> {
  requireModerator(actor)
  // Apagado, el tablero no existe tampoco para quien modera.
  if (!boardEnabled(env)) throw new ModerationError('not_found', 'No existe.')
  const { kind, id, action } = input
  if (!isModerationAction(action) || (kind !== 'post' && kind !== 'message')) {
    throw new ModerationError('invalid', 'Acción desconocida.')
  }
  const outcome = await moderateBoard(db, { kind, id }, action, Date.now)
  if (outcome === 'missing') throw new ModerationError('not_found', 'No existe.')
  return { postDeleted: outcome === 'post_deleted' }
}

/** Ocultar, volver a mostrar, «Está bien, dejarlo» o borrar un comentario. */
export async function moderateAs(
  db: Drizzle,
  actor: Moderator,
  input: { commentId: string; action: ModerationAction },
  now: number = Date.now(),
): Promise<void> {
  requireModerator(actor)
  if (!isModerationAction(input.action)) throw new ModerationError('invalid', 'Acción desconocida.')
  if (!isCommentId(input.commentId)) throw new ModerationError('not_found', 'No existe.')
  const outcome = await moderateComment(db, input.commentId, input.action, now)
  if (outcome === 'missing') throw new ModerationError('not_found', 'No existe.')
  if (outcome === 'blocked') {
    throw new ModerationError('blocked', 'Su autor está bloqueado: desbloquéalo primero.')
  }
}

/** El miembro que se bloquea o desbloquea; `not_found` si no existe. */
async function existingMember(db: Drizzle, memberId: string): Promise<string> {
  const [found] = await db
    .select({ id: member.id })
    .from(member)
    .where(eq(member.id, memberId))
    .limit(1)
  if (!found) throw new ModerationError('not_found', 'No existe.')
  return found.id
}

/** Bloquea a un miembro: no comenta más y sus comentarios se ocultan. */
export async function blockAs(
  db: Drizzle,
  actor: Moderator,
  input: { memberId: string },
): Promise<void> {
  requireModerator(actor)
  await blockMember(db, await existingMember(db, input.memberId), String(actor?.id ?? ''))
}

/** Desbloquea a un miembro: vuelve a comentar y se ve lo que ocultó el bloqueo. */
export async function unblockAs(
  db: Drizzle,
  actor: Moderator,
  input: { memberId: string },
): Promise<void> {
  requireModerator(actor)
  await unblockMember(db, await existingMember(db, input.memberId))
}
