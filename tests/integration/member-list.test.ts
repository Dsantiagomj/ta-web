import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { blockMember } from '@/lib/members/device-report'
import { isPremium, type EntitlementStatus } from '@/lib/members/entitlements'
import { PAGE_SIZE, listMembers } from '@/lib/members/member-list'
import {
  member,
  memberAccount,
  memberDevice,
  memberEntitlement,
  memberProfile,
  memberSession,
} from '@/lib/members/schema'

import { createPanelUser, startPayload } from './payload'

// «Cuentas de la web» (/admin/miembros): todas las cuentas, con su Premium y hasta cuándo dura.
// El filtro y el orden los hace la base, así que aquí se comprueba que dice lo mismo que
// `isPremium`, y que solo un administrador la lee.
const NOW = new Date('2026-12-24T12:00:00.000Z')
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const at = (ms: number) => new Date(NOW.getTime() + ms)

let payload: Payload
let admin: Awaited<ReturnType<typeof createPanelUser>>
let editor: Awaited<ReturnType<typeof createPanelUser>>

const db = () => payload.db.drizzle

async function newMember(name: string, createdAt = at(-10 * DAY)) {
  const id = randomUUID()
  await db()
    .insert(member)
    .values({ id, name, email: `${name.toLowerCase()}-${id}@torrentearcano.test`, createdAt })
  return id
}

const right = (
  memberId: string,
  status: EntitlementStatus,
  end: Date | null,
  more: { plan?: string; createdAt?: Date } = {},
) =>
  db()
    .insert(memberEntitlement)
    .values({ memberId, source: 'manual', plan: 'beta', status, currentPeriodEnd: end, ...more })

const list = (options: Partial<Parameters<typeof listMembers>[2]> = {}) =>
  listMembers(db(), admin, { now: NOW, ...options })
const names = async (options?: Parameters<typeof list>[0]) =>
  (await list(options)).members.map((found) => found.name)

beforeAll(async () => {
  payload = await startPayload()
  admin = await createPanelUser(payload, 'admin')
  editor = await createPanelUser(payload, 'editor')
})

afterAll(async () => {
  await payload.destroy()
})

beforeEach(async () => {
  await db().execute(sql`delete from member`)
})

describe('quién la lee', () => {
  it('un editor y una petición sin sesión del panel no', async () => {
    for (const actor of [editor, null]) {
      await expect(listMembers(db(), actor, { now: NOW })).rejects.toMatchObject({
        code: 'forbidden',
      })
    }
  })
})

describe('todas las cuentas', () => {
  it('sin buscar nada salen todas, primero las más nuevas, con los totales', async () => {
    await newMember('Vieja', at(-3 * DAY))
    const premium = await newMember('Nueva', at(-1 * DAY))
    const blocked = await newMember('Media', at(-2 * DAY))
    await right(premium, 'active', at(DAY))
    await blockMember(db(), admin, { memberId: blocked })

    const result = await list()
    expect(result.members.map((found) => found.name)).toEqual(['Nueva', 'Media', 'Vieja'])
    expect(result).toMatchObject({
      totals: { all: 3, premium: 1, free: 2, blocked: 1 },
      matches: 3,
      page: 1,
      pages: 1,
    })
    expect(result.members.map((found) => found.blocked)).toEqual([false, true, false])
  })

  it('cada una trae cómo entra, sus personajes creados y su última visita', async () => {
    const id = await newMember('Ana')
    await newMember('Nadie')
    for (const providerId of ['google', 'credential']) {
      await db()
        .insert(memberAccount)
        .values({ id: randomUUID(), accountId: randomUUID(), providerId, userId: id })
    }
    await db()
      .insert(memberProfile)
      .values([
        { memberId: id, name: 'Yugo', breedId: 1, isDefault: true },
        { memberId: id, name: 'Adamai', breedId: 2 },
        // Sin clase aún no está creado: no cuenta.
        { memberId: id, name: 'Principal' },
      ])
    await db()
      .insert(memberDevice)
      .values([
        { memberId: id, deviceHash: 'a', lastSeenAt: at(-5 * DAY) },
        { memberId: id, deviceHash: 'b', lastSeenAt: at(-4 * DAY) },
      ])
    await db()
      .insert(memberSession)
      .values({
        id: randomUUID(),
        token: randomUUID(),
        userId: id,
        expiresAt: at(DAY),
        updatedAt: at(-2 * DAY),
      })

    const { members } = await list({ query: 'ana' })
    expect(members).toHaveLength(1)
    expect(members[0]).toMatchObject({ providers: ['credential', 'google'], characters: 2 })
    expect(members[0]!.lastSeenAt).toEqual(at(-2 * DAY))

    const [nobody] = (await list({ query: 'nadie' })).members
    expect(nobody).toMatchObject({ providers: [], characters: 0, lastSeenAt: null })
  })
})

