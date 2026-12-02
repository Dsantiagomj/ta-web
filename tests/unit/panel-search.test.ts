import { describe, expect, it, vi } from 'vitest'

import {
  createShortcuts,
  describeState,
  groupSearchResults,
  matchesWords,
  normalizeSearch,
  searchWords,
  unguidedQuests,
  type PanelSearchResult,
} from '@/lib/admin/panel-search'
import { panelSearchResponse } from '@/endpoints/panel-search'

// S2: la búsqueda del panel. Todo lo que no es leer de la base va aquí, sin Payload.

const result = (label: string, group: string): PanelSearchResult & { group: string } => ({
  group,
  id: `${group}-${label}`,
  label,
  detail: '',
  href: `/admin/${label}`,
  icon: 'file',
})

describe('normalización', () => {
  it('no distingue mayúsculas ni tildes: «Misión», «MISION» y «mision» son lo mismo', () => {
    expect(normalizeSearch('Misión')).toBe('mision')
    expect(normalizeSearch('MISIÓN')).toBe('mision')
    expect(normalizeSearch('  Ñandú  ')).toBe('nandu')
  })

  it('parte la búsqueda en palabras y descarta los huecos', () => {
    expect(searchWords('  El   Monárquico ')).toEqual(['el', 'monarquico'])
    expect(searchWords('   ')).toEqual([])
  })
})

describe('coincidencia por palabras', () => {
  const words = (query: string) => searchWords(query)

  it('cada palabra tiene que estar, en el nombre o en la segunda línea, en cualquier orden', () => {
    const texts = ['El monárquico', 'Se divide en vías · Publicada']
    expect(matchesWords(words('monarquico'), texts)).toBe(true)
    expect(matchesWords(words('vias monarquico'), texts)).toBe(true)
    expect(matchesWords(words('monarquico traidor'), texts)).toBe(false)
  })

  it('una búsqueda vacía no coincide con nada: eso lo cubren los atajos', () => {
    expect(matchesWords([], ['El monárquico'])).toBe(false)
  })
})

describe('resultados agrupados', () => {
  it('salen por tipo en el orden fijo del buscador, con un límite por grupo y sin grupos vacíos', () => {
    const grouped = groupSearchResults(
      [
        result('c1', 'checklists'),
        result('l1', 'achievement-pages'),
        result('l2', 'achievement-pages'),
        result('l3', 'achievement-pages'),
        result('g1', 'quest-guides'),
      ],
      2,
    )
    expect(grouped.map((group) => group.id)).toEqual([
      'achievement-pages',
      'quest-guides',
      'checklists',
    ])
    expect(grouped[0]).toMatchObject({ label: 'Logros' })
    expect(grouped[0]!.results.map((item) => item.label)).toEqual(['l1', 'l2'])
  })
})

describe('atajos de «Crear»', () => {
  const all = () => true

  it('llevan a la vista de crear de cada colección y se buscan por su nombre', () => {
    const shortcuts = createShortcuts('/admin', searchWords('nueva guia'), all)
    expect(shortcuts.map((item) => item.label)).toEqual([
      'Nueva guía de misión',
      'Nueva guía de Dofus',
    ])
    expect(shortcuts[0]!.href).toBe('/admin/collections/quest-guides/create')
  })

  it('sin búsqueda salen todos los que la cuenta puede crear, y solo esos', () => {
    const onlyGuides = (slug: string) => slug === 'quest-guides'
    expect(createShortcuts('/admin', [], onlyGuides).map((item) => item.label)).toEqual([
      'Nueva guía de misión',
    ])
  })
})

describe('misiones sin guía', () => {
  it('son las misiones de las filas de un logro que ninguna guía tiene, con su logro y su paso', () => {
    const pages = [
      {
        id: 10,
        name: 'El monárquico',
        rows: [{ questIds: [1] }, { questIds: [2, 3] }, { questIds: [4] }],
      },
      { id: 11, name: 'Otro logro', rows: [{ questIds: [3, 5] }] },
    ]
    const found = unguidedQuests(pages, new Set([1, 4]))
    expect(found).toEqual([
      { questId: 2, achievementId: 10, achievement: 'El monárquico', step: 2 },
      { questId: 3, achievementId: 10, achievement: 'El monárquico', step: 2 },
      { questId: 5, achievementId: 11, achievement: 'Otro logro', step: 1 },
    ])
  })
})

describe('segunda línea', () => {
  it('un borrador lo dice; si no, el estado del logro (publicada o en preparación)', () => {
    expect(describeState({ _status: 'draft', state: 'published' })).toBe('Borrador')
    expect(describeState({ _status: 'published', state: 'preparing' })).toBe('En preparación')
    expect(describeState({ _status: 'published' })).toBe('Publicada')
  })
})

describe('GET /api/panel-search', () => {
  it('se niega sin una cuenta del panel y no busca nada', async () => {
    const search = vi.fn()
    const response = await panelSearchResponse({ user: null, query: 'monarquico', search })
    expect(response.status).toBe(401)
    expect(search).not.toHaveBeenCalled()
  })

  it('con una cuenta, busca la consulta recortada y la devuelve sin caché', async () => {
    const groups = [{ id: 'quest-guides', label: 'Guías de misiones', results: [] }]
    const search = vi.fn().mockResolvedValue({ query: 'rey', groups })
    const response = await panelSearchResponse({
      user: { id: 1 },
      query: '  rey  ',
      search,
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(search).toHaveBeenCalledWith('rey')
    expect(await response.json()).toEqual({ query: 'rey', groups })
  })

  it('una consulta enorme se recorta antes de buscar', async () => {
    const search = vi.fn().mockResolvedValue({ query: '', groups: [] })
    await panelSearchResponse({ user: { id: 1 }, query: 'a'.repeat(500), search })
    expect(search.mock.calls[0]![0]).toHaveLength(80)
  })
})
