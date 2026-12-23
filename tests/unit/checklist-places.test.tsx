import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { StepDetail } from '@/components/checklist/ChecklistParts'
import type { ObjectiveDetail, QuestDetail } from '@/lib/checklists/details-url'
import type { QuestRowView, StepView } from '@/lib/checklists/page'
import { questPlaces } from '@/lib/checklists/places'

// Quién da cada misión, dónde, y dónde está cada objetivo, pintado por el servidor en el paso
// (SA-55): antes lo rellenaba la isla y, si no llegaba, los huecos latían para siempre.

const at = (x: number | null, y: number | null, subarea: string | null = null): ObjectiveDetail => [
  'npc',
  'Ve',
  x,
  y,
  subarea,
]
const quest = (objectives: ObjectiveDetail[], start: [number, number] | null = [1, 1]) =>
  ['Wello', start?.[0] ?? null, start?.[1] ?? null, objectives] as QuestDetail

describe('questPlaces', () => {
  it('da el PNJ y las coordenadas de inicio', () => {
    expect(questPlaces(quest([]))).toEqual({ npc: 'Wello', start: { x: 1, y: 1 }, objectives: [] })
    expect(questPlaces([null, null, null, []])).toEqual({ objectives: [] })
  })

  it('un objetivo en el mismo mapa que el anterior no repite las coordenadas', () => {
    const places = questPlaces(quest([at(1, 1), at(2, 3), at(2, 3), at(null, null), at(2, 3)]))
    expect(places.objectives.map((objective) => objective.at ?? null)).toEqual([
      null,
      { x: 2, y: 3 },
      null,
      null,
      null,
    ])
  })

  it('la subzona solo se nombra al cambiar; un objetivo sin ella la olvida', () => {
    const places = questPlaces(quest([at(1, 1, 'A'), at(1, 1, 'A'), at(1, 1), at(1, 1, 'A')]))
    expect(places.objectives.map((objective) => objective.area ?? null)).toEqual([
      'A',
      null,
      null,
      'A',
    ])
  })
})

const row = (dofusId: number): QuestRowView => ({
  dofusId,
  name: 'Sangre fría',
  kind: 'mandatory',
  route: {
    objectives: [
      { kind: 'npc', text: 'Ve a ver a Wello' },
      { kind: 'fight', text: 'Vence a 1 x Rey Nidas' },
    ],
    lines: [{ at: 0, kind: 'stop', text: 'Para.' }],
  },
})
const step = (n: number, quests: QuestRowView[]): StepView => ({
  stepId: 'a',
  n,
  label: 'El rey y yo',
  segments: [],
  hasStop: false,
  hasResolve: false,
  closes: [4],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests,
  needs: [],
  bosses: [],
  note: null,
  search: '',
})

describe('StepDetail con los lugares', () => {
  const details = { q: { 7: quest([at(1, 1, 'Anutropía'), at(4, -2)]) } }
  const html = renderToStaticMarkup(
    <StepDetail step={step(2, [row(7)])} last={5} details={details} />,
  )

  it('lleva el PNJ, el inicio y las coordenadas de cada objetivo, sin huecos que llenar', () => {
    expect(html).toContain('data-ck-npc="true">Wello</span>')
    expect(html).toMatch(/data-ck-start="true"><span class="coord" data-copy="\/travel 1,1"/)
    expect(html).toMatch(/data-ck-coord="1"><span class="coord" data-copy="\/travel 4,-2"/)
    expect(html).toContain('<span data-ck-coord="0"></span>')
  })

  it('la subzona va tras el texto con «, » para quien no ve la línea nueva', () => {
    expect(html).toContain(
      'Ve a ver a Wello<span class="ck-o__area"><span class="sr-only">, </span><span class="ck-o__a">Anutropía</span></span>',
    )
  })

  it('una misión sin detalles se queda sin PNJ ni coordenadas', () => {
    const bare = renderToStaticMarkup(
      <StepDetail step={step(2, [row(8)])} last={5} details={details} />,
    )
    expect(bare).not.toContain('class="coord"')
    expect(bare).toContain('data-ck-npc="true"></span>')
  })

  it('sus enlaces a otros pasos van a donde diga la página: por defecto #paso-N', () => {
    expect(html).toContain('href="#paso-1" data-pick="1"')
    expect(html).toContain('href="#paso-4" data-pick="4"')
    const page = renderToStaticMarkup(
      <StepDetail step={step(2, [])} last={5} hrefOf={(n) => `/x/paso/${n}`} />,
    )
    expect(page).toContain('href="/x/paso/1" data-pick="1"')
    expect(page).toContain('href="/x/paso/3" data-pick="3"')
    expect(page).toContain('href="/x/paso/4" data-pick="4"')
    expect(page).not.toContain('href="#paso-')
  })
})
