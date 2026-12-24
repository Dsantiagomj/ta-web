import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { GamePage, GamesPage } from '@/components/games/GamesPage'
import { gameStrings } from '@/components/games/strings'
import { GAMES, type Game } from '@/lib/games/rules'
import { giftOpen } from '@/lib/members/gift'
import { indexMetadata } from '@/lib/site-copy/metadata'

import { type IndexParams, noStaticIndex } from '../../index-route'
import { loadSiteSettings } from '../../site-data'

// /juegos, /juegos/mapa y /juegos/monstruo. La misma página para todos (ISR): lo jugado hoy lo lee
// el navegador de su cookie y la partida la lleva /api/juegos. Se regenera cada hora como mucho,
// para que lo del regalo de Navidad se quite solo. De captura opcional, como los índices
// (src/app/(frontend)/index-route.ts).
export const revalidate = 3600

export const generateStaticParams = noStaticIndex

/** El juego de la dirección, o `null` en la entrada; otra dirección es 404. */
async function gameOf(params: IndexParams): Promise<Game | null> {
  const { ruta = [] } = await params
  if (ruta.length === 0) return null
  const game = GAMES.find((one) => one === ruta[0])
  if (!game || ruta.length > 1) notFound()
  return game
}

export async function generateMetadata({ params }: { params: IndexParams }): Promise<Metadata> {
  const game = await gameOf(params)
  const path = game ? `/juegos/${game}` : '/juegos'
  return indexMetadata(path, gameStrings.seo[game ?? 'juegos'], await loadSiteSettings())
}

export default async function GamesRoute({ params }: { params: IndexParams }) {
  const game = await gameOf(params)
  if (!game) return <GamesPage />
  const files = process.env.MEDIA_BASE_URL?.trim().replace(/\/+$/, '') ?? ''
  return <GamePage game={game} media={`${files}/juegos`} gift={giftOpen(process.env, new Date())} />
}
