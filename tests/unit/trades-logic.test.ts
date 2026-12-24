// @vitest-environment happy-dom
import { describe, expect, expectTypeOf, it } from 'vitest'

import { buttonText } from '@/components/trades/button-text'
import {
  errorText,
  groupPeople,
  groupTrades,
  leftText,
  openWith,
  sameAmounts,
  stateText,
  suggested,
  withAmount,
  within,
} from '@/components/trades/logic'
import { markOf } from '@/components/trades/marks'
import { findSouls, soulsOnPage } from '@/components/trades/souls'
import {
  changesText,
  canStill,
  closedText,
  eventText,
  firstNew,
  mergeTrade,
  previousOf,
} from '@/components/trades/trade-logic'
import { tradesHref, viewOf } from '@/components/trades/trades-url'
import { LIST, type View } from '@/components/trades/view'
import type {
  MyTrades,
  PeoplePage,
  PersonDetail,
  TradeCard,
  TradeDetail,
  Trader,
  TradeSummary,
} from '@/components/trades/types'
import type * as mine from '@/lib/trades/mine'
import type * as store from '@/lib/trades/store'

import { owned, SOULS, tradeCard, tradeDetail, tradeEvent, tradePerson } from './trades-fixtures'

// La lógica de los intercambios en el navegador (C2; DESIGN.md, Soul trades).

const NOW = Date.parse('2026-12-23T12:00:00Z')
const HOUR = 60 * 60_000
const inMs = (ms: number) => new Date(NOW + ms).toISOString()
const soul = (monsterId: number, quantity = 1) => ({ monsterId, quantity })

describe('lo que queda y en qué va', () => {
  it.each([
    [30 * 60_000, 'menos de 1 h'],
    [HOUR, '1 h'],
    [23.9 * HOUR, '23 h'],
    [24 * HOUR, '1 día'],
    [71 * HOUR, '3 días'],
  ])('a %i ms quedan %s', (ms, text) => {
    expect(leftText(inMs(ms), NOW)).toBe(text)
  })

  const accepted = { state: 'accepted', turn: null, expiresAt: inMs(48 * HOUR) } as const
  it.each<[Partial<TradeCard>, string]>([
    [{ expiresAt: inMs(48 * HOUR) }, 'Tienes 2 días para contestar'],
    [{ turn: 'them', expiresAt: inMs(5 * HOUR) }, 'Tiene 5 h para contestar'],
    [accepted, 'Quedan 2 días'],
    [{ ...accepted, expiresAt: inMs(24 * HOUR) }, 'Queda 1 día'],
    [{ ...accepted, expiresAt: inMs(HOUR / 2) }, 'Queda menos de 1 h'],
    [
      { ...accepted, confirmed: { me: true, them: false } },
      'Falta que confirme Kiwi\u00a0· Quedan 2 días',
    ],
    [
      { ...accepted, confirmed: { me: false, them: true } },
      'Kiwi ya confirmó\u00a0· Quedan 2 días',
    ],
    [{ state: 'done', turn: null }, 'Hecho'],
  ])('%o dice «%s»', (over, text) => {
    expect(stateText(tradeCard(over), NOW)).toBe(text)
  })

  it('agrupa los cambios por lo que toca hacer, sin grupos vacíos', () => {
    const list = [
      tradeCard({ id: 'cerrado', state: 'rejected', turn: null }),
      tradeCard({ id: 'espera', turn: 'them' }),
      tradeCard({ id: 'toca' }),
    ]
    expect(groupTrades(list).map(([group, [one]]) => [group, one!.id])).toEqual([
      ['due', 'toca'],
      ['waiting', 'espera'],
      ['closed', 'cerrado'],
    ])
  })

  it('agrupa a la gente por lo que se puede cambiar con ella', () => {
    const people = [
      tradePerson({ gets: [] }),
      tradePerson({ gives: [] }),
      tradePerson(),
      tradePerson({ gets: [], gives: [] }),
    ]
    expect(groupPeople(people).map(([group, list]) => [group, list.length])).toEqual([
      ['both', 1],
      ['gets', 1],
      ['gives', 2],
    ])
  })

  it('con alguien solo cuenta el cambio abierto del mismo personaje', () => {
    const open = tradeCard({ id: 'abierto' })
    expect(openWith([tradeCard({ state: 'done' }), open], 'lin', 'kiwi')).toBe(open)
    expect(openWith([open], 'otro', 'kiwi')).toBeUndefined()
  })
})

