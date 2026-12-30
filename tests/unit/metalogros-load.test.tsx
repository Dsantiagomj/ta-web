// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MetalogrosIsland } from '@/components/achievement/MetalogrosIsland'

import { achievement, indexMarkup, zone } from './metalogros-fixture'

// Cuándo se baja el código de /metalogros: no va con la página (el presupuesto de JavaScript de
// DESIGN.md), sino con el primer gesto o cuando ya hay algo que enseñar.

const stop = vi.fn()
const startMetalogros = vi.fn((_root: HTMLElement) => stop)
vi.mock('@/components/achievement/metalogros-live', () => ({
  startMetalogros: (root: HTMLElement) => startMetalogros(root),
}))

let react: Root
const row = () => document.querySelector<HTMLElement>('.wm-row[data-zone="astrub"]')!

async function mount(hash = '', prepare = () => {}) {
  history.replaceState(null, '', `/metalogros${hash}`)
  document.body.innerHTML = indexMarkup([zone('Astrub', [achievement('Un ciudadano modelo')])])
  prepare()
  const host = document.createElement('div')
  document.body.append(host)
  react = createRoot(host)
  await act(async () => react.render(<MetalogrosIsland />))
}
const click = (init: MouseEventInit = {}) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
  row().dispatchEvent(event)
  return event
}

beforeEach(() => vi.clearAllMocks())
afterEach(() => act(() => react.unmount()))

describe('el código de /metalogros', () => {
  it('no se pide con la página, sino con el primer gesto y una sola vez', async () => {
    await mount()
    expect(startMetalogros).not.toHaveBeenCalled()
    dispatchEvent(new Event('pointermove'))
    dispatchEvent(new Event('scroll'))
    await vi.waitFor(() => expect(startMetalogros).toHaveBeenCalledTimes(1))
    dispatchEvent(new Event('pointermove'))
    await act(async () => {})
    expect(startMetalogros).toHaveBeenCalledTimes(1)
    expect(startMetalogros).toHaveBeenCalledWith(document.querySelector('.wm'))
  })

  it('se pide ya con una zona en la URL, un nivel elegido o algo escrito', async () => {
    await mount('#astrub')
    await vi.waitFor(() => expect(startMetalogros).toHaveBeenCalledTimes(1))
    act(() => react.unmount())

    await mount('', () => {
      document.querySelector<HTMLInputElement>('input[value="51-100"]')!.checked = true
    })
    await vi.waitFor(() => expect(startMetalogros).toHaveBeenCalledTimes(2))
  })

  it('la zona tocada antes de que llegue se abre al llegar', async () => {
    await mount()
    const opened = vi.fn()
    startMetalogros.mockImplementationOnce((root) => {
      root.addEventListener('click', (event) => {
        event.preventDefault()
        opened((event.target as HTMLElement).closest<HTMLElement>('a')?.dataset.zone)
      })
      return stop
    })
    expect(click().defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(opened).toHaveBeenCalledWith('astrub'))
    expect(opened).toHaveBeenCalledTimes(1)
  })

  it('con Ctrl o Cmd el enlace es del navegador', async () => {
    await mount()
    expect(click({ metaKey: true }).defaultPrevented).toBe(false)
  })

  it('al irse de la página lo para', async () => {
    await mount('#astrub')
    await vi.waitFor(() => expect(startMetalogros).toHaveBeenCalled())
    act(() => react.unmount())
    expect(stop).toHaveBeenCalledTimes(1)
    react = createRoot(document.createElement('div'))
  })
})