describe('Premium', () => {
  const cases: [string, [EntitlementStatus, Date | null][], Date | null][] = [
    ['sin derechos', [], null],
    ['vigente', [['active', at(DAY)]], at(DAY)],
    ['sin fin', [['active', null]], null],
    ['acaba justo ahora', [['active', NOW]], null],
    ['vencida', [['active', at(-1)]], null],
    ['cancelada con periodo', [['canceled', at(HOUR)]], at(HOUR)],
    ['cancelada sin fecha', [['canceled', null]], null],
    ['pago pendiente en gracia', [['past_due', at(-2 * DAY)]], at(DAY)],
    ['pago pendiente sin gracia', [['past_due', at(-3 * DAY)]], null],
    ['revocada', [['revoked', at(DAY)]], null],
    ['revocada sin fecha', [['revoked', null]], null],
    [
      'dos vigentes: vale la que dura más',
      [
        ['active', at(DAY)],
        ['active', at(5 * DAY)],
      ],
      at(5 * DAY),
    ],
    [
      'una vigente y una revocada más larga',
      [
        ['active', at(DAY)],
        ['revoked', at(9 * DAY)],
      ],
      at(DAY),
    ],
    [
      'con fin y sin fin: no acaba',
      [
        ['active', at(DAY)],
        ['active', null],
      ],
      null,
    ],
  ]

  it.each(cases)('%s', async (_name, rows, until) => {
    const id = await newMember('Caso')
    for (const [status, end] of rows) await right(id, status, end)
    const premium = isPremium(
      rows.map(([status, currentPeriodEnd]) => ({ status, currentPeriodEnd })),
      NOW,
    )

    const [found] = (await list()).members
    expect(found!.premium).toBe(premium)
    expect(found!.premiumUntil).toEqual(until)
    expect(found!.entitlements).toHaveLength(rows.length)
    // La base filtra con la misma regla.
    expect((await list({ filter: 'premium' })).matches).toBe(premium ? 1 : 0)
    expect((await list({ filter: 'free' })).matches).toBe(premium ? 0 : 1)
  })

  it('cada derecho dice de dónde viene, su plan y si da acceso ahora', async () => {
    const id = await newMember('Ana')
    // Con su fecha de alta: salen del más viejo al más nuevo.
    await right(id, 'active', at(DAY), { plan: 'navidad-2026', createdAt: at(-2 * DAY) })
    await right(id, 'revoked', at(DAY), { createdAt: at(-DAY) })
    const [found] = (await list()).members
    expect(found!.entitlements).toEqual([
      expect.objectContaining({ source: 'manual', plan: 'navidad-2026', active: true }),
      expect.objectContaining({ plan: 'beta', status: 'revoked', active: false }),
    ])
  })
})

describe('buscar, filtrar y ordenar', () => {
  it('busca por correo o nombre sin mirar mayúsculas, con % y _ tal cual', async () => {
    await newMember('Ana')
    await newMember('Berta_1')
    expect(await names({ query: ' ANA ' })).toEqual(['Ana'])
    expect(await names({ query: 'berta_1-' })).toEqual(['Berta_1'])
    expect(await names({ query: '%' })).toEqual([])
    expect(await names({ query: '_' })).toEqual(['Berta_1'])
  })

  it('el filtro y la búsqueda van juntos; los totales son siempre de toda la web', async () => {
    const ana = await newMember('Ana')
    const other = await newMember('Anabel')
    await right(ana, 'active', at(DAY))
    await blockMember(db(), admin, { memberId: other })
    const result = await list({ query: 'ana', filter: 'premium' })
    expect(result.members.map((found) => found.name)).toEqual(['Ana'])
    expect(result).toMatchObject({ matches: 1, totals: { all: 2, premium: 1, blocked: 1 } })
    expect(await names({ filter: 'blocked' })).toEqual(['Anabel'])
  })

  it('ordena por antigüedad, por última visita y por el Premium que acaba antes', async () => {
    const a = await newMember('A', at(-1 * DAY))
    const b = await newMember('B', at(-2 * DAY))
    const c = await newMember('C', at(-3 * DAY))
    const d = await newMember('D', at(-4 * DAY))
    await right(a, 'active', null)
    await right(b, 'active', at(9 * DAY))
    await right(c, 'active', at(DAY))
    await right(d, 'active', at(-DAY))
    await db()
      .insert(memberDevice)
      .values({ memberId: b, deviceHash: 'x', lastSeenAt: at(-HOUR) })
    await db()
      .insert(memberDevice)
      .values({ memberId: d, deviceHash: 'y', lastSeenAt: at(-1) })

    expect(await names({ sort: 'oldest' })).toEqual(['D', 'C', 'B', 'A'])
    expect((await names({ sort: 'lastSeen' })).slice(0, 2)).toEqual(['D', 'B'])
    expect(await names({ sort: 'premiumEnd' })).toEqual(['C', 'B', 'A', 'D'])
  })
})

describe('páginas', () => {
  it('va de página en página sin repetir ni saltarse a nadie, y una de más es la última', async () => {
    // Todas a la vez, como un alta en bloque: el orden no puede depender de la suerte.
    await db()
      .insert(member)
      .values(
        Array.from({ length: PAGE_SIZE + 3 }, (_, i) => ({
          id: randomUUID(),
          name: `M${i}`,
          email: `m${i}@torrentearcano.test`,
          createdAt: NOW,
        })),
      )
    const one = await list()
    const two = await list({ page: 2 })
    expect(one).toMatchObject({ matches: PAGE_SIZE + 3, page: 1, pages: 2 })
    expect(one.members).toHaveLength(PAGE_SIZE)
    expect(two.members).toHaveLength(3)
    expect(new Set([...one.members, ...two.members].map((found) => found.id)).size).toBe(
      PAGE_SIZE + 3,
    )
    expect((await list({ page: 99 })).page).toBe(2)
    expect((await list({ page: 0 })).page).toBe(1)
  })
})
