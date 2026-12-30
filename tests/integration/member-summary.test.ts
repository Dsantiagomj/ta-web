import { and, eq } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createGroup, joinGroup, type ChecklistInfo } from '@/lib/members/groups'
import {
  memberCommentBlock,
  memberGroup,
  memberMute,
  memberPostPerson,
  memberProgress,
  memberSavedGuide,
  memberTradeEvent,
} from '@/lib/members/schema'
import { readMemberSummary } from '@/lib/members/summary'

import { boardFixtures, type Person } from './fixtures/board'
import { tradeFixtures } from './fixtures/trades'
import { startPayload } from './payload'

// Lo que lee «Resumen» (/cuenta): lo de cada parte de la cuenta, con sus mismas reglas de quién ve qué.
const ENV = { MEMBERS_ENABLED: '1', BOARD_ENABLED: '1', TRADES_ENABLED: '1' }
const NOW = new Date()
const later = (ms: number) => new Date(NOW.getTime() + ms)
const CHECKLIST: ChecklistInfo = {
  id: 930_001,
  slug: 'dofus-de-prueba',
  name: 'Dofus de prueba',
  stepIds: ['paso-a', 'paso-b', 'paso-c'],
}

let payload: Payload
const db = () => payload.db.drizzle
const board = boardFixtures(() => payload)
const swaps = tradeFixtures(() => payload, NOW)

beforeAll(async () => {
  payload = await startPayload()
})
afterAll(async () => {
  await board.cleanup()
  await swaps.cleanup()
  await payload.destroy()
})

const read = (
  who: Person,
  {
    premium = true,
    env = ENV,
    ...deps
  }: { premium?: boolean } & NonNullable<Parameters<typeof readMemberSummary>[3]> = {},
) =>
  readMemberSummary(db(), { memberId: who.id, premium }, later(60_000), {
    env,
    checklistOf: async (id) => (id === CHECKLIST.id ? CHECKLIST : null),
    guidesOf: async () => [],
    ...deps,
  })
const mute = (who: Person, other: Person) =>
  db().insert(memberMute).values({ memberId: who.id, mutedId: other.id, profileId: other.profile })