describe('las cantidades de un lado', () => {
  it('no pasa de 12 almas distintas, pero sí cambia una que ya está', () => {
    const full = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, 1]))
    expect(withAmount(full, 13, 1)).toBeNull()
    expect(withAmount(full, 12, 3)).toEqual({ ...full, 12: 3 })
    expect(withAmount({ 1: 1, 2: 1 }, 1, 0)).toEqual({ 2: 1 })
  })

  it('un borrador guardado no pide más de lo que hay ahora', () => {
    expect(within({ 1: 3, 2: 1, 4: 1.5 }, { 1: 2, 4: 3 })).toEqual({ 1: 2 })
  })

  it('compara lo elegido sin mirar el orden', () => {
    expect(sameAmounts({ 1: 1, 2: 2 }, { 2: 2, 1: 1 })).toBe(true)
    expect(sameAmounts({ 1: 1 }, { 1: 1, 2: 1 })).toBe(false)
    expect(sameAmounts({ 1: 1 }, { 2: 1 })).toBe(false)
  })

  it.each([
    [[5, 6, 7], [8, 9, 10], 0, { gets: { 5: 1, 6: 1 }, gives: { 8: 1, 9: 1 } }],
    [[5, 6], [8], 0, { gets: { 5: 1 }, gives: { 8: 1 } }],
    // La que se buscaba entra siempre, aunque no se tenga qué dar.
    [[5, 6], [], 7, { gets: { 7: 1 }, gives: {} }],
    [[5, 6], [8, 9], 6, { gets: { 6: 1, 5: 1 }, gives: { 8: 1, 9: 1 } }],
    [[], [8], 0, { gets: {}, gives: {} }],
  ])('propone un cambio parejo con %j y %j, buscando %i', (gets, gives, wanted, offer) => {
    expect(suggested(gets, gives, wanted)).toEqual(offer)
  })
})

