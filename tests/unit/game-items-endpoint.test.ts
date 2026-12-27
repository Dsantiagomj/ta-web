import { describe, expect, it, vi } from 'vitest'

import { itemPickResponse, itemSearchResponse } from '@/endpoints/game-items'
import { itemPickerStrings } from '@/lib/admin/item-picker-strings'

const user = { id: 1 }
const found = [
  {
    id: 41,
    name: 'Piel de rojiva',
    level: 140,
    type: 'Piel',
    iconUrl: 'https://api.dofusdu.de/dofus3/v1/img/item/59042-128.png',
  },
]

describe('GET /api/game-items/search', () => {
  it('solo responde a una sesión del panel', async () => {
    const search = vi.fn()
    const response = await itemSearchResponse({ user: null, query: 'piel', search })
    expect(response.status).toBe(401)
    expect(search).not.toHaveBeenCalled()
  })

  it('rechaza una búsqueda que no es texto o es desmesurada', async () => {
    const search = vi.fn()
    for (const query of [undefined, null, 7, ['a', 'b'], 'x'.repeat(81)]) {
      expect((await itemSearchResponse({ user, query, search })).status).toBe(400)
    }
    expect(search).not.toHaveBeenCalled()
  })

  it('devuelve lo que encuentra, sin caché', async () => {
    const search = vi.fn().mockResolvedValue({ items: found, more: true })
    const response = await itemSearchResponse({ user, query: 'piel de rojiva', search })
    expect(search).toHaveBeenCalledWith('piel de rojiva')
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({ items: found, more: true })
  })

  it('si la base falla, un 500 con el motivo en cristiano y el error al registro', async () => {
    const error = new Error('connect ECONNREFUSED 10.0.0.1')
    const onError = vi.fn()
    const search = vi.fn().mockRejectedValue(error)
    const response = await itemSearchResponse({ user, query: 'piel', search, onError })
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: itemPickerStrings.errors.searchFailed })
    expect(onError).toHaveBeenCalledWith(error)
  })
})

describe('POST /api/game-items/pick', () => {
  const picked = { id: 41, name: 'Piel de rojiva' }

  it('solo responde a una sesión del panel', async () => {
    const pick = vi.fn()
    expect((await itemPickResponse({ user: null, body: { id: 41 }, pick })).status).toBe(401)
    expect(pick).not.toHaveBeenCalled()
  })

  it('rechaza un cuerpo sin un ID válido', async () => {
    const pick = vi.fn()
    for (const body of [
      undefined,
      null,
      {},
      { id: 'siete' },
      { id: 0 },
      { id: -3 },
      { id: 1.5 },
      { id: 2 ** 31 },
      { id: [41] },
    ]) {
      expect((await itemPickResponse({ user, body, pick })).status).toBe(400)
    }
    expect(pick).not.toHaveBeenCalled()
  })

  it('devuelve el objeto elegido', async () => {
    const pick = vi.fn().mockResolvedValue(picked)
    const response = await itemPickResponse({ user, body: { id: 41 }, pick })
    expect(pick).toHaveBeenCalledWith(41)
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual(picked)
  })

  it('404 si el objeto ya no está', async () => {
    const pick = vi.fn().mockResolvedValue(null)
    const response = await itemPickResponse({ user, body: { id: 41 }, pick })
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: itemPickerStrings.errors.notFound })
  })

  it('si el guardado falla, un 500 sin dejar el error por dentro', async () => {
    const pick = vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.1'))
    const response = await itemPickResponse({ user, body: { id: 41 }, pick })
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: itemPickerStrings.errors.pickFailed })
  })
})
