import { eq } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { isPremium } from '@/lib/members/entitlements'
import {
  memberBlock,
  memberCommentBlock,
  memberDevice,
  memberEntitlement,
  memberMute,
  memberProfile,
  memberTradeHold,
} from '@/lib/members/schema'
import {
  matchPeople,
  readPerson,
  soulsOf,
  summarizeSouls,
  type TradeViewer,
} from '@/lib/trades/store'

import { tradeFixtures, type Trader } from './fixtures/trades'
import { startPayload } from './payload'

// El intercambio de almas (C2): qué ofrece cada personaje y con quién encaja. Las almas de la lista
// son estas; cualquier otra clave guardada no cuenta.
const SOULS = [101, 102, 103, 104, 105, 106]
const NOW = new Date('2027-01-15T12:00:00.000Z')
const DAY = 24 * 60 * 60_000
const ago = (ms: number) => new Date(NOW.getTime() - ms)

let payload: Payload
const db = () => payload.db.drizzle
let almas: ReturnType<typeof tradeFixtures>

const viewer = (who: Trader, premium = true): TradeViewer => ({
  memberId: who.id,
  profileId: who.profile,
  server: who.server,
  premium,
})
const match = (
  who: Trader,
  options: Partial<Parameters<typeof matchPeople>[2]> = {},
  free = false,
) => matchPeople(db(), viewer(who, !free), { souls: SOULS, now: NOW, ...options })
const names = async (...args: Parameters<typeof match>) =>
  (await match(...args)).people.map((one) => one.person.name)

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

// Cada prueba empieza sin nadie en el servidor.
beforeEach(() => {
  almas = tradeFixtures(() => payload, NOW)
  return () => almas.cleanup()
})

describe('soulsOf: lo que ofrece un personaje', () => {
  it('le sobran las que pasan de una, menos las que se guarda', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 1, 102: 3, 103: 2 } })
    await db()
      .insert(memberTradeHold)
      .values({ profileId: lin.profile, monsterId: 103, quantity: 1 })
    expect(await soulsOf(db(), lin.profile, SOULS, NOW)).toEqual(
      new Map([
        [101, { count: 1, held: 0, promised: 0, offered: 0 }],
        [102, { count: 3, held: 0, promised: 0, offered: 2 }],
        [103, { count: 2, held: 1, promised: 0, offered: 0 }],
      ]),
    )
  })

  it('no cuenta las desmarcadas ni las que no son de la lista', async () => {
    const lin = await almas.person('Lin')
    await almas.souls(lin.profile, { 101: 4 }, true)
    await almas.souls(lin.profile, { 999: 4 })
    expect(await soulsOf(db(), lin.profile, SOULS, NOW)).toEqual(new Map())
  })

  it('aparta las prometidas en un cambio aceptado, de los dos lados, hasta que confirma', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 5 } })
    const kiwi = await almas.person('Kiwi', { souls: { 101: 5, 102: 3 } })
    const sides = {
      from: [{ monsterId: 101, quantity: 2 }],
      to: [{ monsterId: 102, quantity: 1 }],
    }
    const offered = async (who: Trader, soul: number) =>
      (await soulsOf(db(), who.profile, SOULS, NOW)).get(soul)
    await almas.trade(lin, kiwi, sides, { status: 'accepted' })
    expect(await offered(lin, 101)).toEqual({ count: 5, held: 0, promised: 2, offered: 2 })
    expect(await offered(kiwi, 101)).toEqual({ count: 5, held: 0, promised: 0, offered: 4 })
    expect(await offered(kiwi, 102)).toEqual({ count: 3, held: 0, promised: 1, offered: 1 })
  })

  it.each([
    ['solo ofrecidas', { status: 'open' as const }],
    ['de un cambio aceptado que caducó', { status: 'accepted' as const, expiresAt: NOW }],
    ['de quien ya confirmó', { status: 'accepted' as const, fromConfirmedAt: NOW }],
    ['de un cambio hecho', { status: 'done' as const }],
    ['de una ronda anterior', { status: 'accepted' as const, round: 2 }],
  ])('no aparta las %s', async (_, values) => {
    const lin = await almas.person('Lin', { souls: { 101: 5 } })
    const kiwi = await almas.person('Kiwi')
    await almas.trade(lin, kiwi, { from: [{ monsterId: 101, quantity: 2 }] }, values)
    expect((await soulsOf(db(), lin.profile, SOULS, NOW)).get(101)?.offered).toBe(4)
  })
})

