import { describe, expect, it, vi } from 'vitest'

import {
  localPageReader,
  readAllDocs,
  restPageReader,
  type DocsPage,
  type ReadPage,
} from '../../scripts/redirects/read-all-docs'

// La lectura de una colección entera para `pnpm redirects:stubs`: la API REST corta cada página
// a su tope y contesta 200, así que el script recorre todas y falla si no las tiene todas.

const doc = (id: number) => ({ id })
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => doc(from + i))

/** Un lector sobre una lista fija, con `size` documentos por página como mucho. */
function pagesOf(docs: { id: number }[], size: number): ReadPage {
  return async (page) => ({
    docs: docs.slice((page - 1) * size, page * size),
    totalDocs: docs.length,
    hasNextPage: page * size < docs.length,
  })
}

describe('readAllDocs', () => {
  it('recorre todas las páginas', async () => {
    const read = vi.fn(pagesOf(range(1, 25), 10))
    expect(await readAllDocs('checklists', read)).toEqual(range(1, 25))
    expect(read.mock.calls).toEqual([[1], [2], [3]])
  })

  it('una colección vacía son cero documentos en una lectura', async () => {
    const read = vi.fn(pagesOf([], 10))
    expect(await readAllDocs('checklists', read)).toEqual([])
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('falla si faltan documentos, aunque la respuesta diga que no hay más páginas', async () => {
    const read: ReadPage = async () => ({
      docs: range(1, 100),
      totalDocs: 1500,
      hasNextPage: false,
    })
    await expect(readAllDocs('achievements', read)).rejects.toThrow(/achievements.*100.*1500/)
  })

  it('falla si una página se repite en vez de avanzar, sin quedarse dando vueltas', async () => {
    const read = vi.fn<ReadPage>(async () => ({
      docs: range(1, 10),
      totalDocs: 30,
      hasNextPage: true,
    }))
    await expect(readAllDocs('checklists', read)).rejects.toThrow(/checklists/)
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('falla si la colección cambia mientras se lee', async () => {
    const read: ReadPage = async (page) => ({
      docs: page === 1 ? range(1, 10) : range(11, 15),
      totalDocs: page === 1 ? 14 : 15,
      hasNextPage: page === 1,
    })
    await expect(readAllDocs('checklists', read)).rejects.toThrow(/cambió/)
  })

  it.each([
    ['sin totalDocs', { docs: [doc(1)], hasNextPage: false }],
    ['sin docs', { totalDocs: 1, hasNextPage: false }],
    ['sin hasNextPage', { docs: [doc(1)], totalDocs: 1 }],
    ['con un documento sin id', { docs: [{}], totalDocs: 1, hasNextPage: false }],
  ])('falla con una respuesta %s', async (_name, answer) => {
    await expect(
      readAllDocs('checklists', async () => answer as unknown as DocsPage),
    ).rejects.toThrow(/checklists/)
  })
})

describe('restPageReader', () => {
  it('pide la página por la API pública, en un orden fijo y sin apagar la paginación', async () => {
    const request = vi.fn(async () =>
      Response.json({ docs: [doc(1)], totalDocs: 1, hasNextPage: false }),
    )
    const read = restPageReader('https://dev.test', 'checklists', ['slug', 'state'], request)
    expect(await read(3)).toEqual({ docs: [doc(1)], totalDocs: 1, hasNextPage: false })
    const url = new URL(String((request.mock.calls as unknown[][])[0]![0]))
    expect(url.origin + url.pathname).toBe('https://dev.test/api/checklists')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: '3',
      limit: '100',
      depth: '0',
      sort: 'id',
      'select[slug]': 'true',
      'select[state]': 'true',
    })
  })

  it('con un error de la API, lanza y dice cómo leer la base cuando es un 404', async () => {
    const at = (status: number) =>
      restPageReader('https://www.test', 'checklists', [], async () => new Response('', { status }))
    await expect(at(404)(1)).rejects.toThrow(/404.*--database/s)
    await expect(at(500)(1)).rejects.toThrow(/500/)
  })
})

describe('localPageReader', () => {
  it('lee la página con el acceso de un visitante: sin borradores que darían redirecciones falsas', async () => {
    const answer = { docs: [doc(1)], totalDocs: 1, hasNextPage: false }
    const find = vi.fn(async () => answer)
    expect(await localPageReader({ find }, 'quest-guides', ['slug'])(2)).toBe(answer)
    expect(find).toHaveBeenCalledExactlyOnceWith({
      collection: 'quest-guides',
      page: 2,
      limit: 100,
      depth: 0,
      sort: 'id',
      select: { slug: true },
      overrideAccess: false,
    })
  })
})
