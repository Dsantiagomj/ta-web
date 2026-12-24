// A quién se le dice en vivo que algo cambió en una conversación del tablero (src/lib/live/hub.ts).
// Se llama con la escritura ya confirmada. Bloquear y reportar no avisan: que algo desaparezca en ese
// momento diría que hubo un bloqueo. Del panel, solo lo que hace con un mensaje.
import { and, eq, isNull, ne, sql } from '@payloadcms/db-postgres/drizzle'
import { alias } from '@payloadcms/db-postgres/drizzle/pg-core'

import { blockedByPanel } from '@/lib/comments/store'
import { announcer } from '@/lib/conversations/announce'
import { mutedWith } from '@/lib/conversations/store'
import { memberPost, memberPostPerson } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { BOARD_TOPIC } from './limits'

/**
 * Lo que cambió: el anuncio, quién lo hizo y, si se sumó o se quitó a alguien, su personaje. Con
 * `moderated` lo hizo el panel con un mensaje de `by`, que también se entera.
 */
export type BoardChange = { postId: string; by: string; personId?: string; moderated?: true }

/**
 * La gente de la conversación que puede verla, menos quien lo hizo: nadie con un bloqueo, en
 * cualquier sentido, con esa persona, con el autor o con quien se sumó o se quitó.
 */
async function audienceOf(
  db: Drizzle,
  { postId, by, personId, moderated }: BoardChange,
): Promise<string[]> {
  const about = alias(memberPostPerson, 'about')
  const rows = await db
    .select({ id: memberPostPerson.memberId })
    .from(memberPostPerson)
    .innerJoin(memberPost, eq(memberPost.id, memberPostPerson.postId))
    .leftJoin(
      about,
      and(
        eq(about.postId, memberPostPerson.postId),
        personId ? eq(about.profileId, personId) : sql`false`,
      ),
    )
    .where(
      and(
        eq(memberPostPerson.postId, postId),
        moderated ? undefined : ne(memberPostPerson.memberId, by),
        isNull(memberPost.hiddenBy),
        sql`not ${blockedByPanel(memberPost.memberId)}`,
        sql`not ${mutedWith(memberPost.memberId, memberPostPerson.memberId)}`,
        sql`not ${mutedWith(by, memberPostPerson.memberId)}`,
        sql`not ${mutedWith(about.memberId, memberPostPerson.memberId)}`,
      ),
    )
  return rows.map(({ id }) => id)
}

/**
 * Prepara el aviso y devuelve cómo mandarlo (conversations/announce.ts). Se prepara antes solo al
 * borrar un anuncio: después ya no se sabe quién estaba.
 */
export const boardAnnouncer = (db: Drizzle, change: BoardChange): Promise<() => void> =>
  announcer(
    { topic: BOARD_TOPIC, id: change.postId },
    () => audienceOf(db, change),
    'board-announce',
  )

export const announce = async (db: Drizzle, change: BoardChange): Promise<void> =>
  (await boardAnnouncer(db, change))()
