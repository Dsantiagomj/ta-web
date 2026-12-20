import { randomUUID } from 'node:crypto'

import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload, PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { getAccount } from '@/lib/members/account'
import { createMemberAuth } from '@/lib/members/auth'
import { handleImportOfferPost, type ProgressDeps } from '@/lib/members/progress-http'
import { member, memberImportOffer } from '@/lib/members/schema'
import { down, up } from '@/migrations/20261220_175006_member_import_offer'

import { startPayload } from './payload'

// UX-01. La importación del primer inicio de sesión se ofrece una vez por cuenta: contestar el
// diálogo en un aparato lo apunta en el servidor (POST /api/progress/import-offer) y /api/me lo
// dice (`importOffered`), así que ningún otro navegador vuelve a abrirlo solo.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const ENV = { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN }

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []

function newAuth() {
  return createMemberAuth(payload.db.drizzle, { env: ENV, plugins: [testUtils()] })
}

async function newMember() {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `oferta-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  return { id: saved.id, headers: await test.getAuthHeaders({ userId: saved.id }) }
}

const deps = (): ProgressDeps => ({ auth, db: payload.db.drizzle, env: ENV })

function offer(headers: Headers | undefined, origin: string | null = ORIGIN) {
  const h = new Headers(headers)
  if (origin !== null) h.set('origin', origin)
  return handleImportOfferPost(
    new Request(`${ORIGIN}/api/progress/import-offer`, { method: 'POST', headers: h }),
    deps(),
  )
}

const rows = (memberId: string) =>
  payload.db.drizzle
    .select()
    .from(memberImportOffer)
    .where(eq(memberImportOffer.memberId, memberId))

beforeAll(async () => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  payload = await startPayload()
  auth = newAuth()
})

afterAll(async () => {
  if (created.length > 0) {
    await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  }
  await payload.destroy()
  vi.unstubAllEnvs()
})

describe('la oferta de importar, una vez por cuenta', () => {
  it('una cuenta nueva aún no la ha contestado: /api/me dice importOffered false', async () => {
    const { headers } = await newMember()
    expect(await getAccount(headers, { auth, db: payload.db.drizzle })).toMatchObject({
      signedIn: true,
      importOffered: false,
    })
  })

  it('contestarla la apunta en el servidor y /api/me pasa a decir importOffered true', async () => {
    const { id, headers } = await newMember()
    const response = await offer(headers)
    expect(response.status).toBe(204)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await rows(id)).toHaveLength(1)
    expect(await getAccount(headers, { auth, db: payload.db.drizzle })).toMatchObject({
      importOffered: true,
    })
  })

  it('contestarla otra vez (otro aparato) no falla y deja la primera fecha', async () => {
    const { id, headers } = await newMember()
    await offer(headers)
    const [first] = await rows(id)
    expect((await offer(headers)).status).toBe(204)
    const after = await rows(id)
    expect(after).toHaveLength(1)
    expect(after[0]!.answeredAt).toEqual(first!.answeredAt)
  })

  it('sin sesión es 401 y sin el Origin del sitio es 403; ninguno apunta nada', async () => {
    const { id, headers } = await newMember()
    expect((await offer(undefined)).status).toBe(401)
    expect((await offer(headers, null)).status).toBe(403)
    expect((await offer(headers, 'https://otro.example')).status).toBe(403)
    expect(await rows(id)).toHaveLength(0)
  })

  it('con las cuentas apagadas es 404', async () => {
    vi.stubEnv('MEMBERS_ENABLED', '0')
    try {
      const { headers } = await newMember()
      expect((await offer(headers)).status).toBe(404)
    } finally {
      vi.stubEnv('MEMBERS_ENABLED', '1')
    }
  })

  it('borrar la cuenta borra su fila', async () => {
    const { id, headers } = await newMember()
    await offer(headers)
    await payload.db.drizzle.delete(member).where(eq(member.id, id))
    expect(await rows(id)).toHaveLength(0)
  })
})

describe('la migración member_import_offer', () => {
  it('las cuentas que ya existían quedan como ya preguntadas; las nuevas, no', async () => {
    const before = await newMember()
    const db = (payload.db as unknown as PostgresAdapter).drizzle
    const args = { db, payload, req: {} as PayloadRequest }

    await down(args)
    await up(args)

    expect(await rows(before.id)).toHaveLength(1)
    const after = await newMember()
    expect(await rows(after.id)).toHaveLength(0)
    const { rows: counted } = await db.execute(
      sql`select count(*)::int as n from member m
          where not exists (select 1 from member_import_offer o where o.member_id = m.id)
          and m.id <> ${after.id}`,
    )
    expect(counted).toEqual([{ n: 0 }])
  })
})
