// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { openImport } from '@/components/progress-sync/openImport'
import { PROGRESS_KEY, emptyProgress } from '@/lib/checklists/progress/store'
import { findLocal } from '@/lib/progress-sync/import'
import { QUEUE_KEY, STATE_KEY, readState } from '@/lib/progress-sync/queue'
import type { Sync } from '@/lib/progress-sync/sync'

// PROG-6. El diálogo de importar (DESIGN.md, First sign-in import dialog): enseña lo que
// encontró, no escribe nada antes de confirmar y no borra nada de este navegador hasta que el
// servidor confirma.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const STEP = '0b1c2d3e-0000-4000-8000-000000000001'
const MODELS = [
  { kind: 'souls', slug: 'ocre', souls: [62] },
  {
    kind: 'steps',
    slug: 'nebuloso',
    id: 1,
    steps: [[STEP, [[1203, 'mandatory']]]],
    weights: [[1, [1]]],
    objectives: { 1203: 1 },
    prereqs: {},
    anyOf: [],
    completedBy: [],
  },
]

const progress = () => {
  const p = emptyProgress()
  p.quests['1203'] = { o: 'done', at: 100 }
  p.souls['62'] = 110
  return p
}

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>
let handler: Handler
let calls: { url: string; method: string }[]
const progressCalls = () => calls.filter((c) => c.url.startsWith('/api/progress'))
const OFFER = '/api/progress/import-offer'
/** Lo que sube progreso: los POST a /api/progress, sin el aviso de «oferta contestada». */
const uploads = () => progressCalls().filter((c) => c.method === 'POST' && c.url !== OFFER)
const offers = () => calls.filter((c) => c.url === OFFER && c.method === 'POST')

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  window.localStorage.clear()
  document.body.innerHTML = ''
  calls = []
  handler = (url) =>
    url.startsWith('/api/checklists')
      ? new Response(JSON.stringify(MODELS))
      : new Response(JSON.stringify({ stored: 1, skipped: 0, now: 5, entries: [] }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? 'GET' })
      return handler(url, init)
    }),
  )
})
let root: Root | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === label)!
const checks = () => [...document.querySelectorAll<HTMLInputElement>('.imp__row input')]
const settle = async () => {
  for (let i = 0; i < 10; i++) await act(async () => void (await vi.advanceTimersByTimeAsync(50)))
}

async function open() {
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress()))
  window.localStorage.setItem('nebuloso:done', '{"1":true}')
  const findings = await findLocal(window.localStorage)
  const synced: Sync[] = []
  // Hace de AccountButton: pinta en su árbol lo que openImport le pasa.
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  const show = (node: ReactNode) => root!.render(node)
  await act(async () => {
    await openImport({
      storage: window.localStorage,
      profile: { id: 'perfil-1', name: 'Mariana' },
      findings,
      onSync: (sync) => synced.push(sync),
      show,
    })
  })
  await settle()
  return synced
}

