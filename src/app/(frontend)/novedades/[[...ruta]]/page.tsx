import type { Metadata } from 'next'

import { NewsPage } from '@/components/news/NewsPage'
import { newsStrings } from '@/components/news/strings'
import { newsDays } from '@/lib/news/news'
import { NEWS_PATH } from '@/lib/news/path'
import { indexMetadata } from '@/lib/site-copy/metadata'

import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'
import { loadSiteSettings } from '../../site-data'

// Las novedades salen del repo y cambian con cada release, que vacía las páginas guardadas. Es
// de captura opcional como /premium: el build no tiene base de datos y el menú la lee
// (src/app/(frontend)/index-route.ts).
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

export async function generateMetadata(): Promise<Metadata> {
  return indexMetadata(NEWS_PATH, newsStrings.seo, await loadSiteSettings())
}

export default async function NewsRoute({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  return <NewsPage days={newsDays()} />
}
