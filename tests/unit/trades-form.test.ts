// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FREE_MAX, loadOffer, optionsOf, rareFirst } from '@/components/trades/offer-options'
import { LIST } from '@/components/trades/trades-url'
import type { PersonDetail } from '@/components/trades/types'

import { answers, asked, json } from './board-harness'
import { KIWI, owned, SOULS, tradeDetail, tradeEnv, tradePerson } from './trades-fixtures'
import { serveTrades, LIST as OWN } from './trades-harness'

// De qué se elige en cada lado de una oferta (C2; DESIGN.md, Soul trades).

const detail: PersonDetail = {
  ...tradePerson(),
  offers: [
    { monsterId: 1, quantity: 2 },
    { monsterId: 2, quantity: 1 },
  ],
}
const soul = (monsterId: number, offered: number) => ({
  monsterId,
  count: offered + 1,
  held: 0,
  promised: 0,
  offered,
})

describe('lo que se puede elegir', () => {
  it('con Premium: todo lo que ofrece, y de lo propio solo lo que sobra', () => {
    const own = { ...OWN, souls: [soul(3, 2), soul(4, 0)] }
    const { gets, gives } = optionsOf({ env: tradeEnv(), detail, own, trade: null })
    expect(gets).toEqual({ max: { 1: 2, 2: 1 }, good: new Set([1]) })
    expect(gives).toEqual({ max: { 3: 2 }, good: new Set([3]) })
  })

  it('sin Premium: de las marcadas se dice cuántas, y también las que ya pedía la otra persona', () => {
    const env = tradeEnv({ premium: false, progress: owned({ 4: 1 }) })
    const trade = tradeDetail({ gives: [{ monsterId: 3, quantity: 12 }] })
    const { gives } = optionsOf({ env, detail, own: null, trade })
    expect(gives.max).toEqual({ 4: FREE_MAX, 3: 12 })
    expect([...gives.good]).toEqual([4])
  })

  it('a quien no publica su lista solo se le puede pedir lo que ofreció', () => {
    const trade = tradeDetail({
      gets: [
        { monsterId: 1, quantity: 2 },
        { monsterId: 4, quantity: 1 },
      ],
    })
    const env = tradeEnv({ progress: owned({ 4: 1 }) })
    const { gets } = optionsOf({ env, detail: null, own: OWN, trade })
    expect(gets).toEqual({ max: { 1: 2, 4: 1 }, good: new Set([1]) })
  })

  it('se propone primero lo más raro', () => {
    expect(rareFirst([4, 2, 3, 1], SOULS)).toEqual([1, 2, 3, 4])
  })
})

describe('lo que se pide para armarla', () => {
  beforeEach(serveTrades)
  afterEach(() => void vi.unstubAllGlobals())
  const ask = { ...LIST, person: 'kiwi' }
  const counter = { ...LIST, trade: 't1', counter: true }

  it('una nueva: la persona y la lista propia, del personaje activo', async () => {
    const offer = await loadOffer(tradeEnv({ view: ask }))
    expect(offer).toMatchObject({ person: KIWI, seen: 'today', trade: null, me: 'lin' })
    expect(asked).toEqual([
      '/api/intercambios/gente/kiwi?profile=lin',
      '/api/intercambios/lista?profile=lin',
    ])
  })

  it('una contraoferta es del personaje del cambio, no del activo', async () => {
    const me = { ...tradeDetail().me, id: 'nuca' }
    answers.set('GET /api/intercambios/t1', json({ trade: tradeDetail({ me }) }))
    expect(await loadOffer(tradeEnv({ view: counter }))).toMatchObject({ me: 'nuca' })
    expect(asked).toContain('/api/intercambios/lista?profile=nuca')
  })

  it.each([
    ['la persona ya no ofrece nada', ask, 'GET /api/intercambios/gente/kiwi', 404, 'gone'],
    ['sin red con la persona', ask, 'GET /api/intercambios/gente/kiwi', 500, 'error'],
    ['sin red con la lista propia', ask, 'GET /api/intercambios/lista', 500, 'error'],
    ['el cambio ya no está', counter, 'GET /api/intercambios/t1', 404, 'gone'],
    ['sin red con el cambio', counter, 'GET /api/intercambios/t1', 500, 'error'],
  ])('%s', async (_, view, url, status, answer) => {
    answers.set(url, json({}, status))
    expect(await loadOffer(tradeEnv({ view }))).toBe(answer)
  })

  it('a quien hizo la oferta se le contesta aunque ya no publique su lista', async () => {
    answers.set('GET /api/intercambios/gente/kiwi', json({}, 404))
    expect(await loadOffer(tradeEnv({ view: counter }))).toMatchObject({ person: KIWI, seen: null })
  })
})
