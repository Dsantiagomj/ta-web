import { PersonajeCard } from '@/components/members/personaje/PersonajeCard'
import { personajeStrings as s } from '@/components/members/personaje/personaje-strings'
import { requireMember } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

/** Personaje (PROG-9, S15): un personaje por miembro, que se nombra y se renombra aquí. */
export default async function PersonajePage() {
  const account = await requireMember('/cuenta/personaje')
  const [profile] = account.profiles
  return (
    <div className="mb-panel">
      <h2 className="mb-h2">{s.title}</h2>
      <p className="mb-lead">
        {s.lead} {s.later}
      </p>
      <PersonajeCard
        initial={
          profile
            ? {
                id: profile.id,
                name: profile.name,
                isDefault: profile.isDefault,
                breedId: profile.breedId,
              }
            : null
        }
      />
    </div>
  )
}
