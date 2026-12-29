import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getAccount } from '@/lib/members/account'
import { createMemberAuth } from '@/lib/members/auth'
import { saveAvatar } from '@/lib/members/avatar'
import { member, memberEntitlement, memberProfile } from '@/lib/members/schema'
import { getViewer } from '@/lib/members/viewer'

import { startPayload } from './payload'

// AUTH-10. `getAccount` es lo que /api/me devuelve a la cabecera: el miembro de la sesión, su
// plan (gratis, Premium o Premium terminado) y sus perfiles. Sesiones de verdad (plugin de
// pruebas de Better Auth) y filas reales; nunca datos de otro miembro.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const DAY = 24 * 60 * 60 * 1000

let payload: Payload
const created: string[] = []

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: 'http://localhost:3000' },
    plugins: [testUtils()],
  })
}

async function memberWithSession(name = 'Aventurera', image: string | null = null) {
  const auth = newAuth()
  const { test } = await auth.$context
  const id = randomUUID()
  const email = `cuenta-${id}@torrentearcano.test`
  const saved = await test.saveUser(test.createUser({ id, email, name, image }))
  created.push(saved.id)
  const headers = await test.getAuthHeaders({ userId: saved.id })
  return { auth, member: saved, email, headers }
}

async function grant(memberId: string, values: Partial<typeof memberEntitlement.$inferInsert>) {
  await payload.db.drizzle.insert(memberEntitlement).values({
    memberId,
    source: 'manual',
    plan: 'beta',
    status: 'active',
    ...values,
  })
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  if (created.length > 0) {
    await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  }
  await payload.destroy()
})

