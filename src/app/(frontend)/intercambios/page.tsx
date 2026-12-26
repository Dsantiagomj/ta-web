import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { loadSiteSettings } from '@/app/(frontend)/site-data'
import { TradesLanding } from '@/components/community/Landing'
import { placeSeo } from '@/components/site/place-seo'
import { MemberTrades } from '@/components/trades/MemberTrades'
import { TRADES_PATH, tradesHref, viewOf } from '@/components/trades/trades-url'
import { boardEnabled } from '@/lib/board/flag'
import { membersMode } from '@/lib/members/flags'
import { giftOpen } from '@/lib/members/gift'
import { currentAccount, requireMember } from '@/lib/members/require-member'
import { placeMetadata } from '@/lib/site-copy/metadata'
import { tradesEnabled } from '@/lib/trades/flag'
import { readTradeSoulViews } from '@/lib/trades/souls-cache'

// Los estilos de la página van aquí y no con su componente, que llega aparte: sin ellos se vería un
// instante sin formato.
import '@/components/board/board-button.css'
import '@/components/board/board.css'
import '@/components/trades/trades.css'
import '@/components/board/board-page.css'
import '@/components/trades/trades-page.css'

// Los intercambios de almas en su propia página (C2; DESIGN.md, Soul trades): por petición y 404 si
// no están encendidos. Sin sesión, qué son, con un ejemplo inventado (AU-32; DESIGN.md, Community
// landings); quien pedía un cambio o una vista concreta pasa por /entrar y vuelve a lo mismo.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return placeMetadata(TRADES_PATH, placeSeo.intercambios, await loadSiteSettings(), process.env)
}

type Search = Record<string, string | string[] | undefined>

export default async function IntercambiosPage({
  searchParams,
}: {
  searchParams: Promise<Search>
}) {
  if (!tradesEnabled(process.env)) notFound()
  const asked = await searchParams
  const view = viewOf({
    get: (name) => {
      const value = asked[name]
      return typeof value === 'string' ? value : null
    },
  })
  const href = tradesHref(view)
  // Qué es, con «Crear cuenta gratis» y el regalo, solo si cualquiera puede crear una: en la beta cerrada
  // se pasa por /entrar, como antes.
  const landing = href === TRADES_PATH && membersMode(process.env) === 'on'
  const account = landing ? await currentAccount() : await requireMember(href)
  if (!account.signedIn) {
    return (
      <TradesLanding other={boardEnabled(process.env)} gift={giftOpen(process.env, new Date())} />
    )
  }
  const { plan, profiles, trades } = account
  if (!trades) notFound()
  const { href: listHref, souls } = await readTradeSoulViews()
  return (
    <MemberTrades
      premium={plan === 'premium'}
      news={trades}
      profiles={profiles}
      catalog={souls}
      listHref={listHref}
    />
  )
}
