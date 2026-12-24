// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  FREE_MAX,
  loadOffer,
  optionsOf,
  rareFirst,
  type Offerable,
} from '@/components/trades/offer-options'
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
    const { gets, gives } = optionsOf({
      env: tradeEnv(),
      progress: owned({}),
      detail,
      own,
      trade: null,
    })
    expect(gets).toEqual({ max: { 1: 2, 2: 1 }, good: new Set([1]) })
    expect(gives).toEqual({ max: { 3: 2 }, good: new Set([3]) })
  })

  it('sin Premium: de las marcadas se dice cuántas, y también las que ya pedía la otra persona', () => {
    const env = tradeEnv({ premium: false })
    const progress = owned({ 4: 1 })
    const trade = tradeDetail({ gives: [{ monsterId: 3, quantity: 12 }] })
    const { gives } = optionsOf({ env, progress, detail, own: null, trade })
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
    const progress = owned({ 4: 1 })
    const { gets } = optionsOf({ env: tradeEnv(), progress, detail: null, own: OWN, trade })
    expect(gets).toEqual({ max: { 1: 2, 4: 1 }, good: new Set([1]) })
  })

  it('de quien no publica su lista no se dice qué le falta: van todas las propias', () => {
    const own = { ...OWN, souls: [soul(3, 2), soul(4, 1)] }
    const ask = { env: tradeEnv(), progress: owned({}), own, trade: tradeDetail() }
    const { gives } = optionsOf({ ...ask, detail: null })
    expect(gives).toEqual({ max: { 3: 2, 4: 1 }, good: new Set([3, 4]), blind: true })
    expect(optionsOf({ ...ask, detail }).gives.blind).toBeUndefined()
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

  describe('una contraoferta es del personaje del cambio, no del activo', () => {
    const NUCA = 'GET /api/progress?profile=nuca&kind=soul'
    beforeEach(() => {
      const me = { ...tradeDetail().me, id: 'nuca' }
      answers.set('GET /api/intercambios/t1', json({ trade: tradeDetail({ me }) }))
      answers.set(NUCA, json({ entries: [{ kind: 'soul', key: '2', at: 1, value: true }] }))
    })

    it('con Premium, con su lista', async () => {
      expect(await loadOffer(tradeEnv({ view: counter }))).toMatchObject({ me: 'nuca' })
      expect(asked).toContain('/api/intercambios/lista?profile=nuca')
    })

    it('sin Premium, con lo que él tiene marcado', async () => {
      const env = tradeEnv({ view: counter, premium: false, progress: owned({ 4: 1 }) })
      const offer = await loadOffer(env)
      // La 3 es la que ya pedía la otra persona; la 4 solo la tiene el activo.
      expect(offer).toMatchObject({
        me: 'nuca',
        sides: { gives: { max: { 2: FREE_MAX, 3: FREE_MAX }, good: new Set([2]) } },
      })
      expect((offer as Offerable).sides.gives.max).not.toHaveProperty('4')
    })

    it('sin poder leer lo suyo no se arma con lo de otro', async () => {
      answers.set(NUCA, json({}, 500))
      expect(await loadOffer(tradeEnv({ view: counter, premium: false }))).toBe('error')
    })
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
