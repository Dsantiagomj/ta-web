import type { Metadata } from 'next'

import { GamesPage } from '@/components/games/GamesPage'
import { gamePageStrings } from '@/components/games/page-strings'
import { indexMetadata } from '@/lib/site-copy/metadata'

import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'
import { loadSiteSettings } from '../../site-data'

// /juegos. La misma página para todos (ISR): la clasificación y lo jugado hoy los pide el
// navegador a /api/juegos. De captura opcional, como los índices
// (src/app/(frontend)/index-route.ts). Cada juego tiene su ruta (../[juego]), para que la isla de
// la partida no baje aquí.
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

export async function generateMetadata({ params }: { params: IndexParams }): Promise<Metadata> {
  await onlyIndex(params)
  return indexMetadata('/juegos', gamePageStrings.seo.juegos, await loadSiteSettings())
}

export default async function GamesRoute({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  return <GamesPage />
}
