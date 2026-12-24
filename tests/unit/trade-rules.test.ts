import { describe, expect, it } from 'vitest'

import { SOUL_COUNT_MAX } from '@/lib/checklists/progress/store'
import {
  CLOSED_TRADE_MS,
  CONFIRM_TTL_MS,
  LIST_HIDDEN_AFTER_MS,
  MAX_OPEN_TRADES,
  MAX_SOULS_PER_SIDE,
  OFFER_NOTE_MAX_CHARS,
  TRADE_LIMITS,
  TURN_TTL_MS,
  confirmChanges,
  offeredCount,
  parseHold,
  parseNote,
  parseSide,
  sameSouls,
  seenBucket,
  tradePhase,
  tradeRateKeys,
  tradeState,
  undoChanges,
} from '@/lib/trades/rules'

const HOUR = 60 * 60_000
const DAY = 24 * HOUR

// Las reglas del dueño (2026-12-23): 3 días por turno, 7 para confirmar, 7 más para leer lo cerrado,
// 10 intercambios abiertos por cuenta y 12 almas distintas por lado.
describe('las cifras de los intercambios', () => {
  it('son las que aprobó el dueño', () => {
    expect(TURN_TTL_MS).toBe(3 * DAY)
    expect(CONFIRM_TTL_MS).toBe(7 * DAY)
    expect(CLOSED_TRADE_MS).toBe(7 * DAY)
    expect(LIST_HIDDEN_AFTER_MS).toBe(14 * DAY)
    expect(MAX_OPEN_TRADES).toBe(10)
    expect(MAX_SOULS_PER_SIDE).toBe(12)
  })

  it('limita ofertas por día, cambios por minuto, y mensajes y reportes por hora', () => {
    expect(TRADE_LIMITS.offer).toEqual({ max: 20, windowMs: DAY })
    expect(TRADE_LIMITS.edit).toEqual({ max: 60, windowMs: 60_000 })
    expect(TRADE_LIMITS.read).toEqual({ max: 240, windowMs: 60_000 })
    expect(TRADE_LIMITS.message).toEqual({ max: 30, windowMs: HOUR })
    expect(TRADE_LIMITS.report).toEqual({ max: 20, windowMs: HOUR })
  })

  it('cada límite tiene su clave, para borrarla con la cuenta', () => {
    const keys = tradeRateKeys('lin')
    expect(new Set(keys).size).toBe(Object.keys(TRADE_LIMITS).length)
    expect(keys.every((key) => key.startsWith('trade-') && key.endsWith(':lin'))).toBe(true)
  })
})

describe('offeredCount', () => {
  it('ofrece las que sobran: siempre se queda con una', () => {
    expect(offeredCount({ count: 3, held: 0, promised: 0 })).toBe(2)
    expect(offeredCount({ count: 1, held: 0, promised: 0 })).toBe(0)
    expect(offeredCount({ count: 0, held: 0, promised: 0 })).toBe(0)
  })

  it('quita las que se guarda y las prometidas, y nunca baja de cero', () => {
    expect(offeredCount({ count: 5, held: 1, promised: 2 })).toBe(1)
    expect(offeredCount({ count: 3, held: 9, promised: 0 })).toBe(0)
    expect(offeredCount({ count: 2, held: 0, promised: 3 })).toBe(0)
  })
})

describe('parseSide', () => {
  const souls = new Set([2354, 2355, 100])

  it('lee las almas de un lado, ordenadas', () => {
    expect(
      parseSide(
        [
          { monsterId: 2355, quantity: 2 },
          { monsterId: 100, quantity: 1 },
        ],
        souls,
      ),
    ).toEqual([
      { monsterId: 100, quantity: 1 },
      { monsterId: 2355, quantity: 2 },
    ])
  })

  it.each([
    ['sin ninguna', []],
    ['algo que no es una lista', { monsterId: 100, quantity: 1 }],
    ['un alma que no es de la lista', [{ monsterId: 999, quantity: 1 }]],
    ['el alma como texto', [{ monsterId: '100', quantity: 1 }]],
    ['cantidad cero', [{ monsterId: 100, quantity: 0 }]],
    ['cantidad con decimales', [{ monsterId: 100, quantity: 1.5 }]],
    ['más de las que se pueden tener', [{ monsterId: 100, quantity: 999 }]],
    [
      'la misma alma dos veces',
      [
        { monsterId: 100, quantity: 1 },
        { monsterId: 100, quantity: 1 },
      ],
    ],
    ['un campo nulo', [null]],
  ])('rechaza %s', (_, value) => {
    expect(parseSide(value, souls)).toBeNull()
  })

  it('como mucho 12 almas distintas', () => {
    const many = new Set(Array.from({ length: 20 }, (_, i) => i + 1))
    const side = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ monsterId: i + 1, quantity: 1 }))
    expect(parseSide(side(12), many)).toHaveLength(12)
    expect(parseSide(side(13), many)).toBeNull()
  })
})

describe('parseHold', () => {
  it('de ninguna a todas menos una', () => {
    expect(parseHold({ monsterId: 100, quantity: 0 })).toEqual({ monsterId: 100, quantity: 0 })
    expect(parseHold({ monsterId: 100, quantity: 998 })).toEqual({ monsterId: 100, quantity: 998 })
  })

  it.each([
    null,
    100,
    [],
    {},
    { monsterId: 100 },
    { monsterId: 1.5, quantity: 1 },
    { monsterId: 100, quantity: -1 },
    { monsterId: 100, quantity: 999 },
    { monsterId: 100, quantity: '1' },
  ])('rechaza %j', (value) => {
    expect(parseHold(value)).toBeNull()
  })
})

