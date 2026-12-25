import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { getAccount } from '@/lib/members/account'
import { exportAccountData } from '@/lib/members/account-data'
import { createMemberAuth } from '@/lib/members/auth'
import {
  handleSavedGuideDelete,
  handleSavedGuidePut,
  handleSavedGuideSeen,
  handleSavedGuidesGet,
  type SavedGuideInfo,
  type SavedGuidesDeps,
} from '@/lib/saved-guides/http'
import { SAVED_GUIDES_MAX, saveGuide, savedGuidesOf } from '@/lib/saved-guides/store'

import { startPayload } from './payload'

// PREM-14 (S25). La lista de guías guardadas vive en la cuenta: guardar es de Premium, quitar
// no; un miembro solo ve y toca la suya. Sesiones reales (plugin de pruebas de Better Auth) y la
// base migrada; las guías de Payload se fingen con `guides`.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const ENV = { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN, MEMBERS_ENABLED: '1' }
const NOW = 1_800_000_000_000

let payload: Payload
let auth: ReturnType<typeof newAuth>

function newAuth() {
  return createMemberAuth(payload.db.drizzle, { env: ENV, plugins: [testUtils()] })
}
let clock = NOW
const created: string[] = []

const TRANQUILIDAD = {
  slug: 'tranquilidad',
  title: 'Tranquilidad',
  zone: 'Bonta',
  level: 188,
  contentUpdatedAt: null,
  changeNote: null,
}

// Las guías publicadas que «existen» en esta prueba.
const PUBLISHED = new Map<number, Omit<SavedGuideInfo, 'id'>>([
  [
    101,
    {
      slug: 'un-hierro-particular',
      title: 'Un hierro particular',
      zone: 'Brakmar',
      level: 172,
      contentUpdatedAt: null,
      changeNote: null,
    },
  ],
  [102, TRANQUILIDAD],
  [
    103,
    {
      slug: 'viaje-al-fin-de-externam',
      title: 'Viaje al fin de Externam',
      zone: null,
      level: 200,
      contentUpdatedAt: null,
      changeNote: null,
    },
  ],
])

const deps = (env: Record<string, string> = ENV): SavedGuidesDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => clock,
  env,
  guides: async (ids) =>
    ids.flatMap((id) => {
      const guide = PUBLISHED.get(id)
      return guide ? [{ id, ...guide }] : []
    }),
})

async function newMember(premium: 'premium' | 'free' | 'lapsed' = 'premium') {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `sg-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  if (premium !== 'free') {
    const end = premium === 'premium' ? new Date(NOW + 86_400_000) : new Date(NOW - 86_400_000)
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_entitlement (member_id, source, plan, status, current_period_end)
      VALUES (${saved.id}, 'manual', 'beta', 'active', ${end.toISOString()})`)
  }
  return { id: saved.id, headers: await test.getAuthHeaders({ userId: saved.id }) }
}

function request(method: string, path: string, headers?: Headers, origin: string | null = ORIGIN) {
  const h = new Headers(headers)
  if (origin) h.set('origin', origin)
  return new Request(`${ORIGIN}${path}`, { method, headers: h })
}

const put = (who: { headers: Headers }, id: string | number, origin?: string | null) =>
  handleSavedGuidePut(
    request('PUT', `/api/guardadas/${id}`, who.headers, origin),
    String(id),
    deps(),
  )
const del = (who: { headers: Headers }, id: string | number, origin?: string | null) =>
  handleSavedGuideDelete(
    request('DELETE', `/api/guardadas/${id}`, who.headers, origin),
    String(id),
    deps(),
  )
const seen = (who: { headers: Headers }, id: string | number, origin?: string | null) =>
  handleSavedGuideSeen(
    request('POST', `/api/guardadas/${id}/visto`, who.headers, origin),
    String(id),
    deps(),
  )
const list = async (who: { headers: Headers }) => {
  const response = await handleSavedGuidesGet(
    request('GET', '/api/guardadas', who.headers, null),
    deps(),
  )
  return { response, body: (await response.json()) as Record<string, unknown> }
}

beforeAll(async () => {
  payload = await startPayload()
  auth = newAuth()
})

afterAll(async () => {
  for (const id of created)
    await payload.db.drizzle.execute(sql`DELETE FROM member WHERE id = ${id}`)
  await payload.destroy()
})

