import { randomInt, randomUUID } from 'node:crypto'

import { inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import { Forbidden, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { GET as getMe } from '@/app/(frontend)/api/me/route'
import { GET as getProgress, POST as postProgress } from '@/app/(frontend)/api/progress/route'
import { createMemberAuth } from '@/lib/members/auth'
import { member, memberEntitlement } from '@/lib/members/schema'
import { getViewer } from '@/lib/members/viewer'

import { startPayload } from './payload'

// AUTH-12: la matriz de acceso. Quien mira es un anónimo, un miembro gratis o un miembro
// Premium (concesión manual, ENT-2), y se prueba por los tres caminos por los que puede
// llegar algo: las rutas (`/api/me`, `/api/progress`), `getViewer` y la API local de Payload con
// `overrideAccess: false`. Las sesiones son de verdad (plugin de pruebas de Better Auth) y las
// rutas leen la instancia de la app, que se configura con las mismas variables.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const PREFIX = 'prueba-matriz'
// Un id que ninguna fila tiene: con el permiso denegado el error es Forbidden, no «no existe».
const MISSING_ID = 999_999_999

// Un global que se crea al leerlo trae ids nuevos cada vez: se comparan sin ellos.
const withoutIds = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value), (key, v: unknown) => (key === 'id' ? undefined : v))

type Tier = 'anonymous' | 'free' | 'premium'
type Viewer = { tier: Tier; headers: Headers; memberId?: string; email?: string }

let payload: Payload
let auth: ReturnType<typeof newAuth>
let viewers: Record<Tier, Viewer>
const created: string[] = []
const previous = {
  flag: process.env.MEMBERS_ENABLED,
  secret: process.env.BETTER_AUTH_SECRET,
  url: process.env.BETTER_AUTH_URL,
}

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

async function newMember(tier: 'free' | 'premium'): Promise<Viewer> {
  const { test } = await auth.$context
  const id = randomUUID()
  const email = `matriz-${id}@torrentearcano.test`
  const saved = await test.saveUser(test.createUser({ id, email, name: `Miembro ${tier}` }))
  created.push(saved.id)
  if (tier === 'premium') {
    await payload.db.drizzle
      .insert(memberEntitlement)
      .values({ memberId: saved.id, source: 'manual', plan: 'beta', status: 'active' })
  }
  return {
    tier,
    memberId: saved.id,
    email,
    headers: await test.getAuthHeaders({ userId: saved.id }),
  }
}

const asRequest = (viewer: Viewer, path: string, init: RequestInit = {}) => {
  const headers = new Headers(viewer.headers)
  for (const [name, value] of new Headers(init.headers)) headers.set(name, value)
  return new Request(`${ORIGIN}${path}`, { ...init, headers })
}

beforeAll(async () => {
  process.env.BETTER_AUTH_SECRET = SECRET
  process.env.BETTER_AUTH_URL = ORIGIN
  payload = await startPayload()
  auth = newAuth()
  viewers = {
    anonymous: { tier: 'anonymous', headers: new Headers() },
    free: await newMember('free'),
    premium: await newMember('premium'),
  }
  // Una página publicada y otra en borrador: el borrador no sale para nadie sin cuenta del panel.
  for (const [slug, _status] of [
    [`${PREFIX}-publicada`, 'published'],
    [`${PREFIX}-borrador`, 'draft'],
  ] as const) {
    await payload.create({
      collection: 'pages',
      data: { title: `Página ${slug}`, slug, state: 'published', _status },
      overrideAccess: true,
    })
  }
})

beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
})

