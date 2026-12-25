// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Ya bajados: su primera carga tarda más que la espera de una prueba.
import '@/components/trades/OfferForm'
import '@/components/trades/Trade'
import { page as news } from '@/components/trades/news'
import { TradesPage } from '@/components/trades/TradesPage'
import type { Follow } from '@/components/live/news'
import { PICK_CHARACTER_EVENT } from '@/lib/checklists/progress/character'
import { readProgress } from '@/lib/checklists/progress/store'
import { soulCount } from '@/lib/checklists/progress/souls'
import type { MeProfile } from '@/lib/site/me'

import { answers, asked, json, late, LIN as PROFILE, press, sent, type } from './board-harness'
import { address, arrive, entries } from './fake-history'
import { CATALOG, LIN, owned, tradeCard, tradeDetail, tradePerson } from './trades-fixtures'
import { LIST as OWN, remember, serveTrades, SUMMARY, switchTo } from './trades-harness'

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
        listHref="/las-almas"
      />,
    ),
  )
}

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const button = (name: string, within = '.tb-page') =>
  [...document.querySelectorAll<HTMLButtonElement>(`${within} button`)].find((one) =>
    (one.getAttribute('aria-label') ?? one.textContent)!.startsWith(name),
  )!
const until = (check: () => void, timeout = 1000) =>
  vi.waitFor(async () => {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
    check()
  }, timeout)
