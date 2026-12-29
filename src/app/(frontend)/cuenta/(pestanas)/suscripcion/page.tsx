import { cookies } from 'next/headers'

import { accountTabMetadata } from '@/components/members/account-tab-metadata'
import { RoomArt } from '@/components/members/room/RoomArt'
import { roomPeople } from '@/components/members/room/room-people'
import { PlanCard } from '@/components/members/suscripcion/PlanCard'
import { requireMember } from '@/lib/members/require-member'
import { freeSessionLimit } from '@/lib/members/session-limit-config'
import { THEME_COOKIE, resolveTheme } from '@/lib/theme/theme'

export const dynamic = 'force-dynamic'

export const metadata = accountTabMetadata('/cuenta/suscripcion')

/**
 * Suscripción: el plan de la cuenta (gratis, Premium o Premium terminado) y lo que da. Solo
 * lee `account.plan`; el límite de dispositivos viene de la configuración.
 */
export default async function SuscripcionPage() {
  const account = await requireMember('/cuenta/suscripcion')
  const { plan, premium, profiles } = account
  const theme = resolveTheme((await cookies()).get(THEME_COOKIE)?.value, { premium })
  // template.tsx ya envuelve cada pestaña en su .mb-panel (y su animación de entrada).
  return (
    <PlanCard
      plan={plan}
      devices={freeSessionLimit(process.env)}
      importArt={<RoomArt people={roomPeople(profiles)} theme={theme} premium={premium} />}
    />
  )
}
