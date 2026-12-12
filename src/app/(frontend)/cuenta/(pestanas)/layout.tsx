import type { ReactNode } from 'react'

import { AccountTabs } from '@/components/members/AccountTabs'
import { membersStrings as s } from '@/components/members/members-strings'

// El marco de las pestañas de /cuenta: el título y las pestañas, comunes a Perfil, Personaje
// y Privacidad. La URL no cambia: (pestanas) es un grupo de rutas.
export default function CuentaPestanasLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mb-frame">
      <header className="mb-head">
        <p className="mb-eyebrow">{s.eyebrow}</p>
        <h1 className="mb-title">{s.accountTitle}</h1>
      </header>
      <AccountTabs />
      {children}
    </main>
  )
}
