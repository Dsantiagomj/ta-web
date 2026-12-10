// La cuenta de quien mira (AUTH-10): lo que /api/me devuelve a la cabecera. La sesión y el
// Premium salen de `getViewer`, el único sitio que los lee; aquí solo se añaden los perfiles
// del miembro de esa sesión, y nada de otro. Como `getViewer`, solo la importan manejadores de
// ruta dinámicos, nunca una página ISR (la guarda member-viewer-isr lo comprueba).
import { asc, desc, eq } from '@payloadcms/db-postgres/drizzle'

import { memberProfile } from './schema'
import { getViewer, memberDb, type ViewerDeps, type ViewerPlan } from './viewer'

export type AccountProfile = {
  id: string
  name: string
  isDefault: boolean
  breedId: number | null
}

export type Account =
  | { signedIn: false }
  | {
      signedIn: true
      name: string
      email: string
      avatar: string | null
      premium: boolean
      plan: ViewerPlan
      profiles: AccountProfile[]
    }

/** La cuenta de la sesión de estas cabeceras. Sin sesión válida, `{ signedIn: false }`. */
export async function getAccount(headers: Headers, deps: ViewerDeps = {}): Promise<Account> {
  const viewer = await getViewer(headers, deps)
  if (!viewer.signedIn) return { signedIn: false }

  const db = deps.db ?? (await memberDb())
  const profiles = await db
    .select({
      id: memberProfile.id,
      name: memberProfile.name,
      isDefault: memberProfile.isDefault,
      breedId: memberProfile.breedId,
    })
    .from(memberProfile)
    .where(eq(memberProfile.memberId, viewer.memberId))
    .orderBy(desc(memberProfile.isDefault), asc(memberProfile.createdAt), asc(memberProfile.id))

  return {
    signedIn: true,
    name: viewer.name,
    email: viewer.email,
    avatar: viewer.image,
    premium: viewer.premium,
    plan: viewer.plan,
    profiles,
  }
}
