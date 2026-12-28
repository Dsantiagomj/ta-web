// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { startGroup, type GroupUi } from '@/components/checklist/group-ui'
import { writeCharacters } from '@/lib/checklists/progress/character'
import type * as OnDemand from '@/lib/site/on-demand'

// El panel del grupo se descarga aparte (group-panel.ts), y aquí la descarga tarda a propósito. Cada
// prueba empieza sin el panel bajado: `onDemand` es el de verdad, con una compuerta delante y
// estrenado en cada prueba. Sin vi.resetModules ni vi.doMock: una descarga de la prueba anterior
// que acababa tarde dejaba el panel ya bajado en la siguiente, y su preparación esperaba sin fin
// una petición que nunca llegaba. Ninguna espera cuenta tiempo: con el ordenador cargado, la
// descarga empieza y acaba más tarde.

const download = vi.hoisted(() => ({
  /** Hasta que se abre, nada termina de bajar. */
  gate: Promise.resolve(),
  /** Las descargas que se pidieron en esta prueba. */
  asked: [] as Promise<unknown>[],
  /** Dejan cada trozo como recién llegada la página. */
  renew: [] as (() => void)[],
}))

vi.mock('@/lib/site/on-demand', async (original) => {
  const { onDemand } = await original<typeof OnDemand>()
  return {
    onDemand<T>(get: () => Promise<T>): OnDemand.OnDemand<T> {
      const fresh = () =>
        onDemand(() => {
          const load = download.gate.then(get)
          download.asked.push(load)
          return load
        })
      let part = fresh()
      download.renew.push(() => (part = fresh()))
      return {
        get now() {
          return part.now
        },
        load: () => part.load(),
        prepare: () => part.prepare(),
      }
    },
  }
})

/** Deja que el panel termine de bajar, y vuelve cuando la página ya reaccionó. */
let arrive: () => Promise<void>

let ui: GroupUi
let reads: number

const button = () => document.querySelector<HTMLButtonElement>('[data-gr-btn]')!
const panel = () => document.querySelector<HTMLElement>('#gr-panel')!
/** Lo que ya llegó se pinta en microtareas: al turno siguiente del bucle ya está. */
const settled = () => new Promise((done) => setTimeout(done))

beforeEach(async () => {
  let release!: () => void
  download.gate = new Promise<void>((done) => (release = done))
  download.asked = []
  download.renew.forEach((renew) => renew())
  arrive = async () => {
    release()
    await Promise.all(download.asked)
    await settled()
  }
  localStorage.clear()
  reads = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      reads += 1
      return Promise.resolve(Response.json({ premium: true, group: null }))
    }),
  )
  writeCharacters(localStorage, {
    v: 1,
    active: 'lin',
    list: [{ id: 'lin', name: 'Lin', server: null, head: null, readOnly: false }],
  })
  document.body.innerHTML = `<main class="ck">
    <header class="ck-head"><div><h1>Checklist</h1></div></header>
    <div class="ck-strip"><div class="ck-prog"></div></div>
    <div class="ck-list"><ol class="ck-rows"></ol></div>
    <p id="fuera">Otra cosa</p>
    <button data-gr-only>Falta alguien del grupo</button>
    <div data-gr-pop><p id="burbuja">Quién lo tiene</p></div>
    <input id="buscador" />
  </main>`
  ui = startGroup({ checklistId: 7, stepIds: ['s1'], refilter() {} })
  await vi.waitFor(() => expect(button()).not.toBeNull())
  button().click()
  expect(download.asked).toHaveLength(1)
  expect(panel().hidden).toBe(true)
})
afterEach(() => {
  ui.destroy()
  vi.unstubAllGlobals()
})

it('se abre cuando termina de bajar, con una sola lectura', async () => {
  const before = reads
  await arrive()
  expect(panel().hidden).toBe(false)
  expect(reads).toBe(before + 1)
})

it('otro clic mientras baja lo cancela, y uno más lo vuelve a pedir una sola vez', async () => {
  button().click()
  await arrive()
  expect(panel().hidden).toBe(true)

  button().click()
  await settled()
  expect(panel().hidden).toBe(false)
  expect(download.asked).toHaveLength(1)
})

it('tres clics seguidos lo abren una vez', async () => {
  button().click()
  button().click()
  const before = reads
  await arrive()
  expect(panel().hidden).toBe(false)
  expect(reads).toBe(before + 1)
  expect(download.asked).toHaveLength(1)
})

it.each([
  ['un clic en otra parte', () => document.querySelector<HTMLElement>('#fuera')!.click()],
  [
    'un clic en «Falta alguien del grupo»',
    () => document.querySelector<HTMLElement>('main > [data-gr-only]')!.click(),
  ],
  [
    'un clic en la burbuja de un paso',
    () => document.querySelector<HTMLElement>('#burbuja')!.click(),
  ],
  ['llevar el foco al buscador', () => document.querySelector<HTMLElement>('#buscador')!.focus()],
  ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
])('%s mientras baja lo cancela, y no se lleva el foco', async (_, leave) => {
  leave()
  await arrive()
  expect(panel().hidden).toBe(true)
  expect(document.activeElement).not.toBe(panel())
})
