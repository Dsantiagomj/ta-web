import { randomUUID } from 'node:crypto'

import { eq } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createMemberAuth } from '@/lib/members/auth'
import { GrantError, grantPremium, revokeEntitlement, searchMembers } from '@/lib/members/grants'
import { memberEntitlement } from '@/lib/members/schema'
import { getViewer } from '@/lib/members/viewer'

import { createPanelUser, startPayload } from './payload'

// ENT-2. Concesión manual de Premium desde el panel: solo un administrador busca miembros,
// concede y revoca. Se prueba sobre la base real con usuarios del panel de verdad (admin y
// editor) y con el `getViewer` de la app para comprobar que el derecho abre y cierra el acceso.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const DAY = 24 * 60 * 60 * 1000

let payload: Payload
let admin: Awaited<ReturnType<typeof createPanelUser>>
let editor: Awaited<ReturnType<typeof createPanelUser>>

const db = () => payload.db.drizzle

function newAuth() {
  return createMemberAuth(db(), {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: 'http://localhost:3000' },
    plugins: [testUtils()],
  })
}

async function newMember(label = 'Aventurera') {
  const auth = newAuth()
  const { test } = await auth.$context
  const id = randomUUID()
  const email = `${label.toLowerCase()}-${id}@torrentearcano.test`
  const member = await test.saveUser(test.createUser({ id, email, name: label }))
  const headers = await test.getAuthHeaders({ userId: member.id })
  return { auth, member, email, headers }
}

const viewerOf = (m: Awaited<ReturnType<typeof newMember>>) =>
  getViewer(m.headers, { auth: m.auth, db: db() })

const rowsOf = (memberId: string) =>
  db().select().from(memberEntitlement).where(eq(memberEntitlement.memberId, memberId))

beforeAll(async () => {
  payload = await startPayload()
  admin = await createPanelUser(payload, 'admin')
  editor = await createPanelUser(payload, 'editor')
})

afterAll(async () => {
  await payload.destroy()
})

describe('conceder Premium a mano', () => {
  it('un administrador concede: fila manual, plan beta, activa, con el fin elegido', async () => {
    const m = await newMember()
    const until = new Date(Date.now() + 30 * DAY)
    await grantPremium(db(), admin, { memberId: m.member.id, until })

    const [row] = await rowsOf(m.member.id)
    expect(row).toMatchObject({
      source: 'manual',
      plan: 'beta',
      status: 'active',
      providerRef: null,
    })
    expect(row!.currentPeriodEnd?.getTime()).toBe(until.getTime())
  })

  it('la concesión hace Premium al miembro hasta el fin y ni un instante más', async () => {
    const m = await newMember()
    expect(await viewerOf(m)).toMatchObject({ premium: false })
    const until = new Date(Date.now() + 2 * DAY)
    await grantPremium(db(), admin, { memberId: m.member.id, until })

    expect(await viewerOf(m)).toMatchObject({ premium: true })
    const deps = { auth: m.auth, db: db() }
    expect(
      await getViewer(m.headers, { ...deps, now: new Date(until.getTime() - 1) }),
    ).toMatchObject({ premium: true })
    expect(await getViewer(m.headers, { ...deps, now: until })).toMatchObject({ premium: false })
  })

  it('no concede con un fin que ya pasó, con uno inválido ni a un miembro que no existe', async () => {
    const m = await newMember()
    const past = new Date(Date.now() - 1000)
    await expect(grantPremium(db(), admin, { memberId: m.member.id, until: past })).rejects.toThrow(
      GrantError,
    )
    await expect(
      grantPremium(db(), admin, { memberId: m.member.id, until: new Date('nope') }),
    ).rejects.toThrow(GrantError)
    await expect(
      grantPremium(db(), admin, { memberId: randomUUID(), until: new Date(Date.now() + DAY) }),
    ).rejects.toThrow(GrantError)
    expect(await rowsOf(m.member.id)).toHaveLength(0)
  })

  it('no concede más de 10 años: un año como 9999 da invalid, no un error de la base', async () => {
    const m = await newMember()
    const far = new Date('9999-12-31T23:59:59Z')
    await expect(
      grantPremium(db(), admin, { memberId: m.member.id, until: far }),
    ).rejects.toMatchObject({ name: 'GrantError', code: 'invalid' })
    const tenYears = new Date(Date.now() + 10 * 365 * DAY)
    await grantPremium(db(), admin, { memberId: m.member.id, until: tenYears })
    expect(await rowsOf(m.member.id)).toHaveLength(1)
  })

  it('un editor y una petición sin sesión de panel no conceden', async () => {
    const m = await newMember()
    const until = new Date(Date.now() + DAY)
    for (const actor of [editor, null, undefined, { role: null }, { role: 'Admin' }]) {
      await expect(
        grantPremium(db(), actor, { memberId: m.member.id, until }),
      ).rejects.toMatchObject({ code: 'forbidden' })
    }
    expect(await rowsOf(m.member.id)).toHaveLength(0)
    expect(await viewerOf(m)).toMatchObject({ premium: false })
  })
})

