import { randomUUID } from 'node:crypto'

import { eq } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  blockAs,
  moderateTradeAs,
  pendingBySection,
  pendingFor,
  tradeQueueFor,
} from '@/components/admin/comments/moderation'
import type { ModerationAction } from '@/lib/comments/store'
import { deleteAccountData } from '@/lib/members/account-data'
import { memberTrade, memberTradeEvent, memberTradeReport } from '@/lib/members/schema'
import { readTrade } from '@/lib/trades/mine'
import { listTradeModeration, moderateTrade } from '@/lib/trades/moderation'
import { CLOSED_TRADE_MS, type TradeReportReason } from '@/lib/trades/rules'
import { reportTrade } from '@/lib/trades/safety'
import type { User } from '@/payload-types'

import { untilSomeoneWaits } from './fixtures/locks'
import { tradeFixtures, type Trader } from './fixtures/trades'
import { createPanelUser, startPayload } from './payload'

// Los intercambios de almas en el panel (C2), sobre la base migrada: qué ve quien modera y qué pasa
// con lo que decide.
// Los avisos en vivo que manda el panel: a quién y de qué.
const tell = vi.hoisted(() => vi.fn())
vi.mock('@/lib/live/hub', async (original) => ({
  ...(await original<typeof import('@/lib/live/hub')>()),
  anyoneConnected: () => true,
  tell,
}))

const ON = { MEMBERS_ENABLED: '1', TRADES_ENABLED: '1' }
const NOW = new Date()
let payload: Payload
let moderator: User
let editor: User
const db = () => payload.db.drizzle
const fixtures = tradeFixtures(() => payload, NOW)

beforeAll(async () => {
  payload = await startPayload()
  // La primera cuenta de una base vacía nace administradora (Users.ts): que no sea la editora.
  await createPanelUser(payload, 'admin')
  editor = await createPanelUser(payload, 'editor')
  const { id } = await createPanelUser(payload, 'editor')
  await payload.update({
    collection: 'users',
    id,
    data: { moderateComments: true },
    overrideAccess: true,
  })
  moderator = await payload.findByID({ collection: 'users', id })
})
afterEach(() => fixtures.cleanup())
afterAll(() => payload?.destroy())

const queue = (tab: 'reported' | 'hidden' = 'reported', options = {}) =>
  listTradeModeration(db(), tab, NOW.getTime(), { limit: 500, ...options })
const act = (kind: 'message' | 'person', id: string, action: ModerationAction) =>
  moderateTrade(db(), { kind, id }, action, () => NOW.getTime())
const say = async (
  who: Trader,
  tradeId: string,
  eventId?: string,
  reason: TradeReportReason = 'offensive',
) => expect(await reportTrade(db(), who.id, { tradeId, eventId, reason }, Date.now)).toBe('ok')
const eventNow = async (id: string) =>
  (await db().select().from(memberTradeEvent).where(eq(memberTradeEvent.id, id)))[0]
const seenBy = async (who: Trader, id: string) =>
  (await readTrade(db(), who.id, id, NOW))!.events.map((event) => event.body)

/** Una conversación de siete textos; en medio, un paso sin texto, que no es contexto. */
async function talk(values: Partial<typeof memberTrade.$inferInsert> = {}) {
  const [lin, kiwi] = await Promise.all([fixtures.person('Lin'), fixtures.person('Kiwi')])
  const trade = await fixtures.trade(lin, kiwi, {}, values)
  const events = []
  const lines = ['Nota', 'Hola', 'Feo', null, 'Oye', 'Ya', 'Adiós']
  for (const [n, body] of lines.entries()) {
    const [event] = await db()
      .insert(memberTradeEvent)
      .values({
        tradeId: trade.id,
        memberId: n % 2 === 0 ? kiwi.id : lin.id,
        kind: n === 0 ? 'offer' : body === null ? 'accept' : 'message',
        round: 1,
        body,
        createdAt: new Date(NOW.getTime() - (20 - n) * 60_000),
      })
      .returning()
    events.push(event!)
  }
  return { lin, kiwi, id: trade.id, note: events[0]!, bad: events[2]!, events }
}

