// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { StepDetail } from '@/components/checklist/ChecklistParts'
import { startProgress, type ProgressUi } from '@/components/checklist/progress-ui'
import {
  checklistView,
  type ChecklistData,
  type ChecklistIslandData,
  type StepView,
} from '@/lib/checklists/page'
import { PROGRESS_KEY } from '@/lib/checklists/progress/store'
import { soulStone } from '@/lib/checklists/soul-stones'

// «Almas para el Dofus Ocre»: el jefe que se captura en el paso, con su piedra de alma y una
// casilla que es la misma de la checklist del Ocre (`souls` de ta-web:progress).

describe('soulStone', () => {
  it.each([
    [20, 'Piedra de alma pequeña'],
    [50, 'Piedra de alma pequeña'],
    [51, 'Piedra de alma mediana'],
    [100, 'Piedra de alma mediana'],
    [150, 'Piedra de alma grande'],
    [151, 'Piedra de alma enorme'],
    [190, 'Piedra de alma enorme'],
    [191, 'Piedra de alma gigantesca'],
    [null, 'Piedra de alma gigantesca'],
  ])('un alma de nivel %s pide la %s', (level, name) => {
    expect(soulStone(level).name).toBe(name)
  })
})

const monster = (id: number, dofusId: number, name: string) => ({ id, dofusId, name })
const larva = monster(1, 457, 'Shin Larva')
const klim = monster(2, 3384, 'Klim')

const data = (over: Partial<ChecklistData> = {}, step: object = {}) =>
  ({
    checklist: {
      id: 6,
      name: 'Progresión',
      slug: 'checklist-x',
      updatedAt: '1',
      steps: [
        {
          stepId: 'a',
          segments: [{ kind: 'plain', text: 'Mazmorra de las Larvas.' }],
          bosses: [larva, klim],
          captures: [larva],
          ...step,
        },
      ],
    },
    questGuides: {},
    achievementPages: {},
    mentions: {},
    stopQuests: {},
    names: { npc: {}, item: {}, monster: {} },
    torreLevels: {},
    questGraph: {},
    checklists: [],
    captures: { name: 'La eterna cosecha', href: '/lista-ocre', levels: { 457: 50 } },
    siteUrl: 'https://x.test',
    ...over,
  }) as unknown as ChecklistData

const stepOf = (value: ChecklistData) => checklistView(value).steps[0]

describe('las almas de un paso', () => {
  it('cada una lleva su piedra, y su jefe ya no se repite en «Jefes»', () => {
    const step = stepOf(data())
    expect(step.captures).toEqual({
      name: 'La eterna cosecha',
      href: '/lista-ocre',
      souls: [{ id: 457, name: 'Shin Larva', level: 50, stone: soulStone(50) }],
    })
    expect(step.bosses.map((boss) => boss.name)).toEqual(['Klim'])
  })

  it('un monstruo que el Ocre no pide no se ofrece y sigue en «Jefes»', () => {
    const step = stepOf(data({}, { captures: [klim] }))
    expect(step.captures).toBeUndefined()
    expect(step.bosses.map((boss) => boss.name)).toEqual(['Shin Larva', 'Klim'])
  })

  it('sin la checklist del Ocre no hay almas', () => {
    expect(stepOf(data({ captures: undefined })).captures).toBeUndefined()
  })
})

describe('la casilla de un alma', () => {
  let ui: ProgressUi
  const island = {
    checklistId: 6,
    slug: 'checklist-x',
    version: '1',
    steps: [['a', null, []]],
    weights: [[1, []]],
    closes: [],
    optionalDoneBy: [],
    prerequisites: [],
    compositeKeys: [],
    anyOf: [],
    completedBy: [],
    objectives: {},
    prereqs: {},
    parents: {},
    checklists: {},
    legacyIds: {},
    names: {},
    items: [],
  } as unknown as ChecklistIslandData
  const html = (step: StepView) => renderToStaticMarkup(<StepDetail step={step} last={1} />)
  const box = () => document.querySelector<HTMLInputElement>('[data-ck-soul="457"]')!
  const stored = () => JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null')
  const tick = (on: boolean) => {
    box().checked = on
    box().dispatchEvent(new Event('change', { bubbles: true }))
  }
  const start = () => (ui = startProgress(island, { pick() {}, refilter() {} }))

  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true, addEventListener() {}, removeEventListener() {} })),
    )
    document.body.innerHTML = html(stepOf(data()))
  })
  afterEach(() => {
    ui?.destroy()
    vi.unstubAllGlobals()
  })

  it('dice de quién es el alma, con qué piedra y enlaza la checklist del Ocre', () => {
    start()
    expect(box().getAttribute('aria-label')).toBe('Alma de Shin Larva capturada')
    expect(box().closest('li')?.textContent).toContain('Piedra de alma pequeña')
    expect(document.querySelector('.ck-souls a')?.getAttribute('href')).toBe('/lista-ocre')
  })

  it('al marcarla guarda el alma del Ocre, sin dar el paso por hecho, y al desmarcarla la quita', () => {
    start()
    expect(box().disabled).toBe(false)
    tick(true)
    expect(Object.keys(stored().souls)).toEqual(['457'])
    expect(stored().steps).toEqual({})
    expect(box().closest('li')?.hasAttribute('data-owned')).toBe(true)
    tick(false)
    expect(stored().souls).toEqual({})
    expect(box().closest('li')?.hasAttribute('data-owned')).toBe(false)
  })

  it('sale marcada con lo que ya se tenía en el Ocre, también en un paso que llega después', () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ v: 1, souls: { 457: 1 } }))
    const step = document.querySelector<HTMLElement>('.ck-step')!
    step.remove()
    start()
    document.body.append(step)
    ui.adopt(step)
    expect(box().checked).toBe(true)
    expect(box().disabled).toBe(false)
  })
})
