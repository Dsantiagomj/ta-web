import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { tradesPageStrings } from '@/components/trades/page-strings'
import { TradesPage } from '@/components/trades/TradesPage'
import { tradesHref, viewOf } from '@/components/trades/trades-url'
import { requireMember } from '@/lib/members/require-member'
import { tradesEnabled } from '@/lib/trades/flag'
import { readTradeSoulViews } from '@/lib/trades/souls-cache'

// Los intercambios de almas en su propia página (C2; DESIGN.md, Soul trades): por petición, sin indexar
// y 404 si no están encendidos. Sin sesión lleva a /entrar y vuelve a lo mismo.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: tradesPageStrings.title,
  robots: { index: false, follow: false },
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
  const { plan, profiles, trades } = await requireMember(tradesHref(view))
  if (!trades) notFound()
  const { href, souls } = await readTradeSoulViews()
  return (
    <TradesPage
      premium={plan === 'premium'}
      news={trades}
      profiles={profiles}
      catalog={souls}
      listHref={href}
    />
  )
}
