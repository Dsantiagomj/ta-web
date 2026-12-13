import { PersonajeCard } from '@/components/members/personaje/PersonajeCard'
import { personajeStrings as s } from '@/components/members/personaje/personaje-strings'
import { requireMember } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

/**
 * Personaje (PROG-9, S1-S5): un personaje por miembro, con nombre, servidor, sexo y clase, que
 * se crea o se edita aquí con un solo formulario.
 */
export default async function PersonajePage() {
  const account = await requireMember('/cuenta/personaje')
  const [profile] = account.profiles
  return (
    // template.tsx ya envuelve cada pestaña en su .mb-panel (y su animación de entrada).
    <>
      <h2 className="mb-h2">{s.title}</h2>
      <p className="mb-lead">
        {s.lead} {s.later}
      </p>
      <PersonajeCard initial={profile ?? null} />
    </>
  )
}
