import { describe, expect, it } from 'vitest'

import {
  actionsFor,
  applyAction,
  flagText,
  withoutLeft,
  type QueueItem,
} from '@/lib/admin/comments-queue'
import { panelStrings } from '@/lib/admin/strings'

const item = (patch: Partial<QueueItem> = {}): QueueItem => ({
  id: 'c1',
  memberId: 'm1',
  authorName: 'Kerrigal',
  authorHead: null,
  place: { before: 'en', name: 'Seis pies bajo tierra', path: '/collections/quest-guides/7' },
  body: 'Hola',
  when: 'hace 2 horas',
  status: 'published',
  hiddenBy: null,
  reports: 0,
  reasons: {},
  authorBlocked: false,
  ...patch,
})

describe('flagText', () => {
  it('cuenta los reportes y dice los motivos', () => {
    expect(flagText(item({ reports: 1, reasons: { spam: 1 } }))).toBe(
      '1 reporte · Spam o publicidad',
    )
    expect(flagText(item({ reports: 3, reasons: { offensive: 2, other: 1 } }))).toBe(
      '3 reportes · Insulta o acosa, Otra cosa',
    )
  })

  it('un comentario oculto solo por los reportes lo dice', () => {
    expect(
      flagText(item({ status: 'hidden', hiddenBy: 'reports', reports: 3, reasons: { spam: 3 } })),
    ).toBe('3 reportes · Spam o publicidad · oculto solo')
  })

  it('un oculto sin reportes dice quién', () => {
    expect(flagText(item({ status: 'hidden', hiddenBy: 'moderator' }))).toBe('Oculto')
    expect(flagText(item({ status: 'hidden', hiddenBy: 'block' }))).toBe('Oculto por bloqueo')
  })

  it('un comentario publicado sin reportes no lleva nada', () => {
    expect(flagText(item())).toBe('')
  })
})

describe('actionsFor', () => {
  it('publicado y reportado: ocultar, dejarlo, borrar, bloquear', () => {
    expect(actionsFor(item({ reports: 1 }))).toEqual(['hide', 'keep', 'delete', 'block'])
  })
  it('oculto: volver a mostrar, borrar, bloquear', () => {
    expect(actionsFor(item({ status: 'hidden', hiddenBy: 'moderator' }))).toEqual([
      'show',
      'delete',
      'block',
    ])
  })
  it('publicado sin reportes: ocultar, borrar, bloquear', () => {
    expect(actionsFor(item())).toEqual(['hide', 'delete', 'block'])
  })
  it('bloqueado: «Desbloquear» en vez de «Bloquear»', () => {
    expect(actionsFor(item({ authorBlocked: true }))).toEqual(['hide', 'delete', 'unblock'])
  })
  it('oculto con el autor bloqueado: sin «Volver a mostrar», que el servidor niega', () => {
    for (const hiddenBy of ['block', 'reports', 'moderator'] as const) {
      expect(actionsFor(item({ status: 'hidden', hiddenBy, authorBlocked: true }))).toEqual([
        'delete',
        'unblock',
      ])
    }
  })
})

