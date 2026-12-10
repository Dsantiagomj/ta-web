import { describe, expect, it, vi } from 'vitest'

import { changedPaths, publicChange, publicRevalidation } from '@/collections/public-change'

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
    expect(publicChange(published(), published(), OWN, [])).toBe('none')
  })

  it('una página que nunca se publicó no cambia nada público', () => {
    expect(publicChange(draft(), draft({ body: 'otro' }), OWN, [])).toBe('none')
    expect(publicChange(null, draft(), OWN, [])).toBe('none')
  })

  it('publicar, despublicar o crear una página publicada cambia todas', () => {
    expect(publicChange(draft(), published(), OWN, [])).toBe('all')
    expect(publicChange(published(), draft(), OWN, [])).toBe('all')
    expect(publicChange(null, published(), OWN, [])).toBe('all')
  })

  it('editar y publicar campos que solo enseña su página cambia solo esa página', () => {
    expect(publicChange(published(), published({ body: 'otro' }), OWN, [])).toBe('own')
    expect(
      publicChange(
        published({ summary: { rewards: 'a', level: 10 } }),
        published({ summary: { rewards: 'b', level: 10 } }),
        OWN,
        ['summary'],
      ),
    ).toBe('own')
  })

  it('editar y publicar un campo que leen otras páginas cambia todas', () => {
    expect(publicChange(published(), published({ title: 'Otra' }), OWN, [])).toBe('all')
    expect(publicChange(published(), published({ body: 'x', slug: 'otra' }), OWN, [])).toBe('all')
    expect(
      publicChange(
        published({ summary: { rewards: 'a', level: 10 } }),
        published({ summary: { rewards: 'a', level: 11 } }),
        OWN,
        ['summary'],
      ),
    ).toBe('all')
  })

  it('un campo propio del que otra página saca algo cambia todas si ese algo cambia', () => {
    const shared = (row: Record<string, unknown>) => (row.body as string).slice(0, 1)
    expect(publicChange(published(), published({ body: 'tomate' }), OWN, [], shared)).toBe('own')
    expect(publicChange(published(), published({ body: 'otro' }), OWN, [], shared)).toBe('all')
  })

  it('un campo que nadie listó cuenta como compartido: un campo nuevo nunca esconde un cambio', () => {
    expect(publicChange(published(), published({ nuevo: 1 }), OWN, [])).toBe('all')
  })
})

describe('publicRevalidation', () => {
  // La fila guardada, como la da payload.db.findOne, antes y después de guardar.
  const fakeReq = (rows: unknown[]) => {
    const findOne = vi.fn()
    for (const row of rows) findOne.mockResolvedValueOnce(row)
    return { req: { payload: { db: { findOne } }, context: {} }, findOne }
  }

  const setup = (rows: unknown[]) => {
    const own = vi.fn()
    const all = vi.fn()
    const hooks = publicRevalidation('quest-guides', { ownOnly: OWN, own, all })
    const { req, findOne } = fakeReq(rows)
    return { hooks, req, own, all, findOne }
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

  it('publicar caduca todas', async () => {
    const test = setup([draft(), published()])
    await save(test, 'update', published())
    expect(test.all).toHaveBeenCalledTimes(1)
    expect(test.own).not.toHaveBeenCalled()
  })

  it('un borrador nuevo no caduca nada y no lee la fila antes de que exista', async () => {
    const test = setup([draft()])
    await save(test, 'create', draft())
    expect(test.findOne).toHaveBeenCalledTimes(1)
    expect(test.all).not.toHaveBeenCalled()
  })

  it('borrar una página publicada caduca todas; borrar un borrador, nada', async () => {
    const test = setup([])
    await test.hooks.afterDelete({ doc: published(), req: test.req } as never)
    expect(test.all).toHaveBeenCalledTimes(1)
    test.all.mockReset()
    await test.hooks.afterDelete({ doc: draft(), req: test.req } as never)
    expect(test.all).not.toHaveBeenCalled()
  })
})
