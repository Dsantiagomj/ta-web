import { createHmac, randomBytes } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { DEVICE_COOKIE } from '@/lib/members/devices'
import { blockMember, sharedDevices, unblockMember } from '@/lib/members/device-report'
import { GrantError } from '@/lib/members/grants'

import {
  ORIGIN,
  SECRET,
  authFor,
  fakeNetwork,
  follow,
  freshEmail,
  oauthCallback,
  recordEmails,
  redirectOf,
  registerVerified,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { createPanelUser, startPayload } from './payload'

// El informe del panel (/admin/dispositivos): los navegadores desde los que entraron dos o más
// miembros, con sus cuentas, y el bloqueo de una cuenta. Solo un administrador lo ve y lo usa;
// un miembro bloqueado pierde sus sesiones y no abre otra, ni con correo ni con Google.
let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>
let auth: ReturnType<typeof authFor>
let admin: Awaited<ReturnType<typeof createPanelUser>>
let editor: Awaited<ReturnType<typeof createPanelUser>>

const PROVIDERS = { GOOGLE_CLIENT_ID: 'google-id', GOOGLE_CLIENT_SECRET: 'google-secret' }

beforeAll(async () => {
  payload = await startPayload()
  auth = authFor(payload, PROVIDERS)
  admin = await createPanelUser(payload, 'admin')
  editor = await createPanelUser(payload, 'editor')
})

afterAll(async () => {
  await payload.destroy()
})

beforeEach(() => {
  mail = recordEmails()
  network = fakeNetwork()
})

afterEach(() => {
  mail.stop()
  network.restore()
})

const db = () => payload.db.drizzle
const freshDevice = () => randomBytes(32).toString('base64url')
const hashOf = (id: string) =>
  createHmac('sha256', SECRET).update(`device:${id}`).digest('base64url')
const withDevice = (id: string) => ({ headers: { cookie: `${DEVICE_COOKIE}=${id}` } })

async function memberId(email: string): Promise<string> {
  const result = await db().execute(sql`SELECT id FROM member WHERE email = ${email}`)
  return (result.rows[0] as { id: string }).id
}

async function sessionCount(id: string): Promise<number> {
  const result = await db().execute(
    sql`SELECT count(*)::int AS n FROM member_session WHERE user_id = ${id}`,
  )
  return (result.rows[0] as { n: number }).n
}

/** Dos cuentas verificadas que entran desde el mismo navegador. */
async function twoOnOneDevice() {
  const device = freshDevice()
  const [a, b] = [freshEmail(), freshEmail()]
  for (const email of [a, b]) {
    await registerVerified(auth, mail, email)
    expect((await signIn(auth, email, undefined, withDevice(device))).status).toBe(200)
  }
  return { device, a, b }
}

describe('el informe de dispositivos compartidos', () => {
  it('lista el navegador con sus dos cuentas, y no el de una sola', async () => {
    const { device, a, b } = await twoOnOneDevice()
    const lone = freshDevice()
    const solo = freshEmail()
    await registerVerified(auth, mail, solo)
    await signIn(auth, solo, undefined, withDevice(lone))

    const report = await sharedDevices(db(), admin)
    const found = report.find((entry) => entry.deviceHash === hashOf(device))
    expect(found?.label).toBe(hashOf(device).slice(0, 8))
    expect(found?.members.map((m) => m.email).sort()).toEqual([a, b].sort())
    expect(found?.members[0]).toMatchObject({
      name: expect.any(String),
      signedUpHere: false,
      blocked: false,
      memberSince: expect.any(Date),
      lastSeenAt: expect.any(Date),
    })
    expect(report.some((entry) => entry.deviceHash === hashOf(lone))).toBe(false)
  })

  it('cada cuenta trae su última visita, aunque fuera desde otro navegador', async () => {
    const { device, a, b } = await twoOnOneDevice()
    // `a` siguió usando su sesión (la de este navegador u otra) después; `b`, no.
    const later = new Date('2030-01-02T15:00:00Z')
    await db().execute(
      sql`UPDATE member_session SET updated_at = ${later.toISOString()} WHERE user_id = ${await memberId(a)}`,
    )

    const report = await sharedDevices(db(), admin)
    const found = report.find((entry) => entry.deviceHash === hashOf(device))!
    const byEmail = new Map(found.members.map((m) => [m.email, m]))
    expect(byEmail.get(a)!.lastVisitAt).toEqual(later)
    expect(byEmail.get(a)!.lastSeenAt.getTime()).toBeLessThan(later.getTime())
    expect(byEmail.get(b)!.lastVisitAt.getTime()).toBeGreaterThanOrEqual(
      byEmail.get(b)!.lastSeenAt.getTime(),
    )
  })

  it('primero los navegadores con más cuentas', async () => {
    await twoOnOneDevice()
    const report = await sharedDevices(db(), admin)
    const sizes = report.map((entry) => entry.members.length)
    expect(sizes).toEqual([...sizes].sort((x, y) => y - x))
  })

  it('un editor del panel o nadie no ven nada: 403 de dominio', async () => {
    await expect(sharedDevices(db(), editor)).rejects.toMatchObject({ code: 'forbidden' })
    await expect(sharedDevices(db(), null)).rejects.toBeInstanceOf(GrantError)
  })
})

describe('bloquear una cuenta', () => {
  it('cierra sus sesiones, le impide entrar con correo y lo marca en el informe', async () => {
    const { device, a } = await twoOnOneDevice()
    const id = await memberId(a)
    expect(await sessionCount(id)).toBeGreaterThan(0)

    await blockMember(db(), admin, { memberId: id })
    expect(await sessionCount(id)).toBe(0)
    const refused = await signIn(auth, a, undefined, withDevice(device))
    expect(refused.status).toBe(403)
    expect(await refused.json()).toMatchObject({ code: 'MEMBER_BLOCKED' })
    expect(await sessionCount(id)).toBe(0)

    const report = await sharedDevices(db(), admin)
    const found = report.find((entry) => entry.deviceHash === hashOf(device))
    expect(found?.members.find((m) => m.email === a)?.blocked).toBe(true)
  })

  it('el enlace de verificación de una cuenta bloqueada vuelve a /entrar con el motivo', async () => {
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)
    await blockMember(db(), admin, { memberId: await memberId(email) })
    const [verification] = mail.to(email, 'verification')
    const response = await follow(auth, verification!.url)
    expect(response.status).toBe(302)
    expect(redirectOf(response)?.toString()).toBe(`${ORIGIN}/entrar?error=MEMBER_BLOCKED`)
    expect(await sessionCount(await memberId(email))).toBe(0)
  })

  it('bloquear dos veces no falla; desbloquear le deja entrar otra vez', async () => {
    const { a } = await twoOnOneDevice()
    const id = await memberId(a)
    await blockMember(db(), admin, { memberId: id })
    await blockMember(db(), admin, { memberId: id })
    await unblockMember(db(), admin, { memberId: id })
    expect((await signIn(auth, a)).status).toBe(200)
  })

  it('con Google tampoco entra: vuelve con el motivo', async () => {
    const email = freshEmail()
    const profile = { id: `g-${email}`, email, verified: true }
    expect(redirectOf(await oauthCallback(auth, network, 'google', profile))?.pathname).toBe(
      '/cuenta',
    )
    await blockMember(db(), admin, { memberId: await memberId(email) })
    const location = redirectOf(await oauthCallback(auth, network, 'google', profile))
    expect(location?.pathname).toBe('/error')
    expect(location?.searchParams.get('error')).toBe('MEMBER_BLOCKED')
  })

  it('solo un administrador bloquea, y un miembro que no existe es not_found', async () => {
    const { a } = await twoOnOneDevice()
    const id = await memberId(a)
    await expect(blockMember(db(), editor, { memberId: id })).rejects.toMatchObject({
      code: 'forbidden',
    })
    await expect(unblockMember(db(), editor, { memberId: id })).rejects.toMatchObject({
      code: 'forbidden',
    })
    await expect(blockMember(db(), admin, { memberId: 'no-existe' })).rejects.toMatchObject({
      code: 'not_found',
    })
    expect((await signIn(auth, a)).status).toBe(200)
  })
})
