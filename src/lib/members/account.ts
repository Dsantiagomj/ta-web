// La cuenta de quien mira (AUTH-10): lo que /api/me devuelve a la cabecera. La sesión y el
// Premium salen de `getViewer`, el único sitio que los lee; aquí solo se añaden los perfiles y
// la imagen del miembro de esa sesión, y nada de otro. Como `getViewer`, solo la importan manejadores de
// ruta dinámicos, nunca una página ISR (la guarda member-viewer-isr lo comprueba).
import { asc, desc, eq } from '@payloadcms/db-postgres/drizzle'

import { avatarUrl, avatarVersionOf } from './avatar'
import { breedById, breedImage, isGender, type Gender } from './breeds'
import { writableProfileId } from './profiles'
import { member, memberImportOffer, memberProfile } from './schema'
import { getViewer, memberDb, type ViewerDeps, type ViewerPlan } from './viewer'

export type AccountProfile = {
  id: string
  name: string
  isDefault: boolean
  breedId: number | null
  gender: Gender | null
  server: string | null
  /** La cabeza de su clase y sexo; sin clase, `null`. */
  head: string | null
  /**
   * Sin Premium (nunca lo tuvo o se le venció), solo el primero que se creó se escribe: los
   * demás se ven pero no guardan progreso (S23; `canWriteProfile` lo hace cumplir).
   */
  readOnly: boolean
}

export type Account =
  | { signedIn: false }
  | {
      signedIn: true
      name: string
      email: string
      /** La imagen subida; si no hay, la cabeza del personaje; si no, la del proveedor. */
      avatar: string | null
      /** Si `avatar` es una imagen que subió el miembro (y se puede quitar). */
      avatarUploaded: boolean
      /** Cuándo se creó la cuenta (ISO 8601), para «Miembro desde…». */
      memberSince: string
      premium: boolean
      plan: ViewerPlan
      profiles: AccountProfile[]
      /**
       * Si el miembro ya contestó el diálogo de importar en algún aparato (UX-01): con `true`,
       * ningún navegador vuelve a ofrecerlo solo (progress-sync/start.ts).
       */
      importOffered: boolean
    }

/** La cuenta de la sesión de estas cabeceras. Sin sesión válida, `{ signedIn: false }`. */
export async function getAccount(headers: Headers, deps: ViewerDeps = {}): Promise<Account> {
  const viewer = await getViewer(headers, deps)
  if (!viewer.signedIn) return { signedIn: false }

  const db = deps.db ?? (await memberDb())
  const [rows, version, [since], writable, offered] = await Promise.all([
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
    db.select({ createdAt: member.createdAt }).from(member).where(eq(member.id, viewer.memberId)),
    writableProfileId(viewer.memberId, viewer.premium, db),
    db
      .select({ memberId: memberImportOffer.memberId })
      .from(memberImportOffer)
      .where(eq(memberImportOffer.memberId, viewer.memberId)),
  ])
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
    profiles,
    importOffered: offered.length > 0,
  }
}
