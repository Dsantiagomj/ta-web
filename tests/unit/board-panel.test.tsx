// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BoardPerson, BoardPost, Conversation } from '@/components/board/types'

import { boardConversation, boardMessage, boardPost } from './board-fixtures'
import {
  answers,
  asked,
  button,
  checklist,
  inPanel,
  json,
  key,
  late,
  LIN,
  mount,
  openPanel,
  panel,
  PLACE,
  press,
  says,
  sent,
  serve,
  type,
  unmount,
} from './board-harness'

// Un anuncio con su conversación, publicar, reportar, bloquear y quitar del grupo, en el panel del
// tablero (C1; DESIGN.md, Notice board).

// Los trozos que bajan aparte, ya en memoria: con la máquina cargada, la primera vez tardan.
beforeAll(() =>
  Promise.all([
    import('@/components/board/BoardPanel'),
    import('@/components/board/Thread'),
    import('@/components/board/PostForm'),
    import('@/components/board/ReportDialog'),
  ]),
)
beforeEach(() => {
  sessionStorage.clear()
  serve()
})
afterEach(unmount)

const POST = 'GET /api/tablero/a1'
const $ = <T extends Element = HTMLElement>(selector: string) => panel()!.querySelector<T>(selector)
const heading = () => $('h2')!.textContent
const message = () => $<HTMLTextAreaElement>('textarea')!
const level = () => $<HTMLInputElement>('.tb-input--n')
const alertText = () => $('[role="alert"]')?.textContent
const toast = () => document.querySelector('.toast[data-visible]')?.textContent ?? ''
const option = (name: string) =>
  [...panel()!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
    (one) => one.textContent === name,
  )

/** Lo que manda el servidor de un anuncio; las escrituras responden lo mismo con su `id`. */
function detail(post: Partial<BoardPost> = {}, conversation: Partial<Conversation> | null = null) {
  return {
    id: 'a1',
    post: boardPost({ inside: conversation !== null, ...post }),
    conversation: conversation && boardConversation(conversation),
  }
}
/** Abre el anuncio de Kiwi desde la lista. */
async function openPost(...args: Parameters<typeof detail>) {
  answers.set(POST, json(detail(...args)))
  await openPanel()
  await says('Kiwi')
  await press(inPanel('Kiwi'))
  // La lista, escondida debajo, dice lo mismo: se espera a la conversación, que baja aparte.
  await vi.waitFor(async () => {
    await act(() => new Promise((done) => setTimeout(done, 5)))
    expect($('.tb-panel__b:not([hidden])')?.textContent).toContain('Caduca en 3 días')
  })
}
/** El anuncio de Lin en este paso, al que se llega directo. */
const MINE = {
  mine: true,
  author: { id: 'lin', name: 'Lin', breed: 'Sram', head: null, level: 200 },
} as const
async function openMine(post: Partial<BoardPost>, conversation: Partial<Conversation>) {
  answers.set(
    'GET /api/tablero?',
    json({ posts: [boardPost({ ...MINE, inside: true })], next: null, place: PLACE }),
  )
  answers.set(POST, json(detail({ ...MINE, ...post }, conversation)))
  await mount(checklist, { premium: true })
  await openPanel()
  await says('Tú, con Lin')
}
const bruma = boardMessage().author

