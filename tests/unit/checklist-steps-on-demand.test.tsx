// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { StepDetail } from '@/components/checklist/StepDetail'
import { StepList } from '@/components/checklist/StepList'
import { StepPlaceholder } from '@/components/checklist/StepPlaceholder'
import { startChecklist } from '@/components/checklist/checklist-ui'
import { STEP_REQUEST } from '@/lib/checklists/step-url'
import type { ChecklistIslandData, StepView } from '@/lib/checklists/page'

// La página lleva la lista y el paso 1 (SA-55); cada otro paso llega al abrirlo. Mientras, un
// esqueleto; si falla, el aviso con «Reintentar».

const step = (n: number): StepView => ({
  stepId: `id-${n}`,
  n,
  label: `Paso número ${n}`,
  segments: [],
  hasStop: false,
  hasResolve: false,
  closes: [],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests: [{ dofusId: n * 10, name: `Misión ${n}`, kind: 'mandatory' }],
  needs: [],
  bosses: [],
  note: null,
  search: `mision ${n}`,
})
const steps = [1, 2, 3, 4, 5].map(step)
const data = {
  slug: 'checklist-x',
  version: '1',
  stamp: 'sello',
  steps: steps.map((one) => [one.stepId, null, [[one.n * 10, 'mandatory']]]),
  weights: steps.map(() => [1, [1]]),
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
} as unknown as ChecklistIslandData

const fragment = (n: number) =>
  renderToStaticMarkup(
    <StepDetail step={step(n)} last={5} details={{ q: { [n * 10]: ['Oto', n, n, []] } }} />,
  )

/** Las peticiones de pasos, que cada prueba responde cuando quiere. */
let asked: { url: string; answer: (html: string | null) => Promise<void> }[]
/** Con qué estado responde el servidor cuando falla. */
let failure = 500

/** `details: false`: la página que no pudo leer los detalles, sin el paso 1. */
const page = ({ details = true } = {}) => {
  document.body.innerHTML = renderToStaticMarkup(
    <main className="ck">
      <StepList steps={steps} slug="checklist-x" onPage={details ? 1 : null} />
      <div className="ck-detail" data-ck-pane>
        {details && (
          <StepDetail step={steps[0]} last={5} hrefOf={(n) => `/checklist-x/paso/${n}`} />
        )}
        <StepPlaceholder open={!details} />
      </div>
    </main>,
  ).concat('<dialog class="ck-sheet" data-ck-sheet></dialog>')
  ;(document.querySelector('.ck-list') as HTMLElement).scrollTo = (() => {}) as never
}

const wide = (matches: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches, addEventListener() {}, removeEventListener() {} })),
  )

const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)
const click = (n: number) => q(`.ck-row[data-n="${n}"] a`)!.click()
const open = () => [...document.querySelectorAll<HTMLElement>('[data-open]')].map((el) => el.id)
const placeholder = () => q('[data-ck-placeholder]')!
const order = () =>
  [...document.querySelectorAll<HTMLElement>('[data-ck-pane] .ck-step')].map((el) =>
    Number(el.dataset.step),
  )

