import { describe, expect, expectTypeOf, it } from 'vitest'

import { agoText } from '@/components/board/ago'
import { buttonText } from '@/components/board/button-text'
import {
  authorText,
  charactersOf,
  errorText,
  imageSrc,
  leftText,
  mergeConversation,
  personText,
  placeText,
  spotsText,
  targetText,
  teamText,
  timeline,
  writerOf,
} from '@/components/board/logic'
import { formStrings } from '@/components/board/form-strings'
import { quoteText, reportError } from '@/components/board/report-strings'
import { boardStrings } from '@/components/board/strings'
import type {
  BoardPerson,
  BoardPost,
  Conversation,
  PlaceLink,
  PlaceSummary,
  PlaceView,
  WaitingPerson,
} from '@/components/board/types'
import type * as places from '@/lib/board/places'
import type * as store from '@/lib/board/store'
import type { Target } from '@/lib/board/rules'

import { boardConversation, boardMessage, boardPost } from './board-fixtures'

// La lógica del tablero en el navegador (C1; DESIGN.md, Notice board).

const NOW = Date.parse('2026-12-23T12:00:00Z')
const HOUR = 60 * 60_000
const inMs = (ms: number) => new Date(NOW + ms).toISOString()

const step: PlaceLink = {
  kind: 'step',
  checklist: 'Nebuloso',
  step: 9,
  name: 'El rey y yo',
  href: '/checklist-nebuloso#paso-9',
}
const guide: PlaceLink = { kind: 'guide', name: 'El barbero de Anutropía', href: '/el-barbero' }

describe('lo que dice el botón', () => {
  const place = (over: Partial<PlaceSummary> = {}) => ({
    count: 0,
    mine: false,
    unread: false,
    ...over,
  })
  it.each([
    [undefined, 'Buscar gente'],
    [place(), 'Buscar gente'],
    [place({ count: 1 }), 'Alguien busca gente'],
    [place({ count: 3 }), '3 buscan gente'],
    [place({ count: 3, mine: true }), 'Tu anuncio'],
    [place({ count: 1, mine: true, unread: true }), 'Te respondieron'],
    // Una conversación de un anuncio que ya no está a la vista.
    [place({ unread: true }), 'Te respondieron'],
  ])('%o es «%s»', (summary, text) => {
    expect(buttonText(summary)).toBe(text)
  })
})

describe('un anuncio', () => {
  it.each([
    ['open', 3, 'Faltan 3'],
    ['open', 1, 'Falta 1'],
    ['open', 0, 'Completo'],
    ['full', 2, 'Completo'],
    ['expired', 2, 'Caducó'],
  ] as const)('%s con %d plazas: «%s»', (state, missing, text) => {
    expect(spotsText({ state, missing })).toBe(text)
  })

  it.each([
    [71 * HOUR, 'Caduca en 3 días'],
    [26 * HOUR, 'Caduca en 1 día'],
    [23.5 * HOUR, 'Caduca en 23 h'],
    [HOUR / 2, 'Caduca en menos de 1 hora'],
    // Caducó con la lista ya abierta: el servidor lo dirá al pedirla otra vez.
    [-HOUR, null],
  ])('a %d ms de caducar: %s', (left, text) => {
    expect(leftText({ state: 'open', expiresAt: inMs(left) }, NOW)).toBe(text)
  })

  it('completo o caducado no dice cuánto le queda', () => {
    expect(leftText({ state: 'full', expiresAt: inMs(HOUR) }, NOW)).toBeNull()
    expect(leftText({ state: 'expired', expiresAt: inMs(HOUR) }, NOW)).toBeNull()
  })
})

describe('las líneas de quién y de qué', () => {
  const person: BoardPerson = { id: '1', name: 'Kiwi', breed: 'Pandawa', head: null, level: 200 }

  it('la clase y el nivel, y sin ellos nada de más', () => {
    expect(personText(person)).toBe('Pandawa · Niv. 200')
    expect(personText({ ...person, level: null })).toBe('Pandawa')
    expect(personText({ ...person, breed: null, level: null })).toBe('')
    expect(authorText({ ...person, name: 'Lin' })).toBe('Lin, Pandawa 200')
    expect(authorText({ ...person, name: 'Lin', breed: null, level: null })).toBe('Lin')
  })

  it('lo que se busca nombra el paso que lo pide antes que la guía', () => {
    const target = { kind: 'dungeon', ref: '104', name: 'Rey Nidas', level: 200 } as const
    expect(targetText({ ...target, places: [guide, step] })).toBe('Mazmorra · Nebuloso, paso 9')
    expect(targetText({ ...target, places: [guide] })).toBe('Mazmorra · El barbero de Anutropía')
    expect(targetText({ ...target, places: [] })).toBe('Mazmorra')
    // Con la lista de un sitio, el que se está viendo, aunque haya otros antes.
    const other = { ...step, step: 93, href: '/checklist-silvestre#paso-93' }
    expect(targetText({ ...target, places: [other, guide, step] }, step.href)).toBe(
      'Mazmorra · Nebuloso, paso 9',
    )
    expect(targetText({ ...target, places: [step] }, '/otra')).toBe('Mazmorra · Nebuloso, paso 9')
    // La guía de una misión se llama como ella.
    const quest = { ...target, kind: 'quest' as const, name: guide.name }
    expect(targetText({ ...quest, places: [guide] })).toBe('Misión')
    expect(placeText(step)).toBe('Nebuloso, paso 9')
  })

  it('del jefe baja el archivo que basta, no el más grande', () => {
    const image = {
      src: '/a-800.webp',
      width: 800,
      height: 800,
      srcSet: [
        { src: '/a-96.webp', width: 96 },
        { src: '/a-200.webp', width: 200 },
        { src: '/a-800.webp', width: 800 },
      ],
    }
    expect(imageSrc(image, 76)).toBe('/a-200.webp')
    expect(imageSrc({ ...image, srcSet: undefined }, 76)).toBe('/a-800.webp')
  })
})

