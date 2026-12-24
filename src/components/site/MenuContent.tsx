import type { ReactNode } from 'react'

import { Amount } from '@/components/ui/Amount'
import { Card } from '@/components/ui/Card'
import { PLANNER_HREF } from '@/lib/planner/client/strings'

import { ArrowIcon, SearchIcon } from './icons'
import type { SiteCounts } from './menu-sections'
import {
  type ChecklistNavItem,
  CLASSES,
  type DofusNavItem,
  DUNGEONS,
  type Section,
  section,
} from './nav'
import { StaticImg } from './StaticImg'
import { siteShellStrings as s } from './strings'

// Lo que enseñan igual los paneles del menú de arriba (MenuPanel) y el menú del móvil (MenuSheet).

const p = s.panels

/**
 * Todos los Dofus de la colección de guías, en el orden de Torre: los que aún no tienen guía
 * publicada salen apagados y sin enlace.
 */
export function EggGrid({ dofus: list }: { dofus: DofusNavItem[] }) {
  return (
    <ul className="art-grid art-grid--eggs" role="list">
      {list.map((dofus) => {
        const egg = dofus.image ? (
          <StaticImg src={dofus.image.src} width={44} height={44} alt="" loading="lazy" />
        ) : (
          <span className="egg-none" aria-hidden="true" />
        )
        return (
          <li key={dofus.name}>
            <Card
              variant="bare"
              as="span"
              href={dofus.href}
              off={!dofus.href}
              className={dofus.href ? undefined : 'egg-soon'}
            >
              {egg}
              <span>{dofus.name}</span>
              {!dofus.href && <span className="sr-only">{s.preparing}</span>}
            </Card>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Las checklists de su colección, en el orden de Torre (loadChecklistNav). Una En preparación
 * enlaza a Squarespace y lo dice al lector de pantalla; sin enlace, sale apagada. Sin
 * ninguna, el panel y el móvil no pintan el bloque. Exportada para probar sus claves.
 */
export function ChecklistCards({
  checklists,
  compact = false,
}: {
  checklists: ChecklistNavItem[]
  compact?: boolean
}) {
  const px = compact ? 30 : 60
  return (
    <ul className={compact ? 'chk-mini' : 'chk'} role="list">
      {checklists.map((c) => (
        <li key={c.slug}>
          <Card
            variant="row"
            as="span"
            href={c.href}
            off={!c.href}
            className={c.href ? 'chk__c' : 'chk__c chk__off'}
          >
            {c.image ? (
              <StaticImg src={c.image.src} width={px} height={px} alt="" loading="lazy" />
            ) : (
              <span className="chk__none" aria-hidden="true" />
            )}
            <span>
              <span className="chk__t">{c.name}</span>
              {c.href && c.legacy && <span className="sr-only">{s.legacyChecklist}</span>}
              {!c.href && <span className="sr-only">{s.preparing}</span>}
              {c.description && <span className="chk__d">{c.description}</span>}
            </span>
          </Card>
        </li>
      ))}
    </ul>
  )
}

export function AllLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="all-link" href={href}>
      {children}
      <ArrowIcon />
    </a>
  )
}

export function DofusActions({ href }: { href: string }) {
  return (
    <div className="dofus-actions">
      <a className="dofus-actions__guides" href={href}>
        {p.dofusSeeAll}
      </a>
      <AllLink href={PLANNER_HREF}>{p.dofusPlanner}</AllLink>
    </div>
  )
}

export function MisionesBody() {
  return (
    <>
      <button type="button" className="scta" data-open-search>
        <SearchIcon />
        <span>
          <span className="scta__t">{p.misionesSearch}</span>
          <span className="scta__d">{p.misionesSearchHint}</span>
        </span>
        <kbd>{s.searchShortcut}</kbd>
      </button>
      <AllLink href={section('misiones').href}>{p.misionesAll}</AllLink>
    </>
  )
}

function Blurb({ parts, value }: { parts: readonly [string, string, ...string[]]; value: string }) {
  return (
    <>
      {parts[0]}
      <b>{value}</b>
      {parts[1]}
    </>
  )
}

function MisionesBlurb({ counts }: { counts: SiteCounts }) {
  const [middle, end] = p.misionesBlurb(counts.guides, counts.achievements)
  return (
    <>
      <b>
        <Amount value={counts.guides} />
      </b>
      {middle}
      <b>
        <Amount value={counts.achievements} />
      </b>
      {end}
    </>
  )
}

/** La frase de Torre bajo el nombre; sin ella, la cifra de la sección. */
export function sectionBlurb(sec: Section, counts: SiteCounts): ReactNode {
  if (sec.description) return sec.description
  switch (sec.key) {
    case 'misiones':
      return <MisionesBlurb counts={counts} />
    case 'clases':
      return <Blurb parts={p.clasesBlurb} value={String(counts.classes ?? CLASSES.length)} />
    case 'mazmorras':
      return <Blurb parts={p.mazmorrasBlurb} value={String(counts.dungeons ?? DUNGEONS.length)} />
    default:
      return null
  }
}
