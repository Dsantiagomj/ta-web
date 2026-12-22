// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { StepDetail } from '@/components/checklist/ChecklistParts'
import { startChecklist } from '@/components/checklist/checklist-ui'
import type { ChecklistIslandData, StepView } from '@/lib/checklists/page'

// SA-54: la checklist no se mueve sola después de pintarse. Lo que pide la dirección se ve desde
// el primer pintado (:target en checklist.css) y la isla, al llegar, solo lo confirma con
// data-ck-ready; los huecos de los detalles guardan su sitio hasta data-ck-details.

const data = { slug: 'checklist-nebuloso', version: '1' } as ChecklistIslandData

const page = () => {
  document.body.innerHTML = `
    <main class="ck">
      <ul class="ck-list">
        <li class="ck-row" data-n="1"><a href="#paso-1" data-pick="1">1</a></li>
        <li class="ck-row" data-n="2"><a href="#paso-2" data-pick="2">2</a></li>
      </ul>
      <div class="ck-detail" data-ck-pane>
        <article class="ck-step" id="paso-1" data-step="1" data-open=""></article>
        <article class="ck-step" id="paso-2" data-step="2">
          <li class="ck-q" data-q="7"><span class="ck-q__m" data-ck-npc></span><span data-ck-start></span></li>
        </article>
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
const sheet = () => document.querySelector('[data-ck-sheet]') as HTMLDialogElement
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

  it('marca data-ck-details cuando llegan los detalles, ya rellenos', async () => {
    wide(true)
    const details = { q: { 7: ['Ganymed', 1, 1, []] } }
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(details)),
    )

    stop = startChecklist(() => data)
    expect(main().hasAttribute('data-ck-details')).toBe(false)
    await vi.waitFor(() => expect(main().hasAttribute('data-ck-details')).toBe(true))

    expect(document.querySelector('[data-ck-npc]')?.textContent).toBe('Ganymed')
    expect(document.querySelector('[data-ck-start] .coord')?.textContent).toBe('[1,1]')
  })

  it('también cuando fallan: los huecos no se quedan latiendo', async () => {
    wide(true)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 500 })),
    )

    stop = startChecklist(() => data)

    await vi.waitFor(() => expect(main().hasAttribute('data-ck-details')).toBe(true))
    expect(document.querySelector('[data-ck-npc]')?.textContent).toBe('')
  })

  it('en el móvil, el paso de la dirección va a la hoja, fuera de main.ck, y la hoja sabe cuándo llegan', async () => {
    wide(false)
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    history.replaceState(null, '', '/#paso-2')
    let answer!: (response: Response) => void
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    )

    stop = startChecklist(() => data)
    expect(sheet().querySelector('#paso-2 [data-ck-npc]')).not.toBeNull()
    expect(sheet().hasAttribute('data-ck-details')).toBe(false)

    answer(Response.json({ q: { 7: ['Ganymed', 1, 1, []] } }))
    await vi.waitFor(() => expect(sheet().hasAttribute('data-ck-details')).toBe(true))
    expect(main().hasAttribute('data-ck-details')).toBe(true)
    expect(sheet().querySelector('[data-ck-npc]')?.textContent).toBe('Ganymed')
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