describe('matchPeople: con quién encaja', () => {
  it('dice qué me falta de lo suyo, con cuántas, y qué le falta de lo mío', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 1, 102: 3, 103: 2 } })
    const kiwi = await almas.person('Kiwi', { souls: { 101: 2, 103: 1, 104: 4, 105: 1, 106: 2 } })
    const { people, next } = await match(lin)
    expect(people).toEqual([
      {
        person: {
          id: kiwi.profile,
          name: 'Kiwi',
          breed: expect.any(String),
          head: expect.any(String),
        },
        seen: 'today',
        gets: [
          { monsterId: 104, quantity: 3 },
          { monsterId: 106, quantity: 1 },
        ],
        gives: [102],
      },
    ])
    expect(next).toBeNull()
  })

  it('primero quien encaja en los dos sentidos, después quien tiene lo que falta y al final quien necesita lo mío', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 2, 102: 2 } })
    // Le faltan las dos mías y no tiene nada para mí.
    await almas.person('Necesita', { souls: { 103: 1 } })
    // Tiene dos que me faltan y ya tiene las mías.
    await almas.person('Tiene', { souls: { 101: 1, 102: 1, 103: 2, 104: 2 } })
    await almas.person('Una y una', { souls: { 101: 1, 103: 2 } })
    await almas.person('Dos y dos', { souls: { 103: 2, 104: 2 } })
    // Ni tiene ni necesita nada.
    await almas.person('Nada', { souls: { 101: 1, 102: 1 } })
    expect(await names(lin)).toEqual(['Dos y dos', 'Una y una', 'Tiene', 'Necesita'])
  })

  it('gratis: solo quien tiene lo que falta, sin decir a quién le falta lo mío', async () => {
    const lin = await almas.person('Lin', { premium: false, listed: false, souls: { 101: 3 } })
    await almas.person('Necesita', { souls: { 103: 1 } })
    await almas.person('Una', { souls: { 103: 2 } })
    await almas.person('Dos', { souls: { 101: 1, 103: 2, 104: 2 } })
    const { people, fits } = await match(lin, {}, true)
    expect(people.map((one) => [one.person.name, one.gives])).toEqual([
      ['Dos', []],
      ['Una', []],
    ])
    expect(fits).toBe(2)
  })

  it('no sale quien no publica, ni de otro servidor, ni mis otros personajes', async () => {
    const lin = await almas.person('Lin')
    await almas.character(lin.id, 'Nuca', { souls: { 101: 2 }, listed: true })
    await almas.person('Sin publicar', { souls: { 101: 2 }, listed: false })
    await almas.person('Otro servidor', { souls: { 101: 2 }, server: 'Draconiros' })
    expect(await names(lin)).toEqual([])
  })

  it('no sale quien no tiene Premium, y vuelve cuando lo renueva', async () => {
    const lin = await almas.person('Lin')
    const kiwi = await almas.person('Kiwi', { souls: { 101: 2 }, premium: false })
    expect(await names(lin)).toEqual([])
    const right = { memberId: kiwi.id, source: 'manual', plan: 'beta' } as const
    // La regla en SQL y la de `isPremium` tienen que decir lo mismo.
    for (const status of ['active', 'canceled', 'past_due', 'revoked'] as const) {
      for (const days of [null, -4, -3, -2, 0, 1]) {
        const currentPeriodEnd = days === null ? null : ago(-days * DAY)
        await db().delete(memberEntitlement).where(eq(memberEntitlement.memberId, kiwi.id))
        await db()
          .insert(memberEntitlement)
          .values({ ...right, status, currentPeriodEnd })
        const premium = isPremium([{ status, currentPeriodEnd }], NOW)
        expect([status, days, await names(lin)]).toEqual([status, days, premium ? ['Kiwi'] : []])
      }
    }
  })

  it('una lista deja de verse a los 14 días sin entrar', async () => {
    const lin = await almas.person('Lin')
    await almas.person('Hoy', { souls: { 101: 2, 102: 2, 103: 2 }, seenAt: ago(DAY / 2) })
    await almas.person('Semana', { souls: { 101: 2, 102: 2 }, seenAt: ago(6 * DAY) })
    await almas.person('Antes', { souls: { 101: 2 }, seenAt: ago(14 * DAY - 1) })
    await almas.person('Hace mucho', { souls: { 101: 2 }, seenAt: ago(14 * DAY) })
    const { people } = await match(lin)
    expect(people.map((one) => [one.person.name, one.seen])).toEqual([
      ['Hoy', 'today'],
      ['Semana', 'week'],
      ['Antes', null],
    ])
  })

  it('quien cerró sesión cuenta por su último inicio', async () => {
    const lin = await almas.person('Lin')
    const kiwi = await almas.person('Kiwi', { souls: { 101: 2 }, seenAt: null })
    expect(await names(lin)).toEqual([])
    await db()
      .insert(memberDevice)
      .values({ memberId: kiwi.id, deviceHash: kiwi.id, lastSeenAt: ago(2 * DAY) })
    expect((await match(lin)).people[0]?.seen).toBe('week')
  })

  it('no sale nadie con un bloqueo entre los dos, ni a quien bloqueó el panel', async () => {
    const lin = await almas.person('Lin')
    const people = await Promise.all(
      ['Yo la bloqueé', 'Me bloqueó', 'Sin comentar', 'Sin entrar'].map((name) =>
        almas.person(name, { souls: { 101: 2 } }),
      ),
    )
    expect(await names(lin)).toHaveLength(4)
    await db()
      .insert(memberMute)
      .values([
        { memberId: lin.id, mutedId: people[0]!.id },
        { memberId: people[1]!.id, mutedId: lin.id },
      ])
    await db().insert(memberCommentBlock).values({ memberId: people[2]!.id })
    await db().insert(memberBlock).values({ memberId: people[3]!.id })
    expect(await names(lin)).toEqual([])
  })

  it('sin clase deja de salir, y vuelve al elegirla', async () => {
    const lin = await almas.person('Lin')
    const kiwi = await almas.person('Kiwi', { souls: { 101: 2 } })
    const set = (breedId: number | null) =>
      db().update(memberProfile).set({ breedId }).where(eq(memberProfile.id, kiwi.profile))
    await set(null)
    expect(await names(lin)).toEqual([])
    await set(1)
    expect(await names(lin)).toEqual(['Kiwi'])
  })

  it('no sale por un alma que se guarda o que ya prometió', async () => {
    const lin = await almas.person('Lin')
    const kiwi = await almas.person('Kiwi', { souls: { 101: 2, 102: 2, 103: 2 } })
    const bruma = await almas.person('Bruma', { listed: false })
    await db()
      .insert(memberTradeHold)
      .values({ profileId: kiwi.profile, monsterId: 101, quantity: 1 })
    await almas.trade(
      bruma,
      kiwi,
      { to: [{ monsterId: 102, quantity: 1 }] },
      { status: 'accepted' },
    )
    expect((await match(lin)).people[0]?.gets).toEqual([{ monsterId: 103, quantity: 1 }])
  })

  it('un alma concreta: quién la ofrece, aunque ya la tenga, y primero a quien le falta más de lo mío', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 1, 102: 2, 103: 2 } })
    await almas.person('Le falta una', { souls: { 101: 3, 102: 1 } })
    await almas.person('Le faltan dos', { souls: { 101: 2 } })
    await almas.person('No la ofrece', { souls: { 101: 1, 104: 2 } })
    const { people, fits } = await match(lin, { soul: 101 })
    expect(people.map((one) => [one.person.name, one.offers])).toEqual([
      ['Le faltan dos', 1],
      ['Le falta una', 2],
    ])
    // Los de esa alma, no «No la ofrece», que encaja por la 104.
    expect(fits).toBe(2)
    expect((await match(lin, { soul: 103 })).fits).toBe(0)
  })

  it('va por páginas, sin repetir ni saltarse a nadie', async () => {
    const lin = await almas.person('Lin')
    const all = await Promise.all(
      Array.from({ length: 7 }, (_, i) =>
        almas.person(`P${i}`, { souls: { 101: 2, 102: 1 + (i % 2) } }),
      ),
    )
    const seen: string[] = []
    let after: string | null = null
    let pages = 0
    do {
      const page: Awaited<ReturnType<typeof match>> = await match(lin, { after, limit: 3 })
      seen.push(...page.people.map((one) => one.person.id))
      expect(page.fits).toBe(0)
      after = page.next
      pages += 1
    } while (after)
    expect(pages).toBe(3)
    expect(seen).toHaveLength(7)
    expect(new Set(seen)).toEqual(new Set(all.map((one) => one.profile)))
  })

  it.each([
    '',
    'x',
    '1',
    '1_nada',
    'x_00000000-0000-4000-8000-000000000000',
    '99999999999999999999_00000000-0000-4000-8000-000000000000',
  ])('con un cursor que no vale (%j) empieza por el principio', async (after) => {
    const lin = await almas.person('Lin')
    await almas.person('Kiwi', { souls: { 101: 2 } })
    expect(await names(lin, { after })).toEqual(['Kiwi'])
  })
})

