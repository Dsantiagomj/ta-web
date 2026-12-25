import { redirect } from 'next/navigation'

import { WelcomeEditor } from '@/components/members/personaje/WelcomeEditor'
import { personajeStrings as s } from '@/components/members/personaje/personaje-strings'
import { GiftLine } from '@/components/members/premium/GiftLine'
import { StaticImg } from '@/components/site/StaticImg'
import { hasCharacter, signupMethod } from '@/lib/members/client/character'
import { safeNextPath } from '@/lib/members/client/next-path'
import { requireMember } from '@/lib/members/require-member'
import { hasSignUpGift } from '@/lib/members/sign-up-gift'
import { memberDb } from '@/lib/members/viewer'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ next?: string | string[]; alta?: string | string[] }> }

/**
 * La primera vez (S3): una cuenta recién creada llega aquí a crear su personaje y luego sigue a
 * `next` (validado). Quien ya lo tiene pasa de largo. Sin las pestañas de /cuenta.
 */
export default async function BienvenidaPage({ searchParams }: Props) {
  const params = await searchParams
  const raw = params.next
  const next = safeNextPath(Array.isArray(raw) ? raw[0] : raw)
  const account = await requireMember(`/cuenta/bienvenida?next=${encodeURIComponent(next)}`)
  if (hasCharacter(account.profiles)) redirect(next)
  const [profile] = account.profiles
  const gift = await hasSignUpGift(await memberDb(), account.email, new Date())
  return (
    <main id="contenido" className="mb-frame mb-welcome">
      <header className="mb-welcome__intro">
        <StaticImg
          className="mb-welcome__torre"
          src="/img/inicio/torre-pregunta-172.webp"
          srcSet="/img/inicio/torre-pregunta-172.webp 1x, /img/inicio/torre-pregunta-344.webp 2x"
          width={172}
          height={172}
        />
        <div className="mb-head">
          <p className="mb-eyebrow">{s.welcome.eyebrow}</p>
          <h1 className="mb-title">{s.welcome.title}</h1>
          <p className="mb-lead">{s.welcome.lead}</p>
          {gift && <GiftLine where="welcome" />}
        </div>
      </header>
      <WelcomeEditor initial={profile ?? null} next={next} signup={signupMethod(params.alta)} />
    </main>
  )
}