describe('revocar', () => {
  it('revocar corta el Premium al instante y deja la fila con updated_at nuevo', async () => {
    const m = await newMember()
    await grantPremium(db(), admin, {
      memberId: m.member.id,
      until: new Date(Date.now() + 30 * DAY),
    })
    expect(await viewerOf(m)).toMatchObject({ premium: true })
    const [before] = await rowsOf(m.member.id)

    // Un `now` explícito: la fila nace con el reloj de Postgres y la revocación usa el de la
    // app, que pueden caer en el mismo milisegundo.
    const now = new Date(before!.updatedAt.getTime() + 60_000)
    await revokeEntitlement(db(), admin, { entitlementId: before!.id, now })

    expect(await viewerOf(m)).toMatchObject({ premium: false })
    const [after] = await rowsOf(m.member.id)
    expect(after!.status).toBe('revoked')
    expect(after!.updatedAt.getTime()).toBe(now.getTime())
    expect(after!.currentPeriodEnd?.getTime()).toBe(before!.currentPeriodEnd?.getTime())
  })

  it('un editor y una petición sin sesión de panel no revocan', async () => {
    const m = await newMember()
    await grantPremium(db(), admin, {
      memberId: m.member.id,
      until: new Date(Date.now() + 30 * DAY),
    })
    const [row] = await rowsOf(m.member.id)
    for (const actor of [editor, null]) {
      await expect(
        revokeEntitlement(db(), actor, { entitlementId: row!.id }),
      ).rejects.toMatchObject({ code: 'forbidden' })
    }
    expect(await viewerOf(m)).toMatchObject({ premium: true })
  })

  it('no toca los derechos del proveedor de pagos ni uno que no existe', async () => {
    const m = await newMember()
    const [paid] = await db()
      .insert(memberEntitlement)
      .values({
        memberId: m.member.id,
        source: 'polar',
        plan: 'monthly',
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 30 * DAY),
        providerRef: `sub_${randomUUID()}`,
      })
      .returning()
    await expect(revokeEntitlement(db(), admin, { entitlementId: paid!.id })).rejects.toMatchObject(
      { code: 'not_manual' },
    )
    await expect(
      revokeEntitlement(db(), admin, { entitlementId: randomUUID() }),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      revokeEntitlement(db(), admin, { entitlementId: 'no-es-un-uuid' }),
    ).rejects.toMatchObject({ code: 'not_found' })
    expect(await viewerOf(m)).toMatchObject({ premium: true })
  })
})

describe('buscar miembros', () => {
  it('encuentra por correo o por nombre, sin importar mayúsculas, y dice quién es Premium', async () => {
    const tag = randomUUID().slice(0, 8)
    const free = await newMember(`Gratis${tag}`)
    const premium = await newMember(`Premium${tag}`)
    await grantPremium(db(), admin, {
      memberId: premium.member.id,
      until: new Date(Date.now() + 5 * DAY),
    })

    const byEmail = await searchMembers(db(), admin, { query: free.email.toUpperCase() })
    expect(byEmail.map((r) => r.id)).toEqual([free.member.id])
    expect(byEmail[0]).toMatchObject({ email: free.email, name: `Gratis${tag}`, premium: false })
    expect(byEmail[0]!.entitlements).toEqual([])

    const byName = await searchMembers(db(), admin, { query: `premium${tag}` })
    expect(byName).toHaveLength(1)
    expect(byName[0]).toMatchObject({ id: premium.member.id, premium: true })
    expect(byName[0]!.entitlements).toEqual([
      expect.objectContaining({ source: 'manual', plan: 'beta', status: 'active', active: true }),
    ])
  })

  it('un derecho revocado o vencido sale en la lista pero no cuenta como Premium', async () => {
    const m = await newMember(`Vencida${randomUUID().slice(0, 8)}`)
    await grantPremium(db(), admin, {
      memberId: m.member.id,
      until: new Date(Date.now() + DAY),
    })
    const [row] = await rowsOf(m.member.id)
    await revokeEntitlement(db(), admin, { entitlementId: row!.id })

    const [found] = await searchMembers(db(), admin, { query: m.email })
    expect(found).toMatchObject({ premium: false })
    expect(found!.entitlements).toEqual([
      expect.objectContaining({ status: 'revoked', active: false }),
    ])
  })

  it('% y _ se buscan tal cual; una búsqueda vacía o de una letra no devuelve nada', async () => {
    await newMember('Cualquiera')
    expect(await searchMembers(db(), admin, { query: '%%' })).toEqual([])
    expect(await searchMembers(db(), admin, { query: '' })).toEqual([])
    expect(await searchMembers(db(), admin, { query: '   ' })).toEqual([])
    expect(await searchMembers(db(), admin, { query: 'c' })).toEqual([])
  })

  it('devuelve como mucho 20 miembros', async () => {
    const tag = `masa${randomUUID().slice(0, 8)}`
    for (let i = 0; i < 22; i++) await newMember(`${tag}-${i}`)
    expect(await searchMembers(db(), admin, { query: tag })).toHaveLength(20)
  })

  it('un editor y una petición sin sesión de panel no ven miembros', async () => {
    const m = await newMember()
    for (const actor of [editor, null]) {
      await expect(searchMembers(db(), actor, { query: m.email })).rejects.toMatchObject({
        code: 'forbidden',
      })
    }
  })
})