describe('lo que se dice de un intercambio', () => {
  const from = { gets: [soul(1)], gives: [soul(3, 2)] }
  const to = { gets: [soul(1, 2), soul(2)], gives: [soul(3)] }

  it('una contraoferta dice qué cambió, desde el lado de quien mira', () => {
    expect(changesText(from, to, SOULS)).toBe(
      'recibes también Cráneo Real, Kwakno el Ágil; ya no das Milubo el Astuto',
    )
    const trade = tradeDetail({
      round: 2,
      rounds: [
        { round: 1, ...from },
        { round: 2, ...to },
      ],
    })
    expect(previousOf(trade)?.round).toBe(1)
    const counter = tradeEvent({ kind: 'counter', round: 2 })
    expect(eventText(counter, trade, SOULS)).toBe(
      'Kiwi hizo una contraoferta: recibes también Cráneo Real, Kwakno el Ágil; ya no das Milubo el Astuto',
    )
    // Cerrado ya no se decide nada: no se compara con la de antes.
    expect(previousOf({ ...trade, state: 'done' })).toBeNull()
  })

  it('un mensaje no trae línea, ni un paso que esta página no conoce', () => {
    const trade = tradeDetail()
    expect(eventText(tradeEvent({ kind: 'message' }), trade, SOULS)).toBeNull()
    expect(eventText(tradeEvent({ kind: 'del-futuro' }), trade, SOULS)).toBeNull()
    expect(eventText(tradeEvent({ by: 'me' }), trade, SOULS)).toBe('Le ofreciste un cambio')
  })

  it('un alma que ya no está en la lista se nombra sin inventar', () => {
    expect(changesText({ gets: [], gives: [] }, { gets: [soul(99)], gives: [] }, SOULS)).toBe(
      'recibes también Un alma que ya no está en la lista',
    )
  })

  it('lo recién llegado no pierde lo anterior ya cargado; con un hueco en medio, vale solo lo nuevo', () => {
    const events = ['a', 'b', 'c', 'd'].map((id) => tradeEvent({ id }))
    const old = tradeDetail({ events: events.slice(0, 3), before: 'mas' })
    const next = mergeTrade(old, tradeDetail({ events: events.slice(1), before: 'b' }))
    expect(next.events.map(({ id }) => id)).toEqual(['a', 'b', 'c', 'd'])
    expect(next.before).toBe('mas')
    const gap = tradeDetail({ events: events.slice(3), before: 'd' })
    expect(mergeTrade(old, gap)).toBe(gap)
    // Vino entera sin el primero: el panel lo borró.
    const whole = tradeDetail({ events: events.slice(1), before: null })
    expect(mergeTrade(old, whole)).toBe(whole)
  })

  it('«Nuevo» va antes de lo primero de la otra persona que no se había leído', () => {
    const events = [
      tradeEvent({ id: 'a', at: inMs(0) }),
      tradeEvent({ id: 'b', by: 'me', at: inMs(HOUR) }),
      tradeEvent({ id: 'c', at: inMs(2 * HOUR) }),
    ]
    expect(firstNew(events, inMs(0))).toBe('c')
    expect(firstNew(events, inMs(2 * HOUR))).toBeUndefined()
    expect(firstNew(events, null)).toBeUndefined()
  })

  it('cerrado sin acuerdo, cada lado lee lo suyo', () => {
    const disputed = (me: boolean) =>
      closedText(tradeDetail({ state: 'disputed', turn: null, confirmed: { me, them: !me } }))
    expect(disputed(true)?.title).toBe('Kiwi dice que no lo hicieron')
    expect(disputed(false)?.title).toBe('Dijiste que no lo hicieron')
    expect(closedText(tradeDetail())).toBeNull()
  })

  it('cerrado sin acuerdo, lo de la lista depende de si aún se puede deshacer', () => {
    const closed = (state: 'unconfirmed' | 'disputed' | 'cancelled', canUndo: boolean) =>
      closedText(tradeDetail({ state, turn: null, confirmed: { me: true, them: false }, canUndo }))!
        .text
    expect(closed('unconfirmed', true)).toContain('se queda como la dejaste al confirmar')
    expect(closed('disputed', true)).toContain('deshaz lo que se anotó')
    expect(closed('cancelled', true)).toContain('se queda como la dejaste al confirmar')
    expect(closed('unconfirmed', false)).toContain('no queda nada de este cambio')
    expect(closed('disputed', false)).toContain('no queda nada de este cambio')
    expect(closed('cancelled', false)).toBe('Tus cantidades no cambiaron.')
  })

  it('una pregunta vale mientras se pueda hacer lo que pregunta', () => {
    const mine = tradeDetail()
    const theirs = tradeDetail({ turn: 'them' })
    const accepted = tradeDetail({ state: 'accepted', turn: null })
    const theySay = { ...accepted, confirmed: { me: false, them: true } }
    const iSay = { ...accepted, confirmed: { me: true, them: false } }
    const all = ['accept', 'reject', 'withdraw', 'cancel', 'confirm', 'not_done'] as const
    const still = (trade: typeof mine) => all.filter((what) => canStill(what, trade))
    expect(still(mine)).toEqual(['accept', 'reject'])
    expect(still({ ...mine, missing: { gets: [1], gives: [] } })).toEqual(['reject'])
    expect(still(theirs)).toEqual(['withdraw'])
    expect(still(accepted)).toEqual(['cancel', 'confirm'])
    expect(still(theySay)).toEqual(['confirm', 'not_done'])
    expect(still(iSay)).toEqual([])
    expect(still(tradeDetail({ state: 'withdrawn', turn: null }))).toEqual([])
  })

  it.each([
    [401, undefined, 'Tu sesión se cerró. Entra otra vez y prueba.'],
    [409, 'stale_round', 'La oferta cambió mientras la mirabas. Revísala.'],
    [429, 'offer_limit', 'Has hecho muchas ofertas hoy. Prueba mañana.'],
    [429, undefined, 'Has hecho muchos cambios seguidos. Espera un minuto.'],
    [500, 'algo_nuevo', 'No se pudo guardar. Prueba otra vez.'],
  ])('el fallo %i %s dice «%s»', (status, code, text) => {
    expect(errorText(status, code)).toBe(text)
  })
})

