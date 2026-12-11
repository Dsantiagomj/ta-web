import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { AccountTabs } from '@/components/members/AccountTabs'
import { membersStrings as s } from '@/components/members/members-strings'
import '@/components/members/members.css'
import { membersEnabled } from '@/lib/members/flags'

// Pantallas de miembros: por petición, sin indexar y 404 mientras las cuentas estén apagadas.
// La sesión no se lee aquí: cada página pide `requireMember('/ruta')` para volver a ella tras
// entrar.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: s.accountTitle,
  robots: { index: false, follow: false },
}

export default function CuentaLayout({ children }: { children: ReactNode }) {
  if (!membersEnabled(process.env)) notFound()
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
