// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Ya bajados: su primera carga tarda más que la espera de una prueba.
import '@/components/board/BoardPanel'
import '@/components/board/Thread'
import { startBoardLive } from '@/components/board/live'
import { useUnread, type News } from '@/components/board/news'
import { useNews } from '@/components/board/use-news'
import type { Conversation } from '@/components/board/types'

import { boardConversation, boardMessage, boardPost } from './board-fixtures'
import {
  answers,
  asked,
  checklist,
  inPanel,
  json,
  late,
  mount,
  openPanel,
  panel,
  press,
  says,
  sent,
  serve,
  type,
  unmount,
} from './board-harness'
import { look, open, stubEventSource } from './fake-event-source'

// El tablero al día sin recargar: qué se relee cuando el servidor dice que algo cambió, en qué orden y
// qué pasa si algo falla. El canal (EventSource) lo mueve la prueba; client.ts tiene las suyas.

const NEWS = 'GET /api/tablero/novedades'
const POST = 'GET /api/tablero/a1'
const SEEN = 'POST /api/tablero/a1/visto'
const latest = {
  id: 'm9',
  post: 'z9',
  target: 'Kralamar',
  name: 'Nox',
  head: null,
  body: 'Voy.',
}

let root: Root
let stop: () => void
/** Lo que enseñan el punto de la cuenta y el aviso. */
let shown: { unread: boolean; latest?: string; added?: string }
/** Cada valor por el que pasó el punto. */
let dots: boolean[]

const note = (unread: boolean, news?: News) => {
  shown = { unread, latest: news?.latest?.id, added: news?.added?.id }
  if (dots.at(-1) !== unread) dots.push(unread)
}
function Badge({ atLoad }: { atLoad: News }) {
  note(useUnread(atLoad.unread), useNews(atLoad))
  return null
}

const rest = (ms = 5) => act(async () => new Promise((done) => setTimeout(done, ms)))
const until = (check: () => void) =>
  vi.waitFor(async () => {
    await rest()
    check()
  })
const reads = (url: string) => asked.filter((one) => one === url).length
const NEWS_URL = '/api/tablero/novedades'
const seen = () => sent.filter(([what]) => what === SEEN)

const thread = (messages: Conversation['messages'], over: Partial<Conversation> = {}, post = {}) =>
  json({
    post: boardPost({ inside: true, ...post }),
    conversation: boardConversation({ messages, ...over }),
  })
const hers = boardMessage()
const news = (id: string, body: string) =>
  boardMessage({ id, body, createdAt: '2026-12-23T13:00:00.000Z' })

async function start(atLoad: News = { unread: 0 }) {
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<Badge atLoad={atLoad} />))
  stop = startBoardLive(atLoad)
  open()[0]!.says('listo')
  await rest()
}
const change = async (id: string) => {
  open()[0]!.says('cambio', { topic: 'tablero', id })
  await rest()
}
async function openThread() {
  await openPanel()
  await says('Kiwi')
  await press(inPanel('Kiwi'))
  await says('Yo puedo hoy')
}

// En el navegador baja al llegar el primer cambio; aquí, antes, para no medir lo que tarda en cargar.
beforeAll(() => import('@/components/live/follow'))
beforeEach(async () => {
  dots = []
  serve()
  stubEventSource()
  look('visible')
  answers.set(NEWS, json({ unread: 0 }))
  answers.set(POST, thread([hers]))
  answers.set(SEEN, json(null, 204))
  answers.set(
    'GET /api/tablero?',
    json({ posts: [boardPost({ inside: true })], next: null, place: undefined }),
  )
  await mount(checklist)
})
afterEach(async () => {
  stop()
  await act(async () => root.unmount())
  await unmount()
  vi.restoreAllMocks()
})

