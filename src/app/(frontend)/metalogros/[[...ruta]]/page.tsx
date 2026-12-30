import type { Metadata } from 'next'

import { MetalogrosIndex } from '@/components/achievement/MetalogrosIndex'
import { METALOGROS_PATH } from '@/lib/achievements/page'
import { mediaBaseUrl } from '@/lib/media/base-url'
import { indexMetadata } from '@/lib/site-copy/metadata'

import { loadIndexTexts, loadMetalogros, loadSiteSettings } from '../../site-data'
import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'

// Se genera una vez y la CDN la guarda; se regenera cada día como mucho o al guardar en
// el panel (las etiquetas de abajo), como /<slug> (src/app/(frontend)/[slug]/page.tsx).
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

// El título y la descripción son de «Portada e índices»; el nombre del sitio y la imagen al
// compartir, de «Ajustes del sitio».
export async function generateMetadata(): Promise<Metadata> {
  const [texts, settings] = await Promise.all([loadIndexTexts(), loadSiteSettings()])
  return indexMetadata(METALOGROS_PATH, texts.metalogros.seo, settings)
}

/** El índice de metalogros (DESIGN.md, Metalogros index). */
export default async function MetalogrosPage({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  const [view, texts] = await Promise.all([loadMetalogros(), loadIndexTexts()])
  return (
    <div className="[--color-section:var(--color-sec-logros)]">
      <MetalogrosIndex view={view} media={mediaBaseUrl(process.env)} texts={texts.metalogros} />
    </div>
  )
}