describe('la conversación', () => {
  const nobody = new Set<string>()
  const at = (hour: number) => `2026-12-23T${hour}:00:00.000Z`
  const lin = { id: 'lin', name: 'Lin', breed: 'Sram', head: null, level: 200 }
  const texts = (conversation: Conversation, post = boardPost(), mine = nobody, seenAt = at(23)) =>
    timeline(conversation, post, mine, seenAt).map((item) =>
      item.kind === 'message' ? item.message.body : item.kind === 'line' ? item.text : 'NUEVO',
    )

  it.each([
    [30_000, 'ahora'],
    [-HOUR, 'ahora'],
    [12 * 60_000, 'hace 12 min'],
    [3 * HOUR, 'hace 3 h'],
    [25 * HOUR, 'ayer'],
    [73 * HOUR, 'hace 3 días'],
  ])('hace %d ms es «%s»', (past, text) => {
    expect(agoText(inMs(-past), NOW)).toBe(text)
  })

  it('dice quién va, y a quien mira le habla de tú', () => {
    expect(teamText(boardPost(), nobody)).toBe('Van Kiwi y Bruma')
    expect(teamText(boardPost({ joined: [] }), nobody)).toBe('Va Kiwi')
    const mine = new Set(['kiwi'])
    expect(teamText(boardPost({ joined: [], mine: true }), mine)).toBe('Vas tú')
    const joined = [...boardPost().joined, lin]
    expect(teamText(boardPost({ joined, mine: true }), mine)).toBe('Van tú, Bruma y Lin')
    expect(teamText(boardPost({ joined }), new Set(['lin']))).toBe('Van Kiwi, Bruma y tú')
  })

  it('cuenta en su sitio quién entra al grupo, y de quien sale no dice quién', () => {
    const conversation = boardConversation({
      messages: [
        boardMessage({ createdAt: at(10), body: 'uno' }),
        boardMessage({ id: 'm2', createdAt: at(14), body: 'dos' }),
      ],
      joined: [{ person: boardMessage().author, at: at(12) }],
      left: [at(13)],
    })
    const gap = 'El grupo cambió: quedó una plaza libre'
    expect(texts(conversation)).toEqual(['uno', 'Kiwi sumó a Bruma al grupo', gap, 'dos'])
    expect(texts(conversation, boardPost({ mine: true }))[1]).toBe('Sumaste a Bruma al grupo')
    expect(texts(conversation, boardPost(), new Set(['bruma']))[1]).toBe('Kiwi te sumó al grupo')
  })

  it('«Nuevo» va antes del primer mensaje de otra persona que no se había leído', () => {
    const messages = [
      boardMessage({ createdAt: at(10), body: 'uno' }),
      boardMessage({ id: 'm2', createdAt: at(12), body: 'mío', mine: true, author: lin }),
      boardMessage({ id: 'm3', createdAt: at(13), body: 'dos' }),
      boardMessage({ id: 'm4', createdAt: at(14), body: 'tres' }),
    ]
    const conversation = boardConversation({ messages })
    expect(texts(conversation, undefined, undefined, at(11))).toEqual([
      'uno',
      'mío',
      'NUEVO',
      'dos',
      'tres',
    ])
    expect(texts(conversation)).not.toContain('NUEVO')
    const last = timeline(conversation, boardPost(), nobody, at(23)).filter(
      (item) => item.kind === 'message' && item.last,
    )
    expect(last.map(({ key }) => key)).toEqual(['m2', 'm4'])
  })

  it('con mensajes anteriores sin cargar, lo del grupo de antes no sale todavía', () => {
    const joined = [{ person: boardMessage().author, at: at(10) }]
    const messages = [boardMessage({ createdAt: at(12), body: 'uno' })]
    expect(texts(boardConversation({ messages, joined, before: 'c' }))).toEqual(['uno'])
    expect(texts(boardConversation({ messages, joined }))).toHaveLength(2)
  })

  it('lo nuevo no pierde los anteriores que ya se cargaron', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => boardMessage({ id }))
    const old = boardConversation({ messages: [a!, b!, c!], before: 'más' })
    const ids = (one: Conversation) => one.messages.map(({ id }) => id).join('')
    const fresh = boardConversation({ messages: [b!, c!, d!], before: 'desde b' })
    expect(ids(mergeConversation(old, fresh))).toBe('abcd')
    expect(mergeConversation(old, fresh).before).toBe('más')
    // Nada en común: hay un hueco en medio, y sus anteriores se piden desde lo nuevo.
    const apart = boardConversation({ messages: [d!], before: 'desde d' })
    expect(mergeConversation(old, apart)).toEqual(apart)
    expect(mergeConversation(null, fresh)).toEqual(fresh)
    // Vino entera sin el primero: el panel lo borró.
    const whole = boardConversation({ messages: fresh.messages, before: null })
    expect(mergeConversation(old, whole)).toEqual(whole)
  })

  it('se escribe con el personaje con el que se entró', () => {
    const conversation = boardConversation()
    expect(writerOf(boardPost({ mine: true }), conversation, [])?.name).toBe('Kiwi')
    expect(writerOf(boardPost(), conversation, [])).toBeNull()
    const answered = boardConversation({ messages: [boardMessage({ mine: true, author: lin })] })
    expect(writerOf(boardPost(), answered, [])?.name).toBe('Lin')
  })
})

