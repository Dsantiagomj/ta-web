import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { AccountTabsFrame } from '@/components/members/AccountTabsFrame'
import { IdentityCard } from '@/components/members/identity/IdentityCard'
import { membersStrings as s } from '@/components/members/members-strings'
import { membersEnabled } from '@/lib/members/flags'
import { currentAccount } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

// El marco de las pestañas de /cuenta (S8): la tarjeta de la cuenta a la izquierda y, a la
// derecha, el título, las pestañas y la pestaña abierta. La URL no cambia: (pestanas) es un grupo
// de rutas. Sin sesión no pinta la tarjeta: la página redirige a /entrar con su propia ruta.
export default async function CuentaPestanasLayout({ children }: { children: ReactNode }) {
  // Como en requireMember: Next pinta layouts y página a la vez, y con las cuentas apagadas
  // nada debe leer la sesión.
  if (!membersEnabled(process.env)) notFound()
  const account = await currentAccount()
  return (
    <main id="contenido" className="mb-frame mb-account">
      {account.signedIn && (
        <IdentityCard
          name={account.name}
          email={account.email}
          avatar={account.avatar}
          memberSince={account.memberSince}
          plan={account.plan}
        />
      )}
      <div className="mb-account__main">
        <h1 className="mb-eyebrow mb-account__title">{s.accountTitle}</h1>
        <AccountTabsFrame>{children}</AccountTabsFrame>
      </div>
    </main>
  )
}
