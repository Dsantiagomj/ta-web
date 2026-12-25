import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { GamePage } from '@/components/games/GamePage'
import { gamePageStrings } from '@/components/games/page-strings'
import { GAMES, type Game } from '@/lib/games/rules'
import { indexMetadata } from '@/lib/site-copy/metadata'

import { loadSiteSettings } from '../../site-data'

// /juegos/mapa y /juegos/monstruo. La misma página para todos (ISR): la partida la pide el
// navegador a /api/juegos.
export const revalidate = 86400

type Params = Promise<{ juego: string }>

/** El build no tiene base de datos: la primera visita genera la página de cada juego. */
export function generateStaticParams() {
  return []
}

/** El juego de la dirección; otra es 404. */
async function gameOf(params: Params): Promise<Game> {
  const { juego } = await params
  return GAMES.find((one) => one === juego) ?? notFound()
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const game = await gameOf(params)
  return indexMetadata(`/juegos/${game}`, gamePageStrings.seo[game], await loadSiteSettings())
}

export default async function GameRoute({ params }: { params: Params }) {
  const game = await gameOf(params)
  const files = process.env.MEDIA_BASE_URL?.trim().replace(/\/+$/, '') ?? ''
  return <GamePage game={game} media={`${files}/juegos`} />
}
