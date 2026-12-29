// Las tarjetas de los Dofus del planificador (DESIGN.md, Dofus planner): una por Dofus, en el
// orden de Torre, con lo que guarda la colección. Código puro.

import type { ImageAsset } from '@/components/ui/types'
import { mediaImageAsset } from '@/lib/media/image-asset'
import type { Media } from '@/payload-types'

import { eggLine } from './egg-line'
import { dofusMeta, type DofusListDoc } from './page'
import { dofusGuideStrings } from './strings'

export interface DofusCard {
  name: string
  slug: string
  egg?: ImageAsset
  color?: string
  /** El borde en su color, oscurecido o aclarado hasta 3:1 en cada modo (egg-line.ts). */
  line?: { dark: string; light: string }
  tagLabel?: string
  /** «7 logros», «40 misiones», «Nivel 180». */
  meta: string[]
}

/** Las de los Dofus con guía publicada. */
export function dofusCards(docs: DofusListDoc[]): DofusCard[] {
  return docs.flatMap((doc): DofusCard[] => {
    if (doc.state !== 'published') return []
    const egg = mediaImageAsset(doc.egg && typeof doc.egg === 'object' ? (doc.egg as Media) : null)
    const line = eggLine(doc.color)
    return [
      {
        name: doc.name,
        slug: doc.slug,
        ...(egg && { egg }),
        ...(doc.color && { color: doc.color }),
        ...(line && { line }),
        ...(doc.tag && { tagLabel: dofusGuideStrings.tags[doc.tag] }),
        meta: dofusMeta(doc),
      },
    ]
  })
}
