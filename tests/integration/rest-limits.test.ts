import { randomUUID } from 'node:crypto'

import { REST_GET } from '@payloadcms/next/routes'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@payload-config'
import { REST_MAX_LIMIT, REST_MAX_LIMITS } from '@/collections/rest-limits'

import { startPayload } from './payload'

// Los topes de la API REST de Payload (src/collections/rest-limits.ts) por el handler de
// verdad: una petición sin cuenta recibe páginas con tope; una cuenta del panel, lo que pida.
const ORIGIN = 'http://localhost:3000'

let payload: Payload
const createdPanelUsers: string[] = []

function restGet(path: string, search: string, headers = new Headers()) {
  return REST_GET(config)(new Request(`${ORIGIN}/api${path}?${search}`, { headers }), {
    params: Promise.resolve({ slug: path.split('/').filter(Boolean) }),
  })
}

async function panelCookie(): Promise<Headers> {
  const email = `admin-${randomUUID()}@torrentearcano.test`
  const password = `clave-${randomUUID()}`
  const user = await payload.create({
    collection: 'users',
    data: { email, password, role: 'admin' },
  })
  createdPanelUsers.push(String(user.id))
  const { token } = await payload.login({ collection: 'users', data: { email, password } })
  return new Headers({ cookie: `payload-token=${token}` })
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  if (createdPanelUsers.length > 0) {
    await payload.delete({
      collection: 'users',
      where: { id: { in: createdPanelUsers } },
      overrideAccess: true,
    })
  }
  await payload.destroy()
})

describe('la API REST sin cuenta del panel', () => {
  it('un limit enorme o sin límite se queda en el tope de la colección', async () => {
    for (const search of ['limit=100000', 'limit=0', 'pagination=false']) {
      const response = await restGet('/quests', search)
      expect(response.status, search).toBe(200)
      const body = (await response.json()) as { limit: number; totalPages?: number }
      expect(body.limit, search).toBe(REST_MAX_LIMIT)
      expect(body.totalPages, search).toBeDefined()
    }
  })

  it('cada colección tiene su tope', async () => {
    const response = await restGet('/checklists', 'limit=100000')
    expect(((await response.json()) as { limit: number }).limit).toBe(REST_MAX_LIMITS.checklists)
  })

  it('un limit pequeño no cambia', async () => {
    const response = await restGet('/quests', 'limit=3')
    expect(((await response.json()) as { limit: number }).limit).toBe(3)
  })
})

describe('la API REST con una cuenta del panel', () => {
  it('lee lo que pida, como siempre', async () => {
    const response = await restGet('/quests', 'limit=500', await panelCookie())
    expect(response.status).toBe(200)
    expect(((await response.json()) as { limit: number }).limit).toBe(500)
  })
})
