import { describe, expect, it, vi } from 'vitest'

import {
  changedPaths,
  DERIVED_PATH,
  publicChange,
  publicRevalidation,
} from '@/collections/public-change'

const published = (fields: Record<string, unknown> = {}) => ({
  id: 1,
  _status: 'published',
  slug: 'la-guia',
  title: 'La guía',
  body: 'texto',
  updatedAt: '2026-12-01',
  ...fields,
})
const draft = (fields: Record<string, unknown> = {}) => published({ _status: 'draft', ...fields })

const OWN = ['body', 'summary.rewards'] as const
const NONE = { kind: 'none' }
const OWN_CHANGE = { kind: 'own' }
const sharedChange = (...paths: string[]) => ({ kind: 'shared', paths })

describe('changedPaths', () => {
  it('da las claves de primer nivel que cambian, sin las fechas', () => {
    expect(
      changedPaths(published(), published({ body: 'otro', updatedAt: '2026-12-10' }), []),
    ).toEqual(['body'])
  })

  it('entra un nivel en los grupos indicados', () => {
    const before = published({ summary: { rewards: 'a', level: 10 } })
    const after = published({ summary: { rewards: 'b', level: 10 } })
    expect(changedPaths(before, after, ['summary'])).toEqual(['summary.rewards'])
    expect(changedPaths(before, after, [])).toEqual(['summary'])
  })

  it('cuenta una clave que solo está en un lado', () => {
    expect(changedPaths(published(), published({ seo: { metaTitle: 'x' } }), [])).toEqual(['seo'])
  })
})

describe('publicChange', () => {
  it('un borrador sobre una página publicada no cambia nada público: la fila sigue igual', () => {
    expect(publicChange(published(), published(), OWN, [])).toEqual(NONE)
  })

  it('una página que nunca se publicó no cambia nada público', () => {
    expect(publicChange(draft(), draft({ body: 'otro' }), OWN, [])).toEqual(NONE)
    expect(publicChange(null, draft(), OWN, [])).toEqual(NONE)
  })

  it('publicar, despublicar o crear una página publicada es un cambio compartido de `_status`', () => {
    expect(publicChange(draft(), published(), OWN, [])).toEqual(sharedChange('_status'))
    expect(publicChange(published(), draft(), OWN, [])).toEqual(sharedChange('_status'))
    expect(publicChange(null, published(), OWN, [])).toEqual(sharedChange('_status'))
  })

  it('editar y publicar campos que solo enseña su página cambia solo esa página', () => {
    expect(publicChange(published(), published({ body: 'otro' }), OWN, [])).toEqual(OWN_CHANGE)
    expect(
      publicChange(
        published({ summary: { rewards: 'a', level: 10 } }),
        published({ summary: { rewards: 'b', level: 10 } }),
        OWN,
        ['summary'],
      ),
    ).toEqual(OWN_CHANGE)
  })

  it('editar y publicar un campo que leen otras páginas es un cambio compartido, con sus campos', () => {
    expect(publicChange(published(), published({ title: 'Otra' }), OWN, [])).toEqual(
      sharedChange('title'),
    )
    expect(publicChange(published(), published({ body: 'x', slug: 'otra' }), OWN, [])).toEqual(
      sharedChange('slug', 'body'),
    )
    expect(
      publicChange(
        published({ summary: { rewards: 'a', level: 10 } }),
        published({ summary: { rewards: 'a', level: 11 } }),
        OWN,
        ['summary'],
      ),
    ).toEqual(sharedChange('summary.level'))
  })

  it('un campo propio del que otra página saca algo es compartido si ese algo cambia', () => {
    const derived = (row: Record<string, unknown>) => (row.body as string).slice(0, 1)
    expect(publicChange(published(), published({ body: 'tomate' }), OWN, [], derived)).toEqual(
      OWN_CHANGE,
    )
    expect(publicChange(published(), published({ body: 'otro' }), OWN, [], derived)).toEqual(
      sharedChange('body', DERIVED_PATH),
    )
  })

  it('un campo que nadie listó cuenta como compartido: un campo nuevo nunca esconde un cambio', () => {
    expect(publicChange(published(), published({ nuevo: 1 }), OWN, [])).toEqual(
      sharedChange('nuevo'),
    )
  })
})

