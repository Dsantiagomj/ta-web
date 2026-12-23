import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { takeLimit } from '@/lib/members/account-http'
import { memberRateLimit, memberVerification } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import {
  authFor,
  fakeNetwork,
  freshEmail,
  freshIp,
  recordEmails,
  signIn,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// SA-15: la limpieza periódica de `member_rate_limit` y `member_verification` es la de Better
// Auth. Al volver a contar una clave vencida borra las filas cuyo `last_request` pasó hace más
// que su ventana más larga (una hora), sean de quien sean; al buscar una verificación, una vez
// por hora, borra las caducadas. Aquí corre esa limpieza de verdad y se mira qué se lleva: lo
// vencido se va y nada vigente se borra, tampoco los contadores de un día.
const HOUR = 60 * 60_000
const DAY = 24 * HOUR

let payload: Payload
let network: ReturnType<typeof fakeNetwork>
let mail: ReturnType<typeof recordEmails>
const ids: string[] = []

const db = () => payload.db.drizzle as unknown as Drizzle

beforeAll(async () => {
  payload = await startPayload()
})
beforeEach(() => {
  network = fakeNetwork()
  mail = recordEmails()
})
afterEach(async () => {
  vi.useRealTimers()
  mail.stop()
  network.restore()
  await db().execute(sql`DELETE FROM member_rate_limit WHERE key LIKE 'limpieza-%'`)
  if (ids.length) {
    await db()
      .delete(memberVerification)
      .where(inArray(memberVerification.id, ids.splice(0)))
  }
})
afterAll(async () => {
  await payload.destroy()
})

/** Adelanta solo el reloj: los temporizadores de Postgres y de las peticiones siguen de verdad. */
function travelTo(time: number) {
  vi.useFakeTimers({ toFake: ['Date'], now: time })
}

/** Dispara la limpieza de los contadores: una IP que vuelve a entrar con su ventana vencida. */
async function runLimitCleanup(now: number) {
  const auth = authFor(payload)
  const ip = freshIp()
  travelTo(now - 2 * HOUR)
  await signIn(auth, freshEmail(), 'clave-equivocada-1', { ip })
  travelTo(now)
  await signIn(auth, freshEmail(), 'clave-equivocada-2', { ip })
}

async function limitKeys() {
  const rows = await db()
    .select({ key: memberRateLimit.key })
    .from(memberRateLimit)
    .where(sql`${memberRateLimit.key} LIKE 'limpieza-%'`)
  return rows.map((row) => row.key).sort()
}

describe('la limpieza de los contadores', () => {
  const daily = { max: 3, windowMs: DAY }

  it.each([
    ['a las dos horas', 2 * HOUR],
    ['un minuto antes de acabar el día', DAY - 60_000],
  ])('no perdona un tope diario ya gastado: %s sigue cortando', async (_name, later) => {
    const start = Date.now()
    for (let n = 0; n < daily.max; n++) {
      expect(await takeLimit(db(), 'limpieza-dia', daily, start + n)).toBe(true)
    }
    await runLimitCleanup(start + later)
    expect(await takeLimit(db(), 'limpieza-dia', daily, start + later)).toBe(false)
  })

  it('un contador vuelve a empezar justo al acabar su ventana, contada desde el primer uso', async () => {
    const start = Date.now()
    for (let n = 0; n < daily.max; n++) {
      expect(await takeLimit(db(), 'limpieza-ventana', daily, start + n * HOUR)).toBe(true)
    }
    expect(await takeLimit(db(), 'limpieza-ventana', daily, start + DAY - 1)).toBe(false)
    expect(await takeLimit(db(), 'limpieza-ventana', daily, start + DAY)).toBe(true)
  })

  it('se lleva los contadores vencidos, cortos y diarios, y deja los vigentes', async () => {
    const now = Date.now() + 3 * DAY
    const short = { max: 5, windowMs: 60_000 }
    await takeLimit(db(), 'limpieza-corto-vencido', short, now - 2 * HOUR)
    await takeLimit(db(), 'limpieza-dia-vencido', daily, now - DAY - 2 * HOUR)
    await takeLimit(db(), 'limpieza-corto-vigente', short, now - 30_000)
    await takeLimit(db(), 'limpieza-dia-vigente', daily, now - DAY + 60_000)
    await runLimitCleanup(now)
    expect(await limitKeys()).toEqual(['limpieza-corto-vigente', 'limpieza-dia-vigente'])
  })
})

describe('la limpieza de las verificaciones', () => {
  it('se lleva las caducadas y deja los códigos y enlaces vigentes', async () => {
    const now = Date.now()
    const row = (identifier: string, expiresAt: number) => {
      const id = randomUUID()
      ids.push(id)
      return { id, identifier, value: '{}', expiresAt: new Date(expiresAt) }
    }
    const expired = [
      row('account-code:export:caducado', now - 1_000),
      row('reset-password:x', now - DAY),
    ]
    const live = [
      row('account-code:export:vigente', now + 5 * 60_000),
      row('reset-password:y', now + HOUR),
    ]
    await db()
      .insert(memberVerification)
      .values([...expired, ...live])

    // Una instancia nueva limpia en su primera búsqueda; el nombre buscado no existe.
    const { internalAdapter } = await authFor(payload).$context
    await internalAdapter.findVerificationValue(`no-existe-${randomUUID()}`)

    const left = await db()
      .select({ id: memberVerification.id })
      .from(memberVerification)
      .where(
        inArray(
          memberVerification.id,
          [...expired, ...live].map((r) => r.id),
        ),
      )
    expect(left.map((r) => r.id).sort()).toEqual(live.map((r) => r.id).sort())
  })
})