describe('la cola', () => {
  it('trae el mensaje reportado entre los de alrededor, y con quién era', async () => {
    const { lin, kiwi, id, bad } = await talk()
    await say(lin, id, bad.id)
    expect(await queue()).toEqual([
      {
        kind: 'message',
        id: bad.id,
        tradeId: id,
        memberId: kiwi.id,
        author: { name: 'Kiwi', head: expect.any(String) },
        other: 'Lin',
        server: 'Tal Kasha',
        body: 'Feo',
        createdAt: bad.createdAt.toISOString(),
        hidden: false,
        gone: false,
        reason: 'offensive',
        authorBlocked: false,
        around: [
          { id: expect.any(String), name: 'Kiwi', body: 'Nota', after: false },
          { id: expect.any(String), name: 'Lin', body: 'Hola', after: false },
          { id: expect.any(String), name: 'Kiwi', body: 'Oye', after: true },
          { id: expect.any(String), name: 'Lin', body: 'Ya', after: true },
        ],
      },
    ])
  })

  it('de una persona, solo lo último que se escribieron, sea quien sea quien ofreció', async () => {
    const { lin, kiwi, id } = await talk()
    await say(lin, id, undefined, 'cheat')
    await say(kiwi, id, undefined, 'spam')
    const items = await queue()
    expect(items.map((item) => [item.author.name, item.other, item.memberId, item.reason])).toEqual(
      expect.arrayContaining([
        ['Kiwi', 'Lin', kiwi.id, 'cheat'],
        ['Lin', 'Kiwi', lin.id, 'spam'],
      ]),
    )
    for (const item of items) {
      expect(item).toMatchObject({ kind: 'person', tradeId: id, body: '', hidden: false })
      expect(item.around.map((one) => [one.name, one.body])).toEqual([
        ['Kiwi', 'Feo'],
        ['Kiwi', 'Oye'],
        ['Lin', 'Ya'],
        ['Kiwi', 'Adiós'],
      ])
    }
    // Quién reportó no viaja al panel: lo que se ve es con quién era.
    expect(JSON.stringify(items)).not.toContain('reporter')
  })

  it('lo que nadie reportó no sale en ninguna pestaña', async () => {
    await talk()
    expect(await queue()).toEqual([])
    expect(await queue('hidden')).toEqual([])
  })

  it('va por páginas, lo más nuevo primero, personas y mensajes juntos', async () => {
    const { lin, kiwi, id, bad, note } = await talk()
    await say(lin, id, note.id)
    await say(kiwi, id)
    await say(lin, id, bad.id)
    const all = (await queue()).map((item) => item.kind + item.body)
    expect(all).toEqual(['person', 'messageFeo', 'messageNota'])
    const pages = await Promise.all(
      [0, 1, 2, 3].map((offset) => queue('reported', { limit: 1, offset })),
    )
    expect(pages.map((page) => page.map((item) => item.kind + item.body))).toEqual([
      ['person'],
      ['messageFeo'],
      ['messageNota'],
      [],
    ])
  })
})

