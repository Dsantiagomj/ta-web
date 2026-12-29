import { cookies, headers } from 'next/headers'

import { accountTabMetadata } from '@/components/members/account-tab-metadata'
import { ImportsSection } from '@/components/members/personaje/ImportsSection'
import { PersonajesList } from '@/components/members/personaje/PersonajesList'
import { personajeStrings as s } from '@/components/members/personaje/personaje-strings'
import { RoomArt } from '@/components/members/room/RoomArt'
import { roomPeople } from '@/components/members/room/room-people'
import { writableProfileId } from '@/lib/members/profiles'
import { requireMember } from '@/lib/members/require-member'
import { getViewer } from '@/lib/members/viewer'
import { THEME_COOKIE, resolveTheme } from '@/lib/theme/theme'

export const dynamic = 'force-dynamic'

export const metadata = accountTabMetadata('/cuenta/personaje')

/**
 * Personaje (PROG-9, S1-S5, S23, S24): los personajes del miembro, cada uno con su tarjeta y su
 * formulario. Sin Premium solo uno se edita (el más antiguo, por la misma regla que las rutas).
 * Debajo, importar desde Dofus y las importaciones que se pueden deshacer (UX-02).
 */
export default async function PersonajePage() {
  const account = await requireMember('/cuenta/personaje')
  const viewer = await getViewer(await headers())
  const writableId = viewer.signedIn
    ? await writableProfileId(viewer.memberId, account.premium)
    : null
  const theme = resolveTheme((await cookies()).get(THEME_COOKIE)?.value, {
    premium: account.premium,
  })
  return (
    // template.tsx ya envuelve cada pestaña en su .mb-panel (y su animación de entrada).
    <>
      <h2 className="mb-h2">{s.title}</h2>
      <PersonajesList
        initial={account.profiles}
        premium={account.premium}
        lapsed={account.plan === 'lapsed'}
        writableId={writableId}
      />
      {/* Importar desde Dofus, y UX-02: las importaciones que se pueden deshacer y lo apartado en
          este navegador. */}
      <ImportsSection
        profiles={account.profiles}
        premium={account.premium}
        art={
          <RoomArt people={roomPeople(account.profiles)} theme={theme} premium={account.premium} />
        }
      />
    </>
  )
}