describe('un anuncio de otra persona', () => {
  it('se abre desde la lista con el foco en el título, y volver lo devuelve a su fila', async () => {
    await mount(checklist)
    await openPost()
    expect(heading()).toBe('Anuncio')
    expect(document.activeElement).toBe($('h2'))
    expect(panel()!.textContent).toContain('Van Kiwi y Bruma')
    expect(panel()!.textContent).toContain('Nadie ha respondido todavía.')
    await press(inPanel('Volver a los anuncios'))
    expect(heading()).toBe('Buscar gente')
    expect(document.activeElement).toBe(inPanel('Kiwi'))
  })

  it('la primera respuesta lleva el personaje y su nivel, que ya sale puesto', async () => {
    await mount(checklist)
    await openPost()
    expect(level()?.value).toBe('200')
    expect(panel()!.textContent).toContain('Respondes como Lin')
    expect(inPanel('Responder').disabled).toBe(true)
    await type(message(), 'Me apunto')
    const mine = boardMessage({ mine: true, author: MINE.author, body: 'Me apunto' })
    answers.set('POST /api/tablero/a1/mensajes', json(detail({}, { messages: [mine] }), 201))
    await press(inPanel('Responder'))
    expect(sent[0]).toEqual([
      'POST /api/tablero/a1/mensajes',
      { body: 'Me apunto', profileId: 'lin', level: 200 },
    ])
    expect(heading()).toBe('Conversación')
    expect(toast()).toBe('Kiwi lo verá al entrar en la web. Te avisamos cuando conteste.')
    expect(message().value).toBe('')
    expect(document.activeElement).toBe(message())
    // Ya dentro, no hay nada que elegir: sigue con el mismo personaje.
    expect(level()).toBeNull()
    expect(panel()!.textContent).toContain('Escribes como Lin')
    await type(message(), 'Otra cosa')
    await press(inPanel('Enviar'))
    expect(sent.at(-1)).toEqual(['POST /api/tablero/a1/mensajes', { body: 'Otra cosa' }])
  })

  it('sin nivel lo pide, y lo dicho queda para el siguiente', async () => {
    await mount(checklist, { levels: {} })
    await openPost()
    await type(message(), 'Me apunto')
    await press(inPanel('Responder'))
    expect(alertText()).toBe('Pon tu nivel, de 1 a 200.')
    expect(sent).toEqual([])
    await type(level()!, '186')
    answers.set('POST /api/tablero/a1/mensajes', json({ id: 'a1' }, 201))
    await press(inPanel('Responder'))
    expect(sent[0]?.[1]).toMatchObject({ level: 186 })
    // No se pudo releer lo escrito: se vuelve a pedir, y no se envía otra vez.
    expect(asked.filter((url) => url === '/api/tablero/a1')).toHaveLength(2)
    expect(sent).toHaveLength(1)
    expect(level()?.value).toBe('186')
  })

  it('el nivel va de 1 a 200: solo cifras, y avisa al escribir sin cambiar lo escrito', async () => {
    await mount(checklist, { levels: {} })
    await openPost()
    expect(panel()!.textContent).toContain('Tu nivel, de 1 a 200')
    const bad = () => level()!.getAttribute('aria-invalid') === 'true'
    expect(bad()).toBe(false)
    for (const [value, wrong] of [
      ['0', true],
      ['1', false],
      ['200', false],
      ['201', true],
      ['2000', true],
    ] as const) {
      await type(level()!, value)
      expect([value, level()!.value, bad()]).toEqual([value, value, wrong])
      expect(alertText()).toBe(wrong ? 'Pon tu nivel, de 1 a 200.' : undefined)
    }
    await type(level()!, '20')
    for (const value of ['20a', '2.5', '-20']) await type(level()!, value)
    expect(level()!.value).toBe('20')
  })

  it('«Quiero unirme» manda un mensaje ya escrito, y dice que falta que lo sumen', async () => {
    await mount(checklist, { levels: {} })
    await openPost()
    expect(panel()!.textContent).toContain('Si Kiwi te suma, ocupas una plaza del grupo.')
    // Lo que falta se pide igual que al responder.
    await press(inPanel('Quiero unirme'))
    expect(alertText()).toBe('Pon tu nivel, de 1 a 200.')
    expect(sent).toEqual([])
    await type(level()!, '190')
    await type(message(), 'Llevo un sram')
    const mine = boardMessage({ mine: true, author: MINE.author, body: 'Quiero unirme al grupo.' })
    const slow = late(detail({}, { messages: [mine], asked: true }), 201)
    answers.set('POST /api/tablero/a1/mensajes', slow.answer)
    await press(inPanel('Quiero unirme'))
    await press(inPanel('Quiero unirme'))
    await slow.arrive()
    expect(sent).toEqual([
      [
        'POST /api/tablero/a1/mensajes',
        { body: 'Quiero unirme al grupo.', profileId: 'lin', level: 190 },
      ],
    ])
    expect(panel()!.textContent).toContain(
      'Le pediste a Kiwi unirte al grupo. Te avisamos cuando te sume.',
    )
    expect(inPanel('Quiero unirme')).toBeUndefined()
    // Lo que se estaba escribiendo sigue ahí, y el foco no abre el teclado del móvil.
    expect(message().value).toBe('Llevo un sram')
    expect(document.activeElement).toBe($('h3'))
  })

  it('quien lo pidió lo sigue leyendo aunque su mensaje quede en una página anterior', async () => {
    await mount(checklist)
    await openPost({}, { messages: [boardMessage()], before: 'c', asked: true })
    expect(panel()!.textContent).toContain('Le pediste a Kiwi unirte al grupo.')
  })

  it('quien respondió con sus palabras lee que ya lo pueden sumar; ya sumado, nada', async () => {
    await mount(checklist)
    const mine = boardMessage({ mine: true, author: MINE.author, body: '¿A qué hora?' })
    const pending = 'Kiwi ya puede sumarte al grupo. Si lo hace, te avisamos.'
    await openPost({}, { messages: [mine] })
    expect(panel()!.textContent).toContain(pending)
    answers.set(POST, json(detail({ joined: [MINE.author] }, { messages: [mine] })))
    await press(inPanel('Volver a los anuncios'))
    await press(inPanel('Kiwi'))
    await says('¿A qué hora?')
    expect(panel()!.textContent).not.toContain('sumarte')
  })

  it('al leer que lo sumaron queda leído, aunque nadie haya escrito después', async () => {
    await mount(checklist)
    answers.set('POST /api/tablero/a1/visto', json(null, 204))
    const at = '2026-12-23T13:00:00.000Z'
    const other = { person: bruma, at: '2026-12-23T14:00:00.000Z' }
    await openPost({}, { joined: [other] })
    // Que sumen a otra persona no es suyo.
    expect(sent).toEqual([])
    const joined = [{ person: MINE.author, at }, other]
    answers.set(POST, json(detail({}, { joined })))
    await press(inPanel('Volver a los anuncios'))
    await press(inPanel('Kiwi'))
    await says('Kiwi te sumó al grupo')
    expect(sent).toEqual([['POST /api/tablero/a1/visto', { until: at }]])
  })

  it('un personaje sin servidor lo elige antes, y se guarda con él', async () => {
    await mount(checklist, { profiles: [{ ...LIN, server: null }] })
    await openPost()
    await type(message(), 'Me apunto')
    await press(inPanel('Responder'))
    expect(alertText()).toBe('Elige el servidor de tu personaje.')
    await type($('.tb-sel select')!, 'Rafal')
    answers.set('PATCH /api/personajes/lin', json({ profile: {} }))
    answers.set('POST /api/tablero/a1/mensajes', json({}, 500))
    await press(inPanel('Responder'))
    expect(sent.map(([to, body]) => [to, body])).toEqual([
      ['PATCH /api/personajes/lin', { server: 'Rafal' }],
      ['POST /api/tablero/a1/mensajes', { body: 'Me apunto', profileId: 'lin', level: 200 }],
    ])
    // Falló, pero el servidor ya está guardado y el mensaje sigue ahí.
    expect(alertText()).toBe('No se pudo enviar. Tu mensaje sigue aquí: prueba otra vez.')
    expect($('.tb-sel select')).toBeNull()
    expect(message().value).toBe('Me apunto')
  })

  it('con varios personajes se elige con cuál, y cambia su nivel', async () => {
    const nox = { ...LIN, id: 'nox', name: 'Nox', isDefault: false }
    const plain = { ...LIN, id: 'x', name: 'Sin clase', isDefault: false, breedId: null }
    await mount(checklist, { profiles: [LIN, nox, plain], levels: { lin: 200, nox: 50 } })
    await openPost()
    const select = $<HTMLSelectElement>('.tb-sel select')!
    expect([...select.options].map((one) => one.text)).toEqual(['Lin · Sram', 'Nox · Sram'])
    await type(select, 'nox')
    expect(level()?.value).toBe('50')
    expect(panel()!.textContent).toContain('Respondes como Nox')
  })

  it('sin ninguna clase no puede escribir, y dice a dónde ir', async () => {
    await mount(checklist, { profiles: [{ ...LIN, breedId: null }] })
    await openPost()
    expect(panel()!.querySelector('textarea')).toBeNull()
    expect($<HTMLAnchorElement>('.tb-note a')?.getAttribute('href')).toBe('/cuenta/personaje')
  })

  it('si ya escribía con otro personaje, lo explica y relee la conversación', async () => {
    await mount(checklist)
    await openPost()
    await type(message(), 'Me apunto')
    answers.set('POST /api/tablero/a1/mensajes', json({ error: 'character_fixed' }, 409))
    const mine = boardMessage({ mine: true, author: { ...MINE.author, name: 'Nox' } })
    answers.set(POST, json(detail({}, { messages: [mine] })))
    await press(inPanel('Responder'))
    await says('Escribes como Nox')
    expect(alertText()).toContain('Ya escribes aquí con otro de tus personajes')
    expect(message().value).toBe('Me apunto')
  })

  it('completo o borrado mientras tanto: ya no deja escribir', async () => {
    await mount(checklist)
    await openPost()
    await type(message(), 'Me apunto')
    answers.set('POST /api/tablero/a1/mensajes', json({ error: 'full' }, 409))
    answers.set(POST, json(detail({ state: 'full', missing: 0 })))
    await press(inPanel('Responder'))
    await says('Grupo completo.')
    expect(panel()!.querySelector('textarea')).toBeNull()
    answers.set(POST, json({ error: 'not_found' }, 404))
    await press(inPanel('Volver a los anuncios'))
    await press(inPanel('Kiwi'))
    await says('Este anuncio ya no está.')
  })

  it('lo escrito a medias sigue ahí al volver', async () => {
    await mount(checklist)
    await openPost()
    await type(message(), 'A medias')
    await press(inPanel('Volver a los anuncios'))
    await press(inPanel('Kiwi'))
    await says('Caduca en 3 días')
    expect(message().value).toBe('A medias')
    await type(message(), '')
  })

  it('si no carga, deja reintentar', async () => {
    await mount(checklist)
    answers.set(POST, json({}, 500))
    await openPanel()
    await says('Kiwi')
    await press(inPanel('Kiwi'))
    await says('No se pudo cargar el anuncio.')
    answers.set(POST, json(detail()))
    await press(inPanel('Reintentar'))
    await says('Caduca en 3 días')
  })
})

