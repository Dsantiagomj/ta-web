// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Ya bajados: su primera carga tarda más que la espera de una prueba.
import '@/components/trades/OfferForm'
import '@/components/trades/Trade'
import { TradesPage } from '@/components/trades/TradesPage'
import { PICK_CHARACTER_EVENT } from '@/lib/checklists/progress/character'
import { readProgress } from '@/lib/checklists/progress/store'
import { soulCount } from '@/lib/checklists/progress/souls'
import type { MeProfile } from '@/lib/site/me'

import { answers, asked, json, LIN as PROFILE, press, sent, type } from './board-harness'
import { address, arrive, entries } from './fake-history'
import { CATALOG, LIN, owned, tradeCard, tradeDetail, tradePerson } from './trades-fixtures'
import { remember, serveTrades, SUMMARY, switchTo } from './trades-harness'

// La página de los intercambios (C2; DESIGN.md, Soul trades): la lista y, al lado o en su lugar, el
// cambio o la oferta. Lo que se ve va en la dirección.

vi.mock('next/navigation', async () => ({
  useSearchParams: (await import('./fake-history')).useSearchParams,
}))

let root: Root

async function mount({
  href = '/intercambios',
  wide = true,
  premium = true,
  profiles = [PROFILE],
}: { href?: string; wide?: boolean; premium?: boolean; profiles?: MeProfile[] } = {}) {
  arrive(href, wide)
  const host = document.createElement('div')
  document.body.replaceChildren(host)
  root = createRoot(host)
  await act(async () =>
    root.render(
      <TradesPage
        premium={premium}
        news={{ unread: 0, turns: 0 }}
        profiles={profiles}
        catalog={CATALOG}
      />,
    ),
  )
}

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const button = (name: string, within = '.tb-page') =>
  [...document.querySelectorAll<HTMLButtonElement>(`${within} button`)].find((one) =>
    (one.getAttribute('aria-label') ?? one.textContent)!.startsWith(name),
  )!
const until = (check: () => void) =>
  vi.waitFor(async () => {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
    check()
  })
const says = (text: string, within = '.tb-page') =>
  until(() => expect($(within)?.textContent).toContain(text))
const NUCA = { ...LIN, id: 'nuca', name: 'Nuca', server: 'Draconiros' }

