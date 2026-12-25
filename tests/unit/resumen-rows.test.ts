import { describe, expect, it } from 'vitest'

import { resumenStrings } from '@/components/members/resumen/resumen-strings'
import {
  boardRows,
  groupRows,
  guideRows,
  pendingRows,
  tradeRows,
} from '@/components/members/resumen/rows'
import type { MemberSummary } from '@/lib/members/summary'

// Las filas de «Resumen» (/cuenta): qué dice cada una y adónde lleva.
const NOW = Date.parse('2027-01-15T12:00:00.000Z')
const HOUR = 3_600_000
const at = (hours: number) => new Date(NOW + hours * HOUR).toISOString()

type Post = NonNullable<MemberSummary['board']>['posts'][number]
type Trade = NonNullable<MemberSummary['trades']>['trades'][number]
type Guide = MemberSummary['guides'][number]

const person = (id: string, name: string) => ({ id, name, breed: null, head: null, level: null })
const post = (values: Partial<Post> = {}): Post => ({
  id: 'post-1',
  target: { kind: 'dungeon', ref: '104', name: 'Rey Nidas' },
  author: person('p-kiwi', 'Kiwi'),
  server: 'Tal Kasha',
  level: 200,
  needed: 3,
  missing: 2,
  joined: [],
  waiting: [],
  body: '',
  state: 'open',
  createdAt: at(-10),
  expiresAt: at(48),
  mine: false,
  inside: true,
  unread: false,
  replied: true,
  reported: false,
  ...values,
})
const trade = (values: Partial<Trade> = {}): Trade =>
  ({
    id: 'trade-1',
    server: 'Tal Kasha',
    person: { id: 'p-kiwi', name: 'Kiwi' },
    me: { id: 'p-lin', name: 'Lin' },
    state: 'open',
    turn: 'me',
    confirmed: { me: false, them: false },
    round: 1,
    gives: [{ monsterId: 7, quantity: 1 }],
    gets: [{ monsterId: 9, quantity: 1 }],
    expiresAt: at(48),
    changedAt: at(-1),
    unread: false,
    ...values,
  }) as Trade
const guide = (values: Partial<Guide> = {}): Guide => ({
  id: 5,
  slug: 'el-cazador-cazado',
  title: 'El cazador cazado',
  zone: null,
  level: null,
  savedAt: at(-100),
  updatedAt: at(-48),
  updated: false,
  changeNote: null,
  ...values,
})
const reply = (values = {}) => ({
  id: 'msg-1',
  post: 'post-1',
  target: 'Rey Nidas',
  profile: 'p-kiwi',
  name: 'Kiwi',
  head: null,
  body: 'Hola',
  at: at(-2),
  ...values,
})
const news = (values = {}) => ({
  id: 'event-1',
  trade: 'trade-1',
  kind: 'message',
  name: 'Kiwi',
  head: null,
  body: 'Hola',
  at: at(-2),
  ...values,
})
const summary = (values: Partial<MemberSummary> = {}): MemberSummary => ({
  board: { posts: [], replies: [], added: [] },
  trades: { trades: [], news: [] },
  groups: [],
  guides: [],
  ...values,
})
const pending = (values: Partial<MemberSummary>) =>
  pendingRows(summary(values), NOW).rows.map(({ title, detail, action, href }) => ({
    title,
    detail: detail.replaceAll('\u00a0', ' '),
    action,
    href,
  }))
const plain = (rows: { title: string; detail: string; href: string }[]) =>
  rows.map((row) => [row.title, row.detail.replaceAll('\u00a0', ' '), row.href])