describe('lo que falta por leer', () => {
  it('recién cargada la página, sin nada nuevo no se relee nada más', async () => {
    await start()
    expect(reads(NEWS_URL)).toBe(1)
    expect(reads('/api/tablero/resumen?checklist=checklist-nebuloso')).toBe(1)
  })

  it('lo que llegó entre la carga y la conexión también sale', async () => {
    answers.set(NEWS, json({ unread: 1, latest }))
    await start()
    await until(() => expect(shown).toEqual({ unread: true, latest: 'm9', added: undefined }))
  })

  it('un cambio enciende el punto, trae lo último y pone al día el botón del paso', async () => {
    await start()
    answers.set(NEWS, json({ unread: 1, latest }))
    const before = reads('/api/tablero/resumen?checklist=checklist-nebuloso')
    await change('z9')
    await until(() => expect(shown).toMatchObject({ unread: true, latest: 'm9' }))
    expect(reads('/api/tablero/resumen?checklist=checklist-nebuloso')).toBe(before + 1)
  })

  it('«te sumó al grupo» también llega', async () => {
    await start()
    answers.set(NEWS, json({ unread: 0, added: { ...latest, id: '+a1' } }))
    await change('z9')
    await until(() => expect(shown).toMatchObject({ unread: false, added: '+a1' }))
  })

  it('de otra parte de la web, nada', async () => {
    await start()
    open()[0]!.says('cambio', { topic: 'otra', id: 'z9' })
    await rest()
    expect(reads(NEWS_URL)).toBe(1)
  })

  it('una ráfaga se junta: no hay una petición por cada aviso', async () => {
    await start()
    const slow = late({ unread: 1, latest })
    answers.set(NEWS, slow.answer)
    for (const id of ['a', 'b', 'c', 'd', 'e']) open()[0]!.says('cambio', { topic: 'tablero', id })
    await rest()
    expect(reads(NEWS_URL)).toBe(2)
    await slow.arrive()
    await rest()
    expect(reads(NEWS_URL)).toBe(3)
  })

  it('al volver de un corte lo relee todo, venga o no un aviso', async () => {
    await start()
    answers.set(NEWS, json({ unread: 2, latest }))
    open()[0]!.says('listo')
    await until(() => expect(shown).toMatchObject({ unread: true, latest: 'm9' }))
  })

  it('con la pestaña tapada no pide nada; al mirarla, sí', async () => {
    await start()
    look('hidden')
    await change('z9')
    expect(reads(NEWS_URL)).toBe(1)
    look('visible')
    await until(() => expect(reads(NEWS_URL)).toBe(2))
  })

  it('al dejarlo, vuelve a valer lo de /api/me', async () => {
    await start()
    answers.set(NEWS, json({ unread: 1, latest }))
    await change('z9')
    await until(() => expect(shown.unread).toBe(true))
    await act(async () => stop())
    expect(shown.unread).toBe(false)
  })
})