beforeEach(() => {
  serveTrades()
  remember({ progress: owned({ 3: 2 }) })
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('la página de los intercambios', () => {
  it('enseña con quién cambiar y, al lado, arma la oferta que encaja', async () => {
    await mount()
    await says('Encajan contigo')
    expect($('.it-char')!.textContent).toBe('Con Lin, en Tal Kasha')
    expect($('.tb-pick')!.textContent).toBe('Elige a alguien para armar un cambio.')
    await press(button('Kiwi'))
    expect(address()).toBe('/intercambios?con=kiwi')
    expect(entries).toHaveLength(1)
    expect(document.activeElement?.textContent).toBe('Nueva oferta')
    await says('Recibes 1 · Das 1', '.tb-swap')

    const trade = tradeDetail({ id: 'n1', turn: 'them' })
    answers.set('POST /api/intercambios', json({ id: 'n1', trade }, 201))
    await press(button('Enviar oferta'))
    expect(sent.find(([what]) => what === 'POST /api/intercambios')![1]).toEqual({
      profileId: 'lin',
      to: 'kiwi',
      gets: [{ monsterId: 1, quantity: 1 }],
      gives: [{ monsterId: 3, quantity: 1 }],
    })
    await says('Le toca a Kiwi', '.tb-swap')
    expect(address()).toBe('/intercambios?cambio=n1')
    expect(asked).not.toContain('/api/intercambios/n1')
    await says('Oferta enviada. Te avisamos cuando Kiwi conteste.', '.toast')
  })

  it('en el móvil, lo que se abre tapa la lista y «Volver» deja el foco en la fila', async () => {
    await mount({ wide: false })
    await says('Encajan contigo')
    await press(button('Kiwi'))
    expect(entries).toHaveLength(2)
    expect($('.tb-page')!.hasAttribute('data-detail')).toBe(true)
    await press(button('Volver', '.tb-panes__r'))
    expect(entries).toHaveLength(1)
    expect(address()).toBe('/intercambios')
    expect(document.activeElement).toBe(button('Kiwi'))
  })

  it('llegando directo a un cambio en el móvil, volver enseña la lista en la misma página', async () => {
    answers.set('GET /api/intercambios', json({ trades: [tradeCard()], more: false }))
    await mount({ href: '/intercambios?ver=mios&cambio=t1', wide: false })
    await says('Te toca responder', '.tb-swap')
    await press(button('Volver', '.tb-panes__r'))
    expect(address()).toBe('/intercambios?ver=mios')
    expect(entries).toHaveLength(1)
    expect(document.activeElement).toBe(button('Kiwi', '.tb-panes__l'))
  })

  it('cambiar de pestaña cierra lo abierto y deja el foco en ella', async () => {
    await mount({ href: '/intercambios?cambio=t1' })
    await says('Te toca responder', '.tb-swap')
    const tab = button('Mis cambios')
    tab.focus()
    await press(tab)
    expect(address()).toBe('/intercambios?ver=mios')
    expect(document.activeElement).toBe(tab)
    await says('Todavía no tienes intercambios.')
  })

  it('un alma: quién la ofrece; al escribir otra cosa deja de estar en la dirección', async () => {
    await mount({ href: '/intercambios?alma=1' })
    await says('Cráneo de Cristal\u00a0· Nv.\u00a0120\u00a0· Te falta')
    expect(asked).toContain('/api/intercambios/gente?profile=lin&alma=1')
    const field = $<HTMLInputElement>('.it-find input')!
    expect(field.value).toBe('Cráneo Real')
    await type(field, 'campos')
    await until(() => expect(address()).toBe('/intercambios'))
    // Nadie ofrece esas dos: se dice sin preguntar por cada una.
    await says('Nadie la ofrece ahora en Tal Kasha.')
    expect(asked.filter((url) => /alma=[34]/.test(url))).toEqual([])
  })

  it('con varios personajes se elige aquí, y lo abierto deja de valer', async () => {
    const both = [LIN, NUCA]
    remember({ characters: both, progress: owned({ 3: 2 }) })
    await mount({ href: '/intercambios?con=kiwi' })
    await says('Recibes 1', '.tb-swap')
    const pick = vi.fn((event: Event) => event.preventDefault())
    window.addEventListener(PICK_CHARACTER_EVENT, pick)
    await type($('.it-char select')!, 'nuca')
    window.removeEventListener(PICK_CHARACTER_EVENT, pick)
    expect((pick.mock.calls[0]![0] as CustomEvent).detail).toEqual({ id: 'nuca' })
    // Hasta que el botón de la cuenta lo cambia, sigue el de antes.
    expect(address()).toBe('/intercambios?con=kiwi')
    await switchTo('nuca', both)
    expect(address()).toBe('/intercambios')
    await until(() => expect(asked).toContain('/api/intercambios/gente?profile=nuca'))
  })

  it('un cambio abierto sigue ahí al cambiar de personaje', async () => {
    const both = [LIN, NUCA]
    remember({ characters: both })
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Te toca responder', '.tb-swap')
    await switchTo('nuca', both)
    expect(address()).toBe('/intercambios?ver=mios&cambio=t1')
    await says('Con tu personaje Lin', '.tb-swap')
  })

  it('si nadie puede cambiar de personaje, lo dice', async () => {
    remember({ characters: [LIN, NUCA] })
    await mount()
    await type($('.it-char select')!, 'nuca')
    await says('No se pudo cambiar de personaje.', '.toast')
  })

  it.each([
    ['sin clase', [{ ...PROFILE, head: null }], 'tu personaje necesita una clase'],
    ['sin personajes', [], 'tu personaje necesita una clase'],
    ['sin servidor', [{ ...PROFILE, server: null }], '¿En qué servidor juega Lin?'],
  ])('%s, dice qué falta', async (_, profiles, text) => {
    localStorage.clear()
    await mount({ profiles })
    await says(text)
    expect(asked.some((url) => url.includes('/gente'))).toBe(false)
  })

  it('«Mis almas» cuenta desde la segunda y guarda cuántas no se ofrecen', async () => {
    await mount({ href: '/intercambios?ver=almas' })
    await says('Milubo el Astuto')
    const row = $('.it-mine .it-row')!
    expect(row.textContent).toContain('Tienes 2')
    answers.set(
      'PUT /api/intercambios/lista',
      json({ profileId: 'lin', server: 'Tal Kasha', listed: true, souls: [] }),
    )
    await press(row.querySelector('button')!)
    await until(() =>
      expect(sent).toContainEqual([
        'PUT /api/intercambios/lista',
        { profileId: 'lin', hold: { monsterId: 3, quantity: 1 } },
      ]),
    )
    expect($('a[href="/lista-ocre"]')).not.toBeNull()
  })

  it('una cuenta gratis busca y ofrece, pero no publica las suyas', async () => {
    answers.set('GET /api/intercambios/resumen', json({ ...SUMMARY, kept: null }))
    answers.set(
      'GET /api/intercambios/gente?',
      json({ people: [tradePerson({ gives: [] })], next: null }),
    )
    await mount({ premium: false })
    await says('Con Premium ves primero a quién le faltan tus repetidas')
    await press(button('Kiwi'))
    await says('Las que tienes marcadas', '.tb-swap')
    expect(asked.some((url) => url.includes('/lista?'))).toBe(false)
    await press(button('Cancelar'))
    expect(address()).toBe('/intercambios')
  })
})

describe('un intercambio', () => {
  const accepted = tradeDetail({
    state: 'accepted',
    turn: null,
    changes: [
      { monsterId: 1, before: 0, after: 1 },
      { monsterId: 3, before: 2, after: 1 },
    ],
  })

  it('se pregunta antes de aceptar; al salir mal, enseña cómo está ahora', async () => {
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Te toca responder', '.tb-swap')
    await press(button('Aceptar'))
    await says('¿Aceptas? Recibes Cráneo Real y das Milubo el Astuto.')
    expect(sent.some(([what]) => what.endsWith('/estado'))).toBe(false)
    answers.set(
      'POST /api/intercambios/t1/estado',
      json({ error: 'stale_round', trade: tradeDetail({ round: 2 }) }, 409),
    )
    await press(button('Aceptar', '.tb-ask'))
    await says('La oferta cambió mientras la mirabas. Revísala.')
    expect(sent).toContainEqual([
      'POST /api/intercambios/t1/estado',
      { round: 1, action: 'accept' },
    ])
  })

  it('confirmar dice cómo queda la lista, y la cambia con lo que contó el servidor', async () => {
    answers.set('GET /api/intercambios/t1', json({ trade: accepted }))
    localStorage.setItem(
      'ta-web:progress-sync',
      JSON.stringify({ v: 1, member: 'm1', profile: 'lin', version: 1 }),
    )
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Aceptado: hagan el cambio en el juego', '.tb-swap')
    await press(button('Ya lo hicimos'))
    await says('te faltaba → la tienes', '.tb-ask')
    await says('2 → 1', '.tb-ask')
    await says('Cuando confirmen los dos, ya no se puede deshacer.', '.tb-ask')
    const now = Date.now() + 1000
    answers.set(
      'POST /api/intercambios/t1/estado',
      json({
        id: 't1',
        trade: { ...accepted, confirmed: { me: true, them: false }, canUndo: true },
        progress: {
          profile: 'lin',
          entries: [
            { kind: 'soul', key: '1', at: now },
            { kind: 'soul', key: '3', at: now },
          ],
        },
      }),
    )
    await press(button('Sí, actualizar mi lista'))
    await says('Falta que confirme Kiwi', '.tb-swap')
    const list = readProgress(localStorage)
    expect([1, 3].map((id) => soulCount(list, id))).toEqual([1, 1])
  })

  it('al leerlo se da por leído, y lo escrito se suma a la conversación', async () => {
    const unread = tradeDetail({ unread: true, seenAt: null })
    answers.set('GET /api/intercambios/t1', json({ trade: unread }))
    answers.set('POST /api/intercambios/t1/visto', json(null, 204))
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await until(() =>
      expect(sent).toContainEqual([
        'POST /api/intercambios/t1/visto',
        { until: '2026-12-23T10:00:00.000Z' },
      ]),
    )
    await type($('.tb-say textarea')!, 'Hoy a las 9')
    answers.set('POST /api/intercambios/t1/mensajes', json({ error: 'closed' }, 409))
    await press(button('Enviar', '.tb-say'))
    await says('Este cambio ya se cerró.', '.tb-say')
    expect($<HTMLTextAreaElement>('.tb-say textarea')!.value).toBe('Hoy a las 9')
  })

  it('uno que ya no está lo dice', async () => {
    answers.set('GET /api/intercambios/t1', json({}, 404))
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Este intercambio ya no está.')
  })
})
