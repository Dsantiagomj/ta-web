// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { StepDetail } from '@/components/checklist/ChecklistParts'
import { startChecklist } from '@/components/checklist/checklist-ui'
import type { ChecklistIslandData, StepView } from '@/lib/checklists/page'

// SA-54: la checklist no se mueve sola después de pintarse. Lo que pide la dirección se ve desde
// el primer pintado (:target en checklist.css) y la isla, al llegar, solo lo confirma con
// data-ck-ready. Los pasos que llegan después: checklist-steps-on-demand.test.tsx.

const data = {
  slug: 'checklist-nebuloso',
  version: '1',
  stamp: 'x',
  steps: [
    ['a', null, []],
    ['b', null, []],
  ],
} as unknown as ChecklistIslandData

const page = () => {
  document.body.innerHTML = `
    <main class="ck">
      <ul class="ck-list">
        <li class="ck-row" data-n="1"><a href="#paso-1" data-pick="1">1</a></li>
        <li class="ck-row" data-n="2"><a href="#paso-2" data-pick="2">2</a></li>
      </ul>
      <div class="ck-detail" data-ck-pane>
        <article class="ck-step" id="paso-1" data-step="1" data-open=""></article>
        <article class="ck-step" id="paso-2" data-step="2"></article>
      </div>
    </main>
    <dialog class="ck-sheet" data-ck-sheet></dialog>`
}

const wide = (matches: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches, addEventListener() {}, removeEventListener() {} })),
  )

const main = () => document.querySelector('main.ck') as HTMLElement
const open = () =>
  [...document.querySelectorAll<HTMLElement>('.ck-step[data-open]')].map((step) => step.id)

describe('la checklist al llegar la isla', () => {
  let stop: (() => void) | undefined
  let scrollTo: ReturnType<typeof vi.fn>

  beforeEach(() => {
    page()
    scrollTo = vi.fn()
    ;(document.querySelector('.ck-list') as HTMLElement).scrollTo = scrollTo as never
  })

  afterEach(() => {
    stop?.()
    stop = undefined
    history.replaceState(null, '', '/')
    vi.unstubAllGlobals()
  })

  it('sin dirección deja abierto el paso del servidor, no mueve la lista y toma el mando', () => {
    wide(true)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    expect(main().hasAttribute('data-ck-ready')).toBe(false)

    stop = startChecklist(() => data)

    expect(open()).toEqual(['paso-1'])
    expect(scrollTo).not.toHaveBeenCalled()
    expect(main().hasAttribute('data-ck-ready')).toBe(true)
    expect(location.hash).toBe('')
  })

  it('con #paso-N abre ese paso y lleva su fila a la vista: lo pide la dirección', () => {
    wide(true)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    history.replaceState(null, '', '/checklist-nebuloso#paso-2')

    stop = startChecklist(() => data)

    expect(open()).toEqual(['paso-2'])
    expect(scrollTo).toHaveBeenCalledOnce()
    expect(main().hasAttribute('data-ck-ready')).toBe(true)
  })

  it('en el móvil, sin dirección, no abre nada', () => {
    wide(false)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )

    stop = startChecklist(() => data)

    expect((document.querySelector('[data-ck-sheet]') as HTMLDialogElement).open).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(main().hasAttribute('data-ck-ready')).toBe(true)
  })
})

const step: StepView = {
  stepId: 'a',
  n: 1,
  label: 'El rey y yo',
  segments: [{ kind: 'stop', parts: ['Para.'] }],
  hasStop: true,
  hasResolve: false,
  closes: [],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests: [{ dofusId: 1, name: 'Sangre fría', kind: 'mandatory' }],
  needs: [],
  bosses: [],
  note: null,
  search: '',
}

describe('la frase de las misiones', () => {
  it('llega en sus dos versiones del servidor, y el CSS elige: la isla no cambia el texto', () => {
    const html = renderToStaticMarkup(<StepDetail step={step} last={1} />)
    expect(html).toContain(
      '<p class="ck-q__howto"><span class="ck-nojs">El nombre de cada misión abre su guía de Torrente Arcano, con adónde ir y qué hacer.</span><span class="ck-js">Pulsa una misión para darla por hecha. Su nombre abre su guía de Torrente Arcano, con adónde ir y qué hacer.</span></p>',
    )
  })
})
