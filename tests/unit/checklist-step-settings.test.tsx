// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { ChecklistTabs } from '@/components/checklist/ChecklistTabs'
import { StepDetail } from '@/components/checklist/StepDetail'
import { StepList } from '@/components/checklist/StepList'
import { startProgress, type ProgressUi } from '@/components/checklist/progress-ui'
import { type ChecklistSettings, setSettings } from '@/components/checklist/settings'
import { stepSettingsPart } from '@/components/checklist/step-settings-part'
import type { ChecklistIslandData, ChecklistView, StepView } from '@/lib/checklists/page'

// Los ajustes del paso abierto (DESIGN.md, Checklist settings): los objetos que ya tienes, las
// misiones hechas, las opcionales y las almas del Ocre. Los de la lista, en checklist-settings.test.tsx.

const need = (name: string, key: string) => ({ kind: 'item', key, name, quantity: 1 })
const step = {
  stepId: 'id-1',
  n: 1,
  label: 'Paso número 1',
  segments: [],
  hasStop: false,
  hasResolve: false,
  closes: [],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests: [
    { dofusId: 10, name: 'La obligada', kind: 'mandatory' },
    { dofusId: 11, name: 'La opcional', kind: 'optional' },
    {
      dofusId: 12,
      name: 'La que para',
      kind: 'mandatory',
      route: { objectives: [{ kind: 'npc', text: 'Habla' }], lines: [] },
    },
  ],
  needs: [
    { title: 'Objetos', category: 'item', rows: [need('Ganzúa', '1'), need('Llave', '2')] },
    { title: 'Recursos', category: 'resource', rows: [need('Trigo', '3')] },
  ],
  bosses: [{ name: 'Tortulón' }],
  captures: {
    name: 'La eterna cosecha',
    href: '/ocre',
    souls: [{ id: 62, name: 'Blop', stone: { id: 'pequena', name: 'Piedra' } }],
  },
  note: null,
  search: 'paso',
} as unknown as StepView
const island = (one: StepView) =>
  ({
    slug: 'checklist-x',
    version: '1',
    stamp: 'sello',
    steps: [[one.stepId, null, one.quests.map((quest) => [quest.dofusId, quest.kind])]],
    weights: [[1, one.quests.map(() => 1)]],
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
    checklistId: 9,
  }) as unknown as ChecklistIslandData
const view = {
  prerequisites: { shown: true, count: 0 },
  totalsCount: 0,
} as unknown as ChecklistView

let ui: ProgressUi
const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const article = () => q('#paso-1')
/** Si se ve: ni él ni nada de lo que lo contiene está oculto. */
const seen = (el: Element | null) => Boolean(el && !el.closest('[hidden]'))
const quest = (id: number) => q(`.ck-q[data-q="${id}"]`)
const own = (key: string) => q<HTMLInputElement>(`[data-own="${key}#id-1"]`)
const section = (title: string) =>
  [...article().querySelectorAll<HTMLElement>('.ck-sec')].filter(
    (one) => one.querySelector('.ck-h3')?.textContent === title,
  )
const line = (kind: string) => q(`[data-ck-line="${kind}"]`)
/** El ✓ recién puesto y la salida terminan. */
const settle = () => vi.runAllTimers()

function start(settings: Partial<ChecklistSettings> = {}, one = step) {
  if (Object.keys(settings).length) setSettings(settings)
  document.body.innerHTML = `<main class="ck">${renderToStaticMarkup(
    <>
      <ChecklistTabs view={view} />
      <StepList slug="checklist-x" steps={[one]} />
      <StepDetail step={one} last={1} />
    </>,
  )}</main>`
  ui = startProgress(island(one), { pick: vi.fn(), refilter: vi.fn(), current: () => 1 })
}

