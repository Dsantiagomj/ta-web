import { randomUUID } from 'node:crypto'

import { and, count, eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { GET, PUT } from '@/app/(frontend)/api/notas/route'
import { createMemberAuth } from '@/lib/members/auth'
import { deleteAccountData, exportAccountData } from '@/lib/members/account-data'
import { MAX_NOTES_PER_ACCOUNT } from '@/lib/members/notes'
import { handleNotesGet, handleNotesPut, type NotesDeps } from '@/lib/members/notes-http'
import { createProfile, ensureDefaultProfile } from '@/lib/members/profiles'
import {
  member,
  memberEntitlement,
  memberNote,
  memberProfile,
  memberRateLimit,
} from '@/lib/members/schema'

import { startPayload } from './payload'

// PREM-12. GET y PUT /api/notas contra un Postgres de verdad. Sesiones reales (plugin de
// pruebas de Better Auth); los manejadores reciben la base y la sesión que se prueban.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const NOW = 1_800_000_000_000
const GUIDE = 7
const STEP_A = '6740a1b2c3d4e5f6a7b8c9d0'
const STEP_B = '6740a1b2c3d4e5f6a7b8c9d1'

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

async function newMember(plan: 'free' | 'premium' | 'lapsed' = 'free') {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `notas-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  if (plan !== 'free') {
    await payload.db.drizzle.insert(memberEntitlement).values({
      memberId: saved.id,
      source: 'manual',
      plan: 'beta',
      status: 'active',
      currentPeriodEnd: plan === 'lapsed' ? new Date(NOW - 1000) : null,
    })
  }
  const headers = await test.getAuthHeaders({ userId: saved.id })
  const profile = await ensureDefaultProfile(saved.id, payload.db.drizzle)
  return { id: saved.id, headers, profile: profile.id }
}

const deps = (): NotesDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => NOW,
  env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
  guidePublished: async (id) => id === GUIDE,
})

function get(headers: Headers | undefined, query = `?guide=${GUIDE}`) {
  return handleNotesGet(new Request(`${ORIGIN}/api/notas${query}`, { headers }), deps())
}

function put(
  headers: Headers | undefined,
  body: string | Record<string, unknown>,
  extra: Record<string, string | null> = {},
  depsOverride: Partial<NotesDeps> = {},
) {
  const h = new Headers(headers)
  h.set('content-type', 'application/json')
  h.set('origin', ORIGIN)
  for (const [name, value] of Object.entries(extra)) {
    if (value === null) h.delete(name)
    else h.set(name, value)
  }
  return handleNotesPut(
    new Request(`${ORIGIN}/api/notas`, {
      method: 'PUT',
      headers: h,
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { ...deps(), ...depsOverride },
  )
}

const note = (step: string, text: string, extra: Record<string, unknown> = {}) => ({
  guide: GUIDE,
  step,
  text,
  ...extra,
})

const previousFlag = process.env.MEMBERS_ENABLED

beforeAll(async () => {
  payload = await startPayload()
  auth = newAuth()
})

beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
})

afterEach(() => {
  if (previousFlag === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previousFlag
})

afterAll(async () => {
  if (created.length > 0) {
    await payload.db.drizzle.delete(member).where(inArray(member.id, created))
    for (const id of created) {
      await payload.db.drizzle
        .delete(memberRateLimit)
        .where(eq(memberRateLimit.key, `progress:${id}`))
    }
  }
})

describe('/api/notas: puertas', () => {
  it('con las cuentas apagadas, 404 en GET y PUT', async () => {
    delete process.env.MEMBERS_ENABLED
    const who = await newMember('premium')

    expect((await get(who.headers)).status).toBe(404)
    expect((await put(who.headers, note(STEP_A, 'x'))).status).toBe(404)
  })

  it('sin sesión, 401 en GET y PUT', async () => {
    expect((await get(undefined)).status).toBe(401)
    expect((await put(undefined, note(STEP_A, 'x'))).status).toBe(401)
  })

  it('un PUT sin Origin o con otro, 403 y no guarda', async () => {
    const who = await newMember('premium')

    expect((await put(who.headers, note(STEP_A, 'x'), { origin: null })).status).toBe(403)
    expect(
      (await put(who.headers, note(STEP_A, 'x'), { origin: 'https://otro.test' })).status,
    ).toBe(403)

    expect((await get(who.headers).then((r) => r.json())).notes).toEqual({})
  })

  it('las rutas responden sin caché y con el mismo comportamiento', async () => {
    delete process.env.MEMBERS_ENABLED
    const response = await GET(new Request(`${ORIGIN}/api/notas?guide=${GUIDE}`))
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(typeof PUT).toBe('function')
  })

  it('tipo distinto de JSON, 415; cuerpo de más de 8 KiB, 413; JSON roto, 400', async () => {
    const who = await newMember('premium')

    expect((await put(who.headers, '{}', { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await put(who.headers, 'x'.repeat(9 * 1024))).status).toBe(413)
    expect((await put(who.headers, '{no')).status).toBe(400)
    expect((await put(who.headers, '[]')).status).toBe(400)
  })

  it('una clave desconocida en el cuerpo, 400', async () => {
    const who = await newMember('premium')

    const response = await put(who.headers, note(STEP_A, 'x', { extra: 1 }))

    expect(response.status).toBe(400)
  })
})

describe('/api/notas: Premium escribe y lee', () => {
  it('guarda una nota de paso y una de la guía, y el GET las devuelve', async () => {
    const who = await newMember('premium')

    const saved = await put(who.headers, note(STEP_A, '  Ojo con el fuego  '))
    const guide = await put(who.headers, note('guia', 'Hacerla de noche'))
    const read = await get(who.headers)

    expect(saved.status).toBe(200)
    expect(saved.headers.get('cache-control')).toBe('private, no-store')
    expect(await saved.json()).toEqual({ step: STEP_A, text: 'Ojo con el fuego' })
    expect(guide.status).toBe(200)
    expect(await read.json()).toEqual({
      guide: GUIDE,
      notes: { [STEP_A]: 'Ojo con el fuego', guia: 'Hacerla de noche' },
      canWrite: true,
    })
  })

  it('cambiar una nota la reemplaza y un texto vacío la borra', async () => {
    const who = await newMember('premium')
    await put(who.headers, note(STEP_A, 'uno'))

    await put(who.headers, note(STEP_A, 'dos'))
    expect((await get(who.headers).then((r) => r.json())).notes).toEqual({ [STEP_A]: 'dos' })

    const removed = await put(who.headers, note(STEP_A, ''))
    expect(removed.status).toBe(200)
    expect(await removed.json()).toEqual({ step: STEP_A, text: '' })
    expect((await get(who.headers).then((r) => r.json())).notes).toEqual({})
    const rows = await payload.db.drizzle
      .select({ total: count() })
      .from(memberNote)
      .where(eq(memberNote.memberId, who.id))
    expect(rows[0]?.total).toBe(0)
  })

  it('las notas son de la cuenta: se leen y se cambian igual con cualquier personaje', async () => {
    const who = await newMember('premium')
    const second = await createProfile(who.id, { name: 'Segunda' }, payload.db.drizzle)
    if (!second.ok) throw new Error('No creó el segundo personaje')
    const other = second.profile.id

    await put(who.headers, note(STEP_A, 'del primero'))
    // Una página abierta antes del cambio aún pide las de un personaje: recibe las de la cuenta.
    const seen = await get(who.headers, `?guide=${GUIDE}&profile=${other}`).then((r) => r.json())
    await put(who.headers, note(STEP_A, 'cambiada con el segundo'))

    expect(seen).toEqual({ guide: GUIDE, notes: { [STEP_A]: 'del primero' }, canWrite: true })
    expect((await get(who.headers).then((r) => r.json())).notes).toEqual({
      [STEP_A]: 'cambiada con el segundo',
    })
  })

  it('las notas son de cada guía', async () => {
    const who = await newMember('premium')
    await put(who.headers, note(STEP_A, 'siete'))

    const other = await handleNotesGet(
      new Request(`${ORIGIN}/api/notas?guide=8`, { headers: who.headers }),
      deps(),
    )

    expect((await other.json()).notes).toEqual({})
  })
})

describe('/api/notas: validación', () => {
  it('texto de más de 500 caracteres, 400 invalid_text; 500 con emojis valen', async () => {
    const who = await newMember('premium')

    const long = await put(who.headers, note(STEP_A, 'a'.repeat(501)))
    const control = await put(who.headers, note(STEP_A, 'a\u0000b'))
    const ok = await put(who.headers, note(STEP_A, '😀'.repeat(500)))

    expect(long.status).toBe(400)
    expect(await long.json()).toEqual({ error: 'invalid_text' })
    expect(control.status).toBe(400)
    expect(ok.status).toBe(200)
    expect((await put(who.headers, note(STEP_A, 501 as never))).status).toBe(400)
  })

  it('un paso que no es la clave de la guía ni un id de bloque, 400 invalid_step', async () => {
    const who = await newMember('premium')

    for (const step of ['paso-3', '3', 'GUIA', 'A'.repeat(24)]) {
      const response = await put(who.headers, note(step, 'x'))
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'invalid_step' })
    }
  })

  it('una guía que no es un id, 400 invalid_guide; GET sin guía, 400', async () => {
    const who = await newMember('premium')

    expect((await put(who.headers, { guide: 'x', step: STEP_A, text: 'x' })).status).toBe(400)
    expect((await get(who.headers, '')).status).toBe(400)
  })

  it('una guía desconocida o sin publicar, 404 unknown_guide, sin guardar', async () => {
    const who = await newMember('premium')

    const response = await put(who.headers, { guide: 99, step: STEP_A, text: 'x' })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'unknown_guide' })
    const rows = await payload.db.drizzle
      .select({ total: count() })
      .from(memberNote)
      .where(eq(memberNote.memberId, who.id))
    expect(rows[0]?.total).toBe(0)
  })

  it('una página abierta antes del cambio lee, pero no guarda ni borra: no enseña la nota entera', async () => {
    const mine = await newMember('premium')
    const theirs = await newMember('premium')
    await put(theirs.headers, note(STEP_A, 'ajena'))
    await put(mine.headers, note(STEP_A, 'de Kiwi\n\nde Lin'))

    for (const profile of [mine.profile, theirs.profile]) {
      for (const text of ['de Lin, cambiada', '']) {
        const write = await put(mine.headers, note(STEP_A, text, { profile }))
        expect(write.status).toBe(400)
        expect(await write.json()).toEqual({ error: 'invalid_body' })
      }
    }

    const read = await get(mine.headers, `?guide=${GUIDE}&profile=${theirs.profile}`)
    expect((await read.json()).notes).toEqual({ [STEP_A]: 'de Kiwi\n\nde Lin' })
    expect((await get(theirs.headers).then((r) => r.json())).notes).toEqual({ [STEP_A]: 'ajena' })
  })
})

describe('/api/notas: sin Premium vigente', () => {
  it('una cuenta gratis no escribe: 403 premium_required, y lee sin notas con canWrite false', async () => {
    const who = await newMember('free')

    const response = await put(who.headers, note(STEP_A, 'x'))
    const read = await get(who.headers)

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'premium_required' })
    expect(await read.json()).toMatchObject({ notes: {}, canWrite: false })
  })

  it('Premium vencido sigue leyendo sus notas, con canWrite false, y no escribe', async () => {
    const who = await newMember('premium')
    await put(who.headers, note(STEP_A, 'de antes'))
    await payload.db.drizzle
      .update(memberEntitlement)
      .set({ currentPeriodEnd: new Date(NOW - 1000) })
      .where(eq(memberEntitlement.memberId, who.id))

    const read = await get(who.headers)
    const first = await put(who.headers, note(STEP_A, 'nueva'))
    const other = await put(who.headers, note(STEP_B, 'x'))
    const erase = await put(who.headers, note(STEP_A, ''))

    expect(await read.json()).toMatchObject({ notes: { [STEP_A]: 'de antes' }, canWrite: false })
    for (const response of [first, other, erase]) {
      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ error: 'premium_required' })
    }
    expect((await get(who.headers).then((r) => r.json())).notes).toEqual({ [STEP_A]: 'de antes' })
  })
})

describe('/api/notas: tope por cuenta', () => {
  it('el tope de producción son 5000', () => {
    expect(MAX_NOTES_PER_ACCOUNT).toBe(5000)
  })

  it('con la cuenta llena una nota nueva da 413 notes_full; cambiar o borrar una existente sigue', async () => {
    const who = await newMember('premium')
    const limited = { noteLimit: 2 }
    await put(who.headers, note(STEP_A, 'uno'), {}, limited)
    await put(who.headers, note('guia', 'dos'), {}, limited)

    const full = await put(who.headers, note(STEP_B, 'tres'), {}, limited)
    const update = await put(who.headers, note(STEP_A, 'uno bis'), {}, limited)
    const erase = await put(who.headers, note('guia', ''), {}, limited)
    const again = await put(who.headers, note(STEP_B, 'tres'), {}, limited)

    expect(full.status).toBe(413)
    expect(await full.json()).toEqual({ error: 'notes_full', limit: 2 })
    expect(update.status).toBe(200)
    expect(erase.status).toBe(200)
    expect(again.status).toBe(200)
    expect((await get(who.headers).then((r) => r.json())).notes).toEqual({
      [STEP_A]: 'uno bis',
      [STEP_B]: 'tres',
    })
  })
})

describe('notas, exportación y borrado de la cuenta', () => {
  it('«Descargar mis datos» incluye las notas de la cuenta, una vez', async () => {
    const who = await newMember('premium')
    await put(who.headers, note(STEP_B, 'segunda'))
    await put(who.headers, note('guia', 'primera'))

    const data = await exportAccountData(payload.db.drizzle, who.id, new Date(0))

    expect(data?.version).toBe(6)
    expect(data?.profiles[0]).not.toHaveProperty('notes')
    // El orden de las claves de un mismo guideId depende del collation de la base: no se fija.
    expect(data?.notes).toHaveLength(2)
    expect(data?.notes).toEqual(
      expect.arrayContaining([
        { guideId: GUIDE, step: 'guia', text: 'primera', updatedAt: new Date(NOW).toISOString() },
        { guideId: GUIDE, step: STEP_B, text: 'segunda', updatedAt: new Date(NOW).toISOString() },
      ]),
    )
  })

  it('borrar la cuenta borra las notas', async () => {
    const who = await newMember('premium')
    await put(who.headers, note(STEP_A, 'adiós'))
    const where = eq(memberNote.memberId, who.id)
    expect(
      (await payload.db.drizzle.select({ total: count() }).from(memberNote).where(where))[0]?.total,
    ).toBe(1)

    const removed = await deleteAccountData(payload.db.drizzle, {
      memberId: who.id,
      email: `notas-${who.id}@torrentearcano.test`,
      rateKeys: [],
    })

    expect(removed).toBe(true)
    expect(
      (await payload.db.drizzle.select({ total: count() }).from(memberNote).where(where))[0]?.total,
    ).toBe(0)
    const profiles = await payload.db.drizzle
      .select({ id: memberProfile.id })
      .from(memberProfile)
      .where(and(eq(memberProfile.memberId, who.id)))
    expect(profiles).toEqual([])
  })
})
