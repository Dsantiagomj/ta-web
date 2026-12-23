import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  anyoneConnected,
  BEAT_MS,
  connectionCount,
  endMember,
  endSession,
  MAX_LIFE_MS,
  MAX_PER_MEMBER,
  MAX_TOTAL,
  MIN_LIFE_MS,
  openStream,
  reopen,
  shutDown,
  STUCK_CHUNKS,
  tell,
} from '@/lib/live/hub'

// El emisor de los avisos en vivo (src/lib/live/hub.ts), sin red: lo que sale por cada conexión.

const decoder = new TextDecoder()

/** Una conexión abierta, con lo que va saliendo por ella. */
function connect(memberId: string, sessionId = `s-${memberId}`, admitted = true) {
  const opened = openStream({ memberId, sessionId })
  if (!opened) return null
  if (admitted) opened.admit()
  const reader = opened.stream.getReader()
  const seen = { text: '', ended: false as boolean | 'error' }
  void (async () => {
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        seen.text += decoder.decode(value)
      }
      seen.ended = true
    } catch {
      seen.ended = 'error'
    }
  })()
  return { seen, reader, close: opened.close }
}
const settle = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  shutDown()
  reopen()
  vi.useRealTimers()
})

describe('avisos', () => {
  it('al conectar sale ya un primer envío, y después solo lo de cada uno', async () => {
    const kiwi = connect('kiwi')!
    const lin = connect('lin')!
    await settle()
    expect(kiwi.seen.text).toBe('event: listo\ndata: 1\n\n')
    tell(['kiwi', 'nadie'], { topic: 'tablero', id: 'a1' })
    await settle()
    expect(kiwi.seen.text).toContain('event: cambio\ndata: {"topic":"tablero","id":"a1"}\n\n')
    expect(lin.seen.text).toBe('event: listo\ndata: 1\n\n')
  })

  it('llega a todas las pestañas de la misma cuenta', async () => {
    const tabs = [connect('kiwi')!, connect('kiwi')!]
    tell(['kiwi'], { topic: 'tablero', id: 'a1' })
    await settle()
    for (const { seen } of tabs) expect(seen.text).toContain('"id":"a1"')
  })

  it('sin nadie conectado lo dice, y no deja ningún temporizador', () => {
    expect(anyoneConnected()).toBe(false)
    const { close } = connect('kiwi')!
    expect(anyoneConnected()).toBe(true)
    expect(vi.getTimerCount()).toBe(1)
    close()
    expect(anyoneConnected()).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('latido y duración', () => {
  it('late cada poco para que nadie corte la conexión por quieta', async () => {
    const { seen } = connect('kiwi')!
    await vi.advanceTimersByTimeAsync(BEAT_MS * 2)
    expect(seen.text.match(/^event: latido$/gm)).toHaveLength(2)
    // Cloudflare corta a los 100 s sin nada.
    expect(BEAT_MS).toBeLessThan(60_000)
  })

  it('cada conexión se renueva sola, no todas a la vez', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.99)
    const [first, second] = [connect('kiwi')!, connect('lin')!]
    random.mockRestore()
    await vi.advanceTimersByTimeAsync(MIN_LIFE_MS + BEAT_MS)
    expect([first.seen.ended, second.seen.ended]).toEqual([true, false])
    // Sin despedida: el navegador vuelve a entrar, y ahí se mira otra vez su sesión.
    expect(first.seen.text).not.toContain('event: fin')
    await vi.advanceTimersByTimeAsync(MAX_LIFE_MS - MIN_LIFE_MS)
    expect(second.seen.ended).toBe(true)
    expect(connectionCount()).toBe(0)
  })

  it('a quien no lee se le corta en vez de acumular avisos en memoria', () => {
    const opened = openStream({ memberId: 'kiwi', sessionId: 's' })!
    expect(opened).not.toBeNull()
    for (let n = 0; n < STUCK_CHUNKS + 1; n += 1) tell(['kiwi'], { topic: 'tablero', id: `${n}` })
    expect(connectionCount()).toBe(0)
  })
})

describe('cierres', () => {
  it('al terminar una sesión se despide de ella y de ninguna otra', async () => {
    const out = connect('kiwi', 'una')!
    const stays = connect('kiwi', 'otra')!
    endSession('una')
    await settle()
    expect(out.seen).toMatchObject({ ended: true })
    expect(out.seen.text).toContain('event: fin\ndata: "sesion"\n\n')
    expect(stays.seen.ended).toBe(false)
    tell(['kiwi'], { topic: 'tablero', id: 'a1' })
    await settle()
    expect(out.seen.text).not.toContain('a1')
  })

  it('al irse una cuenta se cierran todas las suyas', async () => {
    const tabs = [connect('kiwi', 'una')!, connect('kiwi', 'otra')!]
    const lin = connect('lin')!
    endMember('kiwi')
    await settle()
    expect(tabs.map(({ seen }) => seen.ended)).toEqual([true, true])
    expect(lin.seen.ended).toBe(false)
  })

  it('si el navegador se va, no queda nada suyo', async () => {
    const { reader } = connect('kiwi')!
    await reader.cancel()
    expect(connectionCount()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('al apagarse el servidor cierra todas y no admite más', async () => {
    const kiwi = connect('kiwi')!
    shutDown()
    await settle()
    expect(kiwi.seen).toMatchObject({ ended: true })
    // Se vuelve a entrar en el servidor nuevo.
    expect(kiwi.seen.text).not.toContain('event: fin')
    expect(connect('kiwi')).toBeNull()
  })
})

describe('límites', () => {
  it('una cuenta con demasiadas pierde la más vieja, no la que acaba de abrir', async () => {
    const tabs = Array.from({ length: MAX_PER_MEMBER + 1 }, () => connect('kiwi')!)
    await settle()
    expect(connectionCount()).toBe(MAX_PER_MEMBER)
    expect(tabs[0]!.seen.text).toContain('event: fin\ndata: "pestanas"\n\n')
    expect(tabs.slice(1).every(({ seen }) => !seen.ended)).toBe(true)
  })

  it('hasta que se comprueba su sesión, la nueva no le quita el sitio a ninguna', async () => {
    const tabs = Array.from({ length: MAX_PER_MEMBER }, () => connect('kiwi')!)
    const unknown = connect('kiwi', 'cerrada', false)!
    await settle()
    unknown.close()
    await settle()
    expect(connectionCount()).toBe(MAX_PER_MEMBER)
    expect(tabs.every(({ seen }) => !seen.ended)).toBe(true)
  })

  it('hay un tope para todo el servidor', () => {
    for (let n = 0; n < MAX_TOTAL; n += 1) openStream({ memberId: `m${n}`, sessionId: `s${n}` })
    expect(connect('una-mas')).toBeNull()
    expect(connectionCount()).toBe(MAX_TOTAL)
  })
})
