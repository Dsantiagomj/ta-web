import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import '@/components/members/entrar/entrar.css'
import { membersStrings as s } from '@/components/members/members-strings'
import { membersEnabled } from '@/lib/members/flags'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: s.entrarTitle,
  robots: { index: false, follow: false },
}

/**
 * La guarda de /entrar: 404 con las cuentas apagadas, sin indexar y siempre dinámica. El marco
 * va aquí y no en cada página para que la escena siga puesta al pasar de una pantalla a otra.
 */
export default function EntrarLayout({ children }: { children: ReactNode }) {
  if (!membersEnabled(process.env)) notFound()
  return <AuthFrame>{children}</AuthFrame>
}