describe('la conversación', () => {
  it('lo nuevo va tras su línea y queda leído hasta el último mensaje', async () => {
    await mount(checklist, { unread: 1 })
    answers.set('POST /api/tablero/a1/visto', json(null, 204))
    await openPost({ unread: true }, { lastReadAt: '2026-12-23T10:30:00.000Z' })
    expect($('.tb-new')?.nextElementSibling?.textContent).toContain('Yo puedo hoy')
    expect(sent).toEqual([['POST /api/tablero/a1/visto', { until: boardMessage().createdAt }]])
    // El botón y el punto de «Los míos» se ponen al día.
    expect(asked.filter((url) => url.includes('/resumen'))).toHaveLength(2)
    await press(inPanel('Volver a los anuncios'))
    expect($('.tb-seg .tb-dot')).toBeNull()
  })

  it('ya leída no se marca otra vez', async () => {
    await mount(checklist)
    await openPost({}, {})
    expect(sent).toEqual([])
    expect($('.tb-new')).toBeNull()
  })

  it('carga los mensajes anteriores encima', async () => {
    await mount(checklist)
    await openPost({}, { before: 'cursor' })
    const first = boardMessage({
      id: 'm0',
      body: 'El primero',
      createdAt: '2026-12-23T09:00:00.000Z',
    })
    answers.set(`${POST}?before=cursor`, json(detail({}, { messages: [first] })))
    await press(inPanel('Ver mensajes anteriores'))
    await says('El primero')
    expect([...panel()!.querySelectorAll('.tb-msg__b')].map((one) => one.textContent)).toEqual([
      'El primero',
      'Yo puedo hoy desde las 22 h.',
    ])
    expect(inPanel('Ver mensajes anteriores')).toBeUndefined()
  })

  describe('si algo cambia mientras llegan los anteriores', () => {
    const FIRST = { id: 'm0', body: 'El primero', createdAt: '2026-12-23T09:00:00.000Z' }
    const NEW = { id: 'm2', body: 'Voy ya', createdAt: '2026-12-23T12:30:00.000Z', mine: true }
    const bodies = () => [...panel()!.querySelectorAll('.tb-msg__b')].map((one) => one.textContent)

    it.each([
      ['llegan después', true],
      ['llegan antes', false],
    ])('lo enviado y los anteriores se ven los dos: %s', async (_, after) => {
      await mount(checklist)
      await openPost({}, { before: 'cursor' })
      const older = late(detail({}, { messages: [boardMessage(FIRST)] }))
      const both = [boardMessage(), boardMessage(NEW)]
      const answer = late(detail({ state: 'full' }, { before: 'cursor', messages: both }), 201)
      answers.set(`${POST}?before=cursor`, older.answer)
      answers.set('POST /api/tablero/a1/mensajes', answer.answer)
      await type(message(), 'Voy ya')
      await press(inPanel('Ver mensajes anteriores'))
      await press(inPanel('Enviar'))
      for (const one of after ? [answer, older] : [older, answer]) await one.arrive()
      expect(bodies()).toEqual(['El primero', 'Yo puedo hoy desde las 22 h.', 'Voy ya'])
      expect(inPanel('Ver mensajes anteriores')).toBeUndefined()
    })

    it.each([
      ['no vuelven', 200],
      ['no dejan su error en la conversación nueva', 500],
    ])('los de quien se acaba de bloquear %s', async (_, status) => {
      await mount(checklist)
      const mine = boardMessage({ ...NEW, createdAt: '2026-12-23T11:00:00.000Z' })
      await openPost({}, { before: 'cursor', messages: [mine, boardMessage()] })
      const older = late(detail({}, { messages: [boardMessage(FIRST)] }), status)
      answers.set(`${POST}?before=cursor`, older.answer)
      await press(inPanel('Ver mensajes anteriores'))
      await press(option('Bloquear a Bruma')!)
      answers.set('PUT /api/tablero/bloqueos/bruma', json(null, 204))
      answers.set(POST, json(detail({ joined: [] }, { before: 'cursor', messages: [mine] })))
      await press(inPanel('Bloquear'))
      await older.arrive()
      expect(bodies()).toEqual(['Voy ya'])
      expect(alertText()).toBeUndefined()
      expect(inPanel('Ver mensajes anteriores')).toBeDefined()
    })
  })

  it('caducado, se lee pero no se escribe', async () => {
    await mount(checklist)
    answers.set(POST, json(detail({ state: 'expired' }, {})))
    await openPanel()
    await says('Kiwi')
    await press(inPanel('Kiwi'))
    await says('Este anuncio caducó.')
    expect(panel()!.querySelector('textarea')).toBeNull()
    expect(inPanel('Publicar otra vez')).toBeUndefined()
  })

  it.each([
    ['open', 'Puedes seguir escribiendo mientras el anuncio esté abierto.', true],
    ['full', 'puedes leer la conversación, pero no escribir.', false],
  ] as const)('quien salió del grupo, con el anuncio %s: «%s»', async (state, text, writes) => {
    await mount(checklist)
    answers.set(
      POST,
      json(detail({ state }, { removed: true, left: ['2026-12-23T11:30:00.000Z'] })),
    )
    await openPanel()
    await says('Kiwi')
    await press(inPanel('Kiwi'))
    await says(text)
    expect(panel()!.textContent).toContain('El grupo cambió: quedó una plaza libre')
    expect(panel()!.querySelector('textarea') !== null).toBe(writes)
  })
})