describe('lo que se decide', () => {
  it('ocultar, volver a mostrar y dejarlo: cada cosa sale de «Reportados»', async () => {
    const { lin, kiwi, id, bad } = await talk()
    await say(lin, id, bad.id)
    expect(await act('message', bad.id, 'hide')).toBe('done')
    expect(await queue()).toEqual([])
    expect(await queue('hidden')).toMatchObject([{ id: bad.id, hidden: true, reason: null }])
    for (const who of [lin, kiwi]) expect(await seenBy(who, id)).not.toContain('Feo')
    expect(await act('message', bad.id, 'show')).toBe('done')
    expect(await queue('hidden')).toEqual([])
    expect(await seenBy(kiwi, id)).toContain('Feo')

    const other = await talk()
    await say(other.lin, other.id, other.bad.id)
    expect(await act('message', other.bad.id, 'keep')).toBe('done')
    expect(await queue()).toEqual([])
    expect(await seenBy(other.lin, other.id)).toContain('Feo')
    // Ya mirado: repetir el reporte no lo trae otra vez.
    await say(other.lin, other.id, other.bad.id)
    expect(await queue()).toEqual([])
  })

  it('borrar un mensaje lo quita; el de una oferta se queda sin texto y la oferta sigue', async () => {
    const { lin, id, bad, note } = await talk()
    await say(lin, id, bad.id)
    await say(lin, id, note.id)
    expect(await act('message', bad.id, 'delete')).toBe('done')
    expect(await eventNow(bad.id)).toBeUndefined()
    expect(await act('message', note.id, 'delete')).toBe('done')
    expect(await eventNow(note.id)).toMatchObject({ kind: 'offer', body: null, hiddenBy: null })
    expect(await queue()).toEqual([])
    expect((await db().select().from(memberTrade).where(eq(memberTrade.id, id)))[0]).toBeDefined()
    expect(await act('message', note.id, 'delete')).toBe('missing')
  })

  it('ocultar, mostrar y borrar un mensaje se dice en vivo a los dos; lo demás, a nadie', async () => {
    const { lin, kiwi, id, bad } = await talk()
    await say(lin, id, bad.id)
    await say(lin, id)
    const person = (await queue()).find((one) => one.kind === 'person')!
    tell.mockClear()
    await act('message', bad.id, 'keep')
    await act('person', person.id, 'keep')
    await act('message', randomUUID(), 'delete')
    expect(tell).not.toHaveBeenCalled()
    for (const action of ['hide', 'show', 'delete'] as const) {
      tell.mockClear()
      expect(await act('message', bad.id, action)).toBe('done')
      expect(tell).toHaveBeenCalledExactlyOnceWith(expect.any(Array), { topic: 'intercambios', id })
      expect(new Set(tell.mock.calls[0]![0])).toEqual(new Set([lin.id, kiwi.id]))
    }
  })

  it('a quien ya no ve el cambio por un bloqueo no se le dice', async () => {
    const { lin, id, bad } = await talk()
    await blockAs(db(), moderator, { memberId: lin.id })
    tell.mockClear()
    expect(await act('message', bad.id, 'delete')).toBe('done')
    // Kiwi ya no ve a Lin. Lin aún lee el suyo, aunque bloqueado no tiene canal.
    expect(tell).toHaveBeenCalledExactlyOnceWith([lin.id], { topic: 'intercambios', id })
  })

  it('de una persona solo se descarta el reporte, y lo demás sigue esperando', async () => {
    const { lin, kiwi, id, bad } = await talk()
    await say(lin, id)
    await say(kiwi, id)
    await say(lin, id, bad.id)
    const about = (await queue()).find(
      (item) => item.memberId === kiwi.id && item.kind === 'person',
    )!
    for (const action of ['hide', 'show', 'delete'] as const) {
      expect(await act('person', about.id, action)).toBe('missing')
    }
    expect(await act('person', about.id, 'keep')).toBe('done')
    expect(await act('person', about.id, 'keep')).toBe('missing')
    expect((await queue()).map((item) => [item.kind, item.memberId])).toEqual(
      expect.arrayContaining([
        ['person', lin.id],
        ['message', kiwi.id],
      ]),
    )
    expect(await queue()).toHaveLength(2)
    // Un reporte de un mensaje no se descarta como si fuera de la persona.
    const [row] = await db()
      .select()
      .from(memberTradeReport)
      .where(eq(memberTradeReport.eventId, bad.id))
    expect(await act('person', row!.id, 'keep')).toBe('missing')
  })

  it('si ya no lo lee nadie, un mensaje solo se borra y una persona se deja', async () => {
    const { lin, id, bad } = await talk({ status: 'rejected', closedAt: NOW })
    await say(lin, id, bad.id)
    await say(lin, id)
    await db()
      .update(memberTrade)
      .set({ closedAt: new Date(NOW.getTime() - CLOSED_TRADE_MS - 1000) })
      .where(eq(memberTrade.id, id))
    const items = await queue()
    expect(items.map((item) => item.gone)).toEqual([true, true])
    for (const action of ['hide', 'show', 'keep'] as const) {
      expect(await act('message', bad.id, action)).toBe('missing')
    }
    expect(await act('message', bad.id, 'delete')).toBe('done')
    expect(await act('person', items.find((one) => one.kind === 'person')!.id, 'keep')).toBe('done')
    expect(await queue()).toEqual([])
  })

  it('«Está bien, dejarlo» sobre algo que otro acaba de ocultar pide recargar', async () => {
    const { lin, id, bad } = await talk()
    await say(lin, id, bad.id)
    await act('message', bad.id, 'hide')
    expect(await act('message', bad.id, 'keep')).toBe('missing')
    expect(await eventNow(bad.id)).toMatchObject({ hiddenBy: 'moderator' })
  })

  it('un id inventado o un paso sin texto no existen', async () => {
    const { events } = await talk()
    for (const id of [randomUUID(), 'x', events[3]!.id]) {
      expect(await act('message', id, 'delete')).toBe('missing')
      expect(await act('person', id, 'keep')).toBe('missing')
    }
    expect(await eventNow(events[3]!.id)).toBeDefined()
  })

  it('uno que deja de leerse mientras se decide ya no se oculta', async () => {
    const { lin, id, bad } = await talk({ status: 'rejected', closedAt: NOW })
    await say(lin, id, bad.id)
    let hiding!: ReturnType<typeof act>
    await db().transaction(async (tx) => {
      await tx
        .update(memberTrade)
        .set({ closedAt: new Date(NOW.getTime() - CLOSED_TRADE_MS - 1000) })
        .where(eq(memberTrade.id, id))
      hiding = act('message', bad.id, 'hide')
      await untilSomeoneWaits(tx)
    })
    expect(await hiding).toBe('missing')
  })

  it('borrar un mensaje mientras su autor elimina la cuenta: acaban los dos', async () => {
    for (let round = 0; round < 6; round++) {
      const { lin, kiwi, id, bad } = await talk()
      await say(lin, id, bad.id)
      await Promise.all([
        act('message', bad.id, 'delete'),
        deleteAccountData(db(), { memberId: kiwi.id, email: kiwi.email, rateKeys: [] }),
      ])
      expect(await eventNow(bad.id)).toBeUndefined()
    }
  }, 20_000)
})