describe('con la conversación abierta', () => {
  it('el mensaje entra solo, queda leído y solo entonces se pregunta qué falta', async () => {
    await openThread()
    await start()
    const read = late(null, 204)
    answers.set(SEEN, read.answer)
    answers.set(POST, thread([hers, news('m2', 'Ya voy para allá.')], {}, { unread: true }))
    await change('a1')
    await says('Ya voy para allá.')
    expect(seen().at(-1)![1]).toEqual({ until: '2026-12-23T13:00:00.000Z' })
    expect(reads(NEWS_URL)).toBe(1)
    await read.arrive()
    await until(() => expect(reads(NEWS_URL)).toBe(2))
    expect(shown.unread).toBe(false)
  })

  it('leerla no apaga el punto de otra que sigue sin leer, ni un momento', async () => {
    await openThread()
    answers.set(NEWS, json({ unread: 1, latest }))
    await start({ unread: 1, latest: latest })
    answers.set(POST, thread([hers, news('m2', 'Hola otra vez.')], {}, { unread: true }))
    await change('a1')
    await says('Hola otra vez.')
    await until(() => expect(reads(NEWS_URL)).toBe(2))
    expect(dots).toEqual([true])
  })

  it('si no se pudo dar por leída, no pregunta: saldría un aviso de lo que ya se ve', async () => {
    await openThread()
    await start()
    answers.set(SEEN, json({ error: 'x' }, 500))
    answers.set(POST, thread([hers, news('m2', 'Ya voy.')], {}, { unread: true }))
    await change('a1')
    await says('Ya voy.')
    await rest(20)
    expect(reads(NEWS_URL)).toBe(1)
  })

  it('lo que falló se repite entero, aunque entretanto falle también lo de otra', async () => {
    // Los reintentos, sin esperar segundos de verdad.
    const real = globalThis.setTimeout
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((run: () => void, ms = 0, ...rest: []) =>
      real(run, ms === 5000 ? 200 : ms, ...rest)) as typeof setTimeout)
    await openThread()
    await start()
    answers.set(POST, json({ error: 'x' }, 500))
    answers.set(NEWS, json({ error: 'x' }, 500))
    await change('a1')
    await change('z9')
    answers.set(POST, thread([hers, news('m2', 'Ya voy.')], {}, { unread: true }))
    answers.set(NEWS, json({ unread: 0 }))
    await until(() => expect(panel()!.textContent).toContain('Ya voy.'))
  })

  it('un cambio de otra no la relee', async () => {
    await openThread()
    await start()
    const before = reads('/api/tablero/a1')
    await change('z9')
    await until(() => expect(reads(NEWS_URL)).toBe(2))
    expect(reads('/api/tablero/a1')).toBe(before)
  })

  it('con el panel cerrado no la da por leída', async () => {
    await openThread()
    await start()
    await press(inPanel('Cerrar'))
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([] as never)
    answers.set(POST, thread([hers, news('m2', 'Ya voy.')], {}, { unread: true }))
    answers.set(NEWS, json({ unread: 1, latest: { ...latest, post: 'a1' } }))
    await change('a1')
    await until(() => expect(shown).toMatchObject({ unread: true, latest: 'm9' }))
    expect(seen()).toHaveLength(0)
  })

  it('cerrada mientras llegaba, tampoco', async () => {
    await openThread()
    await start()
    const slow = late({
      post: boardPost({ inside: true, unread: true }),
      conversation: boardConversation({ messages: [hers, news('m2', 'Ya voy.')] }),
    })
    answers.set(POST, slow.answer)
    await change('a1')
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([] as never)
    await slow.arrive()
    await rest()
    expect(seen()).toHaveLength(0)
  })

  it('lo pedido antes de enviar no borra lo que se acaba de enviar', async () => {
    await openThread()
    await start()
    const old = late({
      post: boardPost({ inside: true }),
      conversation: boardConversation({ messages: [hers] }),
    })
    answers.set(POST, old.answer)
    await change('a1')
    const mine = boardMessage({
      id: 'm3',
      mine: true,
      body: 'Mi respuesta.',
      createdAt: '2026-12-23T14:00:00.000Z',
    })
    const both = {
      post: boardPost({ inside: true }),
      conversation: boardConversation({ messages: [hers, mine] }),
    }
    answers.set('POST /api/tablero/a1/mensajes', json({ id: 'a1', ...both }, 201))
    await type(panel()!.querySelector('textarea')!, 'Mi respuesta.')
    await press(inPanel('Enviar'))
    await says('Mi respuesta.')
    answers.set(POST, json(both))
    await old.arrive()
    await rest()
    expect(panel()!.querySelector('.tb-msgs')!.textContent).toContain('Mi respuesta.')
  })

  it('la respuesta de un envío que no trae lo último que llegó se vuelve a pedir', async () => {
    await openThread()
    await start()
    const mine = boardMessage({
      id: 'm2',
      mine: true,
      body: 'Mi respuesta.',
      createdAt: '2026-12-23T12:59:00.000Z',
    })
    const post = boardPost({ inside: true })
    const answer = late(
      { id: 'a1', post, conversation: boardConversation({ messages: [hers, mine] }) },
      201,
    )
    answers.set('POST /api/tablero/a1/mensajes', answer.answer)
    await type(panel()!.querySelector('textarea')!, 'Mi respuesta.')
    await press(inPanel('Enviar'))
    answers.set(POST, thread([hers, mine, news('m3', 'A la vez.')]))
    await change('a1')
    await says('A la vez.')
    await answer.arrive()
    await rest()
    const text = panel()!.querySelector('.tb-msgs')!.textContent
    expect(text).toContain('Mi respuesta.')
    expect(text).toContain('A la vez.')
  })

  it('si no se ve el final, lo dice; si se ve, lo sigue', async () => {
    await openThread()
    await start()
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView')
    const box = vi.spyOn(Element.prototype, 'getBoundingClientRect')
    box.mockReturnValue({ top: innerHeight + 200 } as DOMRect)
    answers.set(POST, thread([hers, news('m2', 'Uno.')]))
    await change('a1')
    await says('Hay un mensaje nuevo más abajo.')
    expect(scrolled).not.toHaveBeenCalled()

    box.mockReturnValue({ top: 100 } as DOMRect)
    const two = boardMessage({ id: 'm3', body: 'Dos.', createdAt: '2026-12-23T13:01:00.000Z' })
    answers.set(POST, thread([hers, news('m2', 'Uno.'), two]))
    await change('a1')
    await says('Dos.')
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ block: 'nearest', behavior: 'smooth' })
  })

  it('no toca lo que se está escribiendo', async () => {
    await openThread()
    await start()
    const field = panel()!.querySelector('textarea')!
    await type(field, 'A medias')
    field.focus()
    answers.set(POST, thread([hers, news('m2', 'Uno.')]))
    await change('a1')
    await says('Uno.')
    expect(panel()!.querySelector('textarea')).toBe(field)
    expect(field.value).toBe('A medias')
    expect(document.activeElement).toBe(field)
  })
})

describe('la lista', () => {
  it('se pone al día sola', async () => {
    await openPanel()
    await says('Kiwi')
    await start()
    answers.set(
      'GET /api/tablero?',
      json({ posts: [boardPost({ inside: true, body: 'Ya somos tres.' })], next: null }),
    )
    await change('a1')
    await says('Ya somos tres.')
  })

  it('con «Ver más» pulsado no se lleva lo de debajo', async () => {
    answers.set('GET /api/tablero?', json({ posts: [boardPost({ inside: true })], next: 'c1' }))
    await openPanel()
    await says('Kiwi')
    const list = asked.filter((url) => url.startsWith('/api/tablero?')).at(-1)!
    answers.set(
      `GET ${list}&cursor`,
      json({ posts: [boardPost({ id: 'a2', body: 'El de abajo.' })], next: null }),
    )
    await press(inPanel('Ver más anuncios'))
    await says('El de abajo.')
    await start()
    const before = asked.length
    await change('a1')
    await until(() => expect(reads(NEWS_URL)).toBe(2))
    expect(asked.slice(before).filter((url) => url.startsWith('/api/tablero?'))).toEqual([])
    expect(panel()!.textContent).toContain('El de abajo.')
  })
})