describe('el anuncio propio', () => {
  const nara = { id: 'nara', name: 'Nara', breed: 'Ocra', head: null, level: 200 }
  const extra = (id: string, name: string) => ({ ...nara, id, name })
  const wrote = (person: BoardPerson) => ({ ...person, asked: false })

  it('en la tarjeta se ve quién quiere unirse y quién escribió, y se suma desde ahí', async () => {
    // El mensaje de Nara quedó en una página anterior.
    const messages = [boardMessage({ id: 'm3' })]
    await openMine(
      { joined: [], waiting: [{ ...nara, asked: true }, wrote(bruma)] },
      { messages, before: 'c' },
    )
    const list = () => $('[aria-label="Puedes sumar al grupo"]')
    // Sin la inicial de la cara.
    expect([...list()!.querySelectorAll('li')].map((one) => one.textContent!.slice(1))).toEqual([
      'Nara quiere unirseOcra · Niv. 200Sumar a Nara',
      'Bruma te escribióSadida · Niv. 198Sumar a Bruma',
    ])
    answers.set(
      'PATCH /api/tablero/a1',
      json(detail({ ...MINE, joined: [nara], waiting: [wrote(bruma)] }, { messages })),
    )
    await press(list()!.querySelector('button')!)
    expect(sent.at(-1)).toEqual(['PATCH /api/tablero/a1', { action: 'join', personId: 'nara' }])
    expect(toast()).toBe('Nara va contigo.')
    expect(list()!.textContent).not.toContain('Nara')
  })

  it('se abre por la tarjeta si alguien espera, salvo que haya algo nuevo tras lo leído', async () => {
    const scrolled: string[] = []
    const spy = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
    ) {
      scrolled.push(this.className)
    })
    const unread = { lastReadAt: '2026-12-23T10:30:00.000Z' }
    const read = boardMessage({ id: 'm0', mine: true, createdAt: '2026-12-23T10:15:00.000Z' })
    for (const [waiting, conversation, target] of [
      [[wrote(bruma)], {}, undefined],
      [[wrote(bruma)], unread, undefined],
      [[wrote(bruma)], { ...unread, messages: [read, boardMessage()] }, 'tb-new'],
      [[], {}, 'tb-msg'],
    ] as const) {
      scrolled.length = 0
      await openMine({ joined: [], waiting: [...waiting] }, conversation as Partial<Conversation>)
      expect(scrolled.at(-1)).toBe(target)
      await unmount()
      serve()
    }
    spy.mockRestore()
    await mount(checklist)
  })

  it('con mucha gente, la tarjeta enseña a quien escribió antes y dice dónde está el resto', async () => {
    const waiting = [nara, bruma, extra('tilo', 'Tilo'), extra('rux', 'Rux')].map(wrote)
    await openMine({ joined: [], waiting }, {})
    const list = $('[aria-label="Puedes sumar al grupo"]')!
    expect(list.querySelectorAll('button')).toHaveLength(3)
    expect(list.textContent).toContain('También te escribió más gente: está en la conversación.')
    expect(list.textContent).not.toContain('Rux')
  })

  it('el botón lleva directo a él, y suma a quien respondió', async () => {
    await openMine({ joined: [], missing: 3 }, {})
    expect(heading()).toBe('Conversación')
    expect(panel()!.textContent).toContain('Vas tú')
    const joined = [{ person: bruma, at: '2026-12-23T12:00:00.000Z' }]
    answers.set('PATCH /api/tablero/a1', json(detail({ ...MINE }, { joined })))
    await press(inPanel('Sumar a Bruma'))
    expect(sent).toEqual([['PATCH /api/tablero/a1', { action: 'join', personId: 'bruma' }]])
    expect(toast()).toBe('Bruma va contigo.')
    expect(panel()!.textContent).toContain('Sumaste a Bruma al grupo')
    expect(inPanel('Sumar a Bruma')).toBeUndefined()
  })

  it('quitar a alguien lo pregunta, y Escape cancela sin cerrar el panel', async () => {
    await openMine({}, {})
    await press(option('Quitar a Bruma del grupo')!)
    expect($('.tb-ask')?.textContent).toContain(
      '¿Quitar a Bruma del grupo? Su plaza queda libre y puede seguir escribiendo',
    )
    expect(document.activeElement).toBe(inPanel('Cancelar'))
    await key('Escape')
    expect($('.tb-ask')).toBeNull()
    expect(panel()!.open).toBe(true)
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Más opciones: tu anuncio')
    expect(sent).toEqual([])

    await press(option('Quitar a Bruma del grupo')!)
    const left = ['2026-12-23T12:30:00.000Z']
    answers.set(
      'PATCH /api/tablero/a1',
      json(detail({ ...MINE, joined: [], missing: 3 }, { left })),
    )
    await press(inPanel('Quitar'))
    expect(sent).toEqual([['PATCH /api/tablero/a1', { action: 'remove', personId: 'bruma' }]])
    expect(toast()).toBe('Bruma ya no va en el grupo.')
    expect(panel()!.textContent).toContain('El grupo cambió: quedó una plaza libre')
    expect(option('Quitar a Bruma del grupo')).toBeUndefined()
    // Puede volver a entrar.
    expect(inPanel('Sumar a Bruma')).toBeDefined()
  })

  it('completo con una plaza libre lo dice y ofrece abrirlo ahí mismo', async () => {
    await openMine({ state: 'full', missing: 1 }, { left: ['2026-12-23T11:30:00.000Z'] })
    expect(panel()!.textContent).toContain('aunque quedó una plaza libre')
    await press(option('Quitar a Bruma del grupo')!)
    expect($('.tb-ask')?.textContent).toContain('El grupo sigue completo hasta que lo abras')
    await press(inPanel('Cancelar'))
    answers.set('PATCH /api/tablero/a1', json(detail({ ...MINE }, {})))
    await press(inPanel('Volver a abrir'))
    expect(sent).toEqual([['PATCH /api/tablero/a1', { action: 'reopen' }]])
    expect(inPanel('Grupo completo')).toBeDefined()
  })

  it('completo con gente de fuera, no habla de plazas libres', async () => {
    await openMine({ state: 'full', joined: [], missing: 3 }, { messages: [] })
    expect(panel()!.textContent).toContain('Si todavía te falta alguien, ábrelo otra vez.')
    expect(panel()!.textContent).not.toContain('plaza libre')
  })

  it('renovarlo solo sale con Premium, y borrarlo vuelve a la lista', async () => {
    await openMine({}, {})
    expect(option('Renovar 3 días más')).toBeDefined()
    await press(option('Borrar anuncio')!)
    answers.set('DELETE /api/tablero/a1', json(null, 204))
    answers.set('GET /api/tablero?', json({ posts: [], next: null, place: PLACE }))
    await press(inPanel('Borrar'))
    expect(toast()).toBe('Anuncio borrado.')
    expect(heading()).toBe('Buscar gente')
    await says('Todavía nadie busca gente para este paso.')
  })

  it('si no se pudo, lo dice y no cambia nada', async () => {
    await openMine({}, {})
    answers.set('PATCH /api/tablero/a1', json({}, 500))
    await press(option('Renovar 3 días más')!)
    expect(alertText()).toBe('No se pudo guardar. Prueba otra vez.')
    expect(toast()).toBe('')
  })
})

