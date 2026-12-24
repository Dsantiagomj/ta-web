// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BlockedCard } from '@/components/members/privacidad/BlockedCard'

// Privacidad > Personas bloqueadas: a quién se bloqueó en el tablero, y deshacerlo.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root
const fetched = vi.fn<typeof fetch>()

const people = [
  { id: 'kiwi', name: 'Kiwi', head: '/img/x.webp', since: '20 de diciembre de 2026' },
  { id: 'nara', name: 'Nara', head: null, since: '3 de diciembre de 2026' },
]
beforeEach(() => {
  vi.stubGlobal('fetch', fetched)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(<BlockedCard people={people} />))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  fetched.mockReset()
  vi.unstubAllGlobals()
})

const names = () => [...host.querySelectorAll('li strong')].map((one) => one.textContent)
const unblock = (name: string) =>
  act(async () =>
    host.querySelector<HTMLButtonElement>(`[aria-label="Desbloquear a ${name}"]`)!.click(),
  )

describe('BlockedCard', () => {
  it('con los intercambios encendidos, dice que el bloqueo vale también en ellos', () => {
    expect(host.textContent).not.toContain('almas')
    act(() => root.render(<BlockedCard people={people} trades />))
    expect(host.textContent).toContain('ni ofrecerte cambios')
  })

  it('desbloquea a una persona, lo dice y lleva el foco al título', async () => {
    expect(names()).toEqual(['Kiwi', 'Nara'])
    expect(host.textContent).toContain('Desde el 20 de diciembre de 2026')
    fetched.mockImplementation(async () => new Response(null, { status: 204 }))
    await unblock('Kiwi')
    expect(fetched).toHaveBeenCalledWith(
      '/api/tablero/bloqueos/kiwi',
      expect.objectContaining({ method: 'DELETE' }),
    )
    expect(names()).toEqual(['Nara'])
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Desbloqueaste a Kiwi.')
    expect(document.activeElement).toBe(host.querySelector('h2'))
    await unblock('Nara')
    expect(host.querySelector('ul')).toBeNull()
  })

  it('quien borró el personaje sale sin nombre, y también se desbloquea', async () => {
    act(() => root.unmount())
    root = createRoot(host)
    act(() => root.render(<BlockedCard people={[{ ...people[1]!, name: null }]} />))
    expect(names()).toEqual(['Un personaje borrado'])
    fetched.mockImplementation(async () => new Response(null, { status: 204 }))
    await unblock('un personaje borrado, desde el 3 de diciembre de 2026')
    expect(fetched.mock.calls[0]![0]).toBe('/api/tablero/bloqueos/nara')
    expect(host.querySelector('[role="status"]')?.textContent).toBe(
      'Desbloqueaste a un personaje borrado.',
    )
  })

  it('si falla, sigue bloqueada y lo dice', async () => {
    fetched.mockImplementation(async () => new Response('{}', { status: 500 }))
    await unblock('Kiwi')
    expect(names()).toEqual(['Kiwi', 'Nara'])
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('No hemos podido')
  })
})
