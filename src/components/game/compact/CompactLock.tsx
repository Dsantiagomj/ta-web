import { LockIcon } from '@/components/members/row-icons'
import { PREMIUM_HREF } from '@/components/members/premium/PremiumLock'
import { compactHref } from '@/lib/guides/compact'
import type { QuestHeaderData } from '@/lib/guides/page'
import { entrarHref } from '@/lib/members/client/next-path'

import { GuideViewSwitch } from '../GuideViewSwitch'
import { QuestSubtitle } from '../QuestHeader'
import { gameStrings } from '../strings'

const s = gameStrings.compactLock

/**
 * /compacto/<slug> para quien no tiene Premium (gratis, Premium terminado o sin cuenta): el
 * título de la guía, su subtítulo, el selector y el candado de página (DESIGN.md, Premium
 * lock, Page). Solo recibe el título y el subtítulo: los pasos, las capturas y la cabecera no
 * llegan ni al HTML ni al RSC de quien no tiene el derecho (cuentas-premium S2).
 */
export function CompactLock({
  slug,
  title,
  meta,
  signedIn,
}: {
  slug: string
  title: string
  meta: QuestHeaderData['meta']
  /** Sin cuenta, además «Entra con tu cuenta», que vuelve a la guía compacta. */
  signedIn: boolean
}) {
  return (
    <main id="contenido" className="quest quest--compact">
      <header className="qhead qhead--compact qhead--locked">
        <h1 className="qhead__title">{title}</h1>
        <QuestSubtitle meta={meta} />
        <GuideViewSwitch slug={slug} current="compact" />
      </header>
      <section className="cmp-lock" aria-labelledby="cmp-lock-title">
        <span className="cmp-lock__icon">
          <LockIcon />
        </span>
        <h2 id="cmp-lock-title">{s.title}</h2>
        <p>{s.body}</p>
        <p>{s.free}</p>
        <div className="cmp-lock__acts">
          <a className="mb-btn mb-btn--primary" href={PREMIUM_HREF}>
            {s.seePremium}
          </a>
          <a className="mb-btn mb-btn--secondary" href={`/${slug}`}>
            {s.seeFull}
          </a>
        </div>
        {!signedIn && (
          <p className="cmp-lock__in">
            {s.signInBefore}
            <a href={entrarHref(compactHref(slug))}>{s.signIn}</a>
          </p>
        )}
      </section>
    </main>
  )
}