afterEach(() => {
  if (previous.flag === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previous.flag
})

afterAll(async () => {
  await payload.delete({
    collection: 'pages',
    where: { slug: { like: PREFIX } },
    overrideAccess: true,
  })
  if (created.length > 0) {
    await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  }
  for (const [name, value] of [
    ['BETTER_AUTH_SECRET', previous.secret],
    ['BETTER_AUTH_URL', previous.url],
  ] as const) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
})

describe('getViewer según quien mira', () => {
  it('anónimo, gratis y Premium', async () => {
    const deps = { auth, db: payload.db.drizzle }
    expect(await getViewer(viewers.anonymous.headers, deps)).toEqual({ signedIn: false })
    expect(await getViewer(viewers.free.headers, deps)).toMatchObject({
      signedIn: true,
      memberId: viewers.free.memberId,
      premium: false,
      plan: 'free',
    })
    expect(await getViewer(viewers.premium.headers, deps)).toMatchObject({
      signedIn: true,
      memberId: viewers.premium.memberId,
      premium: true,
      plan: 'premium',
    })
  })
})

describe('/api/me según quien mira', () => {
  it.each([
    ['anonymous', { signedIn: false }],
    ['free', { signedIn: true, premium: false, plan: 'free' }],
    ['premium', { signedIn: true, premium: true, plan: 'premium' }],
  ] as const)('%s', async (tier, expected) => {
    const response = await getMe(asRequest(viewers[tier], '/api/me'))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toMatchObject(expected)
  })

  it('un miembro nunca ve los datos de otro: trae solo su correo y sus perfiles', async () => {
    const body = JSON.stringify(await (await getMe(asRequest(viewers.free, '/api/me'))).json())
    expect(body).toContain(viewers.free.email)
    expect(body).not.toContain(viewers.premium.email)
    expect(body).not.toContain(viewers.premium.memberId)
  })
})

describe('/api/progress según quien mira', () => {
  const write = (viewer: Viewer, key: string, profile?: string) =>
    postProgress(
      asRequest(viewer, '/api/progress', {
        method: 'POST',
        headers: { origin: ORIGIN, 'content-type': 'application/json' },
        body: JSON.stringify({
          ...(profile && { profile }),
          entries: [{ kind: 'soul', key, at: 1_700_000_000_000, value: true }],
        }),
      }),
    )

  it('un anónimo no lee ni escribe: 401 sin caché', async () => {
    const read = await getProgress(asRequest(viewers.anonymous, '/api/progress'))
    const written = await write(viewers.anonymous, '7')
    for (const response of [read, written]) {
      expect(response.status).toBe(401)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    }
  })

  it.each(['free', 'premium'] as const)('un miembro %s lee y escribe lo suyo', async (tier) => {
    const key = String(randomInt(1, 1_000_000_000))
    const stored = await write(viewers[tier], key)
    expect(stored.status).toBe(200)
    expect(await stored.json()).toMatchObject({ stored: 1 })

    const read = await getProgress(asRequest(viewers[tier], '/api/progress'))
    expect(read.status).toBe(200)
    const body = (await read.json()) as { entries: { key: string }[] }
    expect(body.entries.map((entry) => entry.key)).toContain(key)
  })

  it('Premium no da acceso al progreso de otro: su perfil es un 404, igual que uno que no existe', async () => {
    const freeBody = (await (
      await getProgress(asRequest(viewers.free, '/api/progress'))
    ).json()) as { profile: string }
    const foreign = await getProgress(
      asRequest(viewers.premium, `/api/progress?profile=${freeBody.profile}`),
    )
    const missing = await getProgress(
      asRequest(viewers.premium, `/api/progress?profile=${randomUUID()}`),
    )
    expect(foreign.status).toBe(404)
    expect(missing.status).toBe(404)
    expect(await foreign.text()).toBe(await missing.text())
    expect((await write(viewers.premium, '7', freeBody.profile)).status).toBe(404)
  })
})

describe('la API local de Payload con overrideAccess: false', () => {
  // Una cookie de miembro no es una sesión de Payload: para el panel y para la API local,
  // anónimo, gratis y Premium son la misma persona, sin cuenta.
  it.each(['anonymous', 'free', 'premium'] as const)(
    '%s no tiene cuenta del panel: payload.auth no devuelve usuario',
    async (tier) => {
      const { user } = await payload.auth({ headers: viewers[tier].headers })
      expect(user).toBeNull()
    },
  )

  it('un miembro no entra al panel con su correo: payload.login falla', async () => {
    await expect(
      payload.login({
        collection: 'users',
        data: { email: viewers.premium.email!, password: 'una-clave-larga-y-limpia-7' },
      }),
    ).rejects.toThrow()
  })

  it('los miembros no son una colección ni un global de Payload', () => {
    const slugs = [...payload.config.collections, ...payload.config.globals].map((c) => c.slug)
    expect(slugs.filter((slug) => /member|premium|entitle|session|account/i.test(slug))).toEqual([])
  })

  const collections = (): string[] => payload.config.collections.map((c) => c.slug)
  const globals = (): string[] => payload.config.globals.map((g) => g.slug)

  const read = async (tier: Tier, slug: string) => {
    const { user } = await payload.auth({ headers: viewers[tier].headers })
    try {
      const found = await payload.find({
        collection: slug as never,
        user,
        overrideAccess: false,
        limit: 200,
        depth: 0,
      })
      return {
        ok: true,
        ids: (found.docs as { id: number | string }[]).map((doc) => String(doc.id)).sort(),
      }
    } catch (error) {
      if (error instanceof Forbidden) return { ok: false, ids: [] as string[] }
      throw error
    }
  }

  it('ninguna colección da a un miembro, Premium incluido, más de lo que da a un anónimo', async () => {
    for (const slug of collections()) {
      const anonymous = await read('anonymous', slug)
      expect(await read('free', slug), slug).toEqual(anonymous)
      expect(await read('premium', slug), slug).toEqual(anonymous)
    }
  })

  it('el borrador no sale para ningún miembro y lo publicado sí', async () => {
    for (const tier of ['anonymous', 'free', 'premium'] as const) {
      const { user } = await payload.auth({ headers: viewers[tier].headers })
      const found = await payload.find({
        collection: 'pages',
        where: { slug: { like: PREFIX } },
        user,
        overrideAccess: false,
        depth: 0,
      })
      expect(
        found.docs.map((doc) => doc.slug),
        tier,
      ).toEqual([`${PREFIX}-publicada`])
    }
  })

  it('las cuentas del panel no se listan, ni se leen, ni se crean para un miembro', async () => {
    for (const tier of ['free', 'premium'] as const) {
      const { user } = await payload.auth({ headers: viewers[tier].headers })
      await expect(
        payload.find({ collection: 'users', user, overrideAccess: false }),
      ).rejects.toThrow(Forbidden)
      await expect(
        payload.create({
          collection: 'users',
          data: {
            email: `intruso-${tier}@torrentearcano.test`,
            password: 'una-clave-cualquiera-9',
          },
          user,
          overrideAccess: false,
        }),
      ).rejects.toThrow(Forbidden)
    }
  })

  it('ningún miembro crea, cambia ni borra en ninguna colección', async () => {
    for (const tier of ['free', 'premium'] as const) {
      const { user } = await payload.auth({ headers: viewers[tier].headers })
      for (const slug of collections()) {
        const options = { collection: slug as never, user, overrideAccess: false }
        await expect(
          payload.create({ ...options, data: {} as never }),
          `create ${slug}`,
        ).rejects.toThrow(Forbidden)
        await expect(
          payload.update({ ...options, id: MISSING_ID, data: {} as never }),
          `update ${slug}`,
        ).rejects.toThrow(Forbidden)
        await expect(
          payload.delete({ ...options, id: MISSING_ID }),
          `delete ${slug}`,
        ).rejects.toThrow(Forbidden)
      }
    }
  })

  it('los globales: un miembro lee lo mismo que un anónimo y no cambia ninguno', async () => {
    for (const slug of globals()) {
      const readAs = async (tier: Tier) => {
        const { user } = await payload.auth({ headers: viewers[tier].headers })
        try {
          return await payload.findGlobal({
            slug: slug as never,
            user,
            overrideAccess: false,
            depth: 0,
          })
        } catch (error) {
          if (error instanceof Forbidden) return 'forbidden'
          throw error
        }
      }
      const anonymous = withoutIds(await readAs('anonymous'))
      expect(withoutIds(await readAs('free')), slug).toEqual(anonymous)
      expect(withoutIds(await readAs('premium')), slug).toEqual(anonymous)
      for (const tier of ['free', 'premium'] as const) {
        const { user } = await payload.auth({ headers: viewers[tier].headers })
        await expect(
          payload.updateGlobal({
            slug: slug as never,
            data: {} as never,
            user,
            overrideAccess: false,
          }),
          `update ${slug}`,
        ).rejects.toThrow(Forbidden)
      }
    }
  })
})
