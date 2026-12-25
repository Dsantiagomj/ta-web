// El candado de Premium y la etiqueta del plan (DESIGN.md, Premium lock y Tags). El candado es
// una frase que nombra lo bloqueado, con un candado en el color de Premium y un enlace a
// /premium: nunca el color solo. Sirve igual para servidor y cliente (no tiene estado).
import type { ReactNode } from 'react'

import { LockIcon } from '../row-icons'

/** El plan del miembro, como lo da `/api/me` (copiado aquí: este módulo no importa nada del servidor). */
export type MemberPlan = 'free' | 'premium' | 'lapsed'

export const premiumStrings = {
  seePremium: 'Ver Premium',
  plan: { free: 'Cuenta gratis', premium: 'Premium', lapsed: 'Premium terminado' },
} as const

export const PREMIUM_HREF = '/premium'

/**
 * `inline`: la frase y «Ver Premium» como enlace, junto al control bloqueado. `slot`: una
 * tarjeta discontinua donde iría la acción de Premium, con «Ver Premium» como botón secundario.
 */
export function PremiumLock({
  children,
  variant = 'inline',
}: {
  children: ReactNode
  variant?: 'inline' | 'slot'
}) {
  if (variant === 'slot') {
    return (
      <div className="mb-lock mb-lock--slot">
        <p className="mb-lock__text">
          <span className="mb-lock__icon">
            <LockIcon />
          </span>
          <span>{children}</span>
        </p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion) */}
        <a className="mb-btn mb-btn--secondary" href={PREMIUM_HREF}>
          {premiumStrings.seePremium}
        </a>
      </div>
    )
  }
  return (
    <p className="mb-lock mb-lock__text">
      <span className="mb-lock__icon">
        <LockIcon />
      </span>
      <span>
        {children}{' '}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion) */}
        <a href={PREMIUM_HREF}>{premiumStrings.seePremium}</a>
      </span>
    </p>
  )
}

/** El plan con palabras: Premium en su color; gratis y terminado, neutros. */
export function PlanTag({ plan }: { plan: MemberPlan }) {
  const tone = plan === 'premium' ? 'mb-tag--premium' : 'mb-tag--line'
  return <span className={`mb-tag ${tone}`}>{premiumStrings.plan[plan]}</span>
}