describe('reportar y bloquear', () => {
  const dialog = () => $<HTMLDialogElement>('dialog.tb-dlg')

  it('un mensaje: hace falta un motivo, y queda como reportado', async () => {
    await mount(checklist)
    await openPost({}, {})
    await press(option('Reportar')!)
    await says('Reportar mensaje')
    expect(dialog()?.open).toBe(true)
    expect(dialog()?.textContent).toContain('De Bruma: «Yo puedo hoy desde las 22 h.»')
    // En una conversación de dos se deduce quién reportó: no se promete lo contrario.
    expect(dialog()?.textContent).toContain('si solo están ustedes dos, podría deducirlo.')
    expect(inPanel('Reportar').getAttribute('role')).toBe('menuitem')
    const send = dialog()!.querySelector<HTMLButtonElement>('[type="submit"]')!
    expect(send.disabled).toBe(true)
    await press(dialog()!.querySelectorAll('input')[1]!)
    answers.set('POST /api/tablero/a1/reporte', json(null, 204))
    answers.set(POST, json(detail({}, { messages: [boardMessage({ reported: true })] })))
    await press(send)
    expect(sent).toEqual([
      ['POST /api/tablero/a1/reporte', { reason: 'offensive', messageId: 'm1' }],
    ])
    expect(dialog()?.open).toBe(false)
    expect(toast()).toBe('Gracias. Torre lo verá en el panel.')
    expect(option('Ya lo reportaste')?.disabled).toBe(true)
  })

  it('Escape cierra solo el diálogo, y el foco vuelve al menú que lo abrió', async () => {
    await mount(checklist)
    await openPost()
    await press(option('Reportar anuncio')!)
    await says('Spam o publicidad')
    // Un anuncio lo lee cualquiera con cuenta.
    expect(dialog()?.textContent).toContain('Quien lo escribió no sabe quién lo reportó.')
    // El navegador avisa con `cancel`, y React lo sube hasta el <dialog> del panel.
    await act(async () => {
      dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
      dialog()!.close()
    })
    expect(dialog()?.open).toBe(false)
    expect(panel()?.open).toBe(true)
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Más opciones: Kiwi')
  })

  it('bloquear a quien publicó vuelve a la lista; no se le dice', async () => {
    await mount(checklist)
    await openPost()
    await press(option('Bloquear a Kiwi')!)
    expect($('.tb-ask')?.textContent).toContain('No se lo decimos.')
    answers.set('PUT /api/tablero/bloqueos/kiwi', json(null, 204))
    answers.set('GET /api/tablero?', json({ posts: [], next: null, place: PLACE }))
    await press(inPanel('Bloquear'))
    expect(sent).toEqual([['PUT /api/tablero/bloqueos/kiwi', undefined]])
    expect(heading()).toBe('Buscar gente')
    expect(toast()).toBe('Bloqueaste a Kiwi. Lo puedes deshacer en Mi cuenta.')
  })

  it('bloquear a otra persona de la conversación quita sus mensajes', async () => {
    await mount(checklist)
    await openPost({}, {})
    const options = [...panel()!.querySelectorAll<HTMLElement>('.tb-msg [role="menuitem"]')]
    await press(options.at(-1)!)
    answers.set('PUT /api/tablero/bloqueos/bruma', json(null, 204))
    answers.set(POST, json(detail({ joined: [] }, { messages: [] })))
    await press(inPanel('Bloquear'))
    expect(heading()).toBe('Conversación')
    expect(panel()!.querySelector('.tb-msg')).toBeNull()
  })
})

