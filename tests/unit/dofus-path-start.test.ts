// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startDofusPath } from '@/components/dofus/path-start'

// La guía de un Dofus al cargar: apunta su camino, para seguirlo en las misiones, y el resto de la
// isla espera al primer gesto del lector.

const { recordWay, startPathIsland, stopIsland } = vi.hoisted(() => {
  const stopIsland = vi.fn()
  return { recordWay: vi.fn(), stopIsland, startPathIsland: vi.fn(() => stopIsland) }
})
vi.mock('@/components/dofus/way-record', () => ({ recordWay }))
vi.mock('@/components/dofus/path-island', () => ({ startPathIsland }))

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
let root: HTMLElement
let stop: () => void

beforeEach(() => {
  document.body.innerHTML =
    '<main class="dguide" data-scenes="[&quot;a&quot;]"><button class="dbar__needs"><b>Necesitarás</b></button></main>'
  root = document.querySelector<HTMLElement>('.dguide')!
})
afterEach(() => {
  stop()
  vi.clearAllMocks()
  Object.assign(window, { scrollY: 0 })
})

describe('el arranque de la guía de un Dofus', () => {
  it('al cargar solo apunta el camino, y también al volver a la página guardada', async () => {
    stop = startDofusPath(root)
    await settle()
    expect(recordWay).toHaveBeenCalledExactlyOnceWith(root, ['a'])
    expect(startPathIsland).not.toHaveBeenCalled()
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    expect(recordWay).toHaveBeenCalledTimes(2)
  })

  it.each(['pointerover', 'scroll', 'keydown', 'focusin'])(
    'el primer gesto (%s) arranca el resto, una sola vez, y al irse se para',
    async (gesture) => {
      stop = startDofusPath(root)
      window.dispatchEvent(new Event(gesture))
      window.dispatchEvent(new Event('scroll'))
      await vi.waitFor(() => expect(startPathIsland).toHaveBeenCalledWith(root, ['a']))
      expect(startPathIsland).toHaveBeenCalledOnce()
      stop()
      expect(stopIsland).toHaveBeenCalledOnce()
    },
  )

  it('si la página llega ya bajada, arranca sin esperar', async () => {
    Object.assign(window, { scrollY: 400 })
    stop = startDofusPath(root)
    await vi.waitFor(() => expect(startPathIsland).toHaveBeenCalledOnce())
  })

  it('un botón pulsado antes de que llegue la isla responde al llegar', async () => {
    const button = root.querySelector<HTMLElement>('.dbar__needs')!
    const answered = vi.fn()
    startPathIsland.mockImplementationOnce(() => {
      button.addEventListener('click', answered)
      return stopIsland
    })
    stop = startDofusPath(root)
    window.dispatchEvent(new Event('pointerover'))
    button.querySelector('b')!.click()
    await vi.waitFor(() => expect(answered).toHaveBeenCalledOnce())
    // Después responde la isla: nadie repite el clic.
    button.click()
    expect(answered).toHaveBeenCalledTimes(2)
  })
})
