import { Lockup } from '@/components/brand/Lockup'
import { Card } from '@/components/ui/Card'
import { ChevronIcon } from '@/components/ui/ChevronIcon'
import type { SiteSocials } from '@/lib/site-copy/defaults'

import { CloseIcon, SocialIcon } from './icons'
import {
  AllLink,
  ChecklistCards,
  DofusActions,
  EggGrid,
  MisionesBody,
  sectionBlurb,
} from './MenuContent'
import {
  accent,
  hasPanel,
  menuChecklists,
  menuSections,
  type PanelProps,
  type SiteCounts,
} from './menu-sections'
import {
  type ChecklistNavItem,
  type DofusNavItem,
  KOFI_URL,
  type Section,
  section,
  socialLinks,
} from './nav'
import { NEW_TAB } from './NewTab'
import { siteShellStrings as s } from './strings'
import { Well } from './Well'

const p = s.panels

function SheetSection({
  sec,
  counts,
  dofus: list,
  checklists,
  open,
}: PanelProps & { open: boolean }) {
  const dofus = sec.key === 'dofus'
  const id = `sheet-${sec.key}`
  const blurb = sectionBlurb(sec, counts)
  if (!hasPanel(sec)) {
    return (
      <Card as="li" className="stile" style={accent(sec)}>
        <a className="stile__b" href={sec.href}>
          <Well image={sec.icon} size={36} className="site-well--lg" />
          <span className="stile__x">
            <span className="stile__t">{sec.title}</span>
            {blurb && <span className="stile__d">{blurb}</span>}
          </span>
        </a>
      </Card>
    )
  }
  return (
    <Card as="li" className="stile" style={accent(sec)}>
      <button type="button" className="stile__b" aria-expanded={open} aria-controls={id}>
        <Well image={sec.icon} size={36} className="site-well--lg" />
        <span className="stile__x">
          <span className="stile__t">{dofus ? s.sheet.dofusTitle : sec.title}</span>
          {blurb && <span className="stile__d">{blurb}</span>}
        </span>
        <ChevronIcon className="stile__c" />
      </button>
      <div className="stile__p" id={id} hidden={!open}>
        {dofus ? (
          <>
            {checklists.length > 0 && (
              <>
                <ChecklistCards checklists={checklists} />
                <AllLink href={section('checklists').href}>{p.checklistsSeeAll}</AllLink>
              </>
            )}
            <EggGrid dofus={list} />
            <DofusActions href={sec.href} />
          </>
        ) : (
          <MisionesBody />
        )}
      </div>
    </Card>
  )
}

/** El menú del móvil: las secciones que se abren y las redes. */
export function Sheet({
  counts,
  dofus,
  checklists,
  socials,
  sections,
}: {
  counts: SiteCounts
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
  socials?: SiteSocials
  sections: Section[]
}) {
  const nav = menuSections(sections)
  const shown = menuChecklists(sections, checklists)
  // Abierta de entrada, la primera que tiene panel.
  const open = nav.find(hasPanel)?.key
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
              counts={counts}
              dofus={dofus}
              checklists={shown}
              open={sec.key === open}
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
