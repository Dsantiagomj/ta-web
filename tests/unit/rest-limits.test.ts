import config from '@payload-config'
import type { CollectionConfig, PayloadRequest } from 'payload'
import { describe, expect, it } from 'vitest'

import {
  REST_DEFAULT_DEPTH,
  REST_MAX_DEPTH,
  REST_MAX_LIMIT,
  REST_MAX_LIMITS,
  maxLimitOf,
  restReadLimits,
  withRestLimits,
} from '@/collections/rest-limits'

// La API REST de Payload (y GraphQL) pone tope a lo que una petición anónima lee de una vez: la
// profundidad y el tamaño de la página. Las cuentas del panel y el local API leen como siempre.

type Args = Record<string, unknown>

const request = (payloadAPI: PayloadRequest['payloadAPI'], user: unknown = null) =>
  ({ payloadAPI, user }) as unknown as PayloadRequest

const run = (
  args: Args,
  {
    operation = 'read',
    req = request('REST'),
    maxLimit,
  }: { operation?: string; req?: PayloadRequest; maxLimit?: number } = {},
): Args => {
  const hook = restReadLimits(maxLimit)
  return hook({ args, operation, req } as unknown as Parameters<typeof hook>[0]) as Args
}

describe('restReadLimits, REST anónimo', () => {
  it('depth: la de siempre si falta, con tope si pide más, igual si pide menos', () => {
    expect(run({}).depth).toBe(REST_DEFAULT_DEPTH)
    expect(run({ depth: 10 }).depth).toBe(REST_MAX_DEPTH)
    expect(run({ depth: 0 }).depth).toBe(0)
    expect(run({ depth: -1 }).depth).toBe(REST_DEFAULT_DEPTH)
  })

  it('limit: con el tope de la colección; 0 o negativo (sin límite) pasa a ser el tope', () => {
    expect(run({ limit: 100_000 }, { maxLimit: 25 }).limit).toBe(25)
    expect(run({ limit: 0 }, { maxLimit: 25 }).limit).toBe(25)
    expect(run({ limit: -5 }, { maxLimit: 25 }).limit).toBe(25)
    expect(run({ limit: 5 }, { maxLimit: 25 }).limit).toBe(5)
    expect(run({ limit: 500 }).limit).toBe(REST_MAX_LIMIT)
  })

  it('sin limit, Payload usa su página por defecto', () => {
    expect(run({}, { maxLimit: 25 })).not.toHaveProperty('limit')
  })

  it('pagination=false (todos los documentos) vuelve a paginar', () => {
    const capped = run({ pagination: false, limit: 0 }, { maxLimit: 25 })
    expect(capped.pagination).toBe(true)
    expect(capped.limit).toBe(25)
  })

  it('vale también para GraphQL y findDistinct', () => {
    expect(run({ depth: 9 }, { req: request('GraphQL') }).depth).toBe(REST_MAX_DEPTH)
    expect(run({ limit: 0 }, { operation: 'readDistinct', maxLimit: 25 }).limit).toBe(25)
  })

  it('no toca el resto de los argumentos', () => {
    const where = { slug: { equals: 'x' } }
    expect(run({ where, depth: 1, limit: 3, page: 2 })).toMatchObject({ where, page: 2, limit: 3 })
  })
})

describe('restReadLimits no toca', () => {
  it('el local API, con el que se pintan las páginas', () => {
    const args = { depth: 3, limit: 0, pagination: false }
    expect(run(args, { req: request('local') })).toEqual(args)
  })

  it('una cuenta del panel', () => {
    const args = { depth: 3, limit: 400 }
    expect(run(args, { req: request('REST', { id: 1, collection: 'users' }) })).toEqual(args)
  })

  it('las escrituras ni otras operaciones', () => {
    const args = { depth: 9, limit: 0 }
    for (const operation of ['create', 'update', 'delete', 'count']) {
      expect(run(args, { operation }), operation).toEqual(args)
    }
  })
})

describe('withRestLimits', () => {
  const keep = () => undefined
  const collections: CollectionConfig[] = [
    { slug: 'checklists', fields: [], hooks: { beforeOperation: [keep] } },
    { slug: 'quests', fields: [] },
  ]

  it('añade el tope después de los beforeOperation de la colección', () => {
    const [checklists, quests] = withRestLimits(collections)
    expect(checklists.hooks?.beforeOperation).toHaveLength(2)
    expect(checklists.hooks?.beforeOperation?.[0]).toBe(keep)
    expect(quests.hooks?.beforeOperation).toHaveLength(1)
  })

  it('usa el tope de la colección en la tabla, o el general', () => {
    expect(maxLimitOf('checklists')).toBe(REST_MAX_LIMITS.checklists)
    expect(maxLimitOf('quests')).toBe(REST_MAX_LIMIT)
    expect(maxLimitOf('quests', { quests: 7 })).toBe(7)
  })

  it('un nombre de colección mal escrito no compila', () => {
    const typo: typeof REST_MAX_LIMITS = {
      // @ts-expect-error: 'quest-guide' no es una colección (es 'quest-guides').
      'quest-guide': 25,
    }
    expect(typo).toBeDefined()
  })

  it('ningún tope baja de la página por defecto de Payload (10)', () => {
    for (const [slug, max] of Object.entries(REST_MAX_LIMITS)) {
      expect(max, slug).toBeGreaterThanOrEqual(10)
    }
  })
})

describe('la config de Payload', () => {
  it('todas las colecciones llevan el tope (las internas de Payload solo las lee una cuenta)', async () => {
    const resolved = await config
    const ours = resolved.collections.filter(
      (collection) => !collection.slug.startsWith('payload-'),
    )
    expect(ours.length).toBeGreaterThan(10)
    for (const collection of ours) {
      const names = (collection.hooks?.beforeOperation ?? []).map((hook) => hook.name)
      expect(names, collection.slug).toContain('restReadLimitsHook')
    }
  })

  it('cada colección de la tabla de topes existe', async () => {
    const slugs = new Set((await config).collections.map((collection) => collection.slug))
    for (const slug of Object.keys(REST_MAX_LIMITS)) expect(slugs, slug).toContain(slug)
  })

  it('la profundidad máxima para todos es la que lee el servidor (los textos del sitio leen a 3)', async () => {
    const resolved = await config
    expect(resolved.maxDepth).toBe(3)
  })
})
