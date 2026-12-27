// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ChecklistTabs } from '@/components/checklist/ChecklistTabs'
import { StepDetail } from '@/components/checklist/StepDetail'
import { StepList } from '@/components/checklist/StepList'
import { Totals, TotalsPlaceholder } from '@/components/checklist/Totals'
import { startChecklist } from '@/components/checklist/checklist-ui'
import type { ChecklistIslandData, ChecklistView, StepView } from '@/lib/checklists/page'
import { emptyProgress, PROGRESS_KEY } from '@/lib/checklists/progress/store'

// Objetos llega al abrir su pestaña (SA-55): en las checklists largas son miles de elementos que
// casi nadie abre. Lo que la isla cuenta (la pestaña, «Reiniciar») sale de los datos, así que no
// depende de que esté en la página.

// Un Dofus que da el paso 1 y pide el 2.
const DOFUS = { key: '10', kind: 'item', name: 'Dofus', quantity: 1, givenIn: 1 } as const
const step = (n: number): StepView => ({
  stepId: `id-${n}`,
  n,
  label: `Paso ${n}`,
  segments: [],
  hasStop: false,
  hasResolve: false,
  closes: [],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests: [],
  needs: n === 2 ? [{ title: 'Equipo', category: 'equipment', rows: [DOFUS] }] : [],
  bosses: [],
  note: null,
  search: '',
})
const steps = [1, 2].map(step)
const view = {
  slug: 'checklist-x',
  steps,
  prerequisites: { shown: false, count: 0 },
  totals: [
    {
      title: 'Recursos',
      category: 'resources',
      rows: [
        { key: '7', kind: 'item', name: 'Pico', quantity: 2, steps: [1, 2] },
        { key: '8', kind: 'item', name: 'Hongo', quantity: 1, steps: [2] },
        { ...DOFUS, steps: [2] },
      ],
    },
  ],
  totalsCount: 3,
  soonSteps: [1, 2],
} as unknown as ChecklistView
const data = {
  slug: 'checklist-x',
  version: '1',
  stamp: 'sello',
  checklistId: 9,
  steps: steps.map((one) => [one.stepId, null, []]),
  weights: steps.map(() => [1, []]),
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
  items: [
    ['7', [1, 2], [], []],
    ['8', [2], [], []],
    ['10', [2], [], [], [1]],
    // Solo hace falta tenerlo: no se suma en Objetos ni cuenta en su pestaña.
    ['9', [], [], [1]],
  ],
} as unknown as ChecklistIslandData

const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)
const badge = () => q('[data-tab="obj"] .ck-badge')!
const slots = () =>
  [...document.querySelectorAll<HTMLElement>('[data-ck-slot]')].map((el) => el.dataset.ckSlot)

