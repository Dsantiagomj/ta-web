import { PLANNER_HREF } from '@/lib/planner/client/strings'

import { DOFUS_FEATURED, type GameImage, section } from './nav'
import {
  AllLink,
  ChecklistsBody,
  CommunityBody,
  EggGrid,
  MisionesBody,
  sectionBlurb,
} from './MenuContent'
import { accent, type MenuData, type PanelKey, type PanelSection } from './menu-sections'
import { StaticImg } from './StaticImg'
import { siteShellStrings as s } from './strings'
import { Well } from './Well'

const p = s.panels

type PanelProps = MenuData & { sec: PanelSection }

/** El Planificador en la ficha de Dofus, con los tres huevos de «Navegación». */
function PlannerCard({ featured = DOFUS_FEATURED }: { featured?: GameImage[] }) {
  return (
    <a className="feat" href={PLANNER_HREF}>
      <span className="feat__art" aria-hidden="true">
        {featured.map((image) => (
          <StaticImg key={image.src} src={image.src} width={60} height={60} alt="" loading="lazy" />
        ))}
      </span>
      <span>
        <span className="feat__t">{p.dofusPlanner}</span>
        <span className="feat__d">{p.dofusPlannerText}</span>
      </span>
    </a>
  )
}

function PanelBody({ sec, dofus, checklists, places, socials }: PanelProps) {
  switch (sec.key) {
    case 'misiones':
      return <MisionesBody />
    case 'dofus':
      return (
        <>
          <p className="panel__h">{p.dofusAll}</p>
          <EggGrid dofus={dofus} />
        </>
      )
    case 'checklists':
      return <ChecklistsBody checklists={checklists} />
    case 'comunidad':
      return <CommunityBody places={places} socials={socials} />
  }
}

/**
 * La ficha de la sección a la izquierda (icono, nombre y frase) y su contenido a la derecha. La
 * de Dofus lleva también el Planificador (si las cuentas están abiertas) y el enlace a todas las guías, en un pie siempre a la
 * vista aunque el panel se desplace por dentro.
 */
function PanelContent(props: PanelProps) {
  const { sec, counts, featured, planner } = props
  return (
    <>
      <div className="panel__tile">
        <Well image={sec.icon} size={46} className="site-well--xl" />
        <p className="panel__t">{sec.title}</p>
        <p className="panel__d">{sectionBlurb(sec, counts)}</p>
        {sec.key === 'dofus' && (
          <>
            {planner && <PlannerCard featured={featured} />}
            <div className="panel__foot">
              <AllLink href={section('dofus').href}>{p.dofusSeeAll}</AllLink>
            </div>
          </>
        )}
      </div>
      <div className="panel__body">
        <PanelBody {...props} />
      </div>
    </>
  )
}

export function Panel(props: PanelProps) {
  return (
    <div className={`panel panel--${props.sec.key}`} id={`menu-${props.sec.key}`} hidden>
      <PanelContent {...props} />
    </div>
  )
}

/** Un panel del menú abierto y quieto, para el catálogo /sistema. */
export function MenuPanelPreview({ sectionKey, ...data }: MenuData & { sectionKey: PanelKey }) {
  const sec = section(sectionKey) as PanelSection
  return (
    <div className={`panel panel--static panel--${sec.key}`} style={accent(sec)}>
      <PanelContent sec={sec} {...data} />
    </div>
  )
}
