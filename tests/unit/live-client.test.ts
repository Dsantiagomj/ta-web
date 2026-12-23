// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  connectLive,
  FIRST_MS,
  HIDDEN_MS,
  MAX_FAILURES,
  SILENCE_MS,
  STEADY_MS,
  waitFor,
} from '@/lib/live/client'
import { BEAT_MS } from '@/lib/live/hub'

import { FakeEventSource, look, open, stubEventSource } from './fake-event-source'

// El lado del navegador del canal en vivo: cuándo entra, cuándo vuelve y cuándo lo deja.

const HOUR = 60 * 60_000
let stop: () => void
const onReady = vi.fn()
const onChange = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  // La espera al azar, siempre la misma: 5,5 s la primera vez.
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  stubEventSource()
  look('visible')
  onReady.mockReset()
  onChange.mockReset()
  stop = connectLive({ onReady, onChange })
})
afterEach(() => {
  stop()
  look('visible')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Pasa el tiempo; con `true`, además entra. */
const after = (ms: number) => vi.advanceTimersByTime(ms)
function entered() {
  open()[0]!.says('listo')
}

describe('entrar', () => {
  it('abre una sola conexión', () => {
    expect(open().map(({ url }) => url)).toEqual(['/api/en-vivo'])
    open()[0]!.says('listo')
    expect(onReady).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('pasa cada cambio tal cual', () => {
    entered()
    open()[0]!.says('cambio', { topic: 'tablero', id: 'a1' })
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ topic: 'tablero', id: 'a1' })
  })

  it('en una pestaña tapada no entra hasta que se mira', () => {
    stop()
    FakeEventSource.all = []
    look('hidden')
    stop = connectLive({ onReady, onChange })
    after(HOUR)
    expect(FakeEventSource.all).toHaveLength(0)
    look('visible')
    expect(open()).toHaveLength(1)
  })
})

describe('volver', () => {
  it('si se corta, vuelve tras una espera al azar y dice que pudo perderse algo', () => {
    entered()
    open()[0]!.fails()
    expect(open()).toHaveLength(0)
    after(5499)
    expect(open()).toHaveLength(0)
    after(1)
    expect(open()).toHaveLength(1)
    open()[0]!.says('listo')
    expect(onReady).toHaveBeenLastCalledWith(true)
  })

  it('la espera crece con cada fallo seguido, y nunca pasa de cinco minutos', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    expect([1, 2, 3].map(waitFor)).toEqual([1000, 2000, 4000])
    vi.spyOn(Math, 'random').mockReturnValue(1)
    expect(waitFor(1)).toBe(10_000)
    expect(waitFor(30)).toBe(5 * 60_000)
  })

  it('con el servidor callado más de dos latidos, la conexión está muerta y abre otra', () => {
    expect(SILENCE_MS).toBeGreaterThan(BEAT_MS * 2)
    entered()
    for (let i = 0; i < 10; i++) {
      after(BEAT_MS)
      open()[0]!.says('latido')
    }
    expect(FakeEventSource.all).toHaveLength(1)
    after(SILENCE_MS)
    expect(open()).toHaveLength(0)
    after(5500)
    expect(open()).toHaveLength(1)
  })

  it('al volver la red entra ya, sin esperar', () => {
    entered()
    window.dispatchEvent(new Event('online'))
    expect(FakeEventSource.all).toHaveLength(2)
    expect(open()).toHaveLength(1)
  })
})

describe('dejarlo', () => {
  it('si el primer envío no llega, cierra, y tras unos intentos no insiste más', () => {
    after(FIRST_MS)
    expect(open()).toHaveLength(0)
    after(HOUR)
    expect(FakeEventSource.all).toHaveLength(MAX_FAILURES)
    expect(open()).toHaveLength(0)
    expect(console.warn).toHaveBeenCalledOnce()
    after(HOUR)
    expect(FakeEventSource.all).toHaveLength(MAX_FAILURES)
  })

  it('si llega el primer envío y nada más, tampoco insiste para siempre', () => {
    for (let i = 0; i < MAX_FAILURES * 2 && open().length > 0; i++) {
      entered()
      // Los temporizadores del navegador nunca llegan en punto.
      vi.setSystemTime(Date.now() + 5)
      after(SILENCE_MS)
      for (let wait = 0; wait < HOUR && open().length === 0; wait += 1000) after(1000)
    }
    expect(FakeEventSource.all).toHaveLength(MAX_FAILURES)
  })

  it('con el canal apagado (204) o sin sesión, igual', () => {
    while (open().length > 0) {
      open()[0]!.fails()
      // La siguiente, si la hay, falla antes de que se agote su primer envío.
      for (let ms = 0; ms < HOUR && open().length === 0; ms += 1000) after(1000)
    }
    expect(FakeEventSource.all).toHaveLength(MAX_FAILURES)
  })

  it('una que se corta siempre al poco de entrar cuenta como fallo; una que duró, no', () => {
    const cutAfter = (ms: number) => {
      open()[0]!.says('listo')
      for (let left = ms; left > 0; left -= BEAT_MS) {
        after(Math.min(left, BEAT_MS))
        open()[0]!.says('latido')
      }
      open()[0]!.fails()
      for (let wait = 0; wait < HOUR && open().length === 0; wait += 1000) after(1000)
    }
    for (let i = 0; i < MAX_FAILURES * 2; i++) cutAfter(STEADY_MS + BEAT_MS)
    expect(open()).toHaveLength(1)
    // El último de los que duraron ya cuenta como el primer fallo.
    for (let i = 1; i < MAX_FAILURES; i++) cutAfter(1000)
    expect(open()).toHaveLength(0)
  })

  it('dejado por imposible, al volver a mirar la página hace un intento y no cinco', () => {
    after(HOUR)
    look('hidden')
    after(HOUR)
    look('visible')
    after(HOUR)
    expect(FakeEventSource.all).toHaveLength(MAX_FAILURES + 1)
    expect(console.warn).toHaveBeenCalledOnce()
  })

  it('con demasiadas pestañas, no vuelve hasta que se mira otra vez la página', () => {
    entered()
    open()[0]!.says('fin', 'pestanas')
    expect(open()).toHaveLength(0)
    after(HOUR)
    expect(FakeEventSource.all).toHaveLength(1)
    look('hidden')
    look('visible')
    expect(open()).toHaveLength(1)
  })

  it('si la sesión acabó, prueba una vez: quien cambió su contraseña ya tiene otra', () => {
    entered()
    open()[0]!.says('fin', 'sesion')
    expect(open()).toHaveLength(0)
    after(5500)
    expect(open()).toHaveLength(1)
    entered()
    expect(onReady).toHaveBeenLastCalledWith(true)
  })

  it('si salió, ese intento es el último, y no es un fallo que contar', () => {
    entered()
    open()[0]!.says('fin', 'sesion')
    after(5500)
    open()[0]!.fails()
    after(HOUR)
    expect(FakeEventSource.all).toHaveLength(2)
    expect(console.warn).not.toHaveBeenCalled()
  })

  it('al desmontarse cierra y no deja nada pendiente', () => {
    entered()
    stop()
    expect(open()).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
    look('hidden')
    look('visible')
    window.dispatchEvent(new Event('online'))
    expect(FakeEventSource.all).toHaveLength(1)
  })
})

describe('la pestaña tapada', () => {
  it('un momento no corta nada', () => {
    entered()
    look('hidden')
    after(HIDDEN_MS - 1)
    look('visible')
    after(HIDDEN_MS)
    expect(FakeEventSource.all).toHaveLength(1)
    expect(open()).toHaveLength(1)
  })

  it('un rato, cierra; al mirarla vuelve y dice que pudo perderse algo', () => {
    entered()
    look('hidden')
    after(HIDDEN_MS)
    expect(open()).toHaveLength(0)
    after(HOUR)
    expect(FakeEventSource.all).toHaveLength(1)
    look('visible')
    open()[0]!.says('listo')
    expect(onReady).toHaveBeenLastCalledWith(true)
  })

  it('si el equipo se durmió con los relojes parados, no se fía de la conexión de antes', () => {
    entered()
    look('hidden')
    vi.setSystemTime(Date.now() + HOUR)
    look('visible')
    expect(FakeEventSource.all).toHaveLength(2)
    expect(open()).toHaveLength(1)
  })

  it('al dejar la página cierra, para que «atrás» la encuentre entera; al volver, entra', () => {
    entered()
    window.dispatchEvent(new Event('pagehide'))
    expect(open()).toHaveLength(0)
    const shown = new Event('pageshow')
    Object.defineProperty(shown, 'persisted', { value: true })
    window.dispatchEvent(shown)
    expect(open()).toHaveLength(1)
  })
})
