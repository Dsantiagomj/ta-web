// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Adventures } from '@/components/members/resumen/Adventures'
import type { KnownAdventures } from '@/components/members/resumen/use-adventures'

// «Las aventuras de …», en el Resumen de /cuenta: las del principal vienen con la página; las de
// otro personaje se piden al empezar a jugar con él.
const { lastUsed } = vi.hoisted(() => ({ lastUsed: { activeId: null as string | null } }))
vi.mock('@/components/members/room/use-last-used', () => ({
  useLastUsed: () => ({ activeId: lastUsed.activeId, recent: [] }),
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const PEOPLE = [
  { id: 'lin', name: 'Lin' },
  { id: 'kiwi', name: 'Kiwi' },
]
const story = (slug: string, name: string) => ({ slug, name, href: `/${slug}` })
const STORIES = [
  story('progresion', 'Progresión'),
  story('silvestre', 'Dofus Silvestre'),
  story('rush', 'Rush de todos los Dofus'),
  story('hielos', 'Dofus de los Hielos'),
]
const LIN: KnownAdventures = { profile: 'lin', list: [{ slug: 'hielos', pct: 32.4, step: 9 }] }

let host: HTMLElement
let root: Root
const request = vi.fn<typeof fetch>()
const text = (element: Element | null) => element?.textContent?.replaceAll('\u00a0', ' ')
const title = () => text(host.querySelector('h2'))
const cards = () => [...host.querySelectorAll('li a')].map(text)
const links = () => [...host.querySelectorAll('li a')].map((a) => a.getAttribute('href'))
const show = (
  known: KnownAdventures | null,
  people: { id: string; name: string | null }[] = PEOPLE,
) => act(async () => root.render(<Adventures people={people} stories={STORIES} known={known} />))
const play = async (id: string) => {
  lastUsed.activeId = id
  await show(LIN)
}

beforeEach(() => {
  lastUsed.activeId = null
  request.mockReset()
  vi.stubGlobal('fetch', request)
  host = document.createElement('div')
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

describe('Adventures', () => {
  it('las del principal ya están en la página: no se pide nada', async () => {
    await show(LIN)
    expect(title()).toBe('Las aventuras de Lin')
    expect(cards()).toEqual(['Dofus de los Hielos32,4 % hechoSeguir en el paso 9'])
    expect(links()).toEqual(['/hielos#paso-9'])
    expect(request).not.toHaveBeenCalled()
  })

  it('sin el paso (cuenta gratis) solo invita a seguir', async () => {
    await show({ profile: 'lin', list: [{ slug: 'hielos', pct: 32.4 }] })
    expect(cards()).toEqual(['Dofus de los Hielos32,4 % hechoSeguir'])
    expect(links()).toEqual(['/hielos'])
  })

  it('una terminada lo dice con palabras', async () => {
    await show({ profile: 'lin', list: [{ slug: 'hielos', pct: 100 }] })
    expect(cards()).toEqual(['Dofus de los HielosLa terminaste.Abrir la checklist'])
  })

  it('sin empezar ninguna, propone tres; sin personaje, pregunta a secas', async () => {
    await show({ profile: 'lin', list: [] })
    expect(title()).toBe('¿Por dónde empieza Lin?')
    expect(cards()).toEqual([
      'ProgresiónEmpezar',
      'Dofus SilvestreEmpezar',
      'Rush de todos los DofusEmpezar',
    ])
    await show(null, [])
    expect(title()).toBe('¿Por dónde empiezas?')
    expect(request).not.toHaveBeenCalled()
  })

  it('al jugar con otro pide las suyas una sola vez', async () => {
    let answer: (response: Response) => void = () => {}
    request.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    await play('kiwi')
    expect(title()).toBe('Las aventuras de Kiwi')
    expect(cards()).toEqual([])
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Buscando sus aventuras…')
    await act(async () =>
      answer(Response.json({ adventures: [{ slug: 'rush', pct: 5, step: 2 }] })),
    )
    expect(cards()).toEqual(['Rush de todos los Dofus5 % hechoSeguir en el paso 2'])
    await play('lin')
    await play('kiwi')
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0]![0]).toBe('/api/cuenta/aventuras?profile=kiwi')
  })

  it('si no llegan, lo dice y se puede volver a intentar', async () => {
    request.mockResolvedValueOnce(new Response(null, { status: 500 }))
    await play('kiwi')
    expect(host.textContent).toContain('No pudimos leer sus aventuras.')
    request.mockResolvedValueOnce(Response.json({ adventures: [] }))
    await act(async () => host.querySelector('button')!.click())
    expect(title()).toBe('¿Por dónde empieza Kiwi?')
  })
})
