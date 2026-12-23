import { accountTabMetadata } from '@/components/members/account-tab-metadata'
import { PlanCard } from '@/components/members/suscripcion/PlanCard'
import { requireMember } from '@/lib/members/require-member'
import { freeSessionLimit } from '@/lib/members/session-limit-config'

export const dynamic = 'force-dynamic'

export const metadata = accountTabMetadata('/cuenta/suscripcion')

/**
 * Suscripción: el plan de la cuenta (gratis, Premium o Premium terminado) y lo que da. Solo
 * lee `account.plan`; el límite de dispositivos viene de la configuración.
 */
export default async function SuscripcionPage() {
  const account = await requireMember('/cuenta/suscripcion')
  // template.tsx ya envuelve cada pestaña en su .mb-panel (y su animación de entrada).
  return <PlanCard plan={account.plan} devices={freeSessionLimit(process.env)} />
}
