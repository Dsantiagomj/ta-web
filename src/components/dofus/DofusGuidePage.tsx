import type { CSSProperties, ReactNode } from 'react'

import { pageSection } from '@/components/site/nav'
import { srcSetValue } from '@/components/ui/srcset'
import type { DofusGuideView } from '@/lib/dofus-guides/page'
import { dofusPlace } from '@/lib/dofus-guides/places'
import { inlineCss } from '@/lib/site/inline-css'

import barSheet from './dofus-bar.pcss?raw'
import sheet from './dofus-guide.pcss?raw'
import { DofusArrival, DofusBackdrop } from './DofusArrival'
import { DofusBar, DofusEnd } from './DofusEnd'
import { DofusPath, pathScenes } from './DofusPath'
import { DofusTravel } from './DofusTravel'

const SHEET = inlineCss(barSheet) + inlineCss(sheet)

/** Los estilos de la guía, dentro del HTML: solo los usan esta página y el catálogo /sistema. */
const DofusGuideStyles = () => (
  <style href="dofus-guide" precedence="medium">
    {SHEET}
  </style>
)

/**
 * La guía de un Dofus (DESIGN.md, Dofus guide page): la escena de la galería por dentro. El Dofus y
 * su lugar se quedan quietos mientras se baja por el camino: la llegada, una parada por logro con
 * sus misiones y, al final, el huevo. Sin JavaScript se lee entera: la isla solo la acompaña.
 */
export function DofusGuidePage({
  view,
  slug,
  updated,
  planner = false,
}: {
  view: DofusGuideView
  slug: string
  updated?: string | null
  /** El planificador está abierto a todos: sale «Planificar este Dofus». */
  planner?: boolean
}) {
  const place = dofusPlace(slug)
  const scenes = pathScenes(view.stops)
  return (
    <main
      id="contenido"
      className="dguide"
      style={(view.color ? { '--egg': view.color } : undefined) as CSSProperties | undefined}
      // Los paisajes de sus misiones, para path-start.ts, que arranca PageEnhancements.
      data-scenes={JSON.stringify(
        scenes.map((scene) => srcSetValue(scene.avifSrcSet) ?? scene.avif ?? scene.src),
      )}
      {...pageSection('dofus')}
    >
      <DofusGuideStyles />
      <DofusBackdrop place={place} egg={view.egg} />
      <svg className="dtrail" aria-hidden="true">
        <path />
      </svg>
      <article className="dguide__in">
        <DofusArrival
          view={view}
          updated={updated}
          slug={planner ? slug : undefined}
          overlay={{ slug }}
        />
        <DofusPath view={view} scenes={scenes} />
        <DofusEnd view={view} place={place} />
      </article>
      <DofusBar view={view} />
      <DofusTravel />
    </main>
  )
}

/** Piezas sueltas de la guía, con sus estilos, para el catálogo /sistema. */
export const DofusGuideSample = ({ children }: { children: ReactNode }) => (
  <div className="dguide dguide--sample">
    <DofusGuideStyles />
    {children}
  </div>
)
