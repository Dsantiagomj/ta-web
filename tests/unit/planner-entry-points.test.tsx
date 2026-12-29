import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { DofusArrival } from '@/components/dofus/DofusArrival'
import { PlannerCards } from '@/components/planner/PlannerCards'
import type { DofusCard } from '@/lib/dofus-guides/cards'
import type { DofusGuideView } from '@/lib/dofus-guides/page'

const card: DofusCard = {
  name: 'Dofus Esmeralda',
  slug: 'dofus-esmeralda',
  meta: ['Nivel 100'],
}

describe('PlannerCards', () => {
  it('cada Dofus es un botón con aria-pressed y su hueco para «Te faltan N de M»', () => {
    const html = renderToStaticMarkup(<PlannerCards cards={[card]} locked={false} />)
    expect(html).toMatch(/<button type="button" class="(?:[^"]* )?dcard"[^>]* aria-pressed="false"/)
    expect(html).toContain('data-pick="dofus-esmeralda"')
    expect(html).toContain('data-plan-note')
    expect(html).not.toContain(' inert')
  })

  it('sin Premium la lista es inerte y sin recuento', () => {
    const html = renderToStaticMarkup(<PlannerCards cards={[card]} locked />)
    expect(html).toContain('inert')
    expect(html).not.toContain('data-plan-note')
  })
})

describe('DofusArrival', () => {
  const view = {
    title: 'Dofus Esmeralda',
    stops: [],
    prerequisites: [],
    needs: null,
    breadcrumb: { parents: [], jsonLd: {} },
  } as unknown as DofusGuideView

  it('«Planificar este Dofus» enlaza al planificador con ese Dofus', () => {
    const html = renderToStaticMarkup(<DofusArrival view={view} slug="dofus-esmeralda" />)
    expect(html).toContain('href="/planificador?dofus=dofus-esmeralda"')
    expect(html).toContain('Planificar este Dofus')
  })

  it('sin slug no hay enlace', () => {
    expect(renderToStaticMarkup(<DofusArrival view={view} />)).not.toContain('planificador')
  })
})