describe('GET /api/guardadas', () => {
  it('sin sesión es 401 y nunca se guarda en caché', async () => {
    const response = await handleSavedGuidesGet(request('GET', '/api/guardadas'), deps())

    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('con las cuentas apagadas es 404', async () => {
    const response = await handleSavedGuidesGet(request('GET', '/api/guardadas'), deps({}))

    expect(response.status).toBe(404)
  })

  it('lista las guardadas, la más reciente primero, con su título, zona y nivel', async () => {
    const me = await newMember()
    clock = NOW
    expect((await put(me, 101)).status).toBe(201)
    clock = NOW + 1_000
    expect((await put(me, 103)).status).toBe(201)

    const { response, body } = await list(me)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(body).toEqual({
      plan: 'premium',
      key: expect.any(String),
      guides: [
        {
          id: 103,
          slug: 'viaje-al-fin-de-externam',
          title: 'Viaje al fin de Externam',
          zone: null,
          level: 200,
          savedAt: new Date(NOW + 1_000).toISOString(),
          updatedAt: null,
          updated: false,
          changeNote: null,
        },
        {
          id: 101,
          slug: 'un-hierro-particular',
          title: 'Un hierro particular',
          zone: 'Brakmar',
          level: 172,
          savedAt: new Date(NOW).toISOString(),
          updatedAt: null,
          updated: false,
          changeNote: null,
        },
      ],
    })
  })

  it('una guía que ya no está publicada no sale, pero sigue en la cuenta', async () => {
    const me = await newMember()
    await put(me, 102)
    PUBLISHED.delete(102)
    try {
      const { body } = await list(me)
      expect(body.guides).toEqual([])
    } finally {
      PUBLISHED.set(102, TRANQUILIDAD)
    }
    expect(((await list(me)).body.guides as unknown[]).length).toBe(1)
  })

  it('un miembro nunca ve la lista de otro', async () => {
    const a = await newMember()
    const b = await newMember()
    await put(a, 101)

    expect((await list(b)).body.guides).toEqual([])
  })

  it('con el Premium terminado la lista sigue y dice el plan', async () => {
    const me = await newMember()
    await put(me, 101)
    await payload.db.drizzle.execute(sql`
      UPDATE member_entitlement SET current_period_end = ${new Date(NOW - 1).toISOString()}
      WHERE member_id = ${me.id}`)

    const { body } = await list(me)

    expect(body.plan).toBe('lapsed')
    expect((body.guides as { id: number }[]).map((guide) => guide.id)).toEqual([101])
  })
})

describe('las guías de Payload', () => {
  it('sin `guides` lee las publicadas de Payload, con la zona y el nivel de Torre', async () => {
    const tag = randomUUID().slice(0, 8)
    const published = await payload.create({
      collection: 'quest-guides',
      data: {
        title: 'Guía guardable',
        slug: `guardable-${tag}`,
        summary: { zone: 'Frigost', level: 150 },
        _status: 'published',
      },
      overrideAccess: true,
    })
    const draft = await payload.create({
      collection: 'quest-guides',
      data: { title: 'Borrador', slug: `borrador-${tag}`, _status: 'draft' },
      overrideAccess: true,
    })
    const real = { ...deps(), guides: undefined }
    const me = await newMember()
    try {
      const saved = await handleSavedGuidePut(
        request('PUT', `/api/guardadas/${published.id}`, me.headers),
        String(published.id),
        real,
      )
      const unpublished = await handleSavedGuidePut(
        request('PUT', `/api/guardadas/${draft.id}`, me.headers),
        String(draft.id),
        real,
      )
      const listed = await handleSavedGuidesGet(request('GET', '/api/guardadas', me.headers), real)

      expect(saved.status).toBe(201)
      expect(unpublished.status).toBe(404)
      expect(((await listed.json()) as { guides: unknown[] }).guides).toEqual([
        {
          id: published.id,
          slug: `guardable-${tag}`,
          title: 'Guía guardable',
          zone: 'Frigost',
          level: 150,
          savedAt: expect.any(String),
          updatedAt: null,
          updated: false,
          changeNote: null,
        },
      ])
    } finally {
      for (const id of [published.id, draft.id]) {
        await payload.delete({ collection: 'quest-guides', id, overrideAccess: true })
      }
    }
  })
})

describe('lo que dice /api/me de las guardadas', () => {
  const saved = async (who: { headers: Headers }) => {
    const account = await getAccount(who.headers, {
      auth,
      db: payload.db.drizzle,
      now: new Date(NOW),
      env: ENV,
    })
    if (!account.signedIn) throw new Error('debería haber sesión')
    return account.saved
  }
  const guide = (_status: 'published' | 'draft') => {
    const slug = `aviso-${randomUUID().slice(0, 8)}`
    return payload.create({
      collection: 'quest-guides',
      data: { title: slug, slug, _status },
      draft: _status === 'draft',
      overrideAccess: true,
    })
  }
  const keep = (memberId: string, guideId: number, seenAt: string) =>
    payload.db.drizzle.execute(sql`
      INSERT INTO member_saved_guide (member_id, guide_id, saved_at, seen_at)
      VALUES (${memberId}, ${guideId}, ${seenAt}, ${seenAt})`)
  const changedAt = (guideId: number, at: string) =>
    payload.db.drizzle.execute(
      sql`UPDATE quest_guides SET content_updated_at = ${at} WHERE id = ${guideId}`,
    )

  it('si alguna publicada cambió desde la última visita, y otra clave con otra lista', async () => {
    const me = await newMember()
    const other = await newMember()
    const [one, two, draft] = [
      await guide('published'),
      await guide('published'),
      await guide('draft'),
    ]
    const SEEN = '2026-12-01T00:00:00.000Z'
    try {
      expect(await saved(me)).toEqual({ key: '', updated: false })

      await changedAt(one.id, '2026-11-01T00:00:00.000Z')
      await keep(me.id, one.id, SEEN)
      const first = await saved(me)
      // La lista dice la misma clave: así el dispositivo sabe si está al día.
      const listed = await handleSavedGuidesGet(request('GET', '/api/guardadas', me.headers), {
        ...deps(),
        guides: undefined,
      })
      expect(await listed.json()).toMatchObject({ key: first!.key })
      expect(first).toEqual({ key: expect.stringMatching(/^[\w-]{16}$/), updated: false })

      // Un borrador no se enseña: ni avisa ni cambia la lista.
      await changedAt(draft.id, '2026-12-20T00:00:00.000Z')
      await keep(me.id, draft.id, SEEN)
      expect(await saved(me)).toEqual(first)

      await changedAt(one.id, '2026-12-20T00:00:00.000Z')
      expect(await saved(me)).toEqual({ key: first!.key, updated: true })

      await keep(me.id, two.id, SEEN)
      expect((await saved(me))!.key).not.toBe(first!.key)
      expect(await saved(other)).toEqual({ key: '', updated: false })
    } finally {
      for (const { id } of [one, two, draft]) {
        await payload.delete({ collection: 'quest-guides', id, overrideAccess: true })
      }
    }
  })

  it('sin Premium no dice nada', async () => {
    expect(await saved(await newMember('free'))).toBeUndefined()
    expect(await saved(await newMember('lapsed'))).toBeUndefined()
  })
})

describe('PUT /api/guardadas/[id]', () => {
  it('sin Premium es 403 premium_required y no guarda nada', async () => {
    for (const plan of ['free', 'lapsed'] as const) {
      const me = await newMember(plan)
      const response = await put(me, 101)

      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ error: 'premium_required' })
      expect((await list(me)).body.guides).toEqual([])
    }
  })

  it('sin Origin o con otro es 403, aunque haya sesión', async () => {
    const me = await newMember()

    expect((await put(me, 101, null)).status).toBe(403)
    expect((await put(me, 101, 'https://evil.test')).status).toBe(403)
    expect((await list(me)).body.guides).toEqual([])
  })

  it('sin sesión es 401', async () => {
    const response = await handleSavedGuidePut(request('PUT', '/api/guardadas/101'), '101', deps())

    expect(response.status).toBe(401)
  })

  it('una guía sin publicar es 404 unknown_guide; un id que no es número, 404', async () => {
    const me = await newMember()

    const unknown = await put(me, 999)
    expect(unknown.status).toBe(404)
    expect(await unknown.json()).toEqual({ error: 'unknown_guide' })
    expect((await put(me, 'abc')).status).toBe(404)
    expect((await put(me, '1e3')).status).toBe(404)
  })

  it('guardar dos veces la misma guía no la repite y responde 200', async () => {
    const me = await newMember()

    expect((await put(me, 101)).status).toBe(201)
    expect((await put(me, 101)).status).toBe(200)
    expect(((await list(me)).body.guides as unknown[]).length).toBe(1)
  })

  it(`no pasa de ${SAVED_GUIDES_MAX} guías: la siguiente es 409 saved_limit`, async () => {
    const me = await newMember()
    // Se llenan por SQL: por HTTP saltaría el límite de peticiones.
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_saved_guide (member_id, guide_id)
      SELECT ${me.id}, g FROM generate_series(1000, ${1000 + SAVED_GUIDES_MAX - 1}) g`)

    const response = await put(me, 101)

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'saved_limit' })
  })

  it('con un solo hueco, dos guías guardadas a la vez no pasan del tope', async () => {
    const me = await newMember()
    const db = payload.db.drizzle
    await db.execute(sql`
      INSERT INTO member_saved_guide (member_id, guide_id)
      SELECT ${me.id}, g FROM generate_series(1000, ${1000 + SAVED_GUIDES_MAX - 2}) g`)

    // Se retienen los inserts hasta que las dos esperan, una detrás de la otra o las dos aquí: así
    // ninguna llega a contar después de que la otra haya guardado solo por ir más despacio.
    // Directo a la base: por HTTP, el límite de peticiones ya las pone en fila.
    const started = await db.transaction(async (tx) => {
      await tx.execute(sql`LOCK TABLE member_saved_guide IN SHARE MODE`)
      const saves = [101, 102].map((id) => saveGuide(db, me.id, id, new Date(NOW)))
      await vi.waitFor(
        async () => {
          const waiting = await tx.execute(sql`
            SELECT count(DISTINCT pid)::int AS n FROM pg_locks
            WHERE NOT granted
              AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`)
          expect((waiting.rows[0] as { n: number }).n).toBe(saves.length)
        },
        { timeout: 5_000, interval: 20 },
      )
      // En un objeto: devolver las promesas haría esperarlas con los inserts aún retenidos.
      return { saves }
    })

    expect((await Promise.all(started.saves)).sort()).toEqual(['created', 'limit'])
    expect(await savedGuidesOf(db, me.id)).toHaveLength(SAVED_GUIDES_MAX)
  })

  it('pasado el límite de peticiones es 429 con Retry-After', async () => {
    const me = await newMember()
    let last: Response | undefined
    for (let i = 0; i < 61; i += 1) last = await put(me, 101)

    expect(last?.status).toBe(429)
    expect(last?.headers.get('retry-after')).toBeTruthy()
  })
})

describe('avisos de guías cambiadas (PREM-13)', () => {
  const CHANGED = new Date(NOW + 5_000).toISOString()
  type Shown = { id: number; updated: boolean; updatedAt: string | null; changeNote: string | null }
  const shown = async (who: { headers: Headers }, id: number) =>
    ((await list(who)).body.guides as Shown[]).find((guide) => guide.id === id)

  async function withChange(run: () => Promise<void>) {
    const before = PUBLISHED.get(101)!
    PUBLISHED.set(101, { ...before, contentUpdatedAt: CHANGED, changeNote: 'Paso 3 corregido' })
    try {
      await run()
    } finally {
      PUBLISHED.set(101, before)
    }
  }

  it('Premium: un cambio posterior a la última vez avisa con la nota; abrirla lo apaga', async () => {
    const me = await newMember()
    clock = NOW
    await put(me, 101)
    await withChange(async () => {
      expect(await shown(me, 101)).toMatchObject({
        updated: true,
        updatedAt: CHANGED,
        changeNote: 'Paso 3 corregido',
      })

      clock = NOW + 10_000
      expect((await seen(me, 101)).status).toBe(204)

      expect(await shown(me, 101)).toMatchObject({
        updated: false,
        updatedAt: CHANGED,
        changeNote: null,
      })
    })
  })

  it('un cambio anterior a guardarla no avisa', async () => {
    const me = await newMember()
    clock = NOW + 20_000
    await put(me, 101)
    await withChange(async () => {
      expect((await shown(me, 101))?.updated).toBe(false)
    })
  })

  it('sin Premium (gratis o terminado) la lista sigue pero no avisa ni da la nota', async () => {
    const me = await newMember()
    clock = NOW
    await put(me, 101)
    await payload.db.drizzle.execute(sql`
      UPDATE member_entitlement SET current_period_end = ${new Date(NOW - 1).toISOString()}
      WHERE member_id = ${me.id}`)
    const free = await newMember('free')
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_saved_guide (member_id, guide_id, saved_at, seen_at)
      VALUES (${free.id}, 101, ${new Date(NOW).toISOString()}, ${new Date(NOW).toISOString()})`)
    await withChange(async () => {
      for (const who of [me, free]) {
        expect(await shown(who, 101)).toMatchObject({ updated: false, changeNote: null })
      }
    })
  })

  it('POST visto: 401 sin sesión, 403 con otro Origin, 404 con un id que no es número', async () => {
    const me = await newMember()

    const anonymous = await handleSavedGuideSeen(
      request('POST', '/api/guardadas/101/visto'),
      '101',
      deps(),
    )
    expect(anonymous.status).toBe(401)
    expect((await seen(me, 101, 'https://evil.test')).status).toBe(403)
    expect((await seen(me, 101, null)).status).toBe(403)
    const bad = await seen(me, 'abc')
    expect(bad.status).toBe(404)
    expect(await bad.json()).toEqual({ error: 'unknown_guide' })
    expect(
      (await handleSavedGuideSeen(request('POST', '/x', me.headers), '101', deps({}))).status,
    ).toBe(404)
  })

  it('POST visto de una guía no guardada es 204 y no crea nada', async () => {
    const me = await newMember()

    expect((await seen(me, 101)).status).toBe(204)
    expect((await list(me)).body.guides).toEqual([])
  })

  it('POST visto solo toca la fila del propio miembro', async () => {
    const a = await newMember()
    const b = await newMember()
    clock = NOW
    await put(a, 101)
    await put(b, 101)
    clock = NOW + 10_000
    await seen(b, 101)

    await withChange(async () => {
      expect((await shown(a, 101))?.updated).toBe(true)
      expect((await shown(b, 101))?.updated).toBe(false)
    })
  })
})

