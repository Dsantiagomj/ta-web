import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { BoardPage } from '@/components/board/BoardPage'
import { boardHref, viewOf } from '@/components/board/board-url'
import { boardPageStrings } from '@/components/board/page-strings'
import { boardEnabled } from '@/lib/board/flag'
import { requireMember } from '@/lib/members/require-member'

// El tablero de anuncios en su propia página (C1; DESIGN.md, Notice board): por petición, sin indexar
// y 404 si no está encendido. Sin sesión lleva a /entrar y vuelve a lo mismo.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: boardPageStrings.title,
  robots: { index: false, follow: false },
}

type Search = Record<string, string | string[] | undefined>

export default async function TableroPage({ searchParams }: { searchParams: Promise<Search> }) {
  if (!boardEnabled(process.env)) notFound()
  const asked = await searchParams
  const view = viewOf({
    get: (name) => {
      const value = asked[name]
      return typeof value === 'string' ? value : null
    },
  })
  const { plan, profiles, board } = await requireMember(boardHref(view))
  if (!board) notFound()
  return (
    <BoardPage
      premium={plan === 'premium'}
      unread={board.unread}
      profiles={profiles}
      levels={board.levels}
    />
  )
}
