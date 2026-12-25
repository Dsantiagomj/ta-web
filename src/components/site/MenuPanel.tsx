import {
  DOFUS_FEATURED,
  type ChecklistNavItem,
  type DofusNavItem,
  type GameImage,
  type Section,
  section,
  type SectionKey,
} from './nav'
import {
  AllLink,
  ChecklistCards,
  DofusActions,
  EggGrid,
  MisionesBody,
  sectionBlurb,
} from './MenuContent'
import { accent, type PanelProps, type SiteCounts } from './menu-sections'
import { StaticImg } from './StaticImg'
import { siteShellStrings as s } from './strings'
import { Well } from './Well'

const p = s.panels

/** La ficha de la sección a la izquierda del panel: icono, nombre y cifras. */
function SectionTile({ sec, counts }: { sec: Section; counts: SiteCounts }) {
  return (
    <div className="panel__tile">
      <Well image={sec.icon} size={46} className="site-well--xl" />
      <p className="panel__t">{sec.title}</p>
      <p className="panel__d">{sectionBlurb(sec, counts)}</p>
    </div>
  )
}

/**
 * Dofus y checklists en un solo panel: la guía de los Dofus, las checklists y el enlace a su
 * índice a la izquierda; todos los huevos y el enlace a todas las guías a la derecha. Los botones
 * van en el pie de cada columna, siempre a la vista aunque el panel se desplace por dentro.
 */
function DofusPanel({
  dofus: list,
  checklists,
  featured,
}: {
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
  featured: GameImage[]
}) {
  const dofus = section('dofus')
  return (
    <>
      <div className="panel__tile panel__tile--hub">
        <p className="panel__h">{p.dofusFeatured}</p>
        <a className="feat" href={dofus.href}>
          <span className="feat__art" aria-hidden="true">
            {featured.map((image) => (
              <StaticImg
                key={image.src}
                src={image.src}
                width={60}
                height={60}
                alt=""
                loading="lazy"
              />
            ))}
          </span>
          <span>
            <span className="feat__t">{p.dofusFeaturedTitle}</span>
            <span className="feat__d">{p.dofusFeaturedText}</span>
          </span>
        </a>
        {checklists.length > 0 && (
          <>
            <p className="panel__h">{p.checklists}</p>
            <ChecklistCards checklists={checklists} compact />
            <div className="panel__foot">
              <AllLink href={section('checklists').href}>{p.checklistsSeeAll}</AllLink>
            </div>
          </>
        )}
      </div>
      <div className="panel__body">
        <p className="panel__h">{p.dofusAll}</p>
        <EggGrid dofus={list} />
        <div className="panel__foot">
          <DofusActions href={dofus.href} />
        </div>
      </div>
    </>
  )
}

function PanelContent({ sec, counts, dofus, checklists, featured = DOFUS_FEATURED }: PanelProps) {
  return sec.key === 'dofus' ? (
    <DofusPanel dofus={dofus} checklists={checklists} featured={featured} />
  ) : (
    <>
      <SectionTile sec={sec} counts={counts} />
      <div className="panel__body">
        <MisionesBody />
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
export function MenuPanelPreview({
  sectionKey,
  counts,
  dofus,
  checklists,
}: {
  sectionKey: SectionKey
  counts: SiteCounts
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
}) {
  const sec = section(sectionKey)
  return (
    <div className={`panel panel--static panel--${sec.key}`} style={accent(sec)}>
      <PanelContent sec={sec} counts={counts} dofus={dofus} checklists={checklists} />
    </div>
  )
}
