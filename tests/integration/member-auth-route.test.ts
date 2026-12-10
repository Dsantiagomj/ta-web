import { getPayload } from 'payload'
import { afterAll, afterEach, describe, expect, it } from 'vitest'

import config from '@payload-config'

import { GET, POST } from '@/app/(frontend)/api/auth/[...all]/route'

// /api/auth/* (Better Auth) existe solo con MEMBERS_ENABLED=1, para que el código llegue a
// producción apagado. Encendida, ninguna respuesta se guarda en una caché.
const previous = process.env.MEMBERS_ENABLED

// La ruta arranca su propio Payload (getMemberAuth); se cierra su pool al terminar.
afterAll(async () => {
  await (await getPayload({ config })).destroy()
})

afterEach(() => {
  if (previous === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previous
})

const request = (path: string, method = 'GET') =>
  new Request(`http://localhost:3000/api/auth${path}`, { method })

describe('/api/auth', () => {
  it('sin MEMBERS_ENABLED responde 404 y no llega a Better Auth', async () => {
    delete process.env.MEMBERS_ENABLED

    for (const response of [await GET(request('/ok')), await POST(request('/sign-out', 'POST'))]) {
      expect(response.status).toBe(404)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    }
  })

  it('con MEMBERS_ENABLED=1 responde Better Auth, siempre con private, no-store', async () => {
    process.env.MEMBERS_ENABLED = '1'

    const ok = await GET(request('/ok'))
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ ok: true })
    expect(ok.headers.get('cache-control')).toBe('private, no-store')

    const session = await GET(request('/get-session'))
    expect(session.status).toBe(200)
    expect(await session.json()).toBeNull()
    expect(session.headers.get('cache-control')).toBe('private, no-store')
  })
})