describe('publicar', () => {
  const FORM = { kind: 'dungeon', ref: '104', profileId: 'lin', level: 200 }

  it('sin nadie, el formulario ya está ahí; publicado, abre su conversación', async () => {
    answers.set('GET /api/tablero?', json({ posts: [], next: null, place: PLACE }))
    await mount(checklist, { premium: true })
    await openPanel()
    await says('Todavía nadie busca gente para este paso. Publica el primer anuncio.')
    expect(inPanel('Publicar anuncio')).toBeUndefined()
    expect(panel()!.textContent).toContain('Publicas como Lin')
    await press(inPanel('Uno más'))
    await type(message(), 'Esta noche')
    answers.set('POST /api/tablero', json(detail({ ...MINE, joined: [] }, { messages: [] }), 201))
    await press(inPanel('Publicar'))
    expect(sent).toEqual([['POST /api/tablero', { ...FORM, needed: 4, body: 'Esta noche' }]])
    expect(heading()).toBe('Conversación')
    expect(toast()).toBe('Publicado. Te avisamos cuando alguien responda.')
    expect(panel()!.textContent).toContain(
      'Aún no responde nadie. Cuando alguien escriba, te avisamos en la web y desde aquí podrás sumar a esa persona al grupo.',
    )
    expect(asked.filter((url) => url.includes('/resumen'))).toHaveLength(2)
  })

  it('con gente, se llega con el botón de abajo; de 1 a 7, y la misión entera es otra opción', async () => {
    await mount(checklist, { premium: true })
    await openPanel()
    await says('Kiwi')
    await press(inPanel('Publicar anuncio'))
    expect(heading()).toBe('Nuevo anuncio')
    for (let i = 0; i < 9; i++) await press(inPanel('Uno más'))
    expect($('output')?.textContent).toBe('7')
    for (let i = 0; i < 9; i++) await press(inPanel('Uno menos'))
    expect($('output')?.textContent).toBe('1')
    await press(panel()!.querySelectorAll<HTMLElement>('.tb-opt input')[1]!)
    expect(panel()!.textContent).toContain('Sale en la guía de la misión')
    answers.set('POST /api/tablero', json({ error: 'too_many_open' }, 409))
    await press(inPanel('Publicar'))
    expect(sent[0]?.[1]).toMatchObject({ kind: 'quest', ref: '1601', needed: 1 })
    expect(alertText()).toContain('Ya tienes 5 anuncios abiertos.')
  })

  it('si ya tiene uno para lo mismo, lleva a él', async () => {
    await mount(checklist, { premium: true })
    await openPanel()
    await says('Kiwi')
    await press(inPanel('Publicar anuncio'))
    answers.set('POST /api/tablero', json({ error: 'already_posted', post: 'a9' }, 409))
    await press(inPanel('Publicar'))
    await says('Ya tienes un anuncio para esto.')
    expect(inPanel('Publicar')).toBeUndefined()
    answers.set('GET /api/tablero/a9', json(detail(MINE, {})))
    await press(inPanel('Abrir tu anuncio'))
    await says('Tú, con Lin')
  })

  it('con una cuenta gratis explica que es de Premium, y deja ver a quién responder', async () => {
    await mount(checklist)
    await openPanel()
    await says('Kiwi')
    await press(inPanel('Publicar anuncio'))
    expect(panel()!.textContent).toContain('Publicar anuncios es de Premium')
    expect($<HTMLAnchorElement>('.tb-gate a')?.getAttribute('href')).toBe('/premium')
    expect(panel()!.querySelector('form')).toBeNull()
    await press(inPanel('Ver quién busca gente'))
    expect(heading()).toBe('Buscar gente')
    expect(button()).not.toBeNull()
  })
})