describe('readPerson: lo que ofrece una persona', () => {
  it('todo lo que ofrece, también lo que ya tengo, y nada de lo que solo tiene', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 1, 102: 2 } })
    const kiwi = await almas.person('Kiwi', { souls: { 101: 3, 103: 1, 104: 2 } })
    const found = await readPerson(db(), viewer(lin), kiwi.profile, { souls: SOULS, now: NOW })
    expect(found).toMatchObject({
      person: { id: kiwi.profile, name: 'Kiwi' },
      offers: [
        { monsterId: 101, quantity: 2 },
        { monsterId: 104, quantity: 1 },
      ],
      gives: [102],
    })
    // Que tiene la 103, sin que le sobre, no se dice.
    expect(Object.keys(found!).sort()).toEqual(['gets', 'gives', 'offers', 'person', 'seen'])
    expect(JSON.stringify(found)).not.toContain('Cuenta de')
    expect(JSON.stringify(found)).not.toContain(kiwi.id)
  })

  it('no existe para quien no la puede ver, ni con un id cualquiera', async () => {
    const lin = await almas.person('Lin')
    const read = (id: string) => readPerson(db(), viewer(lin), id, { souls: SOULS, now: NOW })
    const hidden = await almas.person('Sin publicar', { souls: { 101: 2 }, listed: false })
    const far = await almas.person('Lejos', { souls: { 101: 2 }, server: 'Draconiros' })
    expect(await read(hidden.profile)).toBeNull()
    expect(await read(far.profile)).toBeNull()
    expect(await read(lin.profile)).toBeNull()
    expect(await read('nada')).toBeNull()
  })
})

describe('summarizeSouls: la lista del Ocre', () => {
  it('cuánta gente ofrece cada alma, cuánta encaja y sus caras', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 1, 102: 2 } })
    await almas.person('Encaja', { souls: { 101: 2, 103: 2 } })
    await almas.person('Solo tiene', { souls: { 102: 1, 103: 5 } })
    const summary = await summarizeSouls(db(), viewer(lin), { souls: SOULS, now: NOW })
    expect(summary.offers).toEqual({ 101: 1, 103: 2 })
    expect(summary.fits).toBe(1)
    expect(summary.faces).toEqual([expect.any(String)])
  })

  it('gratis, encaja quien tiene algo que falta', async () => {
    const lin = await almas.person('Lin', { premium: false, listed: false })
    await almas.person('Una', { souls: { 101: 2 } })
    await almas.person('Otra', { souls: { 103: 2 } })
    const summary = await summarizeSouls(db(), viewer(lin, false), { souls: SOULS, now: NOW })
    expect(summary.fits).toBe(2)
    expect(summary.faces).toHaveLength(2)
  })
})