describe('parseNote', () => {
  it('es opcional: sin nada visible es no decir nada', () => {
    for (const nothing of [undefined, null, '', ' \n ', '\u200b']) {
      expect(parseNote(nothing)).toBeNull()
    }
    expect(parseNote('  Hoy a las 9 ')).toBe('Hoy a las 9')
  })

  it('no vale algo que no es texto, ni uno demasiado largo', () => {
    expect(parseNote(7)).toBeUndefined()
    expect(parseNote('a'.repeat(OFFER_NOTE_MAX_CHARS))).toHaveLength(OFFER_NOTE_MAX_CHARS)
    expect(parseNote('a'.repeat(OFFER_NOTE_MAX_CHARS + 1))).toBeUndefined()
  })
})

describe('sameSouls', () => {
  const one = [{ monsterId: 1, quantity: 2 }]
  it('compara almas y cantidades', () => {
    expect(sameSouls(one, [{ monsterId: 1, quantity: 2 }])).toBe(true)
    expect(sameSouls(one, [{ monsterId: 1, quantity: 1 }])).toBe(false)
    expect(sameSouls(one, [{ monsterId: 2, quantity: 2 }])).toBe(false)
    expect(sameSouls(one, [...one, { monsterId: 2, quantity: 1 }])).toBe(false)
  })
})

describe('lo que cambia una confirmación', () => {
  const souls = (...ids: number[]) => ids.map((monsterId) => ({ monsterId, quantity: 2 }))
  const counts = new Map([
    [1, 5],
    [2, 1],
    [3, SOUL_COUNT_MAX - 1],
  ])

  it('con Premium suma y resta, sin bajar de cero ni pasar del tope', () => {
    expect(confirmChanges({ gives: souls(1, 2), gets: souls(3, 4) }, counts, true)).toEqual([
      { monsterId: 1, before: 5, after: 3 },
      { monsterId: 2, before: 1, after: 0 },
      { monsterId: 3, before: SOUL_COUNT_MAX - 1, after: SOUL_COUNT_MAX },
      { monsterId: 4, before: 0, after: 2 },
    ])
  })

  it('sin Premium solo marca lo que faltaba', () => {
    expect(confirmChanges({ gives: souls(1, 2), gets: souls(3, 4) }, counts, false)).toEqual([
      { monsterId: 4, before: 0, after: 1 },
    ])
  })

  it('no dice nada de lo que no cambia', () => {
    expect(confirmChanges({ gives: souls(9), gets: [] }, counts, true)).toEqual([])
    expect(confirmChanges({ gives: souls(1), gets: souls(1) }, counts, true)).toEqual([])
  })

  it('deshacer devuelve la diferencia sobre lo que hay ahora', () => {
    const done = [
      { monsterId: 1, before: 3, after: 1 },
      { monsterId: 2, before: 0, after: 2 },
    ]
    expect(undoChanges(done, counts)).toEqual([
      { monsterId: 1, before: 5, after: 7 },
      { monsterId: 2, before: 1, after: 0 },
    ])
  })
})

describe('el estado de un intercambio', () => {
  const expiresAt = new Date('2027-01-10T12:00:00.000Z')
  const at = (offset: number) => expiresAt.getTime() + offset

  it('una oferta caduca y un cambio aceptado queda sin confirmar, sin que nadie lo escriba', () => {
    expect(tradeState({ status: 'open', expiresAt }, at(-1))).toBe('open')
    expect(tradeState({ status: 'open', expiresAt }, at(0))).toBe('expired')
    expect(tradeState({ status: 'accepted', expiresAt }, at(-1))).toBe('accepted')
    expect(tradeState({ status: 'accepted', expiresAt }, at(0))).toBe('unconfirmed')
  })

  it('lo cerrado no cambia al pasar su fecha', () => {
    for (const status of ['done', 'rejected', 'withdrawn', 'cancelled', 'disputed'] as const) {
      expect(tradeState({ status, expiresAt }, at(DAY))).toBe(status)
    }
  })

  it('cerrado se lee 7 días desde que se cerró, y después no', () => {
    const closedAt = new Date(at(-2 * DAY))
    const done = { status: 'done', expiresAt, closedAt } as const
    expect(tradePhase(done, at(-2 * DAY))).toBe('closed')
    expect(tradePhase(done, at(5 * DAY - 1))).toBe('closed')
    expect(tradePhase(done, at(5 * DAY))).toBe('gone')
  })

  it('lo que caduca solo cuenta los 7 días desde que caducó', () => {
    const open = { status: 'open', expiresAt, closedAt: null } as const
    expect(tradePhase(open, at(-1))).toBe('live')
    expect(tradePhase(open, at(0))).toBe('closed')
    expect(tradePhase(open, at(7 * DAY))).toBe('gone')
  })
})

describe('seenBucket', () => {
  const now = Date.parse('2027-01-15T12:00:00.000Z')
  it('solo dice «hoy», «esta semana» o nada: nunca la hora', () => {
    expect(seenBucket(new Date(now - HOUR), now)).toBe('today')
    expect(seenBucket(new Date(now - DAY), now)).toBe('week')
    expect(seenBucket(new Date(now - 7 * DAY + 1), now)).toBe('week')
    expect(seenBucket(new Date(now - 7 * DAY), now)).toBeNull()
  })
})