describe('Objetos llega al abrir su pestaña', () => {
  let stop: (() => void) | undefined
  let asked: { url: string; answer: (html: string | null) => Promise<void> }[]

  const start = async () => {
    stop = startChecklist(() => data)
    await vi.dynamicImportSettled()
  }
  const own = (owned: Record<string, number>) =>
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...emptyProgress(), owned }))
  const fragment = () => renderToStaticMarkup(<Totals view={view} />)

  beforeEach(() => {
    asked = []
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (url: string) =>
          new Promise<Response>((resolve) => {
            asked.push({
              url,
              answer: async (html) => {
                resolve(new Response(html ?? '', { status: html === null ? 500 : 200 }))
                for (let i = 0; i < 3; i++) await new Promise((next) => setImmediate(next))
              },
            })
          }),
      ),
    )
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true, addEventListener() {}, removeEventListener() {} })),
    )
    localStorage.clear()
    document.body.innerHTML = renderToStaticMarkup(
      <main className="ck">
        <ChecklistTabs view={view} />
        <div className="ck-panel" id="ck-p-diario" data-panel="diario">
          <StepList steps={steps} slug="checklist-x" />
          <div className="ck-detail" data-ck-pane>
            {steps.map((one) => (
              <StepDetail key={one.n} step={one} last={2} />
            ))}
          </div>
        </div>
        <div className="ck-panel" id="ck-p-obj" data-panel="obj">
          <TotalsPlaceholder slug="checklist-x" />
        </div>
      </main>,
    ).concat('<dialog class="ck-sheet" data-ck-sheet></dialog>')
  })
  afterEach(() => {
    stop?.()
    stop = undefined
    history.replaceState(null, '', '/')
    vi.unstubAllGlobals()
  })

  it('sin JavaScript, la parte enlaza su página', () => {
    expect(q('#ck-p-obj a')?.getAttribute('href')).toBe('/checklist-x/objetos')
  })

  it('no se pide hasta abrir la pestaña; llega con el progreso ya pintado', async () => {
    own({ '8#id-2': 1 })
    await start()
    expect(asked).toEqual([])
    q('[data-tab="obj"]')!.click()
    expect(asked.map((one) => one.url)).toEqual(['/api/objetos/checklist-x?v=sello'])
    expect(q('[data-ck-totals-status]')?.textContent).toBe('Cargando los objetos…')
    await asked[0].answer(fragment())
    expect(slots().sort()).toEqual(['10', '7', '8'])
    expect(q('[data-ck-totals]')).toBeNull()
    expect(q('[data-ck-slot="8"]')?.hasAttribute('data-owned')).toBe(true)
    expect(q<HTMLInputElement>('[data-ck-slot="7"] input')?.disabled).toBe(false)
    // Ya está: volver a la pestaña no lo pide otra vez.
    q('[data-tab="diario"]')!.click()
    q('[data-tab="obj"]')!.click()
    expect(asked).toHaveLength(1)
  })

  it('un Dofus sale conseguido al hacer el paso que lo da, y vuelve a faltar al desmarcarlo', async () => {
    await start()
    q('[data-tab="obj"]')!.click()
    await asked[0].answer(fragment())
    const boxes = () =>
      [
        q<HTMLInputElement>('[data-own="10#id-2"]')!,
        q<HTMLInputElement>('[data-ck-slot="10"] input')!,
      ].map(({ checked, disabled }) => ({ checked, disabled }))
    const missing = { checked: false, disabled: false }
    expect(boxes()).toEqual([missing, missing])
    expect(badge().textContent).toBe('3')
    expect(q('[data-own="10#id-2"]')?.closest('.ck-need')?.textContent).toContain(
      'Lo consigues en el paso 1',
    )
    const stepOne = q<HTMLInputElement>('[data-step-check="1"]')!
    stepOne.click()
    const ready = { checked: true, disabled: true }
    expect(boxes()).toEqual([ready, ready])
    // Lo guardado no cambia: sale del paso hecho.
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!).owned ?? {}).toEqual({})
    stepOne.click()
    expect(boxes()).toEqual([missing, missing])
  })

  it('con #ck-p-obj en la dirección se pide al arrancar', async () => {
    history.replaceState(null, '', '/checklist-x#ck-p-obj')
    await start()
    expect(asked).toHaveLength(1)
  })

  it('la pestaña cuenta lo que falta sin tener Objetos en la página', async () => {
    own({ '7#id-1': 1, '7#id-2': 1 })
    await start()
    expect(badge().textContent).toBe('2')
  })

  it('con todo conseguido, la pestaña lleva su ✓', async () => {
    own({ '7': 1, '8': 1, '10': 1 })
    await start()
    expect(badge().textContent).toBe('✓')
  })

  it('si falla, «Reintentar» lo vuelve a pedir', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await start()
    q('[data-tab="obj"]')!.click()
    await asked[0].answer(null)
    expect(q('[data-ck-totals]')?.hasAttribute('data-error')).toBe(true)
    expect(q('[data-ck-totals-alert]')?.textContent).toMatch(/^No se pudieron cargar los objetos/)
    q('[data-ck-totals-retry]')!.click()
    expect(q('[data-ck-totals]')?.hasAttribute('data-error')).toBe(false)
    expect(asked).toHaveLength(2)
    await asked[1].answer(fragment())
    expect(slots()).toHaveLength(3)
  })

  it('con otro orden de pasos no entra: sus números serían de otros, y «Reintentar» recarga', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const reload = vi.spyOn(location, 'reload').mockImplementation(() => {})
    await start()
    q('[data-tab="obj"]')!.click()
    const moved = { ...view, steps: [...steps].reverse() }
    await asked[0].answer(renderToStaticMarkup(<Totals view={moved} />))
    expect(slots()).toEqual([])
    expect(q('[data-ck-totals]')?.hasAttribute('data-error')).toBe(true)
    // Volver a la pestaña no recarga nada por su cuenta.
    q('[data-tab="diario"]')!.click()
    q('[data-tab="obj"]')!.click()
    expect(reload).not.toHaveBeenCalled()
    q('[data-ck-totals-retry]')!.click()
    expect(reload).toHaveBeenCalledOnce()
    expect(location.hash).toBe('#ck-p-obj')
    expect(asked).toHaveLength(1)
  })

  it('al parar la isla vuelve el hueco: otra versión de la checklist lo pide de nuevo', async () => {
    await start()
    q('[data-tab="obj"]')!.click()
    await asked[0].answer(fragment())
    stop!()
    stop = undefined
    expect(slots()).toEqual([])
    expect(q('[data-ck-totals]')).not.toBeNull()
  })
})
