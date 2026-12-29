import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { AccountTabsFrame } from '@/components/members/AccountTabsFrame'
import { IdentityCard } from '@/components/members/identity/IdentityCard'
import { AccountRoom } from '@/components/members/room/AccountRoom'
import { roomPeople } from '@/components/members/room/room-people'
import { membersEnabled } from '@/lib/members/flags'
import { currentAccount } from '@/lib/members/require-member'
import { THEME_COOKIE, resolveTheme } from '@/lib/theme/theme'

export const dynamic = 'force-dynamic'

// El marco de las pestañas de /cuenta (S8): de quién es la cuenta junto a su sala, las pestañas y la
// pestaña abierta. La sala vive aquí, y no en cada página, para que al cambiar de pestaña se mueva la
// cámara. La URL no cambia: (pestanas) es un grupo de rutas. Sin sesión no pinta nada de la cuenta: la
// página redirige a /entrar con su propia ruta.
export default async function CuentaPestanasLayout({ children }: { children: ReactNode }) {
  // Como en requireMember: Next pinta layouts y página a la vez, y con las cuentas apagadas
  // nada debe leer la sesión.
  if (!membersEnabled(process.env)) notFound()
  const account = await currentAccount()
  const people = account.signedIn ? roomPeople(account.profiles) : []
  return (
    <main id="contenido" className="mb-account">
      {account.signedIn && (
        <div className="mb-account__top">
          <AccountRoom
            people={people}
            theme={resolveTheme((await cookies()).get(THEME_COOKIE)?.value, {
              premium: account.premium,
            })}
            premium={account.premium}
          />
          <IdentityCard
            name={account.name}
            email={account.email}
            avatar={account.avatar}
            memberSince={account.memberSince}
            plan={account.plan}
            people={people}
          />
        </div>
      )}
      <div className="mb-account__main">
        <AccountTabsFrame>{children}</AccountTabsFrame>
      </div>
    </main>
  )
}
