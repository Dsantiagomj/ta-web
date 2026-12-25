import { Lockup } from '@/components/brand/Lockup'
import { Card } from '@/components/ui/Card'
import { ChevronIcon } from '@/components/ui/ChevronIcon'

import { CloseIcon, SocialIcon } from './icons'
import {
  ChecklistsBody,
  CommunityBody,
  DofusActions,
  EggGrid,
  MisionesBody,
  sectionBlurb,
} from './MenuContent'
import {
  accent,
  hasPanel,
  type MenuData,
  menuSections,
  type PanelKey,
  type PanelSection,
} from './menu-sections'
import { KOFI_URL, type Section, section, socialLinks } from './nav'
import { NEW_TAB } from './NewTab'
import { siteShellStrings as s } from './strings'
import { Well } from './Well'

function SheetBody({
  sec,
  dofus,
  checklists,
  places,
  planner,
  socials,
}: MenuData & { sec: PanelSection }) {
  switch (sec.key) {
    case 'misiones':
      return <MisionesBody />
    case 'dofus':
      return (
        <>
          <EggGrid dofus={dofus} />
          <DofusActions href={section('dofus').href} planner={planner} />
        </>
      )
    case 'checklists':
      return <ChecklistsBody checklists={checklists} />
    case 'comunidad':
      return <CommunityBody places={places} socials={socials} />
  }
}

function SheetSection({ sec, open, counts, ...data }: MenuData & { sec: Section; open: boolean }) {
  const id = `sheet-${sec.key}`
  const blurb = sectionBlurb(sec, counts)
  const head = (
    <>
      <Well image={sec.icon} size={36} className="site-well--lg" />
      <span className="stile__x">
        <span className="stile__t">{sec.title}</span>
        {blurb && <span className="stile__d">{blurb}</span>}
      </span>
    </>
  )
  if (!hasPanel(sec)) {
    return (
      <Card as="li" className="stile" style={accent(sec)}>
        <a className="stile__b" href={sec.href}>
          {head}
        </a>
      </Card>
    )
  }
  return (
    <Card as="li" className="stile" style={accent(sec)}>
      <button type="button" className="stile__b" aria-expanded={open} aria-controls={id}>
        {head}
        <ChevronIcon className="stile__c" />
      </button>
      <div className="stile__p" id={id} hidden={!open}>
        <SheetBody sec={sec} {...data} />
      </div>
    </Card>
  )
}

/** Abierta de entrada, Comunidad; si Torre la ocultó, la primera que tiene panel. */
const openKey = (sections: Section[]): PanelKey | undefined => {
  const panels = sections.filter(hasPanel)
  return (panels.find((sec) => sec.key === 'comunidad') ?? panels[0])?.key
}

/** El menú del móvil: las secciones que se abren y las redes. */
export function Sheet({ sections, socials, ...data }: MenuData & { sections: Section[] }) {
  const nav = menuSections(sections)
  const open = openKey(nav)
  return (
    <dialog className="sheet" id="site-sheet" aria-label={s.menu}>
      <div className="sheet__top">
        <Lockup />
        <button type="button" className="ib" aria-label={s.closeMenu} data-close-sheet autoFocus>
          <CloseIcon />
        </button>
      </div>
      <div className="sheet__body">
        <ul className="stiles" role="list">
          {nav.map((sec) => (
            <SheetSection
              key={sec.key}
              sec={sec}
              socials={socials}
              open={sec.key === open}
              {...data}
            />
          ))}
        </ul>
        <ul className="sheet__soc" role="list">
          {socialLinks(socials).map((so) => (
            <li key={so.key}>
              <a href={so.href} {...NEW_TAB} aria-label={`${so.name}${s.newTab}`}>
                <SocialIcon name={so.key} />
              </a>
            </li>
          ))}
          <li>
            <a
              href={socials?.kofi.url ?? KOFI_URL}
              {...NEW_TAB}
              aria-label={`${s.socials.kofi}${s.newTab}`}
            >
              <SocialIcon name="kofi" />
            </a>
          </li>
        </ul>
      </div>
    </dialog>
  )
}
