// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MapRound } from '@/components/games/MapRound'
import { MonsterRound } from '@/components/games/MonsterRound'
import type { Mode } from '@/lib/games/rules'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// El mapamundi se pinta en un canvas, que aquí no hay.
vi.mock('@/components/games/world-map', () => ({
  WorldMap: class {
    show() {}
    destroy() {}
  },
}))

let root: Root
let host: HTMLElement
let answers: Record<string, number | unknown[]>
/** Las tiras de píxeles pedidas: la prueba decide cuándo llegan. */
let strips: { onload: (() => void) | null }[]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'clearInterval'] })
  vi.stubGlobal(
    'Image',
    class {
      onload = null
      constructor() {
        strips.push(this)
      }
    },
  )
  vi.stubGlobal('fetch', async (url: string) => {
    const answer = answers[url]
    return typeof answer === 'number'
      ? new Response(null, { status: answer })
      : Response.json(answer)
  })
  answers = { '/api/juegos/nombres': [] }
  strips = []
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function show(Round: typeof MapRound, mode: Mode) {
  const onMoved = vi.fn()
  const round = { image: 'juegos/x' }
  const play = { token: 't', day: '2026-12-24', at: 0, total: 0, elapsed: 0, last: false, round }
  await act(async () =>
    root.render(
      <Round
        {...play}
        mode={mode}
        media="/m"
        onScored={() => {}}
        onNext={() => {}}
        onMoved={onMoved}
      />,
    ),
  )
  return onMoved
}
const wait = (seconds: number) => act(async () => vi.advanceTimersByTime(seconds * 1000))

/** Contesta un nombre: sin lista de nombres vale lo que se escriba. */
async function sayName(name: string) {
  const input = host.querySelector('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, name)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  await act(async () => {})
}

describe('una ronda del reto que ya va por otra, o sin sesión', () => {
  it.each([409, 401])('un %i la retoma donde esté', async (status) => {
    answers['/api/juegos/reto/respuesta'] = status
    const onMoved = await show(MonsterRound, 'reto')
    await sayName('Tofu')
    expect(onMoved).toHaveBeenCalledOnce()
  })

  it('en el mapa, también', async () => {
    answers['/api/juegos/reto/respuesta'] = 409
    const onMoved = await show(MapRound, 'reto')
    await act(async () => host.querySelector('img')!.dispatchEvent(new Event('load')))
    await wait(91)
    expect(onMoved).toHaveBeenCalledOnce()
  })

  it('otro error no la retoma', async () => {
    answers['/api/juegos/reto/respuesta'] = 500
    const onMoved = await show(MonsterRound, 'reto')
    await sayName('Tofu')
    expect(onMoved).not.toHaveBeenCalled()
  })
})

describe('el reloj de una ronda y una imagen que tarda', () => {
  /** Los segundos que lleva la ronda a los `after` de llegar una imagen que tardó `late`. */
  async function clockAfter(mode: Mode, late: number, after: number) {
    await show(MonsterRound, mode)
    await wait(late)
    await act(async () => strips.at(-1)!.onload!())
    await wait(after)
    const left = host.querySelector<HTMLElement>('.jg-time')!.style.getPropertyValue('--left')
    return Math.round((1 - Number(left)) * 30)
  }

  it('en el reto perdona 5 segundos y cuenta los demás, como el servidor', async () => {
    expect(await clockAfter('reto', 8, 2)).toBe(5)
  })

  it('en el reto, si llega antes, empieza de cero', async () => {
    expect(await clockAfter('reto', 4, 2)).toBe(2)
  })

  it('en la partida libre la espera entera', async () => {
    expect(await clockAfter('libre', 20, 2)).toBe(2)
  })
})