describe('applyAction', () => {
  const reported = item({ reports: 2, reasons: { spam: 2 } })
  const other = item({ id: 'c2', memberId: 'm2' })

  it('borrar quita el comentario de la cola', () => {
    const { items, left } = applyAction([reported, other], 'reported', 'c1', 'delete')
    expect(left).toEqual(['c1'])
    // Sigue en la lista hasta que termina la animación.
    expect(items).toEqual([reported, other])
    expect(withoutLeft(items, left)).toEqual([other])
  })

  it('en «Reportados», lo que se oculta, se deja o se muestra sale', () => {
    for (const action of ['hide', 'keep'] as const) {
      expect(applyAction([reported, other], 'reported', 'c1', action).left).toEqual(['c1'])
    }
    const hiddenByReports = item({ status: 'hidden', hiddenBy: 'reports', reports: 3 })
    expect(applyAction([hiddenByReports], 'reported', 'c1', 'show').left).toEqual(['c1'])
  })

  it('en «Todos», se queda y cambia', () => {
    const { items, left } = applyAction([reported], 'all', 'c1', 'hide')
    expect(left).toEqual([])
    expect(items[0]).toMatchObject({ status: 'hidden', hiddenBy: 'moderator', reports: 0 })
    expect(applyAction(items, 'all', 'c1', 'show').items[0]).toMatchObject({
      status: 'published',
      hiddenBy: null,
    })
  })

  it('en «Ocultos», mostrar lo saca y ocultar lo deja', () => {
    const hidden = item({ status: 'hidden', hiddenBy: 'moderator' })
    expect(applyAction([hidden], 'hidden', 'c1', 'show').left).toEqual(['c1'])
    expect(applyAction([item()], 'hidden', 'c1', 'hide').left).toEqual([])
  })

  it('bloquear oculta todos los comentarios de esa persona y los marca', () => {
    const mine = item({ id: 'c3' })
    const { items } = applyAction([item(), mine, other], 'all', 'c1', 'block')
    expect(items.map((i) => [i.status, i.hiddenBy, i.authorBlocked])).toEqual([
      ['hidden', 'block', true],
      ['hidden', 'block', true],
      ['published', null, false],
    ])
  })

  it('desbloquear vuelve a mostrar solo lo que ocultó el bloqueo', () => {
    const byBlock = item({ status: 'hidden', hiddenBy: 'block', authorBlocked: true })
    const byReports = item({ id: 'c3', status: 'hidden', hiddenBy: 'reports', authorBlocked: true })
    const { items } = applyAction([byBlock, byReports, other], 'all', 'c1', 'unblock')
    expect(items.map((i) => [i.status, i.hiddenBy, i.authorBlocked])).toEqual([
      ['published', null, false],
      ['hidden', 'reports', false],
      ['published', null, false],
    ])
    // En «Ocultos» sale el que vuelve a verse; el otro se queda.
    expect(applyAction([byBlock, byReports], 'hidden', 'c1', 'unblock').left).toEqual(['c1'])
  })

  it('bloquear en «Ocultos» deja los que se ocultaron', () => {
    const { items, left } = applyAction([item()], 'hidden', 'c1', 'block')
    expect(left).toEqual([])
    expect(items[0]).toMatchObject({ status: 'hidden', hiddenBy: 'block' })
  })
})

describe('lo del tablero (C1)', () => {
  const inBoard = (patch: Partial<NonNullable<QueueItem['board']>> = {}) => ({
    kind: 'message' as const,
    postId: 'p1',
    gone: null,
    around: [],
    ...patch,
  })
  const reported = item({ reports: 1, reasons: { other: 1 }, board: inBoard() })

  it('lleva los mismos botones que un comentario', () => {
    expect(actionsFor(reported)).toEqual(['hide', 'keep', 'delete', 'block'])
  })

  it('lo que ya no ve nadie dice por qué y solo se borra', () => {
    const deleted = { ...reported, board: inBoard({ gone: 'deleted' }) }
    expect(flagText(deleted)).toBe('1 reporte · Otra cosa · Su autor borró el anuncio')
    expect(actionsFor(deleted)).toEqual(['delete', 'block'])
    const expired = {
      ...item({ status: 'hidden', hiddenBy: 'reports' }),
      board: inBoard({ gone: 'expired' }),
    }
    expect(flagText(expired)).toBe('Oculto · La conversación terminó')
    expect(actionsFor(expired)).toEqual(['delete', 'block'])
  })

  it('borrar un mensaje quita solo ese; si el anuncio se fue entero, todo lo suyo', () => {
    const post = item({ id: 'p1', reports: 1, board: inBoard({ kind: 'post' }) })
    const other = item({ id: 'c9', reports: 1, board: inBoard({ postId: 'p2' }) })
    const queue = [post, reported, other]
    expect(applyAction(queue, 'reported', 'c1', 'delete').left).toEqual(['c1'])
    // El servidor lo dice: al borrar el anuncio, o lo último por mirar de uno que ya no ve nadie.
    expect(applyAction(queue, 'reported', 'p1', 'delete', true).left).toEqual(['p1', 'c1'])
    expect(applyAction(queue, 'reported', 'c1', 'delete', true).left).toEqual(['p1', 'c1'])
  })

  it('un mensaje borrado deja de salir alrededor de los demás', () => {
    const next = item({
      id: 'c2',
      reports: 1,
      board: inBoard({
        around: [
          { id: 'c1', name: 'Lin', body: 'Feo', after: false },
          { id: 'c3', name: 'Yugo', body: 'Calma', after: true },
        ],
      }),
    })
    const { items } = applyAction([reported, next], 'reported', 'c1', 'delete')
    expect(items[1]!.board!.around.map((one) => one.id)).toEqual(['c3'])
  })

  it('bloquear a su autor lo marca, y sigue esperando una decisión', () => {
    const { items, left } = applyAction([reported], 'reported', 'c1', 'block')
    expect(left).toEqual([])
    expect(items[0]).toMatchObject({ status: 'published', hiddenBy: null, authorBlocked: true })
  })
})