describe('«Pendiente de ti»', () => {
  it('sin nada, ninguna fila; con el tablero y los intercambios apagados, tampoco', () => {
    expect(pendingRows(summary(), NOW)).toEqual({ rows: [], more: [] })
    expect(pendingRows(summary({ board: null, trades: null }), NOW).rows).toEqual([])
  })

  it('quien pidió entrar quiere unirse; quien solo escribió, contestó', () => {
    const board = { posts: [post({ mine: true })], replies: [reply()], added: [] }
    const href = '/tablero?ver=mios&anuncio=post-1'
    const row = { detail: 'Tablero · hace 2 horas', action: 'Responder', href }
    expect(pending({ board })).toEqual([{ title: 'Kiwi te contestó en Rey Nidas', ...row }])
    board.posts = [post({ mine: true, waiting: [{ ...person('p-kiwi', 'Kiwi'), asked: true }] })]
    expect(pending({ board })).toEqual([
      { title: 'Kiwi quiere unirse a tu grupo de Rey Nidas', ...row },
    ])
  })

  it('de una conversación sale una fila: lo último que pasó en ella', () => {
    const added = [{ id: 'x', post: 'post-1', target: 'Rey Nidas', name: 'Kiwi', head: null }]
    const board = (hours: number) => ({
      posts: [post()],
      replies: [reply()],
      added: added.map((one) => ({ ...one, at: at(hours) })),
    })
    expect(pending({ board: board(-1) })).toMatchObject([
      { title: 'Kiwi te sumó a su grupo de Rey Nidas', action: 'Abrir' },
    ])
    expect(pending({ board: board(-3) })).toMatchObject([
      { title: 'Kiwi te contestó en Rey Nidas' },
    ])
  })

  it('una oferta que le toca contestar dice cuánto le queda', () => {
    const offer = (values: Partial<Trade>) =>
      pending({ trades: { trades: [trade(values)], news: [news({ kind: 'offer' })] } })
    const href = '/intercambios?ver=mios&cambio=trade-1'
    expect(offer({})).toEqual([
      {
        title: 'Kiwi te ofrece un cambio',
        detail: 'Intercambio de almas · te quedan 2 días para contestar',
        action: 'Ver oferta',
        href,
      },
    ])
    expect(offer({ round: 2, expiresAt: at(24) })).toMatchObject([
      {
        title: 'Kiwi contestó a tu oferta de almas',
        detail: 'Intercambio de almas · te queda 1 día para contestar',
      },
    ])
  })

  it('si la otra persona confirmó, falta la suya; si ya confirmó, no espera nada', () => {
    const accepted = (me: boolean) =>
      pending({
        trades: {
          trades: [trade({ state: 'accepted', turn: null, confirmed: { me, them: true } })],
          news: [],
        },
      })
    expect(accepted(false)).toMatchObject([
      { title: 'Kiwi confirmó el cambio', detail: 'Confirma tú también cuando lo tengas.' },
    ])
    expect(accepted(true)).toEqual([])
  })

  it('lo demás que no ha visto sale con las palabras de su aviso; lo que no se sabe decir, no', () => {
    const trades = [trade({ turn: 'them' })]
    expect(pending({ trades: { trades, news: [news()] } })).toMatchObject([
      { title: 'Kiwi te escribió', detail: 'Intercambio de almas · hace 2 horas', action: 'Abrir' },
    ])
    expect(pending({ trades: { trades, news: [news({ kind: 'nuevo' })] } })).toEqual([])
  })

  it('una guía guardada que Torre cambió lleva a ella, con qué cambió si lo dijo', () => {
    expect(pending({ guides: [guide()] })).toEqual([])
    expect(pending({ guides: [guide({ updated: true })] })).toEqual([
      {
        title: 'Torre actualizó la guía «El cazador cazado»',
        detail: 'Guías guardadas · hace 2 días',
        action: 'Ver guía',
        href: '/el-cazador-cazado',
      },
    ])
    expect(
      pending({ guides: [guide({ updated: true, changeNote: 'Nuevo paso 3.' })] }),
    ).toMatchObject([{ detail: 'Qué cambió: Nuevo paso 3.' }])
  })

  it('de cada parte salen tres y el enlace a las demás', () => {
    const guides = [1, 2, 3, 4].map((id) => guide({ id, updated: true }))
    const { rows, more } = pendingRows(summary({ guides }), NOW)
    expect(rows).toHaveLength(3)
    expect(more).toEqual([{ label: 'Hay más en tus guías guardadas', href: '/guardadas' }])
  })
})

describe('las tarjetas', () => {
  it('un anuncio propio dice cuántos faltan y cuándo caduca; el de otra persona, si va en el grupo', () => {
    const lin = new Set(['p-lin'])
    const joined = [person('p-lin', 'Lin')]
    const rows = boardRows(
      [
        post({ id: 'a', state: 'expired', mine: true }),
        post({ id: 'b', mine: true }),
        post({ id: 'c', joined }),
        post({ id: 'd' }),
      ],
      lin,
      NOW,
    )
    const href = (id: string) => `/tablero?ver=mios&anuncio=${id}`
    expect(plain(rows)).toEqual([
      ['Rey Nidas', 'Tu anuncio · faltan 2 · caduca en 2 días', href('b')],
      ['Rey Nidas', 'Vas en el grupo de Kiwi', href('c')],
      ['Rey Nidas', 'Le escribiste a Kiwi', href('d')],
    ])
    expect(plain(boardRows([post({ state: 'expired', joined })], lin, NOW))[0]![1]).toBe(
      'Vas en el grupo de Kiwi · caducó',
    )
  })

  it.each([
    [{}, 'Te toca responder'],
    [{ turn: 'them' }, 'Esperando respuesta'],
    [{ state: 'accepted', turn: null }, 'Aceptado: queda hacerlo en el juego'],
    [
      { state: 'accepted', turn: null, confirmed: { me: true, them: false } },
      'Falta que confirme Kiwi',
    ],
    [{ state: 'accepted', turn: null, confirmed: { me: false, them: true } }, 'Kiwi ya confirmó'],
    [{ state: 'rejected', turn: null }, 'Rechazado'],
  ] as [Partial<Trade>, string][])('un cambio %j: «%s»', (values, detail) => {
    expect(plain(tradeRows([trade(values)]))).toEqual([
      ['Con Kiwi', detail, '/intercambios?ver=mios&cambio=trade-1'],
    ])
  })

  it('un grupo dice con quién va y por qué paso', () => {
    const group = (others: string[], step: number | null, name = 'Dofus Silvestre') => ({
      id: 'g',
      checklist: { slug: 'dofus-silvestre', name },
      others,
      step,
    })
    expect(
      plain(
        groupRows([
          group(['Kiwi', 'Bruma'], 48),
          group([], 1),
          group(['Kiwi', 'Bruma', 'Tormo'], null, 'Almas del Ocre'),
          group(['Kiwi', 'Inés'], null),
        ]),
      ).map(([title, detail]) => [title, detail]),
    ).toEqual([
      ['Grupo del Dofus Silvestre', 'Vas con Kiwi y Bruma · paso 48'],
      ['Grupo del Dofus Silvestre', 'Todavía no entró nadie más · paso 1'],
      ['Almas del Ocre', 'Vas con Kiwi, Bruma y más gente'],
      ['Grupo del Dofus Silvestre', 'Vas con Kiwi e Inés'],
    ])
  })

  it('las guías que cambiaron van delante', () => {
    const rows = guideRows([guide({ id: 1 }), guide({ id: 2, updated: true })])
    expect(rows.map((row) => [row.id, row.detail])).toEqual([
      ['2', resumenStrings.guides.updated],
      ['1', resumenStrings.guides.current],
    ])
  })
})