describe('DELETE /api/guardadas/[id]', () => {
  it('quita la guía de la lista, con o sin Premium, y repetirlo no falla', async () => {
    const me = await newMember()
    await put(me, 101)
    await payload.db.drizzle.execute(sql`DELETE FROM member_entitlement WHERE member_id = ${me.id}`)

    expect((await del(me, 101)).status).toBe(204)
    expect((await del(me, 101)).status).toBe(204)
    expect((await list(me)).body.guides).toEqual([])
  })

  it('nunca quita la de otro miembro', async () => {
    const a = await newMember()
    const b = await newMember()
    await put(a, 101)

    expect((await del(b, 101)).status).toBe(204)
    expect(((await list(a)).body.guides as unknown[]).length).toBe(1)
  })

  it('sin Origin es 403', async () => {
    const me = await newMember()
    await put(me, 101)

    expect((await del(me, 101, null)).status).toBe(403)
    expect(((await list(me)).body.guides as unknown[]).length).toBe(1)
  })
})

describe('la cuenta', () => {
  it('la exportación lleva las guías guardadas', async () => {
    const me = await newMember()
    clock = NOW
    await put(me, 101)

    const data = await exportAccountData(payload.db.drizzle, me.id, new Date(NOW))

    expect(data?.version).toBe(7)
    expect(data?.savedGuides).toEqual([
      { guideId: 101, savedAt: new Date(NOW).toISOString(), seenAt: new Date(NOW).toISOString() },
    ])
  })

  it('borrar al miembro borra su lista', async () => {
    const me = await newMember()
    await put(me, 101)

    await payload.db.drizzle.execute(sql`DELETE FROM member WHERE id = ${me.id}`)
    const rows = await payload.db.drizzle.execute(
      sql`SELECT count(*)::int AS n FROM member_saved_guide WHERE member_id = ${me.id}`,
    )

    expect(rows.rows[0]).toEqual({ n: 0 })
  })
})

