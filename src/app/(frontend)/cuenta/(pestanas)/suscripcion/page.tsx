import { eq } from '@payloadcms/db-postgres/drizzle'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { accountTabMetadata } from '@/components/members/account-tab-metadata'
import { RoomArt } from '@/components/members/room/RoomArt'
import { roomPeople } from '@/components/members/room/room-people'
import { PlanCard } from '@/components/members/suscripcion/PlanCard'
import { KofiSupport } from '@/components/members/suscripcion/KofiSupport'
import { entrarHref } from '@/lib/members/client/next-path'
import { premiumEndsAt } from '@/lib/members/entitlements'
import { currentViewer, requireMember } from '@/lib/members/require-member'
import { memberEntitlement } from '@/lib/members/schema'
import { freeSessionLimit } from '@/lib/members/session-limit-config'
import { memberDb } from '@/lib/members/viewer'
import { kofiToken } from '@/lib/support/config'
import { supportCodeOf } from '@/lib/support/payments'
import { THEME_COOKIE, resolveTheme } from '@/lib/theme/theme'

import { loadSiteSettings } from '../../../site-data'

export const dynamic = 'force-dynamic'

export const metadata = accountTabMetadata('/cuenta/suscripcion')

/** Lo que hace falta para conseguir Premium con una donación, o `null` si están apagadas. */
async function supportOf(memberId: string) {
  if (kofiToken(process.env) === null) return null
  const db = await memberDb()
  const [code, rights, { socials }] = await Promise.all([
    supportCodeOf(db, memberId),
    db
      .select({
        status: memberEntitlement.status,
        currentPeriodEnd: memberEntitlement.currentPeriodEnd,
      })
      .from(memberEntitlement)
      .where(eq(memberEntitlement.memberId, memberId)),
    loadSiteSettings(),
  ])
  return { endsAt: premiumEndsAt(rights, new Date()), code, url: socials.kofi.url }
}

/**
 * Suscripción: el plan de la cuenta (gratis, Premium o Premium terminado), cómo se consigue y lo
 * que da. El límite de dispositivos viene de la configuración.
 */
export default async function SuscripcionPage() {
  const { plan, premium, profiles } = await requireMember('/cuenta/suscripcion')
  const viewer = await currentViewer()
  if (!viewer.signedIn) redirect(entrarHref('/cuenta/suscripcion'))
  const support = await supportOf(viewer.memberId)
  const theme = resolveTheme((await cookies()).get(THEME_COOKIE)?.value, { premium })
  // template.tsx ya envuelve cada pestaña en su .mb-panel (y su animación de entrada).
  return (
    <PlanCard
      plan={plan}
      devices={freeSessionLimit(process.env)}
      importArt={<RoomArt people={roomPeople(profiles)} theme={theme} premium={premium} />}
      support={support && <KofiSupport plan={plan} {...support} />}
    />
  )
}
