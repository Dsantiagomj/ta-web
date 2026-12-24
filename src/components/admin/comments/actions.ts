'use server'

// Acciones de servidor de la vista «Comentarios» (CMT-4). Una acción de servidor es un POST que
// cualquiera puede lanzar a mano: el usuario del panel sale de la cookie de Payload en cada
// llamada y `moderation` vuelve a exigir que pueda moderar. Los miembros no son usuarios de
// Payload: su cookie de sesión no abre nada aquí.
import config from '@payload-config'
import { captureException } from '@sentry/nextjs'
import { headers } from 'next/headers'
import { getPayload } from 'payload'

import {
  ModerationError,
  blockAs,
  moderateAs,
  moderateBoardAs,
  moderateTradeAs,
  unblockAs,
  type ModerationErrorCode,
} from './moderation'

export type ModerationResult =
  { ok: true; postDeleted?: boolean } | { ok: false; error: ModerationErrorCode | 'unexpected' }

/** El panel y el usuario de esta petición. Sin sesión del panel, `user` es `null`. */
async function panelRequest() {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return { db: payload.db.drizzle, user }
}

async function run(
  job: (
    request: Awaited<ReturnType<typeof panelRequest>>,
  ) => Promise<void | { postDeleted: boolean }>,
) {
  try {
    const done = await job(await panelRequest())
    return { ok: true, ...done } as const
  } catch (error) {
    if (error instanceof ModerationError) return { ok: false, error: error.code } as const
    captureException(error)
    return { ok: false, error: 'unexpected' } as const
  }
}

/** Ocultar, volver a mostrar, «Está bien, dejarlo» o borrar un comentario. */
export async function moderateCommentAction(input: {
  commentId: string
  action: string
}): Promise<ModerationResult> {
  return run(({ db, user }) =>
    moderateAs(db, user, { commentId: String(input?.commentId), action: input?.action as never }),
  )
}

/** Lo mismo con un anuncio del tablero o un mensaje de su conversación (C1). */
export async function moderateBoardAction(input: {
  kind: string
  id: string
  action: string
}): Promise<ModerationResult> {
  return run(({ db, user }) =>
    moderateBoardAs(db, user, {
      kind: input?.kind as never,
      id: String(input?.id),
      action: input?.action as never,
    }),
  )
}

/** Lo mismo con una persona o un mensaje reportados en un intercambio de almas (C2). */
export async function moderateTradeAction(input: {
  kind: string
  id: string
  action: string
}): Promise<ModerationResult> {
  return run(({ db, user }) =>
    moderateTradeAs(db, user, {
      kind: input?.kind as never,
      id: String(input?.id),
      action: input?.action as never,
    }),
  )
}

/** Bloquear a quien escribió un comentario. */
export async function blockMemberAction(input: { memberId: string }): Promise<ModerationResult> {
  return run(({ db, user }) => blockAs(db, user, { memberId: String(input?.memberId) }))
}

/** Desbloquear a quien escribió un comentario. */
export async function unblockMemberAction(input: { memberId: string }): Promise<ModerationResult> {
  return run(({ db, user }) => unblockAs(db, user, { memberId: String(input?.memberId) }))
}
