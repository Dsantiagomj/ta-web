import { redirect } from 'next/navigation'

import { ImportOffer } from '@/components/members/personaje/ImportOffer'
import { WelcomeEditor } from '@/components/members/personaje/WelcomeEditor'
import { personajeStrings as s } from '@/components/members/personaje/personaje-strings'
import { WelcomeTorre } from '@/components/members/personaje/WelcomeTorre'
import { GiftLine } from '@/components/members/premium/GiftLine'
import { hasCharacter, signupMethod } from '@/lib/members/client/character'
import { safeNextPath } from '@/lib/members/client/next-path'
import { requireMember } from '@/lib/members/require-member'
import { hasSignUpGift } from '@/lib/members/sign-up-gift'
import { memberDb } from '@/lib/members/viewer'

export const dynamic = 'force-dynamic'

type Param = string | string[] | undefined
type Props = { searchParams: Promise<{ next?: Param; alta?: Param; importar?: Param }> }

/**
 * La primera vez (S3): una cuenta recién creada llega aquí a crear su personaje y luego sigue a
 * `next` (validado). Quien ya lo tiene pasa de largo, salvo con `?importar=<personaje>`: acaba de
 * crearlo y, con Premium, se le ofrece traer sus misiones de Dofus. Sin las pestañas de /cuenta.
 */
export default async function BienvenidaPage({ searchParams }: Props) {
  const params = await searchParams
  const raw = params.next
  const next = safeNextPath(Array.isArray(raw) ? raw[0] : raw)
  const account = await requireMember(`/cuenta/bienvenida?next=${encodeURIComponent(next)}`)
  if (hasCharacter(account.profiles)) {
    const created = account.profiles.find(({ id }) => id === params.importar)
    if (!created || !account.premium) redirect(next)
    return <ImportOffer character={created} next={next} />
  }
  const [profile] = account.profiles
  const gift = await hasSignUpGift(await memberDb(), account.email, new Date())
  return (
    <main id="contenido" className="mb-frame mb-welcome">
      <header className="mb-welcome__intro">
        <WelcomeTorre />
        <div className="mb-head">
          <p className="mb-eyebrow">{s.welcome.eyebrow}</p>
          <h1 className="mb-title">{s.welcome.title}</h1>
          <p className="mb-lead">{s.welcome.lead}</p>
          {gift && <GiftLine where="welcome" />}
        </div>
      </header>
      <WelcomeEditor
        initial={profile ?? null}
        next={next}
        premium={account.premium}
        signup={signupMethod(params.alta)}
      />
    </main>
  )
}
