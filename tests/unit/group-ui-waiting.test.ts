// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { startGroup, type GroupUi } from '@/components/checklist/group-ui'
import { writeCharacters } from '@/lib/checklists/progress/character'

// El panel del grupo se descarga aparte (group-panel.ts). En su propio archivo: aquí la descarga
// tarda a propósito, y un módulo ya cargado no vuelve a pedirse. Por eso cada prueba empieza con
// los módulos limpios.

/** Termina la descarga del panel. */
let arrive: () => void

let ui: GroupUi
let reads: number

const button = () => document.querySelector<HTMLButtonElement>('[data-gr-btn]')!
const panel = () => document.querySelector<HTMLElement>('#gr-panel')!
/** Tiempo de sobra para que lo que ya llegó se pinte. */
const settled = () => new Promise((done) => setTimeout(done, 20))

beforeEach(async () => {
  vi.resetModules()
  vi.doMock('@/components/checklist/group-panel', async (original) => {
    await new Promise<void>((done) => (arrive = done))
    return original()
  })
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
  const fresh = await import('@/components/checklist/group-ui')
  const start: typeof startGroup = fresh.startGroup
  ui = start({ checklistId: 7, stepIds: ['s1'], refilter() {} })
  await vi.waitFor(() => expect(button()).not.toBeNull())
  button().click()
  await settled()
  expect(panel().hidden).toBe(true)
})
afterEach(() => {
  ui.destroy()
  vi.doUnmock('@/components/checklist/group-panel')
  vi.unstubAllGlobals()
})

it('se abre cuando termina de bajar, con una sola lectura', async () => {
  const before = reads
  arrive()
  await vi.waitFor(() => expect(panel().hidden).toBe(false))
  await settled()
  expect(reads).toBe(before + 1)
})

it('otro clic mientras baja lo cancela, y uno más lo vuelve a pedir una sola vez', async () => {
  button().click()
  arrive()
  await settled()
  expect(panel().hidden).toBe(true)

  button().click()
  await vi.waitFor(() => expect(panel().hidden).toBe(false))
})

it('tres clics seguidos lo abren una vez', async () => {
  button().click()
  button().click()
  const before = reads
  arrive()
  await vi.waitFor(() => expect(panel().hidden).toBe(false))
  await settled()
  expect(reads).toBe(before + 1)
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
  arrive()
  await settled()
  expect(panel().hidden).toBe(true)
  expect(document.activeElement).not.toBe(panel())
})
