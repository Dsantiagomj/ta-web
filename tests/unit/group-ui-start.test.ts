// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startChecklist } from '@/components/checklist/checklist-ui'
import type { ChecklistIslandData } from '@/lib/checklists/page'
import { writeCharacters, type Character } from '@/lib/checklists/progress/character'

// «Checklists en grupo» (PREM-7): cuándo arranca la capa del grupo desde la isla de la
// checklist. Quien no entró no descarga ni pide nada: la capa solo llega con los personajes
// de la cuenta apuntados en `ta-web:character`.

const LIN: Character = {
  id: 'lin',
  name: 'Lin',
  server: null,
  head: '/img/cabezas/lin.webp',
  readOnly: false,
}

const data = {
  checklistId: 7,
  slug: 'una-checklist',
  version: 'v1',
  steps: [
    ['s1', null, []],
    ['s2', null, []],
  ],
  closes: [],
  prerequisites: [],
  compositeKeys: [],
  optionalDoneBy: [],
  anyOf: [],
  completedBy: [],
  legacy: null,
  weights: [
    [1, []],
    [1, []],
  ],
  objectives: {},
  prereqs: {},
  parents: {},
  checklists: {},
  legacyIds: {},
} as unknown as ChecklistIslandData

let urls: string[]
let stop: (() => void) | undefined

function page() {
  document.body.innerHTML = `<main class="ck">
    <header class="ck-head"><div><h1>Checklist</h1></div></header>
    <div class="ck-strip"><div class="ck-prog"></div></div>
    <div data-ck-pane></div>
    <dialog data-ck-sheet></dialog>
    <div class="ck-list">
      <div class="ck-seg ck-filter"><button data-ck-f="all" aria-pressed="true">Todos</button></div>
      <ol class="ck-rows">
        <li class="ck-row" data-n="1" data-search="uno"><a class="ck-row__b" href="#paso-1" data-pick="1"><span class="ck-row__t">Uno</span></a></li>
        <li class="ck-row" data-n="2" data-search="dos"><a class="ck-row__b" href="#paso-2" data-pick="2"><span class="ck-row__t">Dos</span></a></li>
      </ol>
      <p class="ck-empty" data-ck-empty hidden></p>
    </div>
  </main>`
}

beforeEach(() => {
  localStorage.clear()
  urls = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      urls.push(url)
      if (url.startsWith('/api/grupos')) {
        return Promise.resolve(Response.json({ premium: true, group: null }))
      }
      return Promise.resolve(Response.json({ q: {} }))
    }),
  )
  page()
})

afterEach(() => {
  stop?.()
  stop = undefined
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const grupos = () => urls.filter((url) => url.startsWith('/api/grupos'))
const settle = () => new Promise((resolve) => setTimeout(resolve, 60))

describe('cuándo arranca el grupo', () => {
  it('un visitante, sin personajes apuntados, no pide nada ni pinta el botón', async () => {
    stop = startChecklist(() => data)
    await settle()
    expect(grupos()).toEqual([])
    expect(document.querySelector('[data-gr-btn]')).toBeNull()
  })

  it('una clave de personajes rota cuenta como sin sesión: no pide nada', async () => {
    localStorage.setItem('ta-web:character', '{roto')
    stop = startChecklist(() => data)
    await settle()
    expect(grupos()).toEqual([])
    expect(document.querySelector('[data-gr-btn]')).toBeNull()
  })

  it('con los personajes ya apuntados arranca y lee el grupo del activo', async () => {
    writeCharacters(localStorage, { v: 1, active: 'lin', list: [LIN] })
    stop = startChecklist(() => data)
    await vi.waitFor(() => expect(document.querySelector('[data-gr-btn]')).not.toBeNull())
    expect(grupos()).toEqual(['/api/grupos?checklist=7&profile=lin'])
  })

  it('arranca cuando la cuenta los apunta después, y se va al cerrar sesión', async () => {
    stop = startChecklist(() => data)
    await settle()
    expect(grupos()).toEqual([])
    writeCharacters(localStorage, { v: 1, active: 'lin', list: [LIN] })
    await vi.waitFor(() => expect(document.querySelector('[data-gr-btn]')).not.toBeNull())
    expect(grupos()).toHaveLength(1)
    // Cerrar sesión borra la clave y avisa con `storage`.
    writeCharacters(localStorage, null)
    await vi.waitFor(() => expect(document.querySelector('[data-gr-btn]')).toBeNull())
  })

  it('al parar la isla se lleva la capa y no deja oyentes que arranquen otra', async () => {
    writeCharacters(localStorage, { v: 1, active: 'lin', list: [LIN] })
    stop = startChecklist(() => data)
    await vi.waitFor(() => expect(document.querySelector('[data-gr-btn]')).not.toBeNull())
    stop()
    stop = undefined
    expect(document.querySelector('[data-gr-btn]')).toBeNull()
    writeCharacters(localStorage, { v: 1, active: 'lin', list: [{ ...LIN, name: 'Otra' }] })
    await settle()
    expect(document.querySelector('[data-gr-btn]')).toBeNull()
  })

  it('el filtro «Falta alguien del grupo» convive con el buscador de la lista', async () => {
    writeCharacters(localStorage, { v: 1, active: 'lin', list: [LIN] })
    vi.mocked(fetch).mockImplementation((url) => {
      const text = String(url)
      urls.push(text)
      return Promise.resolve(
        text.startsWith('/api/grupos')
          ? Response.json({
              premium: true,
              group: {
                id: 'g1',
                owner: true,
                paused: false,
                max: 8,
                invite: null,
                members: [
                  { profile: 'lin', name: 'Lin', head: null, owner: true, you: true, done: [] },
                  {
                    profile: 'tom',
                    name: 'Tom',
                    head: null,
                    owner: false,
                    you: false,
                    done: ['s1'],
                  },
                ],
              },
            })
          : Response.json({ q: {} }),
      )
    })
    stop = startChecklist(() => data)
    await vi.waitFor(() => expect(document.querySelector('[data-gr-only]')).not.toBeNull())
    const rows = () => [...document.querySelectorAll<HTMLElement>('.ck-row')].map((r) => r.hidden)
    expect(rows()).toEqual([false, false])
    // Lin no hizo ninguno: todos faltan algo. Con Lin con el paso 1 hecho, el 1 lo hicieron todos.
    const { writeProgress, emptyProgress } = await import('@/lib/checklists/progress/store')
    writeProgress(localStorage, { ...emptyProgress(), steps: { s1: { done: true, at: 1 } } })
    document.querySelector<HTMLButtonElement>('[data-gr-only]')!.click()
    await vi.waitFor(() => expect(rows()).toEqual([true, false]))
  })
})