/** Contesta que sí a lo que se pregunta: al salir la pregunta aún no se puede. */
const yes = async () => {
  const answer = () => $<HTMLButtonElement>('.tb-ask .tb-acts button:last-child')!
  await until(() => expect(answer().getAttribute('aria-disabled')).toBe('false'))
  await press(answer())
}
/** Lo que hace el canal en vivo cuando cambia ese intercambio. */
const live = (follow: Follow = () => true) =>
  act(async () => {
    await Promise.all([...news.conversation].map((run) => run(new Set(['t1']), follow)))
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
    // La cabecera pinta «Comunidad» en su color (site.css).
    expect(document.querySelector('main')!.dataset.section).toBe('comunidad')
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

  it('al guardar el servidor, el foco queda en su pestaña', async () => {
    localStorage.clear()
    await mount({ profiles: [{ ...PROFILE, server: null }] })
    await says('¿En qué servidor juega Lin?')
    await type($('.it-srv select')!, 'Tal Kasha')
    answers.set('PATCH /api/personajes/lin', json({}))
    await press(button('Guardar', '.it-srv'))
    await until(() => expect(document.activeElement?.className).toBe('tb-seg__b'))
  })

  it('si nadie encaja, no dice que nadie ofrece', async () => {
    answers.set('GET /api/intercambios/gente?', json({ people: [], next: null }))
    await mount()
    await says('Por ahora nadie encaja contigo en Tal Kasha.')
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
    expect($('a[href="/las-almas"]')).not.toBeNull()
  })

  it('pulsando otra vez mientras se guarda, sale después y queda lo último', async () => {
    remember({ progress: owned({ 3: 4 }) })
    const saved = (held: number) => ({
      ...{ profileId: 'lin', server: 'Tal Kasha', listed: true },
      souls: [{ monsterId: 3, count: 4, held, promised: 0, offered: 3 - held }],
    })
    answers.set('GET /api/intercambios/lista', json(saved(0)))
    await mount({ href: '/intercambios?ver=almas' })
    await says('Milubo el Astuto')
    const less = () => $('.it-mine .it-row button')!
    const holds = () =>
      sent.flatMap(([what, body]) =>
        what === 'PUT /api/intercambios/lista'
          ? [(body as { hold: { quantity: number } }).hold.quantity]
          : [],
      )
    const slow = late(saved(1))
    answers.set('PUT /api/intercambios/lista', slow.answer)
    await press(less())
    await until(() => expect(holds()).toEqual([1]))
    answers.set('PUT /api/intercambios/lista', json(saved(2)))
    answers.set('GET /api/intercambios/lista', json(saved(2)))
    await press(less())
    // Más que la pausa: ya le toca, pero espera a la que está en camino.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 700)))
    expect(holds()).toEqual([1])
    await slow.arrive()
    await until(() => expect(holds()).toEqual([1, 2]))
    await until(() => expect($('.it-mine .tb-step output')?.textContent).toBe('1'))
  })

  it('si no llega la lista de otro personaje, se puede reintentar', async () => {
    const both = [LIN, NUCA]
    remember({ characters: both, progress: owned({ 3: 2 }) })
    await mount({ href: '/intercambios?ver=almas' })
    await says('Milubo el Astuto')
    answers.set('GET /api/intercambios/lista', json({}, 500))
    await switchTo('nuca', both)
    await says('Reintentar', '.it-mine')
    answers.set(
      'GET /api/intercambios/lista',
      json({ profileId: 'nuca', server: 'Draconiros', listed: false, souls: [] }),
    )
    await press(button('Reintentar', '.it-mine'))
    await says('Ahora nadie las ve', '.it-mine')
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
    // Un doble toque no contesta: el sí tarda un momento en valer.
    await press(button('Aceptar', '.tb-ask'))
    expect(sent.some(([what]) => what.endsWith('/estado'))).toBe(false)
    await yes()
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
    await yes()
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
    expect($('.tb-swap')!.textContent).not.toContain('lista del Ocre')
  })

  it('si desaparece después de confirmar, dice cómo estaba la lista para corregirla', async () => {
    const confirmed = { ...accepted, confirmed: { me: true, them: false }, canUndo: true }
    answers.set('GET /api/intercambios/t1', json({ trade: confirmed }))
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Falta que confirme Kiwi', '.tb-swap')
    answers.set('POST /api/intercambios/t1/estado', json({ error: 'not_found' }, 404))
    answers.set('GET /api/intercambios/t1', json({}, 404))
    await press(button('Deshacer', '.tb-swap'))
    await says('Este intercambio ya no está. Tu lista del Ocre se queda como al confirmar.')
    expect([...document.querySelectorAll('.it-eff li')].map((one) => one.textContent)).toEqual([
      'Cráneo Realninguna',
      'Milubo el Astuto2',
    ])
    expect($('.tb-swap a[href="/las-almas"]')).not.toBeNull()
  })

  it('si se deshizo y ya no se puede leer, no dice que la lista se queda como al confirmar', async () => {
    const confirmed = { ...accepted, confirmed: { me: true, them: false }, canUndo: true }
    answers.set('GET /api/intercambios/t1', json({ trade: confirmed }))
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Falta que confirme Kiwi', '.tb-swap')
    // Con un bloqueo de por medio, deshacer vale y el cambio ya no se lee.
    answers.set('POST /api/intercambios/t1/estado', json({ id: 't1' }))
    answers.set('GET /api/intercambios/t1', json({}, 404))
    await press(button('Deshacer', '.tb-swap'))
    await says('Este intercambio ya no está.')
    expect($('.tb-swap')!.textContent).not.toContain('lista del Ocre')
  })

  it('al vencer con una pregunta abierta, se relee y la pregunta se va', async () => {
    const soon = tradeDetail({ expiresAt: new Date(Date.now() + 1500).toISOString() })
    answers.set('GET /api/intercambios/t1', json({ trade: soon }))
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Te toca responder', '.tb-swap')
    await press(button('Rechazar', '.tb-swap'))
    await until(() => expect($('.tb-ask')).not.toBeNull())
    const expired = tradeDetail({ state: 'expired', turn: null, expiresAt: soon.expiresAt })
    answers.set('GET /api/intercambios/t1', json({ trade: expired }))
    await until(() => expect($('.tb-ask')).toBeNull(), 4000)
    await says('La oferta caducó', '.tb-swap')
  })

  it('al vencer con la pestaña tapada, no se relee ni se da nada por leído hasta volver', async () => {
    const soon = tradeDetail({ expiresAt: new Date(Date.now() + 200).toISOString() })
    answers.set('GET /api/intercambios/t1', json({ trade: soon }))
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Te toca responder', '.tb-swap')
    const page = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const at = new Date().toISOString()
    const events = [...soon.events, { ...soon.events.at(-1)!, id: 'tapado', at }]
    const expired = { ...soon, state: 'expired' as const, turn: null, unread: true, events }
    answers.set('GET /api/intercambios/t1', json({ trade: expired }))
    const read = () => sent.filter(([what]) => what === 'POST /api/intercambios/t1/visto')
    const before = read().length
    await act(async () => new Promise((resolve) => setTimeout(resolve, 1500)))
    expect($('.tb-swap')!.textContent).toContain('Te toca responder')
    expect(read()).toHaveLength(before)

    page.mockReturnValue('visible')
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    await says('La oferta caducó', '.tb-swap')
    await until(() => expect(read().at(-1)![1]).toEqual({ until: at }))
  })

  it('el tope de reportes dice que es de la última hora, no de un minuto', async () => {
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Te toca responder', '.tb-swap')
    await press(button('Reportar', '.tb-swap'))
    await until(() => expect($('dialog input[type="radio"]')).not.toBeNull())
    await press($('dialog input[type="radio"]')!)
    answers.set('POST /api/intercambios/t1/reporte', json({ error: 'rate_limited' }, 429))
    await press($<HTMLButtonElement>('dialog button[type="submit"]')!)
    await says('Has reportado mucho en la última hora. Prueba más tarde.', 'dialog')
  })

  it('bloquear a alguien después de confirmar avisa de que la lista se queda así', async () => {
    const block = async () => {
      await mount({ href: '/intercambios?ver=mios&cambio=t1' })
      await until(() => expect($('.it-state')).not.toBeNull())
      await press(button('Bloquear a Kiwi', '.tb-swap'))
      await says('¿Bloquear a Kiwi?', '.tb-ask')
      return $('.tb-ask')!.textContent
    }
    answers.set('GET /api/intercambios/t1', json({ trade: accepted }))
    expect(await block()).not.toContain('lista del Ocre')
    await act(async () => root.unmount())
    const confirmed = { ...accepted, confirmed: { me: true, them: false }, canUndo: true }
    answers.set('GET /api/intercambios/t1', json({ trade: confirmed }))
    expect(await block()).toContain('pulsa antes «Deshacer»')
  })

  it('si se cierra con la pregunta abierta, la pregunta se va y el foco queda en el título', async () => {
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Te toca responder', '.tb-swap')
    await press(button('Rechazar', '.tb-swap'))
    await until(() => expect($('.tb-ask')).not.toBeNull())
    answers.set(
      'GET /api/intercambios/t1',
      json({ trade: tradeDetail({ state: 'withdrawn', turn: null }) }),
    )
    await live()
    await until(() => expect($('.tb-ask')).toBeNull())
    expect(document.activeElement?.className).toBe('tb-th__t')
  })

  it('una contraoferta que llega en vivo avisa de que te toca, sin mandar abajo', async () => {
    answers.set('GET /api/intercambios/t1', json({ trade: tradeDetail({ turn: 'them' }) }))
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Le toca a Kiwi', '.tb-swap')
    answers.set('GET /api/intercambios/t1', json({ trade: tradeDetail({ round: 2 }) }))
    let below = (_: string): unknown => _
    await live((_, say) => {
      below = say
      return true
    })
    await says('Kiwi cambió la oferta. Te toca responder.', '.toast')
    below('Llegó un mensaje más abajo.')
    await says('Kiwi cambió la oferta. Te toca responder.', '.toast')
    // Lo siguiente que llega sí se dice.
    await live((_, say) => {
      below = say
      return true
    })
    act(() => void below('Llegó un mensaje más abajo.'))
    await says('Llegó un mensaje más abajo.', '.toast')
  })

  it('una contraoferta sin nada para elegir de un lado dice qué hacer', async () => {
    answers.set('GET /api/intercambios/lista', json({ ...OWN, souls: [] }))
    await mount({ href: '/intercambios?ver=mios&cambio=t1' })
    await says('Te toca responder', '.tb-swap')
    await press(button('Contraoferta', '.tb-swap'))
    await says('vuelve y rechaza la oferta', '.tb-swap')
  })
})