describe('publicRevalidation', () => {
  // La fila guardada, como la da payload.db.findOne, antes y después de guardar.
  const fakeReq = (rows: unknown[]) => {
    const findOne = vi.fn()
    for (const row of rows) findOne.mockResolvedValueOnce(row)
    const logger = { error: vi.fn() }
    return { req: { payload: { db: { findOne }, logger }, context: {} }, findOne, logger }
  }

  const setup = (rows: unknown[], shared: (change: unknown) => void = () => undefined) => {
    const own = vi.fn()
    const all = vi.fn(shared)
    const fallback = vi.fn()
    const hooks = publicRevalidation('quest-guides', { ownOnly: OWN, own, shared: all, fallback })
    const { req, findOne, logger } = fakeReq(rows)
    return { hooks, req, own, all, fallback, findOne, logger }
  }

  const save = async (
    { hooks, req }: ReturnType<typeof setup>,
    operation: 'create' | 'update',
    doc: Record<string, unknown>,
  ) => {
    const data = { ...doc }
    expect(await hooks.beforeChange({ data, operation, originalDoc: doc, req } as never)).toEqual(
      data,
    )
    expect(await hooks.afterChange({ doc, operation, req } as never)).toEqual(doc)
  }

  it('guardar un borrador no caduca nada', async () => {
    const test = setup([published(), published()])
    await save(test, 'update', draft({ body: 'otro' }))
    expect(test.own).not.toHaveBeenCalled()
    expect(test.all).not.toHaveBeenCalled()
  })

  it('publicar un cambio de sus propios campos caduca solo esa página, por su slug', async () => {
    const test = setup([published(), published({ body: 'otro' })])
    await save(test, 'update', published({ body: 'otro' }))
    expect(test.own).toHaveBeenCalledWith('la-guia')
    expect(test.all).not.toHaveBeenCalled()
  })

  it('publicar busca quién enseña la página, con las filas publicadas y lo que cambió', async () => {
    const test = setup([draft(), published()])
    await save(test, 'update', published())
    expect(test.all).toHaveBeenCalledWith({
      before: null,
      after: published(),
      paths: ['_status'],
      req: test.req,
    })
    expect(test.own).not.toHaveBeenCalled()
    expect(test.fallback).not.toHaveBeenCalled()
  })

  it('si la búsqueda falla, guarda igual, lo apunta y caduca todo lo de la colección', async () => {
    const test = setup([published(), published({ title: 'Otra' })], () => {
      throw new Error('sin base de datos')
    })
    await save(test, 'update', published({ title: 'Otra' }))
    expect(test.fallback).toHaveBeenCalledTimes(1)
    expect(test.logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'quest-guides' }),
      'cache dependents lookup failed',
    )
  })

  it('un borrador nuevo no caduca nada y no lee la fila antes de que exista', async () => {
    const test = setup([draft()])
    await save(test, 'create', draft())
    expect(test.findOne).toHaveBeenCalledTimes(1)
    expect(test.all).not.toHaveBeenCalled()
  })

  it('borrar una página publicada busca quién la enseña; borrar un borrador, nada', async () => {
    const test = setup([])
    await test.hooks.afterDelete({ doc: published(), req: test.req } as never)
    expect(test.all).toHaveBeenCalledWith({
      before: published(),
      after: null,
      paths: ['_status'],
      req: test.req,
    })
    test.all.mockReset()
    await test.hooks.afterDelete({ doc: draft(), req: test.req } as never)
    expect(test.all).not.toHaveBeenCalled()
  })
})
