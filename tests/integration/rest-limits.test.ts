import { randomUUID } from 'node:crypto'

import { GRAPHQL_POST, REST_GET } from '@payloadcms/next/routes'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@payload-config'
import {
  REST_DEFAULT_DEPTH,
  REST_MAX_DEPTH,
  REST_MAX_LIMIT,
  REST_MAX_LIMITS,
} from '@/collections/rest-limits'

import { startPayload } from './payload'

// Los topes de la API REST de Payload (src/collections/rest-limits.ts) por el handler de
// verdad: una petición sin cuenta recibe páginas con tope; una cuenta del panel, lo que pida.
const ORIGIN = 'http://localhost:3000'

let payload: Payload
const createdPanelUsers: string[] = []
const createdCategories: number[] = []

function restGet(path: string, search: string, headers = new Headers()) {
  return REST_GET(config)(new Request(`${ORIGIN}/api${path}?${search}`, { headers }), {
    params: Promise.resolve({ slug: path.split('/').filter(Boolean) }),
  })
}

let panelHeaders: Headers | undefined

/** La cookie de una cuenta del panel de esta prueba (una sola, editora). */
async function panelCookie(): Promise<Headers> {
  if (panelHeaders) return panelHeaders
  const email = `editor-${randomUUID()}@torrentearcano.test`
  const password = `clave-${randomUUID()}`
  const user = await payload.create({
    collection: 'users',
    data: { email, password, role: 'editor' },
  })
  createdPanelUsers.push(String(user.id))
  const { token } = await payload.login({ collection: 'users', data: { email, password } })
  panelHeaders = new Headers({ cookie: `payload-token=${token}` })
  return panelHeaders
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  if (createdCategories.length > 0) {
    await payload.delete({
      collection: 'achievement-categories',
      where: { id: { in: createdCategories } },
      overrideAccess: true,
    })
  }
  if (createdPanelUsers.length > 0) {
    // En una base vacía la primera cuenta sale administradora (Users.ts) y no se puede borrar
    // al último administrador: esa se queda, como la de cualquier otra prueba que la cree.
    await payload.delete({
      collection: 'users',
      where: { id: { in: createdPanelUsers }, role: { not_equals: 'admin' } },
      overrideAccess: true,
    })
  }
  await payload.destroy()
})

/**
 * Una cadena de categorías de logros (lectura pública), cada una con la anterior como madre.
 * Devuelve el id de la última: leída con `depth` N, trae pobladas N madres.
 */
async function categoryChain(length: number): Promise<number> {
  let parent: number | undefined
  const base = 900_000_000 + Math.floor(Math.random() * 90_000_000)
  for (let i = 0; i < length; i++) {
    const doc = await payload.create({
      collection: 'achievement-categories',
      data: { dofusId: base + i, name: `Cadena ${i}`, parent },
      overrideAccess: true,
    })
    createdCategories.push(doc.id)
    parent = doc.id
  }
  return parent!
}

type Category = { id: number; parent?: Category | number | null }

/** Cuántas madres vienen pobladas (objetos) antes de la primera que es solo un id. */
function populatedDepth(doc: Category): number {
  let depth = 0
  let node = doc.parent
  while (node && typeof node === 'object') {
    depth++
    node = node.parent
  }
  return depth
}

describe('la API REST sin cuenta del panel', () => {
  it('la profundidad: la de siempre si no la pide, nunca más que el tope', async () => {
    const leaf = await categoryChain(REST_MAX_DEPTH + 3)
    const read = async (search: string, headers?: Headers) => {
      const response = await restGet(`/achievement-categories/${leaf}`, search, headers)
      expect(response.status, search).toBe(200)
      return populatedDepth((await response.json()) as Category)
    }
    expect(await read('')).toBe(REST_DEFAULT_DEPTH)
    expect(await read('depth=10')).toBe(REST_MAX_DEPTH)
    expect(await read('depth=0')).toBe(0)
    // Una cuenta del panel lee a la profundidad que pida.
    expect(await read(`depth=${REST_MAX_DEPTH + 1}`, await panelCookie())).toBe(REST_MAX_DEPTH + 1)
  })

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

// Nada usa GraphQL: ni las páginas ni el panel, que va por REST y acciones de servidor.
describe('GraphQL', () => {
  it('no responde, ni sin cuenta ni con una del panel', async () => {
    const query = (headers: Headers) => {
      headers.set('content-type', 'application/json')
      const body = JSON.stringify({ query: '{ __typename }' })
      return GRAPHQL_POST(config)(
        new Request(`${ORIGIN}/api/graphql`, { method: 'POST', headers, body }),
      )
    }
    expect((await query(new Headers())).status).toBe(404)
    expect((await query(new Headers(await panelCookie()))).status).toBe(404)
  })
})
