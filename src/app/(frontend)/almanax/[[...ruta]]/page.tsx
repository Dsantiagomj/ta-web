import type { Metadata } from 'next'

import { AlmanaxPage } from '@/components/almanax/AlmanaxPage'
import { almanaxSeo } from '@/components/almanax/page-strings'
import { ALMANAX_PATH } from '@/lib/almanax/path'
import { loadAlmanax } from '@/lib/almanax/queries'
import { indexMetadata } from '@/lib/site-copy/metadata'

import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'
import { loadSiteSettings } from '../../site-data'

// /almanax. La misma página para todos (ISR), y lo que lee caduca cuando cambia el día en París
// (loadAlmanax): la primera visita del día nuevo puede llevarse la copia de ayer, y el navegador la
// corrige (use-today.ts). De captura opcional, como los índices (../../index-route.ts).
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

export async function generateMetadata({ params }: { params: IndexParams }): Promise<Metadata> {
  await onlyIndex(params)
  return indexMetadata(ALMANAX_PATH, almanaxSeo, await loadSiteSettings())
}

export default async function AlmanaxRoute({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  return <AlmanaxPage data={await loadAlmanax()} />
}
