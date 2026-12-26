import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { loadSiteSettings } from '@/app/(frontend)/site-data'
import { MemberBoard } from '@/components/board/MemberBoard'
import { BOARD_PATH, boardHref, viewOf } from '@/components/board/board-url'
import { BoardLanding } from '@/components/community/Landing'
import { placeSeo } from '@/components/site/place-seo'
import { boardEnabled } from '@/lib/board/flag'
import { membersMode } from '@/lib/members/flags'
import { giftOpen } from '@/lib/members/gift'
import { currentAccount, requireMember } from '@/lib/members/require-member'
import { placeMetadata } from '@/lib/site-copy/metadata'
import { tradesEnabled } from '@/lib/trades/flag'

// Los estilos de la página van aquí y no con su componente, que llega aparte: sin ellos se vería un
// instante sin formato.
import '@/components/board/board-button.css'
import '@/components/board/board.css'
import '@/components/board/board-page.css'

// El tablero de anuncios en su propia página (C1; DESIGN.md, Notice board): por petición y 404 si
// no está encendido. Sin sesión, qué es, con un ejemplo inventado (AU-32; DESIGN.md, Community
// landings); quien pedía un anuncio o una vista concreta pasa por /entrar y vuelve a lo mismo.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return placeMetadata(BOARD_PATH, placeSeo.tablero, await loadSiteSettings(), process.env)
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
  const href = boardHref(view)
  // Qué es, con «Crear cuenta gratis» y el regalo, solo si cualquiera puede crear una: en la beta cerrada
  // se pasa por /entrar, como antes.
  const landing = href === BOARD_PATH && membersMode(process.env) === 'on'
  const account = landing ? await currentAccount() : await requireMember(href)
  if (!account.signedIn) {
    return (
      <BoardLanding other={tradesEnabled(process.env)} gift={giftOpen(process.env, new Date())} />
    )
  }
  const { plan, profiles, board } = account
  if (!board) notFound()
  return (
    <MemberBoard
      premium={plan === 'premium'}
      unread={board.unread}
      profiles={profiles}
      levels={board.levels}
    />
  )
}