describe('getAccount', () => {
  it('sin sesión, o con una cookie que no es de sesión, no hay cuenta', async () => {
    const deps = { auth: newAuth(), db: payload.db.drizzle }
    expect(await getAccount(new Headers(), deps)).toEqual({ signedIn: false })
    const junk = new Headers({ cookie: 'better-auth.session_token=basura.firma' })
    expect(await getAccount(junk, deps)).toEqual({ signedIn: false })
  })

  it('con quién mira ya leído, no vuelve a buscar la sesión', async () => {
    const { auth, headers } = await memberWithSession()
    const db = payload.db.drizzle
    const viewer = await getViewer(headers, { auth, db })
    const again: typeof auth = {
      ...auth,
      api: new Proxy(auth.api, {
        get() {
          throw new Error('la sesión se leyó otra vez')
        },
      }),
    }
    expect(await getAccount(headers, { auth: again, db, viewer })).toEqual(
      await getAccount(headers, { auth, db }),
    )
  })

  it('un miembro sin derechos recién creado: cuenta gratis y sin personaje', async () => {
    const { auth, email, headers, member: saved } = await memberWithSession('Gratuita')
    const [row] = await payload.db.drizzle
      .select({ createdAt: member.createdAt })
      .from(member)
      .where(eq(member.id, saved.id))
    expect(await getAccount(headers, { auth, db: payload.db.drizzle })).toEqual({
      signedIn: true,
      name: 'Gratuita',
      email,
      avatar: null,
      avatarUploaded: false,
      memberSince: row!.createdAt.toISOString(),
      premium: false,
      plan: 'free',
      profiles: [],
      importOffered: false,
    })
  })

  it('trae el sexo y el servidor del personaje', async () => {
    const { auth, member: m, headers } = await memberWithSession()
    await payload.db.drizzle.insert(memberProfile).values({
      memberId: m.id,
      name: 'Aria',
      isDefault: true,
      breedId: 4,
      gender: 'f',
      server: 'Tal Kasha',
    })
    const account = await getAccount(headers, { auth, db: payload.db.drizzle })
    if (!account.signedIn) throw new Error('debería haber sesión')
    expect(account.profiles).toEqual([
      {
        id: expect.any(String),
        name: 'Aria',
        isDefault: true,
        breedId: 4,
        gender: 'f',
        server: 'Tal Kasha',
        head: '/img/game/cabezas/sram-mujer.webp',
        readOnly: false,
      },
    ])
  })

  it('cada personaje trae su cabeza y si se puede escribir (PREM-1, S23)', async () => {
    const { auth, member: m, headers } = await memberWithSession()
    const deps = { auth, db: payload.db.drizzle }
    const base = Date.now() - 10 * DAY
    await payload.db.drizzle.insert(memberProfile).values([
      {
        memberId: m.id,
        name: 'Lin',
        isDefault: true,
        breedId: 9,
        gender: 'f',
        createdAt: new Date(base),
      },
      {
        memberId: m.id,
        name: 'Kiwi',
        isDefault: false,
        breedId: 4,
        gender: 'm',
        createdAt: new Date(base + DAY),
      },
      { memberId: m.id, name: 'Sin clase', isDefault: false, createdAt: new Date(base + 2 * DAY) },
    ])
    const view = async () => {
      const account = await getAccount(headers, deps)
      if (!account.signedIn) throw new Error('debería haber sesión')
      return account.profiles.map(({ name, head, readOnly }) => ({ name, head, readOnly }))
    }

    // Premium: todos se escriben.
    await grant(m.id, { currentPeriodEnd: new Date(Date.now() + 30 * DAY) })
    expect(await view()).toEqual([
      { name: 'Lin', head: '/img/game/cabezas/ocra-mujer.webp', readOnly: false },
      { name: 'Kiwi', head: '/img/game/cabezas/sram-hombre.webp', readOnly: false },
      { name: 'Sin clase', head: null, readOnly: false },
    ])

    // Premium terminado: solo el primero que creó se escribe; los demás, solo se ven.
    await payload.db.drizzle.delete(memberEntitlement).where(eq(memberEntitlement.memberId, m.id))
    await grant(m.id, { currentPeriodEnd: new Date(Date.now() - DAY) })
    expect((await view()).map(({ name, readOnly }) => ({ name, readOnly }))).toEqual([
      { name: 'Lin', readOnly: false },
      { name: 'Kiwi', readOnly: true },
      { name: 'Sin clase', readOnly: true },
    ])
  })

  it('la imagen: la subida; si no, la cabeza del personaje; si no, la del proveedor', async () => {
    const { auth, member: m, headers } = await memberWithSession('Con foto', 'https://x.test/a.png')
    const deps = { auth, db: payload.db.drizzle }
    expect(await getAccount(headers, deps)).toMatchObject({
      avatar: 'https://x.test/a.png',
      avatarUploaded: false,
    })

    await payload.db.drizzle
      .insert(memberProfile)
      .values({ memberId: m.id, name: 'Aria', isDefault: true, breedId: 4, gender: 'f' })
    expect(await getAccount(headers, deps)).toMatchObject({
      avatar: '/img/game/cabezas/sram-mujer.webp',
      avatarUploaded: false,
    })

    const version = await saveAvatar(payload.db.drizzle, m.id, Buffer.from('webp'))
    expect(await getAccount(headers, deps)).toMatchObject({
      avatar: `/api/cuenta/avatar?v=${version}`,
      avatarUploaded: true,
    })
  })

  it('con una concesión vigente es Premium y trae su avatar', async () => {
    const { auth, member: m, headers } = await memberWithSession('Premium', 'https://x.test/a.png')
    await grant(m.id, { currentPeriodEnd: new Date(Date.now() + 30 * DAY) })
    expect(await getAccount(headers, { auth, db: payload.db.drizzle })).toMatchObject({
      avatar: 'https://x.test/a.png',
      premium: true,
      plan: 'premium',
    })
  })

  it('con solo concesiones vencidas o revocadas, su Premium ha terminado', async () => {
    const { auth, member: m, headers } = await memberWithSession()
    await grant(m.id, { currentPeriodEnd: new Date(Date.now() - DAY) })
    await grant(m.id, { status: 'revoked', currentPeriodEnd: new Date(Date.now() + DAY) })
    expect(await getAccount(headers, { auth, db: payload.db.drizzle })).toMatchObject({
      premium: false,
      plan: 'lapsed',
    })
  })

  it('el reloj es el que se le pasa: en el instante del fin, Premium terminado', async () => {
    const { auth, member: m, headers } = await memberWithSession()
    const end = new Date(Date.now() + 10 * DAY)
    await grant(m.id, { currentPeriodEnd: end })
    const deps = { auth, db: payload.db.drizzle }
    expect(await getAccount(headers, { ...deps, now: new Date(end.getTime() - 1) })).toMatchObject({
      plan: 'premium',
    })
    expect(
      await getAccount(headers, { ...deps, now: new Date(end.getTime() - 1) }),
    ).not.toHaveProperty('sharedUntil')
    // Hasta entonces sus checklists se compartían (apart.ts).
    expect(await getAccount(headers, { ...deps, now: end })).toMatchObject({
      plan: 'lapsed',
      sharedUntil: end.getTime(),
    })
  })

  it('trae solo sus perfiles, el principal primero, y nunca los derechos de otro', async () => {
    const { auth, member: m, headers } = await memberWithSession()
    const other = await memberWithSession('Otra')
    await grant(other.member.id, { currentPeriodEnd: new Date(Date.now() + 30 * DAY) })
    // El alta no crea perfil: cada uno recibe su principal y uno más.
    await payload.db.drizzle.insert(memberProfile).values([
      { memberId: m.id, name: 'Principal', isDefault: true },
      { memberId: other.member.id, name: 'Principal', isDefault: true },
      { memberId: m.id, name: 'Segundo', isDefault: false, breedId: 7 },
      { memberId: other.member.id, name: 'Ajeno', isDefault: false },
    ])

    const account = await getAccount(headers, { auth, db: payload.db.drizzle })

    expect(account).toMatchObject({ plan: 'free', premium: false })
    if (!account.signedIn) throw new Error('debería haber sesión')
    expect(
      account.profiles.map(({ name, isDefault, breedId }) => ({ name, isDefault, breedId })),
    ).toEqual([
      { name: 'Principal', isDefault: true, breedId: null },
      { name: 'Segundo', isDefault: false, breedId: 7 },
    ])
    expect(account.profiles.every((profile) => typeof profile.id === 'string')).toBe(true)
  })
})