describe('lo de los intercambios (C2)', () => {
  const inTrade = (patch: Partial<NonNullable<QueueItem['trade']>> = {}) => ({
    kind: 'message' as const,
    gone: false,
    around: [],
    ...patch,
  })
  const message = item({ reports: 1, reasons: { offensive: 1 }, trade: inTrade() })
  const person = item({
    id: 'r1',
    body: '',
    reports: 1,
    reasons: { cheat: 1 },
    trade: inTrade({ kind: 'person' }),
  })

  it('de una persona solo se deja el reporte o se la bloquea, aunque la conversación terminara', () => {
    expect(flagText(person)).toBe('1 reporte · Engaña en los cambios')
    expect(actionsFor(person)).toEqual(['keep', 'block'])
    const gone = { ...person, authorBlocked: true, trade: inTrade({ kind: 'person', gone: true }) }
    expect(flagText(gone)).toBe('1 reporte · Engaña en los cambios · La conversación terminó')
    expect(actionsFor(gone)).toEqual(['keep', 'unblock'])
  })

  it('un mensaje, como uno del tablero: si ya no lo lee nadie, solo se borra', () => {
    expect(actionsFor(message)).toEqual(['hide', 'keep', 'delete', 'block'])
    expect(actionsFor({ ...message, trade: inTrade({ gone: true }) })).toEqual(['delete', 'block'])
  })

  it('bloquear lo deja esperando, dejarlo lo saca, y lo borrado no sigue de contexto', () => {
    const near = { id: 'c1', name: 'Lin', body: 'Feo', after: false }
    const queue = [message, { ...person, trade: { ...person.trade!, around: [near] } }]
    const blocked = applyAction(queue, 'reported', 'r1', 'block')
    expect(blocked.left).toEqual([])
    expect(blocked.items.every((one) => one.authorBlocked && one.status === 'published')).toBe(true)
    expect(applyAction(queue, 'reported', 'r1', 'keep').left).toEqual(['r1'])
    const deleted = applyAction(queue, 'reported', 'c1', 'delete')
    expect(deleted.left).toEqual(['c1'])
    expect(deleted.items[1]!.trade!.around).toEqual([])
  })

  it('bloquear dice que también se sale de los intercambios, y del tablero si está encendido', () => {
    const { confirmBlock, confirmUnblock, done } = panelStrings.tradeQueue
    expect(confirmBlock('Kiwi', true)).toBe(
      '¿Bloquear a Kiwi? No podrá comentar, escribir en el tablero ni intercambiar almas. Lo suyo ' +
        'deja de verse y sus intercambios abiertos se cancelan.',
    )
    for (const text of [confirmBlock, confirmUnblock, done.block, done.unblock]) {
      expect(text('Kiwi', true)).toContain('tablero')
      expect(text('Kiwi', false)).not.toContain('tablero')
    }
  })
})

describe('textos de la cola', () => {
  it('lleva los de la vista', () => {
    expect(panelStrings.comments.tabs).toEqual({
      reported: 'Reportados',
      hidden: 'Ocultos',
      all: 'Todos',
    })
    expect(panelStrings.comments.empty).toBe('Nada pendiente. Buen trabajo.')
    expect(panelStrings.comments.actions.unblock('Kerrigal')).toBe('Desbloquear a Kerrigal')
    expect(panelStrings.comments.done.unblock('Kerrigal')).toBe('Kerrigal puede volver a comentar.')
    expect(panelStrings.comments.errors.blocked).toBe(
      'Quien lo escribió está bloqueado. Desbloquéalo primero.',
    )
  })
})
