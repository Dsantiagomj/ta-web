import { RichText } from '@payloadcms/richtext-lexical/react'

import { ArrowIcon } from '@/components/site/icons'
import { pageSection } from '@/components/site/nav'
import type { DofusIndexView, IndexDofus } from '@/lib/dofus-guides/index-view'
import { dofusIndexStrings as s } from '@/lib/dofus-guides/strings'
import type { RichTextState } from '@/lib/guides/page'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'

import { DofusExplorer } from './DofusExplorer'
import { DofusGallery, DofusSoon } from './DofusGallery'
import type { SceneDofus } from './DofusScene'
import { DofusShared, type SharedDofus } from './DofusShared'
import { DofusTravel } from './DofusTravel'

/** Lo de cada Dofus que viaja a la isla: ni sus filas de misiones ni su etiqueta. */
const sceneDofus = ({
  name,
  slug,
  href,
  color,
  work,
  level,
  egg,
  place,
  steps,
  search,
}: IndexDofus): SceneDofus => ({ name, slug, href, color, work, level, egg, place, steps, search })

/** «Dofus Marfil» es «Marfil» donde caben varios; «Dofus de los Hielos» y «Dofawa» se quedan. */
const shortName = (name: string) => name.replace(/^Dofus (?!del? )/, '')

/** Los Dofus que comparten alguna mazmorra, en el orden de Torre. */
function sharing({ dofus, shared }: DofusIndexView): SharedDofus[] {
  const slugs = new Set(shared.flatMap((dungeon) => dungeon.dofus))
  return dofus.flatMap(({ name, slug, href, egg }) =>
    slugs.has(slug) ? [{ name: shortName(name), slug, href, egg }] : [],
  )
}

/**
 * El índice de las guías de Dofus (DESIGN.md, Dofus guides index): el título y la entradilla de
 * Torre, un Dofus en su lugar del juego con lo que se hace para conseguirlo, todos los demás, los
 * que vienen y las mazmorras que comparten varios. Ninguna cifra en los títulos: cambian con el
 * tiempo.
 */
export function DofusIndex({
  view,
  intro,
  texts = indexTextDefaults.dofusGuides,
  planner,
}: {
  view: DofusIndexView
  intro: RichTextState | null
  /** El antetítulo y el título, de «Portada e índices». */
  texts?: IndexTexts['dofusGuides']
  /** El planificador, si está abierto a todos. */
  planner?: string
}) {
  return (
    <main id="contenido" className="dofus-index" {...pageSection('dofus')}>
      <DofusExplorer
        dofus={view.dofus.map(sceneDofus)}
        soon={view.soon.map(({ name, search }) => ({ name, search }))}
        filters={view.filters}
        featured={view.featured}
        head={
          <>
            <div className="dhead__t">
              <p className="dhead__eyebrow">{texts.eyebrow}</p>
              <h1 className="dhead__h1">{texts.title}</h1>
            </div>
            {intro && <RichText className="dhead__lead" data={intro} />}
          </>
        }
      >
        <DofusGallery dofus={view.dofus} />
        <DofusSoon dofus={view.soon} />
      </DofusExplorer>
      {view.dofus.length > 0 && <DofusTravel />}
      {view.shared.length > 0 && (
        <DofusShared
          dofus={sharing(view)}
          dungeons={view.shared}
          head={
            <>
              <h2 id="dofus-varios" className="dgal__h">
                {s.sharedTitle}
              </h2>
              <p className="dshare__lead">{s.sharedLead}</p>
            </>
          }
          end={
            planner && (
              <>
                <p>{s.planner}</p>
                <a className="dscene__go" href={planner}>
                  {s.openPlanner}
                  <ArrowIcon />
                </a>
              </>
            )
          }
        />
      )}
    </main>
  )
}
