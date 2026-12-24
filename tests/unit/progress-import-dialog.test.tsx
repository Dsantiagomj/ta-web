// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { importStrings } from '@/components/progress-sync/import-strings'
import { openImport } from '@/components/progress-sync/openImport'
import { toastMs } from '@/components/ui/toast'
import { PROGRESS_KEY, emptyProgress } from '@/lib/checklists/progress/store'
import { findLocal } from '@/lib/progress-sync/import'
import { QUEUE_KEY, STATE_KEY, readState, type SyncStorage } from '@/lib/progress-sync/queue'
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
let calls: { url: string; method: string; body?: Record<string, unknown> }[]
const progressCalls = () => calls.filter((c) => c.url.startsWith('/api/progress'))
const OFFER = '/api/progress/import-offer'
/** Lo que sube progreso: los POST a /api/progress, sin el aviso de «oferta contestada». */
const uploads = () => progressCalls().filter((c) => c.method === 'POST' && c.url !== OFFER)
const offers = () => calls.filter((c) => c.url === OFFER && c.method === 'POST')
const IMPORTS = '/api/progress/imports'
const IMPORT_ID = '0f8b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d'
const begun = () => calls.filter((c) => c.url === IMPORTS && c.method === 'POST')
/** El servidor de siempre: /api/progress/imports empieza un lote en el personaje que se pide. */
const answer: Handler = (url, init) => {
  if (url.startsWith('/api/checklists')) return new Response(JSON.stringify(MODELS))
  if (url === IMPORTS) {
    const { profile = 'perfil-1' } = JSON.parse(String(init?.body ?? '{}')) as { profile?: string }
    return new Response(JSON.stringify({ id: IMPORT_ID, profile }), {
      status: 201,
    })
  }
  return new Response(JSON.stringify({ stored: 1, skipped: 0, now: 5, entries: [] }))
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  window.localStorage.clear()
  document.body.innerHTML = ''
  calls = []
  handler = answer
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({
        url,
        method: init?.method ?? 'GET',
        ...(typeof init?.body === 'string' && {
          body: JSON.parse(init.body) as Record<string, unknown>,
        }),
      })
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

type Character = { id: string; name: string; server: string; head: null; readOnly: boolean }
const character = (id: string, name: string, readOnly = false): Character => ({
  id,
  name,
  server: 'Draconiros',
  head: null,
  readOnly,
})

async function open(characters?: Character[], storage: SyncStorage = window.localStorage) {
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
      storage,
      profile: { id: 'perfil-1', name: 'Mariana' },
      ...(characters && { characters }),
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
    // El aviso se va solo cuando dio tiempo a leerlo.
    await act(async () => void (await vi.advanceTimersByTimeAsync(toastMs(importStrings.declined))))
    expect(document.querySelector('.toast[data-visible]')).toBeNull()
    synced[0]!.stop()
  })

  it('si «No importar» no cabe en el navegador, no sube lo que se dejó fuera', async () => {
    const synced = await open(undefined, {
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => {
        if (key === STATE_KEY) throw new DOMException('lleno', 'QuotaExceededError')
        window.localStorage.setItem(key, value)
      },
      removeItem: (key) => window.localStorage.removeItem(key),
    })
    await act(async () => button('No importar').click())
    await settle()
    expect(document.querySelector('dialog')).toBeNull()
    expect(uploads()).toEqual([])
    expect(offers()).toEqual([])
    expect(synced).toEqual([])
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
    // Se cierra ya y se quita de la página cuando ha terminado de salir.
    expect(document.querySelector('dialog')!.open).toBe(false)
    await settle()
    expect(document.querySelector('dialog')).toBeNull()
    synced[0]!.stop()
  })

  it('si el servidor no confirma, lo dice, no borra nada y deja reintentar', async () => {
    handler = (url, init) =>
      url === '/api/progress' && init?.method === 'POST'
        ? new Response(null, { status: 500 })
        : answer(url, init)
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

    handler = answer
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

describe('el personaje que recibe lo importado (UX-02)', () => {
  const radios = () => [...document.querySelectorAll<HTMLInputElement>('.imp__target input')]

  it('con un solo personaje que guarda no pregunta: dice a cuál va y que se puede deshacer', async () => {
    const synced = await open([character('perfil-1', 'Mariana'), character('p2', 'Ana', true)])
    const text = document.querySelector('dialog')!.textContent!
    expect(radios()).toEqual([])
    expect(text).toContain('Se guarda en tu personaje «Mariana».')
    expect(text).toContain('Puedes deshacerlo durante 30 días en Cuenta › Personaje.')
    synced[0]?.stop()
  })

  it('con varios, pregunta a cuál; marcado el principal y sin los que no guardan', async () => {
    const synced = await open([
      character('perfil-1', 'Mariana'),
      character('p2', 'Ana'),
      character('p3', 'Dracona', true),
    ])
    const group = document.querySelector('[role="radiogroup"]')!
    expect(group.getAttribute('aria-label')).toBe('¿En qué personaje lo guardamos?')
    expect(radios().map((radio) => radio.labels?.[0]?.textContent)).toEqual(['Mariana', 'Ana'])
    expect(radios().map((radio) => radio.checked)).toEqual([true, false])
    // Un nombre largo se corta a las dos líneas: el entero va en su title (UX-13).
    expect(radios().map((radio) => radio.labels?.[0]?.querySelector('span')?.title)).toEqual([
      'Mariana',
      'Ana',
    ])
    expect(document.querySelector('dialog')!.textContent).not.toContain('Se guarda en tu personaje')
    synced[0]?.stop()
  })

  it('lo elegido va al personaje marcado, en una importación que se puede deshacer', async () => {
    const list = [character('perfil-1', 'Mariana'), character('p2', 'Ana')]
    // Lo apunta start.ts antes de abrir el diálogo (noteCharacters).
    window.localStorage.setItem(
      'ta-web:character',
      JSON.stringify({ v: 1, active: 'perfil-1', list }),
    )
    const synced = await open(list)
    await act(async () => radios()[1]!.click())
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(begun()).toHaveLength(1)
    expect(begun()[0]!.body).toEqual({ profile: 'p2' })
    const posts = uploads().filter((c) => c.url === '/api/progress')
    expect(posts.length).toBeGreaterThanOrEqual(1)
    expect(posts.every((c) => c.body?.import === IMPORT_ID && c.body?.profile === 'p2')).toBe(true)
    expect(readState(window.localStorage)).toMatchObject({ profile: 'p2', importTarget: 'p2' })
    // Subido todo, lo que se marque después ya no va en la importación.
    expect(readState(window.localStorage)).not.toHaveProperty('importId')
    expect(
      JSON.parse(window.localStorage.getItem('ta-web:character')!) as { active: string },
    ).toMatchObject({ active: 'p2' })
    expect(document.querySelector('dialog')!.textContent).toContain('Listo')
    synced[0]!.stop()
  })

  it('si el personaje elegido ya no guarda (sin Premium), vuelve a elegir sin él', async () => {
    handler = (url, init) =>
      url === IMPORTS && String(init?.body).includes('p2')
        ? new Response(JSON.stringify({ error: 'profile_read_only' }), { status: 403 })
        : answer(url, init)
    const synced = await open([character('perfil-1', 'Mariana'), character('p2', 'Ana')])
    await act(async () => radios()[1]!.click())
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    const text = document.querySelector('dialog')!.textContent!
    expect(text).toContain('«Ana» ya no guarda progreso sin Premium. Elige otro personaje.')
    expect(radios()).toEqual([])
    expect(text).toContain('Se guarda en tu personaje «Mariana».')
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()

    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(begun().map((call) => call.body)).toEqual([{ profile: 'p2' }, { profile: 'perfil-1' }])
    expect(document.querySelector('dialog')!.textContent).toContain('Listo')
    synced[0]?.stop()
  })

  it('si el único personaje que queda deja de guardar, lo dice y no ofrece reintentar', async () => {
    handler = (url, init) =>
      url === IMPORTS
        ? new Response(JSON.stringify({ error: 'profile_read_only' }), { status: 403 })
        : answer(url, init)
    const synced = await open([character('perfil-1', 'Mariana')])
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    const text = document.querySelector('dialog')!.textContent!
    expect(text).toContain('«Mariana» ya no guarda progreso sin Premium.')
    expect(text).toContain(
      'No hemos borrado nada de este navegador; te lo ofreceremos otra vez al entrar.',
    )
    expect([...document.querySelectorAll('dialog button')].map((b) => b.textContent)).toEqual([
      'Seguir',
    ])
    expect(offers()).toEqual([])
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    synced[0]?.stop()
  })

  it('dos clics seguidos en «Importar lo seleccionado» empiezan una sola importación', async () => {
    const synced = await open()
    const confirm = button('Importar lo seleccionado')
    await act(async () => {
      confirm.click()
      confirm.click()
    })
    await settle()
    expect(begun()).toHaveLength(1)
    synced[0]?.stop()
  })

  it('si no se puede empezar la importación, no sube ni apunta nada y deja reintentar', async () => {
    handler = (url, init) =>
      url === IMPORTS ? new Response(null, { status: 500 }) : answer(url, init)
    await open()
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(document.querySelector('dialog')!.textContent).toContain('No pudimos subir tu progreso')
    expect(uploads().filter((c) => c.url === '/api/progress')).toEqual([])
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    // El estado sigue como lo dejó start.ts (`pending`): nada atado todavía.
    expect(window.localStorage.getItem(STATE_KEY)).toBeNull()
    // Sin nada apuntado la oferta sigue en pie: si se cierra la pestaña, vuelve al entrar.
    expect(offers()).toEqual([])

    handler = answer
    await act(async () => button('Intentarlo otra vez').click())
    await settle()
    expect(begun()).toHaveLength(2)
    expect(document.querySelector('dialog')!.textContent).toContain('Listo')
    expect(offers()).toHaveLength(1)
  })

  it('con el navegador lleno, no dice que subió lo que no cupo en la cola y deja reintentar', async () => {
    let full = true
    await open(undefined, {
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => {
        if (full && key === QUEUE_KEY) throw new DOMException('lleno', 'QuotaExceededError')
        window.localStorage.setItem(key, value)
      },
      removeItem: (key) => window.localStorage.removeItem(key),
    })
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(document.querySelector('dialog')!.textContent).toContain(
      'No queda espacio en este navegador',
    )
    // No culpa a la conexión: dice cómo llevarlo a la cuenta.
    expect(document.querySelector('dialog')!.textContent).not.toContain('conexión')
    expect(document.querySelector('dialog')!.textContent).toContain('Copia de seguridad')
    expect(window.localStorage.getItem('nebuloso:done')).toBe('{"1":true}')
    expect(offers()).toEqual([])

    full = false
    await act(async () => button('Intentarlo otra vez').click())
    await settle()
    // La importación ya empezada sirve: no se deja otra vacía en la cuenta.
    expect(begun()).toHaveLength(1)
    expect(uploads().some((call) => call.url === '/api/progress')).toBe(true)
    expect(document.querySelector('dialog')!.textContent).toContain('Listo')
    expect(offers()).toHaveLength(1)
  })

  it('con la sesión caducada al empezar, lo dice', async () => {
    handler = (url, init) =>
      url === IMPORTS ? new Response(null, { status: 401 }) : answer(url, init)
    await open()
    await act(async () => button('Importar lo seleccionado').click())
    await settle()
    expect(document.querySelector('dialog')!.textContent).toContain('Tu sesión ya no vale')
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
  })
})