describe('el permiso', () => {
  it('sin él no se ve la cola ni se decide nada, aunque se llame a mano', async () => {
    const { lin, id, bad } = await talk()
    await say(lin, id, bad.id)
    for (const actor of [editor, null]) {
      await expect(tradeQueueFor(db(), actor, 'reported')).rejects.toMatchObject({
        code: 'forbidden',
      })
      await expect(
        moderateTradeAs(db(), actor, { kind: 'message', id: bad.id, action: 'delete' }, ON),
      ).rejects.toMatchObject({ code: 'forbidden' })
      expect(await pendingFor(db(), actor, ON)).toBe(0)
    }
    expect(await eventNow(bad.id)).toBeDefined()
  })

  it('con él, sí; y solo lo que es una decisión', async () => {
    const { lin, kiwi, id, bad } = await talk()
    await say(lin, id, bad.id)
    await say(lin, id)
    const [person] = (await tradeQueueFor(db(), moderator, 'reported')).filter(
      (item) => item.kind === 'person',
    )
    for (const input of [
      { kind: 'message', id: bad.id, action: 'publicar' },
      { kind: 'cuenta', id: bad.id, action: 'delete' },
      { kind: 'person', id: person!.id, action: 'delete' },
    ]) {
      await expect(moderateTradeAs(db(), moderator, input as never, ON)).rejects.toMatchObject({
        code: 'invalid',
      })
    }
    await blockAs(db(), moderator, { memberId: kiwi.id })
    expect((await queue()).map((item) => item.authorBlocked)).toEqual([true, true])
    await moderateTradeAs(db(), moderator, { kind: 'person', id: person!.id, action: 'keep' }, ON)
    await moderateTradeAs(db(), moderator, { kind: 'message', id: bad.id, action: 'delete' }, ON)
    await expect(
      moderateTradeAs(db(), moderator, { kind: 'message', id: bad.id, action: 'delete' }, ON),
    ).rejects.toMatchObject({ code: 'not_found' })
  })

  it('apagado no se decide nada, y el número del menú solo lo suma encendido', async () => {
    const off = await pendingFor(db(), moderator, {})
    const { lin, id, bad } = await talk()
    await say(lin, id, bad.id)
    await say(lin, id)
    await expect(
      moderateTradeAs(db(), moderator, { kind: 'message', id: bad.id, action: 'delete' }, {}),
    ).rejects.toMatchObject({ code: 'not_found' })
    expect(await eventNow(bad.id)).toBeDefined()
    expect(await pendingBySection(db(), moderator, {})).toMatchObject({ board: null, trades: null })
    expect(await pendingBySection(db(), moderator, ON)).toMatchObject({ board: null, trades: 2 })
    expect(await pendingFor(db(), moderator, {})).toBe(off)
    expect(await pendingFor(db(), moderator, ON)).toBe(off + 2)
  })
})