// Ya bajado, los ajustes se aplican al momento. Cuándo baja: checklist-step-settings-load.test.tsx.
beforeAll(() => stepSettingsPart.load())
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})
afterEach(() => {
  ui.destroy()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

it('de fábrica se ve todo, sin avisos ni jefes repetidos', () => {
  start()
  for (const el of [quest(10), quest(11), own('1'), own('3'), section('Jefes')[0]!]) {
    expect(seen(el)).toBe(true)
  }
  expect(seen(line('needs'))).toBe(false)
  expect(seen(line('optional'))).toBe(false)
  expect(seen(q('[data-ck-soul-boss]'))).toBe(false)
  expect(seen(q('[data-ck-peek]'))).toBe(false)
})

describe('Objetos que ya tienes', () => {
  it('al marcar uno se ve su ✓ un momento y se va, con su aviso', () => {
    start({ owned: 'hide' })
    own('1').click()
    vi.advanceTimersByTime(300)
    expect(seen(own('1'))).toBe(true)
    settle()
    expect(seen(own('1'))).toBe(false)
    expect(seen(own('2'))).toBe(true)
    expect(line('needs').textContent).toBe('Ya tienes 1 objeto más de este paso. Mostrar')
  })

  it('un grupo sin nada a la vista se va entero; con todo, el aviso lo dice', () => {
    start({ owned: 'hide' })
    own('3').click()
    settle()
    expect(seen(own('3').closest('.ck-needs__g'))).toBe(false)
    own('1').click()
    own('2').click()
    settle()
    expect(line('needs').textContent).toContain('Ya tienes todo lo de este paso.')
    expect(seen(section('Necesitarás')[0]!)).toBe(true)
  })

  it('«Mostrar» los enseña aquí y «Ocultar» los vuelve a quitar', () => {
    start({ owned: 'hide' })
    own('1').click()
    settle()
    const button = line('needs').querySelector('button')!
    expect(button.getAttribute('aria-expanded')).toBe('false')
    button.click()
    settle()
    expect(seen(own('1'))).toBe(true)
    expect([button.textContent, button.getAttribute('aria-expanded')]).toEqual(['Ocultar', 'true'])
    button.click()
    settle()
    expect(seen(own('1'))).toBe(false)
  })

  it('el foco pasa al siguiente objeto y, sin ninguno, al aviso', () => {
    start({ owned: 'hide' })
    for (const [key, next] of [
      ['1', own('2')],
      ['2', own('3')],
      ['3', line('needs').querySelector('button')],
    ] as const) {
      own(key).focus()
      own(key).click()
      settle()
      expect(document.activeElement).toBe(next)
    }
  })

  it('lo ya conseguido no se ve al abrir', () => {
    start()
    own('1').click()
    ui.destroy()
    start({ owned: 'hide' })
    expect(seen(own('1'))).toBe(false)
  })
})

describe('Misiones hechas', () => {
  const peek = () => quest(12).querySelector<HTMLElement>('[data-ck-peek]')!

  it('se pliegan al marcarlas y se despliegan al desmarcarlas', () => {
    start({ quests: 'fold' })
    const hit = quest(10).querySelector('button')!
    hit.click()
    settle()
    expect(quest(10).hasAttribute('data-fold')).toBe(true)
    expect(seen(quest(10))).toBe(true)
    hit.click()
    settle()
    expect(quest(10).hasAttribute('data-fold')).toBe(false)
  })

  it('una con objetivos los enseña con «Ver objetivos»', () => {
    start({ quests: 'fold' })
    const route = quest(12).querySelector('.ck-route')
    quest(12).querySelector<HTMLElement>('[data-q-hit]')!.click()
    settle()
    expect(seen(route)).toBe(false)
    expect(peek().textContent).toBe('Ver objetivos')
    expect(peek().getAttribute('aria-label')).toBe('Ver objetivos de «La que para»')
    peek().click()
    settle()
    expect(seen(route)).toBe(true)
    expect([peek().textContent, peek().getAttribute('aria-expanded')]).toEqual([
      'Ocultar objetivos',
      'true',
    ])
    setSettings({ quests: 'full' })
    settle()
    expect(seen(route)).toBe(true)
    expect(seen(peek())).toBe(false)
  })
})

describe('Misiones opcionales', () => {
  it('se ocultan con un aviso que las enseña', () => {
    start({ optional: 'hide' })
    expect([seen(quest(10)), seen(quest(11))]).toEqual([true, false])
    expect(line('optional').textContent).toContain('1 misión opcional oculta.')
    line('optional').querySelector('button')!.click()
    settle()
    expect(seen(quest(11))).toBe(true)
  })

  it('si todas lo son, tampoco se ve la frase de cómo marcarlas', () => {
    start({ optional: 'hide' }, { ...step, quests: [step.quests[1]!] })
    expect(seen(article().querySelector('.ck-qs'))).toBe(false)
    expect(seen(section('Misiones')[0]!.querySelector('.ck-q__howto'))).toBe(false)
    expect(seen(line('optional'))).toBe(true)
  })
})

describe('Almas para el Dofus Ocre', () => {
  it('sin ellas, su jefe sale en «Jefes»', () => {
    start({ souls: 'hide' })
    expect(seen(q('.ck-souls'))).toBe(false)
    const [bosses] = section('Jefes')
    expect([...bosses!.querySelectorAll('li')].filter(seen).map((li) => li.textContent)).toEqual([
      'Tortulón',
      'Blop',
    ])
    setSettings({ souls: 'show' })
    settle()
    expect(seen(q('.ck-souls'))).toBe(true)
    expect(seen(q('[data-ck-soul-boss]'))).toBe(false)
  })

  it('si el paso no tenía «Jefes», aparece solo entonces', () => {
    start({}, { ...step, bosses: [] })
    expect(seen(section('Jefes')[0]!)).toBe(false)
    setSettings({ souls: 'hide' })
    settle()
    expect(seen(section('Jefes')[0]!)).toBe(true)
  })
})

it('un paso guardado de antes, sin lo que piden los ajustes, se queda entero', () => {
  start()
  for (const el of article().querySelectorAll(
    '[data-ck-line], [data-ck-peek], [data-ck-soul-boss], [data-ck-bosses="souls"]',
  )) {
    el.remove()
  }
  setSettings({ owned: 'hide', quests: 'fold', optional: 'hide', souls: 'hide' })
  settle()
  expect(seen(q('.ck-souls'))).toBe(true)
  expect(seen(quest(11))).toBe(true)
  own('1').click()
  settle()
  expect(seen(own('1'))).toBe(true)
})
