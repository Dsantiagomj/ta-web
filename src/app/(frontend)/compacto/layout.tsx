import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import '@/components/members/members.css'
import { membersEnabled } from '@/lib/members/flags'

// El modo compacto (PREM-2): por petición, sin indexar y 404 mientras las cuentas estén
// apagadas. Lee la sesión en cada visita, así que nunca se guarda en la CDN (private, no-store).
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { robots: { index: false, follow: false } }

export default function CompactoLayout({ children }: { children: ReactNode }) {
  if (!membersEnabled(process.env)) notFound()
  return children
}
