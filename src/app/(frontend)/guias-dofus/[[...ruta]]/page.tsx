import type { Metadata } from 'next'

import { DofusIndex } from '@/components/dofus/DofusIndex'
import { plannerOpen } from '@/components/site/own-pages'
import { cachedList } from '@/lib/site/cached-read'
import { DOFUS_GUIDES_TAG } from '@/lib/dofus-guides/cache'
import { dofusIndexView } from '@/lib/dofus-guides/index-view'
import { DOFUS_INDEX_PATH } from '@/lib/dofus-guides/page'
import {
  readDofusList,
  readDofusQuestRows,
  readDofusSteps,
  readSharedDungeons,
} from '@/lib/dofus-guides/queries'
import type { RichTextState } from '@/lib/guides/page'
import { PLANNER_HREF } from '@/lib/planner/client/strings'
import { indexMetadata } from '@/lib/site-copy/metadata'

import { loadIndexTexts, loadSiteSettings } from '../../site-data'
import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'

// Se genera una vez y la CDN la guarda; se regenera cada día como mucho o al guardar en
// el panel (las etiquetas de abajo), como /<slug> (src/app/(frontend)/[slug]/page.tsx).
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

// El título y la descripción son de «Portada e índices»; el nombre del sitio y la imagen al
// compartir, de «Ajustes del sitio».
export async function generateMetadata(): Promise<Metadata> {
  const [texts, settings] = await Promise.all([loadIndexTexts(), loadSiteSettings()])
  return indexMetadata(DOFUS_INDEX_PATH, texts.dofusGuides.seo, settings)
}

// Lo de cada Dofus y la entradilla, en caché con la etiqueta de las guías de Dofus: la caducan
// las guías de Dofus, su índice, los logros, las guías y Media (src/lib/dofus-guides/cache.ts).
const readIndex = cachedList('dofus-guides-index-2', [DOFUS_GUIDES_TAG], async (payload) => {
  const [list, questRows, ways, shared, index] = await Promise.all([
    readDofusList(payload),
    readDofusQuestRows(payload),
    readDofusSteps(payload),
    readSharedDungeons(payload),
    payload.findGlobal({ slug: 'dofus-guides-index', depth: 0, overrideAccess: false }),
  ])
  return {
    view: dofusIndexView(list, { questRows, ...ways, shared }),
    intro: (index.intro ?? null) as RichTextState | null,
  }
})

/** El índice de las guías de Dofus (DESIGN.md, Dofus guides index). */
export default async function DofusGuidesPage({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  const [{ view, intro }, texts] = await Promise.all([readIndex(), loadIndexTexts()])
  return (
    <DofusIndex
      view={view}
      intro={intro}
      texts={texts.dofusGuides}
      planner={plannerOpen(process.env) ? PLANNER_HREF : undefined}
    />
  )
}