describe('la dirección', () => {
  it.each<[string, Partial<View>]>([
    ['/intercambios', {}],
    ['/intercambios?alma=1', { soul: 1 }],
    ['/intercambios?alma=1&con=kiwi', { soul: 1, person: 'kiwi' }],
    ['/intercambios?ver=mios&cambio=t1', { tab: 'mine', trade: 't1' }],
    ['/intercambios?cambio=t1&contra=1', { trade: 't1', counter: true }],
    ['/intercambios?ver=almas', { tab: 'souls' }],
  ])('%s ida y vuelta', (href, view) => {
    expect(tradesHref(view)).toBe(href)
    expect(viewOf(new URL(href, 'http://localhost').searchParams)).toEqual({ ...LIST, ...view })
  })

  it('lo que no se entiende no llega a una petición', () => {
    const asked = new URLSearchParams({ ver: 'x', alma: '-3', cambio: '../cuenta', contra: '1' })
    expect(viewOf(asked)).toEqual(LIST)
  })
})

describe('la lista del Ocre', () => {
  const offers = { 1: 2 }

  it('en una que falta, cuánta gente la ofrece; en una repetida, cuántas se ofrecen', () => {
    const progress = owned({ 2: 1, 3: 4 })
    const mark = (id: number, kept: TradeSummary['kept'], premium = true) =>
      markOf(id, { offers, kept }, progress, premium)
    expect(mark(1, null)).toEqual(['chip', 2])
    expect(mark(4, null)).toBeNull()
    expect(mark(2, {})).toBeNull()
    expect(mark(3, {})).toEqual(['badge', 3])
    expect(mark(3, { 3: 2 })).toEqual(['badge', 1])
    expect(mark(3, { 3: 3 })).toBeNull()
    // Sin publicar la lista, o sin Premium, no se ofrece nada.
    expect(mark(3, null)).toBeNull()
    expect(mark(3, {}, false)).toBeNull()
  })

  it('el botón dice primero lo que hay que contestar', () => {
    const summary = (count: number, fits: number): TradeSummary => ({
      server: 'Tal Kasha',
      waiting: { count, faces: [] },
      offers: {},
      fits,
      faces: [],
      kept: null,
    })
    expect(buttonText(null, true)).toBe('Cambiar almas')
    expect(buttonText(summary(0, 0), true)).toBe('Cambiar almas')
    expect(buttonText(summary(1, 5), true)).toBe('Te toca responder')
    expect(buttonText(summary(0, 5), true)).toBe('5 personas encajan contigo')
    expect(buttonText(summary(0, 1), false)).toBe('1 persona ofrece las que te faltan')
  })

  it('lee las almas de sus tarjetas, una vez cada una y con la imagen más estrecha', () => {
    const card = `<div class="sl-soul" data-soul="7" data-stage="2" data-level="50" data-search="craneo cristal">
      <span class="sl-soul__img"><img src="/ancha.webp" srcset="/estrecha.webp 96w, /ancha.webp 384w"></span>
      <span class="sl-soul__n">Cráneo</span><span class="sl-soul__m">Cráneo · de Cristal\u00a0· Nv.\u00a050</span></div>`
    document.body.innerHTML = card + card
    const { list } = soulsOnPage()
    expect(list).toEqual([
      {
        id: 7,
        name: 'Cráneo',
        place: 'Cráneo · de Cristal',
        level: 50,
        stage: 2,
        image: '/estrecha.webp',
        search: 'craneo cristal',
      },
    ])
  })

  it('busca por el nombre o por el sitio, sin tildes, lo más raro primero', () => {
    const names = (text: string) => findSouls(SOULS.list, text).map(({ id }) => id)
    expect(names('craneo')).toEqual([1])
    expect(names('campos')).toEqual([3, 4])
    expect(names('')).toEqual([1, 2, 3, 4])
  })
})

it('las formas que esperan las islas son las que manda el servidor', () => {
  type Sent<T> = T extends (...args: never[]) => Promise<infer R> ? R : never
  expectTypeOf<store.Trader>().toEqualTypeOf<Trader>()
  expectTypeOf<mine.TradeCard>().toExtend<TradeCard>()
  expectTypeOf<mine.TradeDetail>().toExtend<TradeDetail>()
  expectTypeOf<Sent<typeof mine.myTrades>>().toExtend<MyTrades>()
  expectTypeOf<Sent<typeof store.matchPeople>>().toExtend<PeoplePage>()
  expectTypeOf<NonNullable<Sent<typeof store.readPerson>>>().toExtend<PersonDetail>()
})
