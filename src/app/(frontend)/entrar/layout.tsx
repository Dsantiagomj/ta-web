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
 * El marco de /entrar: la columna del formulario (27rem como máximo) y, desde 64rem, la
 * columna del arte a su lado. Las pantallas de entrar, registro, verificar y recuperar
 * pintan solo su columna.
 */
export default function EntrarLayout({ children }: { children: ReactNode }) {
  if (!membersEnabled(process.env)) notFound()
  return (
    <main className="mb-auth">
      <div className="mb-auth__col">{children}</div>
      <div className="mb-auth__art" aria-hidden="true" />
    </main>
  )
}
