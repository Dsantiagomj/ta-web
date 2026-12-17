import { headers } from 'next/headers'

import { PersonajesList } from '@/components/members/personaje/PersonajesList'
import { personajeStrings as s } from '@/components/members/personaje/personaje-strings'
import { writableProfileId } from '@/lib/members/profiles'
import { requireMember } from '@/lib/members/require-member'
import { getViewer } from '@/lib/members/viewer'

export const dynamic = 'force-dynamic'

/**
 * Personaje (PROG-9, S1-S5, S23, S24): los personajes del miembro, cada uno con su tarjeta y su
 * formulario. Sin Premium solo uno se edita (el más antiguo, por la misma regla que las rutas).
 */
export default async function PersonajePage() {
  const account = await requireMember('/cuenta/personaje')
  const viewer = await getViewer(await headers())
  const writableId = viewer.signedIn
    ? await writableProfileId(viewer.memberId, account.premium)
    : null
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
    </>
  )
}