describe('el diálogo de importar', () => {
  it('enseña lo que encontró, marcado por defecto, a qué personaje va y la promesa', async () => {
    await open()
    const text = document.querySelector('dialog')!.textContent!
    expect(text).toContain('Traer tu progreso de este navegador')
    expect(text).toContain('Ocre')
    expect(text).toContain('Nebuloso')
    expect(text).toContain('Se guarda en tu personaje «Mariana».')
    expect(text).toContain(
      'No borramos nada de este navegador hasta que tu cuenta confirme que lo ha recibido.',
    )
    expect(text).toContain('checklists antiguas')
    expect(document.querySelector('[role="group"]')).not.toBeNull()
    expect(checks().length).toBeGreaterThanOrEqual(2)
    expect(checks().every((c) => c.checked)).toBe(true)
  })

  it('antes de confirmar no se pide, ni se apunta, ni se borra nada', async () => {
    await open()
    expect(progressCalls()).toEqual([])
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    expect(readState(window.localStorage).profile).toBeUndefined()
    expect(window.localStorage.getItem('nebuloso:done')).not.toBeNull()
  })

  it('con nada marcado, «Importar lo seleccionado» está desactivado', async () => {
    await open()
    await act(async () => checks().forEach((c) => c.click()))
    expect(button('Importar lo seleccionado').disabled).toBe(true)
  })

  it('cuenta en Umami que se ofreció y, al confirmar y subir, que se importó', async () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    const synced = await open()
    const rows = checks().length
    expect(rows).toBeGreaterThan(0)
    expect(taTrack.mock.calls).toEqual([['import_offered', { rows }]])
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(taTrack.mock.calls).toEqual([
      ['import_offered', { rows }],
      ['import_done', { rows }],
    ])
    synced[0]!.stop()
    delete window.taTrack
  })

  it('«No importar» no cuenta como importado', async () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    const synced = await open()
    await act(async () => button('No importar').click())
    await settle()
    expect(taTrack.mock.calls.map(([name]) => name)).toEqual(['import_offered'])
    synced[0]!.stop()
    delete window.taTrack
  })

  it('«No importar» no sube nada, no toca lo del navegador y lo dice', async () => {
    const synced = await open()
    await act(async () => button('No importar').click())
    await settle()
    expect(document.querySelector('[role="status"]')?.textContent).toBe(
      'Empiezas desde cero. Lo de este navegador sigue aquí; te preguntaremos antes de borrarlo al cerrar sesión.',
    )
    expect(uploads()).toEqual([])
    expect(window.localStorage.getItem('nebuloso:done')).not.toBeNull()
    expect(JSON.parse(window.localStorage.getItem(PROGRESS_KEY)!).quests['1203']).toBeDefined()
    expect(readState(window.localStorage)).toMatchObject({
      profile: 'perfil-1',
      declined: true,
      leftOut: true,
    })
    expect(synced).toHaveLength(1)
    // El aviso se va solo a los pocos segundos.
    await act(async () => void (await vi.advanceTimersByTimeAsync(4000)))
    expect(document.querySelector('[role="status"]')).toBeNull()
    synced[0]!.stop()
  })

  it('al confirmar sube, enseña «Listo» y, tras «Seguir», se va; el progreso se queda', async () => {
    const synced = await open()
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    const posts = uploads()
    expect(posts.length).toBeGreaterThanOrEqual(1)
    expect(document.querySelector('dialog')!.textContent).toContain(
      'Listo, tu progreso está en tu cuenta',
    )
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(PROGRESS_KEY)!).quests['1203']).toBeDefined()
    await act(async () => button('Seguir').click())
    expect(document.querySelector('dialog')).toBeNull()
    synced[0]!.stop()
  })

  it('si el servidor no confirma, lo dice, no borra nada y deja reintentar', async () => {
    handler = (url) =>
      url.startsWith('/api/checklists')
        ? new Response(JSON.stringify(MODELS))
        : new Response(null, { status: 500 })
    const synced = await open()
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    // Con el servidor caído, el envío espera; se da por fallido a los pocos intentos.
    expect(window.localStorage.getItem('nebuloso:done')).not.toBeNull()
    expect(document.querySelector('dialog')!.textContent).toContain('No pudimos subir tu progreso')
    expect(document.querySelector('dialog')!.textContent).toContain(
      'No hemos borrado nada de este navegador',
    )
    expect(window.localStorage.getItem(QUEUE_KEY)).not.toBeNull()

    handler = () => new Response(JSON.stringify({ stored: 1, skipped: 0, now: 5, entries: [] }))
    await act(async () => button('Intentarlo otra vez').click())
    await settle()
    expect(document.querySelector('dialog')!.textContent).toContain('Listo')
    synced[0]!.stop()
  })

  it('el estado de la confirmación queda sin «pendiente» al elegir', async () => {
    const synced = await open()
    expect(window.localStorage.getItem(STATE_KEY)).toBeNull()
    await act(async () => button('No importar').click())
    expect(readState(window.localStorage).pending).toBeUndefined()
    synced[0]!.stop()
  })

  it('confirmar solo una parte deja constancia de lo que se dejó fuera', async () => {
    const synced = await open()
    await act(async () => checks()[0]!.click())
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(readState(window.localStorage).leftOut).toBe(true)
    synced[0]!.stop()
  })

  it('contestar «No importar» apunta en la cuenta que ya se ofreció (UX-01)', async () => {
    const synced = await open()
    expect(offers()).toEqual([])
    await act(async () => button('No importar').click())
    await settle()
    expect(offers()).toHaveLength(1)
    synced[0]!.stop()
  })

  it('contestar «Importar lo seleccionado» también lo apunta, una vez (UX-01)', async () => {
    const synced = await open()
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(offers()).toHaveLength(1)
    synced[0]!.stop()
  })

  it('al confirmar, el personaje que recibe lo importado queda apuntado (UX-01)', async () => {
    const synced = await open()
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(readState(window.localStorage)).toMatchObject({
      profile: 'perfil-1',
      importTarget: 'perfil-1',
    })
    synced[0]!.stop()
  })

  it('confirmar todo no deja nada fuera', async () => {
    const synced = await open()
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(readState(window.localStorage).leftOut).toBeUndefined()
    synced[0]!.stop()
  })
})
