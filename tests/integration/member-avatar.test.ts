import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import sharp from 'sharp'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { getAccount } from '@/lib/members/account'
import { createMemberAuth } from '@/lib/members/auth'
import { AVATAR_MAX_BYTES, avatarOf, avatarVersionOf } from '@/lib/members/avatar'
import {
  AVATAR_LIMIT,
  handleAvatarDelete,
  handleAvatarGet,
  handleAvatarPost,
  type AvatarDeps,
} from '@/lib/members/avatar-http'
import { member, memberRateLimit } from '@/lib/members/schema'

import { startPayload } from './payload'

// S6. La imagen de cuenta: el miembro sube una (PNG, JPEG o WebP de hasta 2 MB), se guarda
// como WebP de 256px sin metadatos, solo él la ve y puede quitarla. Sesiones reales (plugin de
// pruebas de Better Auth); los manejadores reciben la base.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const URL_AVATAR = `${ORIGIN}/api/cuenta/avatar`

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []
const previousFlag = process.env.MEMBERS_ENABLED

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

async function newMember() {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `avatar-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  const headers = await test.getAuthHeaders({ userId: saved.id })
  return { id: saved.id, headers }
}

const deps = (): AvatarDeps => ({
  auth,
  db: payload.db.drizzle,
  env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
})

/** Una imagen de verdad, de un color, en el formato pedido. */
async function picture(
  format: 'png' | 'jpeg' | 'webp' | 'gif',
  width = 600,
  height = 400,
): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 60, b: 40 } },
  })
    .toFormat(format)
    .toBuffer()
}

function upload(
  headers: Headers | undefined,
  body: Buffer | string,
  extra: Record<string, string | null> = { 'content-type': 'image/png' },
) {
  const h = new Headers(headers)
  h.set('origin', ORIGIN)
  for (const [name, value] of Object.entries(extra)) {
    if (value === null) h.delete(name)
    else h.set(name, value)
  }
  return handleAvatarPost(
    new Request(URL_AVATAR, {
      method: 'POST',
      headers: h,
      body: typeof body === 'string' ? body : new Uint8Array(body),
    }),
    deps(),
  )
}

function remove(headers: Headers | undefined, origin: string | null = ORIGIN) {
  const h = new Headers(headers)
  if (origin !== null) h.set('origin', origin)
  return handleAvatarDelete(new Request(URL_AVATAR, { method: 'DELETE', headers: h }), deps())
}

const fetchOwn = (headers: Headers | undefined, version = '') =>
  handleAvatarGet(new Request(`${URL_AVATAR}?v=${version}`, { headers }), deps())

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
    await payload.db.drizzle.delete(memberRateLimit).where(
      inArray(
        memberRateLimit.key,
        created.map((id) => `avatar:${id}`),
      ),
    )
  }
})

describe('POST /api/cuenta/avatar', () => {
  it('guarda un PNG como WebP cuadrado de 256px y /api/me lo usa', async () => {
    const { id, headers } = await newMember()

    const response = await upload(headers, await picture('png'))

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const version = await avatarVersionOf(payload.db.drizzle, id)
    expect(await response.json()).toEqual({ avatar: `/api/cuenta/avatar?v=${version}` })
    const stored = await avatarOf(payload.db.drizzle, id)
    const meta = await sharp(stored!.image).metadata()
    expect(meta).toMatchObject({ format: 'webp', width: 256, height: 256 })
    const account = await getAccount(headers, { auth, db: payload.db.drizzle })
    expect(account).toMatchObject({
      avatar: `/api/cuenta/avatar?v=${version}`,
      avatarUploaded: true,
    })
  })

  it('acepta JPEG y WebP, y quita los metadatos (EXIF) de la foto', async () => {
    const { id, headers } = await newMember()
    const withExif = await sharp(await picture('jpeg'))
      .withExif({ IFD0: { Copyright: 'dato-privado-de-la-camara' } })
      .jpeg()
      .toBuffer()
    expect((await sharp(withExif).metadata()).exif).toBeDefined()

    expect((await upload(headers, withExif, { 'content-type': 'image/jpeg' })).status).toBe(200)
    const stored = await avatarOf(payload.db.drizzle, id)
    const meta = await sharp(stored!.image).metadata()
    expect(meta.exif).toBeUndefined()
    expect(stored!.image.includes('dato-privado-de-la-camara')).toBe(false)

    const webp = await upload(headers, await picture('webp'), { 'content-type': 'image/webp' })
    expect(webp.status).toBe(200)
  })

  it('subir otra cambia la versión, y con ella la URL', async () => {
    const { id, headers } = await newMember()
    await upload(headers, await picture('png'))
    const first = await avatarVersionOf(payload.db.drizzle, id)

    await upload(headers, await picture('png', 300, 300))

    const second = await avatarVersionOf(payload.db.drizzle, id)
    expect(second).not.toBe(first)
  })

  it('rechaza un tipo que no es PNG, JPEG ni WebP con 415, también sin cabecera', async () => {
    const { id, headers } = await newMember()
    const gif = await picture('gif')
    for (const type of ['image/gif', 'image/svg+xml', 'application/octet-stream', null]) {
      const response = await upload(headers, gif, { 'content-type': type })
      expect(response.status).toBe(415)
    }
    expect(await avatarVersionOf(payload.db.drizzle, id)).toBeNull()
  })

  it('rechaza con 400 invalid_image un contenido que no es la imagen que dice ser', async () => {
    const { id, headers } = await newMember()
    for (const body of ['<svg xmlns="http://www.w3.org/2000/svg"/>', await picture('gif'), '']) {
      const response = await upload(headers, body)
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'invalid_image' })
    }
    expect(await avatarVersionOf(payload.db.drizzle, id)).toBeNull()
  })

  it('rechaza más de 2 MB con 413 sin guardar nada', async () => {
    const { id, headers } = await newMember()
    const response = await upload(headers, Buffer.alloc(AVATAR_MAX_BYTES + 1))
    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'too_large' })
    expect(await avatarVersionOf(payload.db.drizzle, id)).toBeNull()
  })

  it('exige Origin, sesión y cuentas encendidas', async () => {
    const { headers } = await newMember()
    const png = await picture('png')
    expect((await upload(headers, png, { 'content-type': 'image/png', origin: null })).status).toBe(
      403,
    )
    expect(
      (await upload(headers, png, { 'content-type': 'image/png', origin: 'https://otro.test' }))
        .status,
    ).toBe(403)
    expect((await upload(undefined, png)).status).toBe(401)
    delete process.env.MEMBERS_ENABLED
    expect((await upload(headers, png)).status).toBe(404)
  })

  it(`limita los cambios a ${AVATAR_LIMIT.max} por ventana`, async () => {
    const { headers } = await newMember()
    const png = await picture('png', 64, 64)
    for (let n = 0; n < AVATAR_LIMIT.max; n++) {
      expect((await upload(headers, png)).status).toBe(200)
    }
    const response = await upload(headers, png)
    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe(String(AVATAR_LIMIT.windowMs / 1000))
  })
})

describe('GET /api/cuenta/avatar', () => {
  it('sirve la imagen a su dueño; con la versión actual, en caché para siempre', async () => {
    const { id, headers } = await newMember()
    await upload(headers, await picture('png'))
    const version = (await avatarVersionOf(payload.db.drizzle, id))!

    const response = await fetchOwn(headers, version)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/webp')
    expect(response.headers.get('cache-control')).toBe('private, max-age=31536000, immutable')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    const bytes = Buffer.from(await response.arrayBuffer())
    expect(bytes.equals((await avatarOf(payload.db.drizzle, id))!.image)).toBe(true)

    const stale = await fetchOwn(headers, 'vieja')
    expect(stale.headers.get('cache-control')).toBe('private, no-store')
  })

  it('cada miembro solo ve la suya: otro sin imagen recibe 404, y sin sesión 401', async () => {
    const owner = await newMember()
    const other = await newMember()
    await upload(owner.headers, await picture('png'))

    expect((await fetchOwn(other.headers)).status).toBe(404)
    expect((await fetchOwn(undefined)).status).toBe(401)
    delete process.env.MEMBERS_ENABLED
    expect((await fetchOwn(owner.headers)).status).toBe(404)
  })
})

describe('DELETE /api/cuenta/avatar', () => {
  it('quita la imagen y la cuenta vuelve a la de su personaje', async () => {
    const { id, headers } = await newMember()
    await upload(headers, await picture('png'))

    const response = await remove(headers)

    expect(response.status).toBe(204)
    expect(await avatarVersionOf(payload.db.drizzle, id)).toBeNull()
    expect(await getAccount(headers, { auth, db: payload.db.drizzle })).toMatchObject({
      avatarUploaded: false,
    })
    expect((await fetchOwn(headers)).status).toBe(404)
  })

  it('exige Origin y sesión, y no toca la imagen de otro miembro', async () => {
    const owner = await newMember()
    const other = await newMember()
    await upload(owner.headers, await picture('png'))

    expect((await remove(owner.headers, null)).status).toBe(403)
    expect((await remove(undefined)).status).toBe(401)
    expect((await remove(other.headers)).status).toBe(204)

    expect(await avatarVersionOf(payload.db.drizzle, owner.id)).not.toBeNull()
  })

  it('borrar la cuenta borra la imagen (cascada)', async () => {
    const { id, headers } = await newMember()
    await upload(headers, await picture('png'))

    await payload.db.drizzle.delete(member).where(eq(member.id, id))

    expect(await avatarOf(payload.db.drizzle, id)).toBeNull()
  })
})
