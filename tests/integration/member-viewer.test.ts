import { randomUUID } from 'node:crypto'

import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createMemberAuth } from '@/lib/members/auth'
import { memberEntitlement } from '@/lib/members/schema'
import { getViewer, type ViewerDeps } from '@/lib/members/viewer'

import { startPayload } from './payload'

// ENT-3. `getViewer` es lo único que mira la sesión y el Premium del miembro en rutas
// dinámicas. Se prueba con cabeceras de sesión de verdad (plugin de pruebas de Better Auth)
// y filas reales de `member_entitlement`: anónimo, miembro gratis, Premium y Premium vencido.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const DAY = 24 * 60 * 60 * 1000

let payload: Payload

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: 'http://localhost:3000' },
    plugins: [testUtils()],
  })
}

async function memberWithSession(name = 'Aventurera') {
  const auth = newAuth()
  const { test } = await auth.$context
  const id = randomUUID()
  const member = await test.saveUser(
    test.createUser({ id, email: `miembro-${id}@torrentearcano.test`, name }),
  )
  const headers = await test.getAuthHeaders({ userId: member.id })
  return { auth, member, headers }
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
  await payload.destroy()
})

describe('getViewer', () => {
  it('sin sesión es anónimo', async () => {
    const auth = newAuth()
    expect(await getViewer(new Headers(), { auth, db: payload.db.drizzle })).toEqual({
      signedIn: false,
    })
  })

  it('una cookie que no es de sesión sigue siendo anónimo', async () => {
    const auth = newAuth()
    const headers = new Headers({ cookie: 'ta-session=basura.firma' })
    expect(await getViewer(headers, { auth, db: payload.db.drizzle })).toEqual({
      signedIn: false,
    })
  })

  it('una sesión de un miembro que ya no existe es anónima (caché de cookie tras borrar la cuenta)', async () => {
    const id = randomUUID()
    // La caché de la cookie de sesión aún devuelve al miembro durante unos minutos después de
    // borrar la cuenta: getViewer no debe darlo por dentro si su fila ya no está.
    const auth = {
      api: {
        getSession: async () => ({
          session: { id: randomUUID(), userId: id },
          user: { id, name: 'Borrada', email: `borrada-${id}@torrentearcano.test`, image: null },
        }),
      },
    } as unknown as ViewerDeps['auth']
    expect(await getViewer(new Headers(), { auth, db: payload.db.drizzle })).toEqual({
      signedIn: false,
    })
  })

  it('un miembro sin derechos no es Premium', async () => {
    const { auth, member, headers } = await memberWithSession('Gratuita')
    expect(await getViewer(headers, { auth, db: payload.db.drizzle })).toEqual({
      signedIn: true,
      memberId: member.id,
      name: 'Gratuita',
      email: member.email,
      image: null,
      premium: false,
      plan: 'free',
    })
  })

  it('un miembro con una concesión manual vigente es Premium', async () => {
    const { auth, member, headers } = await memberWithSession()
    await grant(member.id, { currentPeriodEnd: new Date(Date.now() + 30 * DAY) })
    const viewer = await getViewer(headers, { auth, db: payload.db.drizzle })
    expect(viewer).toMatchObject({ signedIn: true, memberId: member.id, premium: true })
  })

  it('con la concesión vencida ya no es Premium', async () => {
    const { auth, member, headers } = await memberWithSession()
    await grant(member.id, { currentPeriodEnd: new Date(Date.now() - DAY) })
    const viewer = await getViewer(headers, { auth, db: payload.db.drizzle })
    expect(viewer).toMatchObject({ signedIn: true, premium: false })
  })

  it('una concesión revocada no cuenta y la de otro miembro tampoco', async () => {
    const { auth, member, headers } = await memberWithSession()
    const other = await memberWithSession('Otra')
    await grant(member.id, {
      status: 'revoked',
      currentPeriodEnd: new Date(Date.now() + 30 * DAY),
    })
    await grant(other.member.id, { currentPeriodEnd: new Date(Date.now() + 30 * DAY) })
    const viewer = await getViewer(headers, { auth, db: payload.db.drizzle })
    expect(viewer).toMatchObject({ signedIn: true, premium: false })
  })

  it('el reloj es el que se le pasa: en el instante del fin ya no es Premium', async () => {
    const { auth, member, headers } = await memberWithSession()
    const end = new Date(Date.now() + 10 * DAY)
    await grant(member.id, { currentPeriodEnd: end })
    const deps = { auth, db: payload.db.drizzle }
    expect(await getViewer(headers, { ...deps, now: new Date(end.getTime() - 1) })).toMatchObject({
      premium: true,
    })
    expect(await getViewer(headers, { ...deps, now: end })).toMatchObject({ premium: false })
  })
})