it('dos guardados simultáneos no ocupan el último hueco dos veces', async () => {
  const me = await newMember()
  const db = payload.db.drizzle
  await db.execute(sql`
    INSERT INTO member_saved_guide (member_id, guide_id)
    SELECT ${me.id}, g FROM generate_series(1000, ${1000 + SAVED_GUIDES_MAX - 2}) g`)
  // Deja leer el recuento pero retiene la primera inserción hasta que ambas
  // solicitudes esperan un bloqueo en esta base de pruebas.
  let requests!: Promise<Response[]>
  await db.transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE member_saved_guide IN SHARE MODE`)
    requests = Promise.all([put(me, 101), put(me, 102)])
    await vi.waitFor(
      async () => {
        const waiting = await tx.execute(sql`SELECT count(*)::int AS n FROM pg_locks
        WHERE NOT granted AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`)
        expect(waiting.rows[0]).toEqual({ n: 2 })
      },
      { timeout: 3000 },
    )
  })
  const responses = await requests
  expect(responses.map((r) => r.status).sort()).toEqual([201, 409])
  const rows = await db.execute(
    sql`SELECT count(*)::int AS n FROM member_saved_guide WHERE member_id = ${me.id}`,
  )
  expect(rows.rows[0]).toEqual({ n: SAVED_GUIDES_MAX })
})
