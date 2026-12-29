import { SceneImg } from '@/components/home/SceneImg'

import { type MenuData, menuSections, type PanelKey, type PanelSection } from '../menu-sections'
import { section, SECTIONS } from '../nav'
import { SCENE_PLACES } from './places'
import { SceneBody, SceneGo } from './SceneBody'

/** Lo que se lee y se pulsa de una escena: a la izquierda, la sección; a la derecha, lo suyo. */
export function Scene({ sec, still, ...data }: MenuData & { sec: PanelSection; still?: boolean }) {
  return (
    <div
      className={`panel panel--${sec.key}${still ? ' panel--still' : ''}`}
      id={still ? undefined : `menu-${sec.key}`}
      hidden={!still}
    >
      <div className="panel__txt">
        <p className="panel__t">{sec.title}</p>
        {sec.description && <p className="panel__d">{sec.description}</p>}
        <SceneGo sec={sec} socials={data.socials} />
      </div>
      <div className="panel__body">
        <SceneBody sec={sec} {...data} />
      </div>
    </div>
  )
}

/**
 * Los sitios del juego de las escenas: una sola capa bajo la barra, para que uno se funda con el
 * siguiente al pasar de sección. scenes-ui.ts pide cada dibujo la primera vez que se enseña.
 */
export function ScenePlaces({ keys, on }: { keys: string[]; on?: string }) {
  return (
    <div className="scenes" aria-hidden="true">
      <div className="scenes__in">
        {keys.flatMap((key) =>
          SCENE_PLACES[key].map((art, i) => (
            <SceneImg
              key={`${key}-${i}`}
              art={art}
              sizes="(min-width: 75rem) 80vw, 100vw"
              later={key !== on}
              data-scene={key}
              data-place={String(i)}
              data-on={key === on && i === 0 ? '' : undefined}
            />
          )),
        )}
      </div>
    </div>
  )
}

/** Una escena abierta y quieta, para el catálogo /sistema. */
export function ScenePreview({
  sectionKey,
  ...data
}: Omit<MenuData, 'sections'> & { sectionKey: PanelKey }) {
  return (
    <div className="scene-still">
      <ScenePlaces keys={[sectionKey]} on={sectionKey} />
      <Scene sec={section(sectionKey) as PanelSection} still {...data} sections={SECTIONS} />
    </div>
  )
}

/** Las secciones de la barra que abren una escena, por su clave. */
export const sceneKeys = (sections: MenuData['sections']) =>
  menuSections(sections).flatMap(({ key }) => (key in SCENE_PLACES ? [key] : []))
