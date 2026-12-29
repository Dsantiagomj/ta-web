// La cuenta de quien mira (AUTH-10): lo que /api/me devuelve a la cabecera. La sesión y el
// Premium salen de `getViewer`, el único sitio que los lee; aquí solo se añaden los perfiles y
// la imagen del miembro de esa sesión, y nada de otro. Como `getViewer`, solo la importan manejadores de
// ruta dinámicos, nunca una página ISR (la guarda member-viewer-isr lo comprueba).
import { asc, desc, eq } from '@payloadcms/db-postgres/drizzle'

import { boardEnabled } from '../board/flag'
import { boardNews, characterLevels } from '../board/store'
import { barredByPanel } from '../comments/store'
import { liveEnabled } from '../live/flag'
import { savedGuidesNews } from '../saved-guides/store'
import type { Me, MeProfile } from '../site/me'
import { tradesEnabled } from '../trades/flag'
import { tradeNews } from '../trades/news'
import { avatarUrl, avatarVersionOf } from './avatar'
import { breedById, breedImage, isGender } from './breeds'
import { writableProfileId } from './profiles'
import { member, memberImportOffer, memberProfile } from './schema'
import { getViewer, memberDb, type Viewer, type ViewerDeps } from './viewer'

export type AccountProfile = MeProfile

/** Lo que responde /api/me: el tipo es el del navegador, así no hay dos formas que se separen. */
export type Account = Me

/** La cuenta de la sesión de estas cabeceras. Sin sesión válida, `{ signedIn: false }`. */
export async function getAccount(
  headers: Headers,
  deps: ViewerDeps & {
    env?: Record<string, string | undefined>
    /** Quién mira, si ya se leyó en esta petición: la sesión no se busca otra vez. */
    viewer?: Viewer
  } = {},
): Promise<Account> {
  const viewer = deps.viewer ?? (await getViewer(headers, deps))
  if (!viewer.signedIn) return { signedIn: false }

  const db = deps.db ?? (await memberDb())
  const env = deps.env ?? process.env
  const now = deps.now ?? new Date()
  const [rows, version, [since], writable, offered, saved, board, trades] = await Promise.all([
    db
      .select({
        id: memberProfile.id,
        name: memberProfile.name,
        isDefault: memberProfile.isDefault,
        breedId: memberProfile.breedId,
        gender: memberProfile.gender,
        server: memberProfile.server,
      })
      .from(memberProfile)
      .where(eq(memberProfile.memberId, viewer.memberId))
      .orderBy(desc(memberProfile.isDefault), asc(memberProfile.createdAt), asc(memberProfile.id)),
    avatarVersionOf(db, viewer.memberId),
    db
      .select({ createdAt: member.createdAt, blocked: barredByPanel(member.id) })
      .from(member)
      .where(eq(member.id, viewer.memberId)),
    writableProfileId(viewer.memberId, viewer.premium, db),
    db
      .select({ memberId: memberImportOffer.memberId })
      .from(memberImportOffer)
      .where(eq(memberImportOffer.memberId, viewer.memberId)),
    viewer.premium ? savedGuidesNews(db, viewer.memberId) : null,
    boardEnabled(env)
      ? Promise.all([
          boardNews(db, viewer.memberId, now.getTime()),
          characterLevels(db, viewer.memberId),
        ])
      : null,
    tradesEnabled(env) ? tradeNews(db, viewer.memberId, now) : null,
  ])
  const live = liveEnabled(env) && !since?.blocked && { live: true }
  const profiles: AccountProfile[] = rows.map((row) => {
    // La columna es texto libre en la base; aquí solo pasa un sexo conocido.
    const gender = isGender(row.gender) ? row.gender : null
    const breed = breedById(row.breedId)
    return {
      ...row,
      gender,
      head: breed ? breedImage(breed, gender) : null,
      readOnly: writable !== null && row.id !== writable,
    }
  })
  const main = profiles[0]
  const breed = breedById(main?.breedId)
  const avatar = version
    ? avatarUrl(version)
    : breed
      ? breedImage(breed, main?.gender)
      : viewer.image

  return {
    signedIn: true,
    name: viewer.name,
    email: viewer.email,
    avatar,
    avatarUploaded: version !== null,
    // `getViewer` ya comprobó que la fila existe; el reloj de ahora solo cubre un borrado entre medias.
    memberSince: (since?.createdAt ?? new Date()).toISOString(),
    premium: viewer.premium,
    plan: viewer.plan,
    ...(viewer.endedAt !== undefined && { sharedUntil: viewer.endedAt }),
    profiles,
    importOffered: offered.length > 0,
    ...(saved && { saved }),
    ...(board && {
      board: {
        ...board[0],
        levels: board[1],
        ...live,
      },
    }),
    ...(trades && { trades: { ...trades, ...live } }),
  }
}
