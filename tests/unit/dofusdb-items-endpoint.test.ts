import { describe, expect, it, vi } from 'vitest'

import { itemImportResponse, itemSearchResponse } from '@/endpoints/dofusdb-items'
import { itemPickerStrings } from '@/lib/admin/item-picker-strings'

const found = [
  {
    dofusId: 7298,
    name: 'Piel de rojiva',
    level: 140,
    type: 'Piel',
    iconId: 59042,
    id: null,
    iconUrl: 'https://api.dofusdu.de/dofus3/v1/img/item/59042-128.png',
  },
]

describe('GET /api/dofusdb-items/search', () => {
  it('solo responde a una sesión del panel', async () => {
    const search = vi.fn()
    const response = await itemSearchResponse({ user: null, query: 'piel', search })
    expect(response.status).toBe(401)
    expect(search).not.toHaveBeenCalled()
  })

  it('rechaza una búsqueda que no es texto o es desmesurada', async () => {
    const search = vi.fn()
    for (const query of [undefined, null, 7, ['a', 'b'], 'x'.repeat(81)]) {
      const response = await itemSearchResponse({ user: { id: 1 }, query, search })
      expect(response.status).toBe(400)
    }
    expect(search).not.toHaveBeenCalled()
  })

  it('devuelve lo que encuentra, sin caché', async () => {
    const search = vi.fn().mockResolvedValue({ items: found, more: true })
    const response = await itemSearchResponse({
      user: { id: 1 },
      query: ' piel de rojiva ',
      search,
    })
    expect(search).toHaveBeenCalledWith('piel de rojiva')
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    // more: DofusDB llegó con la página llena y quizá falte alguno; el panel pide afinar.
    expect(await response.json()).toEqual({ items: found, more: true })
  })

  it('con una búsqueda corta responde vacío, no un error', async () => {
    const search = vi.fn().mockResolvedValue({ items: [], more: false })
    const response = await itemSearchResponse({ user: { id: 1 }, query: 'pi', search })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ items: [], more: false })
  })

  it('si DofusDB no responde, un 502 con el motivo en cristiano', async () => {
    const search = vi.fn().mockRejectedValue(new Error('DofusDB no respondió en https://x'))
    const response = await itemSearchResponse({ user: { id: 1 }, query: 'piel', search })
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ error: itemPickerStrings.errors.dofusDbDown })
  })
})

describe('POST /api/dofusdb-items/import', () => {
  const saved = { id: 41, dofusId: 7298, name: 'Piel de rojiva' }

  it('solo responde a una sesión del panel', async () => {
    const importItem = vi.fn()
    const response = await itemImportResponse({
      user: null,
      body: { dofusId: 7298 },
      importItem,
    })
    expect(response.status).toBe(401)
    expect(importItem).not.toHaveBeenCalled()
  })

  it('rechaza un cuerpo sin un ID de DofusDB válido', async () => {
    const importItem = vi.fn()
    for (const body of [
      undefined,
      null,
      {},
      { dofusId: 'siete' },
      { dofusId: 0 },
      { dofusId: -3 },
      { dofusId: 1.5 },
      { dofusId: 1e12 },
      { dofusId: [7298] },
    ]) {
      const response = await itemImportResponse({ user: { id: 1 }, body, importItem })
      expect(response.status).toBe(400)
    }
    expect(importItem).not.toHaveBeenCalled()
  })

  it('importa el objeto y devuelve su ID en Payload', async () => {
    const importItem = vi.fn().mockResolvedValue(saved)
    const response = await itemImportResponse({
      user: { id: 1 },
      body: { dofusId: 7298 },
      importItem,
    })
    expect(importItem).toHaveBeenCalledWith(7298)
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual(saved)
  })

  it('404 si DofusDB no conoce el objeto', async () => {
    const importItem = vi.fn().mockResolvedValue(null)
    const response = await itemImportResponse({
      user: { id: 1 },
      body: { dofusId: 7298 },
      importItem,
    })
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: itemPickerStrings.errors.notFound })
  })

  it('si falla DofusDB o el guardado, un 502 sin dejar el error por dentro', async () => {
    const importItem = vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.1'))
    const response = await itemImportResponse({
      user: { id: 1 },
      body: { dofusId: 7298 },
      importItem,
    })
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ error: itemPickerStrings.errors.importFailed })
  })
})
