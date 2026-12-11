import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { membersStrings as s } from '@/components/members/members-strings'
import '@/components/members/members.css'
import { membersEnabled } from '@/lib/members/flags'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: s.entrarTitle,
  robots: { index: false, follow: false },
}

/**
 * La guarda de /entrar: 404 con las cuentas apagadas, sin indexar y siempre dinámica. El
 * marco de cada pantalla (la columna del formulario y, a veces, la del arte) lo pinta
 * `AuthFrame`: no todas llevan arte.
 */
export default function EntrarLayout({ children }: { children: ReactNode }) {
  if (!membersEnabled(process.env)) notFound()
  return children
}