describe('los personajes de quien mira', () => {
  it('solo los que tienen clase, con el nivel que ya dijeron', () => {
    const profile = {
      id: 'p1',
      name: 'Lin',
      isDefault: true,
      breedId: 4,
      gender: 'f',
      server: null,
      head: '/x.webp',
      readOnly: false,
    } as const
    const plain = { ...profile, id: 'p2', name: 'Sin clase', breedId: null }
    expect(charactersOf([profile, plain], { p1: 200 })).toEqual([
      {
        id: 'p1',
        name: 'Lin',
        head: '/x.webp',
        breed: 'Sram',
        server: null,
        level: 200,
        isDefault: true,
        readOnly: false,
      },
    ])
    expect(charactersOf([profile], {})[0]?.level).toBeNull()
  })
})

describe('por qué no se pudo', () => {
  it.each([
    [
      'publish',
      0,
      undefined,
      'No se pudo publicar. Lo que escribiste sigue aquí: prueba otra vez.',
    ],
    ['publish', 403, 'premium_required', 'Publicar y renovar anuncios es de Premium.'],
    ['publish', 429, 'rate_limited', 'Has publicado muchos anuncios hoy. Prueba mañana.'],
    ['publish', 401, undefined, 'Tu sesión se cerró. Entra otra vez y prueba.'],
    ['message', 409, 'full', 'El grupo ya está completo.'],
    ['change', 409, 'full', 'Ya no queda sitio en el grupo.'],
    ['message', 403, 'blocked', 'No puedes escribir en el tablero.'],
    ['message', 409, 'closed', 'El anuncio caducó y la conversación quedó cerrada.'],
    ['message', 400, 'bad_request', 'No se pudo enviar. Tu mensaje sigue aquí: prueba otra vez.'],
    ['publish', 404, 'unknown_target', 'Eso ya no está en la web. Elige otra cosa.'],
  ] as const)('%s, %d %s: «%s»', (action, status, code, text) => {
    const { message, change } = boardStrings.errors
    const own = { publish: formStrings.errors, message, change }[action]
    expect(errorText(own, status, code)).toBe(text)
  })

  it.each([
    [401, undefined, 'Tu sesión se cerró. Entra otra vez y prueba.'],
    [403, 'own', 'No puedes reportar lo que escribiste tú.'],
    [404, 'not_found', 'Eso ya no está.'],
    [429, 'rate_limited', 'Has reportado mucho en la última hora. Prueba más tarde.'],
    [500, undefined, 'No se pudo enviar. Prueba otra vez.'],
  ])('reportar, %d %s: «%s»', (status, code, text) => {
    expect(reportError(status, code)).toBe(text)
  })

  it('reportar cita el comienzo de lo escrito', () => {
    expect(quoteText(boardMessage().author, 'Hola')).toBe('De Bruma: «Hola»')
    expect(quoteText(boardMessage().author, 'a'.repeat(71))).toBe(`De Bruma: «${'a'.repeat(70)}…»`)
  })
})

it('la forma repetida en el navegador es la que manda el servidor', () => {
  type ServerPost = Omit<store.PostCard, 'target'> & { target: Target & places.TargetInfo }
  expectTypeOf<ServerPost>().toExtend<BoardPost>()
  expectTypeOf<places.PlaceView>().toExtend<PlaceView>()
  expectTypeOf<store.PlaceSummary>().toEqualTypeOf<PlaceSummary>()
  expectTypeOf<store.BoardPerson>().toEqualTypeOf<BoardPerson>()
  expectTypeOf<store.WaitingPerson>().toEqualTypeOf<WaitingPerson>()
  expectTypeOf<store.Conversation>().toEqualTypeOf<Conversation>()
})