describe('los pasos llegan al abrirlos', () => {
  let stop: (() => void) | undefined
  const start = async () => {
    stop = startChecklist(() => data)
    await vi.dynamicImportSettled()
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    asked = []
    failure = 500
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (url: string) =>
          new Promise<Response>((resolve) => {
            asked.push({
              url,
              answer: async (html) => {
                resolve(new Response(html ?? '', { status: html === null ? failure : 200 }))
                for (let i = 0; i < 3; i++) await new Promise((next) => setImmediate(next))
              },
            })
          }),
      ),
    )
    localStorage.clear()
    page()
  })
  afterEach(() => {
    stop?.()
    stop = undefined
    history.replaceState(null, '', '/')
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('las filas llevan el id del paso que falta: #paso-N nunca se queda sin destino', () => {
    expect(q('#paso-1')?.tagName).toBe('ARTICLE')
    expect(q('#paso-3')?.className).toBe('ck-row')
    expect(q('.ck-row[data-n="3"] a')?.getAttribute('href')).toBe('/checklist-x/paso/3')
  })

  it('con la isla, los enlaces de los pasos vuelven a ser #paso-N', async () => {
    wide(true)
    await start()
    expect(q('.ck-row[data-n="3"] a')?.getAttribute('href')).toBe('#paso-3')
    expect(q('.ck-foot a')?.getAttribute('href')).toBe('#paso-2')
  })

  it('en el escritorio sigue el paso de antes un momento; si tarda, el esqueleto; al llegar, el paso', async () => {
    wide(true)
    await start()
    click(3)
    expect(asked[0].url).toBe('/api/pasos/checklist-x/id-3?v=sello')
    expect(location.hash).toBe('#paso-3')
    expect(q('.ck-row[data-n="3"]')?.getAttribute('aria-current')).toBe('true')
    expect(open()).toEqual(['paso-1'])

    vi.advanceTimersByTime(160)
    expect(placeholder().hasAttribute('data-open')).toBe(true)
    expect(open()).toHaveLength(1)
    expect(q('[data-ck-pane]')?.getAttribute('aria-busy')).toBe('true')

    await asked[0].answer(fragment(3))
    expect(open()).toEqual(['paso-3'])
    expect(q('#paso-3')?.tagName).toBe('ARTICLE')
    expect(document.querySelectorAll('#paso-3')).toHaveLength(1)
    expect(q('[data-ck-pane]')?.hasAttribute('aria-busy')).toBe(false)
    // Las coordenadas del servidor ya son botones, como los de la página.
    expect(q('#paso-3 .coord')?.getAttribute('role')).toBe('button')
    expect(q('#paso-3 .coord')?.getAttribute('aria-label')).toBe('[3,3], copiar /travel 3,3')
  })

  it('si el paso llega enseguida, el esqueleto no se llega a ver', async () => {
    wide(true)
    await start()
    click(3)
    await asked[0].answer(fragment(3))
    vi.advanceTimersByTime(500)
    expect(open()).toEqual(['paso-3'])
  })

  it('cada paso se pide una vez y entra en su sitio, lleguen en el orden que lleguen', async () => {
    wide(true)
    await start()
    click(4)
    click(2)
    click(4)
    expect(asked.map((one) => one.url.match(/id-\d/)?.[0])).toEqual(['id-4', 'id-2'])
    await asked[1].answer(fragment(2))
    // Se pidió ver el 4: que llegue el 2 no lo abre.
    expect(open()).not.toContain('paso-2')
    await asked[0].answer(fragment(4))
    expect(open()).toEqual(['paso-4'])
    expect(order()).toEqual([1, 2, 4])
    click(2)
    expect(open()).toEqual(['paso-2'])
  })

  it('si falla, lo dice con «Reintentar», que lo vuelve a pedir', async () => {
    wide(true)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await start()
    click(3)
    await asked[0].answer(null)
    expect(placeholder().hasAttribute('data-open')).toBe(true)
    expect(placeholder().hasAttribute('data-error')).toBe(true)
    expect(q('[data-ck-placeholder] [role="alert"]')?.textContent).toContain('No se pudo cargar')

    q('[data-ck-retry]')!.click()
    expect(placeholder().hasAttribute('data-error')).toBe(false)
    expect(asked).toHaveLength(2)
    await asked[1].answer(fragment(3))
    expect(open()).toEqual(['paso-3'])
  })

  it('un trozo de otra versión de la checklist (el paso cambió de número) es un fallo', async () => {
    wide(true)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await start()
    click(3)
    await asked[0].answer(fragment(4))
    expect(placeholder().hasAttribute('data-error')).toBe(true)
    expect(order()).toEqual([1])
  })

  it('si la checklist cambió con la página abierta, «Reintentar» recarga la página en ese paso', async () => {
    wide(true)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const reload = vi.spyOn(location, 'reload').mockImplementation(() => {})
    await start()
    failure = 404
    click(3)
    await asked[0].answer(null)
    q('[data-ck-retry]')!.click()
    click(4)
    await asked[1].answer(fragment(5))
    q('[data-ck-retry]')!.click()
    expect(reload).toHaveBeenCalledTimes(2)
    expect(asked).toHaveLength(2)
    expect(location.hash).toBe('#paso-4')
  })

  it('en el móvil la hoja se abre al momento con el esqueleto y dentro llega el paso', async () => {
    wide(false)
    await start()
    const sheet = q<HTMLDialogElement>('[data-ck-sheet]')!
    click(3)
    expect(sheet.open).toBe(true)
    expect(sheet.contains(placeholder())).toBe(true)
    await asked[0].answer(fragment(3))
    expect(sheet.contains(q('article#paso-3'))).toBe(true)
    expect(sheet.contains(placeholder())).toBe(false)
  })

  it('en el móvil, cerrar la hoja mientras carga la deja cerrada', async () => {
    wide(false)
    await start()
    const sheet = q<HTMLDialogElement>('[data-ck-sheet]')!
    click(3)
    sheet.close()
    await asked[0].answer(fragment(3))
    expect(sheet.open).toBe(false)
    expect(order()).toEqual([1, 3])
  })

  it('con #paso-N en la dirección pide ese paso y enseña ya el esqueleto', async () => {
    wide(true)
    history.replaceState(null, '', '/checklist-x#paso-4')
    await start()
    expect(asked[0].url).toContain('id-4')
    expect(placeholder().hasAttribute('data-open')).toBe(true)
    await asked[0].answer(fragment(4))
    expect(open()).toEqual(['paso-4'])
  })

  it('el paso que llega trae sus casillas encendidas y con lo guardado', async () => {
    wide(true)
    localStorage.setItem(
      'ta-web:progress',
      JSON.stringify({
        v: 1,
        steps: {},
        quests: { 30: { o: 'done', at: 1, c: 9 } },
        prereqs: {},
        owned: {},
      }),
    )
    await start()
    click(3)
    await asked[0].answer(fragment(3))
    expect(q<HTMLButtonElement>('#paso-3 [data-complete]')?.disabled).toBe(false)
    expect(q('#paso-3 [data-q-hit]')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('el que llega con todas sus misiones ya hechas fuera sale marcado, aunque antes se desmarcara', async () => {
    wide(true)
    localStorage.setItem(
      'ta-web:progress',
      JSON.stringify({
        v: 1,
        steps: { 'id-3': { done: false, at: 1 } },
        quests: { 30: { o: 'done', at: 2, by: { c: 77 } } },
        prereqs: {},
        owned: {},
      }),
    )
    await start()
    expect(q<HTMLInputElement>('.ck-row[data-n="3"] input')?.checked).toBe(true)
    click(3)
    await asked[0].answer(fragment(3))
    expect(q('#paso-3 [data-q-hit]')?.getAttribute('aria-pressed')).toBe('true')
    expect(q('#paso-3 [data-complete]')?.textContent).toContain('Desmarcar')
  })

  it('la ventana del juego pide un paso sin abrirlo en la página', async () => {
    wide(true)
    await start()
    document.dispatchEvent(new CustomEvent(STEP_REQUEST, { detail: 5 }))
    expect(q('.ck-row[data-n="5"]')?.dataset.ckLoad).toBe('loading')
    await asked[0].answer(fragment(5))
    expect(q('.ck-row[data-n="5"]')?.dataset.ckLoad).toBeUndefined()
    expect(order()).toEqual([1, 5])
    expect(open()).toEqual(['paso-1'])
  })

  it('su fila dice a la ventana si volver a pedirlo sirve o si la checklist cambió', async () => {
    wide(true)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await start()
    const load = () => q('.ck-row[data-n="5"]')?.dataset.ckLoad
    const request = () => document.dispatchEvent(new CustomEvent(STEP_REQUEST, { detail: 5 }))
    request()
    await asked[0].answer(null)
    expect(load()).toBe('error')
    request()
    await asked[1].answer(fragment(4))
    expect(load()).toBe('stale')
    failure = 404
    request()
    expect(load()).toBe('loading')
    await asked[2].answer(null)
    expect(load()).toBe('stale')
  })

  describe('si la página no pudo leer los detalles', () => {
    beforeEach(() => page({ details: false }))

    it('en el escritorio pide el paso 1; si falla, el aviso; con «Reintentar» llega', async () => {
      wide(true)
      vi.spyOn(console, 'error').mockImplementation(() => {})
      expect(q('#paso-1')?.className).toBe('ck-row')
      expect(placeholder().hasAttribute('data-open')).toBe(true)
      await start()
      expect(asked.map((one) => one.url)).toEqual(['/api/pasos/checklist-x/id-1?v=sello'])
      expect(location.hash).toBe('')

      await asked[0].answer(null)
      expect(q('[data-ck-placeholder] [role="alert"]')?.textContent).toContain('el paso 1')
      q('[data-ck-retry]')!.click()
      await asked[1].answer(fragment(1))
      expect(open()).toEqual(['paso-1'])
      expect(document.querySelectorAll('#paso-1')).toHaveLength(1)
    })

    it('el paso 1 que llega con otro abierto no se abre a su lado', async () => {
      wide(true)
      history.replaceState(null, '', '/checklist-x#paso-3')
      await start()
      await asked[0].answer(fragment(3))
      document.dispatchEvent(new CustomEvent(STEP_REQUEST, { detail: 1 }))
      await asked.at(-1)!.answer(fragment(1))
      expect(order()).toEqual([1, 3])
      expect(open()).toEqual(['paso-3'])
    })
  })

  it('al parar deja la página como la pintó el servidor', async () => {
    wide(true)
    await start()
    click(3)
    await asked[0].answer(fragment(3))
    stop?.()
    stop = undefined
    expect(order()).toEqual([1])
    expect(q('#paso-3')?.className).toBe('ck-row')
  })

  it('al parar con un paso en camino, su fila no se queda con un error que no hubo', async () => {
    wide(true)
    vi.mocked(fetch).mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init!.signal!.addEventListener('abort', () => reject(new Error('parado')))
        }),
    )
    await start()
    click(3)
    expect(q('.ck-row[data-n="3"]')?.dataset.ckLoad).toBe('loading')
    stop?.()
    stop = undefined
    for (let i = 0; i < 3; i++) await new Promise((next) => setImmediate(next))
    expect(q('.ck-row[data-n="3"]')?.dataset.ckLoad).toBeUndefined()
  })
})