describe('readMemberSummary', () => {
  it('una cuenta nueva no tiene nada; con el tablero o los intercambios apagados, no están', async () => {
    const lin = await board.person('Lin')
    expect(await read(lin)).toEqual({
      board: { posts: [], replies: [], added: [] },
      trades: { trades: [], news: [] },
      groups: [],
      guides: [],
    })
    expect(await read(lin, { env: { MEMBERS_ENABLED: '1' } })).toMatchObject({
      board: null,
      trades: null,
    })
  })

  it('del tablero, lo último sin leer de cada conversación, una por anuncio', async () => {
    const [lin, kiwi, bruma] = [
      await board.person('Lin'),
      await board.person('Kiwi'),
      await board.person('Bruma'),
    ]
    const [first, second] = [await board.post(lin), await board.post(kiwi)]
    await board.message(first.id, kiwi, 'uno')
    await board.message(second.id, lin, 'lo mío no cuenta')
    await board.message(second.id, kiwi, 'dos')
    const last = await board.message(first.id, bruma, 'tres')
    // Leyó todo hace un rato: escribirle en ese mismo milisegundo no sería algo nuevo.
    await db()
      .update(memberPostPerson)
      .set({ lastReadAt: later(-60_000) })
      .where(eq(memberPostPerson.memberId, lin.id))
    const replies = async () =>
      (await read(lin)).board!.replies.map(({ post, name, profile, body }) => ({
        post,
        name,
        profile,
        body,
      }))
    const fromKiwi = { post: second.id, name: 'Kiwi', profile: kiwi.profile, body: 'dos' }
    expect(await replies()).toEqual([
      { post: first.id, name: 'Bruma', profile: bruma.profile, body: 'tres' },
      fromKiwi,
    ])
    expect((await read(lin)).board!.replies[0]!.at).toBe(last.createdAt.toISOString())
    // De alguien bloqueado no sale nada: queda lo anterior de los demás.
    await mute(lin, bruma)
    expect(await replies()).toEqual([
      fromKiwi,
      { post: first.id, name: 'Kiwi', profile: kiwi.profile, body: 'uno' },
    ])
    // De alguien bloqueado por el panel, tampoco.
    await db().insert(memberCommentBlock).values({ memberId: kiwi.id })
    expect(await replies()).toEqual([])
  })

  it('dice a qué grupos del tablero lo sumaron hasta que abre la conversación', async () => {
    const [lin, kiwi] = [await board.person('Lin'), await board.person('Kiwi')]
    const post = await board.post(kiwi)
    await board.message(post.id, lin, 'Quiero unirme al grupo.')
    const joined = (joinedAt: Date, lastReadAt: Date) =>
      db()
        .update(memberPostPerson)
        .set({ joinedAt, lastReadAt })
        .where(and(eq(memberPostPerson.postId, post.id), eq(memberPostPerson.memberId, lin.id)))
    await joined(later(2000), later(1000))
    expect((await read(lin)).board!.added).toMatchObject([
      { post: post.id, name: 'Kiwi', target: post.targetName, at: later(2000).toISOString() },
    ])
    expect((await read(kiwi)).board!.added).toEqual([])
    await joined(later(2000), later(3000))
    expect((await read(lin)).board!.added).toEqual([])
  })

  it('de los intercambios, lo último sin ver de cada uno', async () => {
    const [lin, kiwi, bruma] = await Promise.all([
      swaps.person('Lin'),
      swaps.person('Kiwi'),
      swaps.person('Bruma'),
    ])
    const step = (tradeId: string, memberId: string, kind: string, ms: number) =>
      db()
        .insert(memberTradeEvent)
        .values({ tradeId, memberId, kind, round: 1, createdAt: later(ms) })
    const [one, two] = [
      await swaps.trade(kiwi, lin, {}, { turn: 'to' }),
      await swaps.trade(lin, bruma, {}, { turn: 'to' }),
    ]
    await step(one.id, kiwi.id, 'offer', 0)
    await step(two.id, lin.id, 'offer', 0)
    await step(one.id, kiwi.id, 'message', 100)
    await step(two.id, bruma.id, 'message', 200)
    const { trades, news } = (await read(lin)).trades!
    expect(news.map(({ trade, name, kind }) => ({ trade, name, kind }))).toEqual([
      { trade: two.id, name: 'Bruma', kind: 'message' },
      { trade: one.id, name: 'Kiwi', kind: 'message' },
    ])
    expect(trades.map((trade) => trade.id)).toEqual([one.id, two.id])
    await mute(bruma, lin)
    expect((await read(lin)).trades!.news.map((row) => row.trade)).toEqual([one.id])
  })

  it('de los grupos, con quién va y por qué paso va su personaje', async () => {
    const [lin, kiwi] = [
      await board.person('Lin', { premium: true }),
      await board.person('Kiwi', { premium: true }),
    ]
    await createGroup(
      db(),
      { memberId: lin.id, profileId: lin.profile, checklistId: CHECKLIST.id },
      NOW,
    )
    const [group] = await db()
      .select({ id: memberGroup.id, code: memberGroup.inviteCode })
      .from(memberGroup)
      .where(eq(memberGroup.ownerMemberId, lin.id))
    const { id, code } = group!
    await joinGroup(db(), { memberId: kiwi.id, profileId: kiwi.profile, code }, NOW)
    const done = (key: string) => ({
      profileId: kiwi.profile,
      kind: 'step' as const,
      key,
      value: { done: true },
      at: NOW.getTime(),
      removed: false,
    })
    await db()
      .insert(memberProgress)
      .values([done('paso-a'), done('paso-c')])
    const checklist = { slug: CHECKLIST.slug, name: CHECKLIST.name }
    const groupsOf = async (who: Person, deps = {}) => (await read(who, deps)).groups
    expect(await groupsOf(kiwi)).toEqual([{ id, checklist, others: ['Lin'], step: 2 }])
    expect(await groupsOf(lin)).toMatchObject([{ others: ['Kiwi'], step: 1 }])
    // Sin Premium se ve con quién va, pero no el paso.
    expect(await groupsOf(kiwi, { premium: false })).toEqual([
      { id, checklist, others: ['Lin'], step: null },
    ])
    await db().insert(memberProgress).values(done('paso-b'))
    expect(await groupsOf(kiwi)).toMatchObject([{ step: null }])
    // La de almas no va por pasos, y una sin publicar no tiene página.
    const souls = async () => ({ ...CHECKLIST, stepIds: [] })
    expect(await groupsOf(lin, { checklistOf: souls })).toMatchObject([{ step: null }])
    expect(await groupsOf(lin, { checklistOf: async () => null })).toEqual([])
  })

  it('las guías guardadas, solo con Premium, y cuáles cambiaron desde la última visita', async () => {
    const lin = await board.person('Lin')
    await db()
      .insert(memberSavedGuide)
      .values([
        { memberId: lin.id, guideId: 1, savedAt: later(0), seenAt: later(0) },
        { memberId: lin.id, guideId: 2, savedAt: later(1000), seenAt: later(1000) },
      ])
    const guidesOf = async (ids: number[]) =>
      ids.map((id) => ({
        id,
        slug: `guia-${id}`,
        title: `Guía ${id}`,
        zone: null,
        level: null,
        contentUpdatedAt: later(500).toISOString(),
        changeNote: 'Otro paso',
      }))
    expect((await read(lin, { guidesOf })).guides).toMatchObject([
      { slug: 'guia-2', updated: false, changeNote: null },
      { slug: 'guia-1', updated: true, changeNote: 'Otro paso' },
    ])
    expect((await read(lin, { premium: false, guidesOf })).guides).toEqual([])
  })
})
