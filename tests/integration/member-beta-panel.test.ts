import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  ORIGIN,
  authFor,
  fakeNetwork,
  freshEmail,
  recordEmails,
  registerVerified,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { seedFromPanelAccounts } from '@/migrations/20261212_182954_beta_testers'

import { createPanelUser, startPayload } from './payload'

// La lista de la beta desde el panel: con `MEMBERS_BETA=1`, Torre (o cualquier cuenta del
// panel) apunta los correos en «Testers de la beta» y esos se registran, entran y reciben
// correo, además de los de `MEMBERS_BETA_EMAILS`. Quitar a alguien le cierra la sesión. Nadie
// fuera del panel lee ni toca la lista.
let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

const beta = () => authFor(payload, { MEMBERS_ENABLED: '1', MEMBERS_BETA: '1' })

beforeAll(async () => {
  payload = await startPayload()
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

async function memberCount(email: string) {
  const { rows } = await payload.db.drizzle.execute(
    sql`SELECT count(*)::int AS n FROM member WHERE email = ${email}`,
  )
  return (rows[0] as { n: number }).n
}

async function addTester(email: string) {
  return payload.create({ collection: 'beta-testers', data: { email } })
}

describe('la lista del panel abre la beta', () => {
  it('un correo apuntado en el panel se registra y recibe su enlace; uno que no, no', async () => {
    const tester = freshEmail()
    const stranger = freshEmail()
    await addTester(tester.toUpperCase())
    const auth = beta()

    expect((await signUp(auth, tester)).status).toBe(200)
    expect(await memberCount(tester)).toBe(1)
    expect(mail.to(tester, 'verification')).toHaveLength(1)

    expect((await signUp(auth, stranger)).status).toBe(200)
    expect(await memberCount(stranger)).toBe(0)
    expect(mail.to(stranger, 'verification')).toHaveLength(0)
  })

  it('quitarlo del panel le cierra la sesión que tenía y ya no entra', async () => {
    const email = freshEmail()
    const row = await addTester(email)
    const auth = beta()
    await registerVerified(auth, mail, email)
    const login = await signIn(auth, email)
    expect(login.status).toBe(200)
    const cookie = login.headers
      .getSetCookie()
      .map((line) => line.split(';')[0]!)
      .join('; ')
    const session = async () =>
      (
        await auth.handler(new Request(`${ORIGIN}/api/auth/get-session`, { headers: { cookie } }))
      ).json()

    expect(((await session()) as { user: { email: string } }).user.email).toBe(email)
    await payload.delete({ collection: 'beta-testers', id: row.id })
    expect(await session()).toBeNull()
    expect((await signIn(auth, email)).status).toBe(401)
  })
})

describe('si la base no responde', () => {
  it('la lista del panel cuenta como vacía: un correo de ninguna lista no crea miembro', async () => {
    const email = freshEmail()
    const error = console.error
    console.error = () => {}
    await payload.db.drizzle.execute(sql`ALTER TABLE beta_testers RENAME TO beta_testers_off`)
    try {
      expect((await signUp(beta(), email)).status).toBe(200)
      expect(await memberCount(email)).toBe(0)
    } finally {
      await payload.db.drizzle.execute(sql`ALTER TABLE beta_testers_off RENAME TO beta_testers`)
      console.error = error
    }
  })
})

describe('la colección «Testers de la beta»', () => {
  it('guarda el correo sin espacios ni mayúsculas y no deja repetirlo', async () => {
    const email = freshEmail()
    const row = await addTester(`  ${email.toUpperCase()} `)
    expect(row.email).toBe(email)
    await expect(addTester(email)).rejects.toThrow()
  })

  it('nadie sin cuenta del panel la lee ni la cambia', async () => {
    await addTester(freshEmail())
    await expect(
      payload.find({ collection: 'beta-testers', overrideAccess: false }),
    ).rejects.toThrow()
    await expect(
      payload.create({
        collection: 'beta-testers',
        data: { email: freshEmail() },
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('una cuenta del panel, administradora o editora, la lee y la edita', async () => {
    for (const role of ['admin', 'editor'] as const) {
      const user = await createPanelUser(payload, role)
      const email = freshEmail()
      const row = await payload.create({
        collection: 'beta-testers',
        data: { email },
        overrideAccess: false,
        user,
      })
      const { docs } = await payload.find({
        collection: 'beta-testers',
        where: { email: { equals: email } },
        overrideAccess: false,
        user,
      })
      expect(docs.map((doc) => doc.id)).toEqual([row.id])
      await payload.delete({ collection: 'beta-testers', id: row.id, overrideAccess: false, user })
    }
  })
})

describe('la migración', () => {
  it('apunta como testers las cuentas del panel, sin repetir a quien ya estaba', async () => {
    const user = await createPanelUser(payload, 'editor')
    await addTester(freshEmail())
    await seedFromPanelAccounts(payload.db.drizzle)
    await seedFromPanelAccounts(payload.db.drizzle)
    const { docs } = await payload.find({
      collection: 'beta-testers',
      where: { email: { equals: user.email.toLowerCase() } },
    })
    expect(docs).toHaveLength(1)
    expect(docs[0]!.note).toBe('Cuenta del panel')
  })
})
