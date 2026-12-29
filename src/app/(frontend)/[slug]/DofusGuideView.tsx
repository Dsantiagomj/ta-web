import { contentDate } from '@/lib/content-date/format'
import { DofusGuidePage } from '@/components/dofus/DofusGuidePage'
import { PageEnhancements } from '@/components/game/PageEnhancements'
import { plannerOpen } from '@/components/site/own-pages'
import { dofusGuideView, type DofusGuideData } from '@/lib/dofus-guides/page'

import { LivePreviewRefresh } from './LivePreviewRefresh'

/**
 * La guía de un Dofus: DofusGuidePage con lo que sale de la colección, la isla de las guías (copiar
 * objetos, el vídeo y las capturas) y, en /vista-previa/<slug>, la de la vista previa.
 */
export function DofusGuideView({ data, preview }: { data: DofusGuideData; preview: boolean }) {
  return (
    <>
      <DofusGuidePage
        view={dofusGuideView(data)}
        slug={data.guide.slug}
        updated={contentDate(data.guide).modified}
        planner={plannerOpen(process.env)}
      />
      <PageEnhancements />
      {preview && <LivePreviewRefresh />}
    </>
  )
}
