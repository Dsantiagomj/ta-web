import { describe, expect, it } from 'vitest'

import {
  USAGE_CAP,
  USAGE_SOURCES,
  buildUsageQuery,
  dofusSays,
  shapeUsage,
} from '@/lib/game-data/quest-admin'

const source = (collection: string) => USAGE_SOURCES.find((s) => s.collection === collection)!

describe('buildUsageQuery', () => {
  it('una guía de misión se busca por su campo quest, con borradores y tope', () => {
    const params = new URLSearchParams(buildUsageQuery(source('quest-guides'), 42, 'es'))
    expect(params.get('where[quest][equals]')).toBe('42')
    expect(params.get('draft')).toBe('true')
    expect(params.get('depth')).toBe('0')
    expect(params.get('limit')).toBe(String(USAGE_CAP))
    expect(params.get('locale')).toBe('es')
    expect(params.get('select[title]')).toBe('true')
  })

  it('una página de logro se busca por quests.quests', () => {
    const params = new URLSearchParams(buildUsageQuery(source('achievement-pages'), 7))
    expect(params.get('where[quests.quests][equals]')).toBe('7')
    expect(params.has('locale')).toBe(false)
    expect(params.get('select[name]')).toBe('true')
  })

  it('una checklist se busca por todos los sitios donde un paso nombra misiones', () => {
    const params = new URLSearchParams(buildUsageQuery(source('checklists'), 9))
    const paths = [...params.keys()]
      .filter((key) => key.startsWith('where[or]'))
      .map((key) => key.match(/^where\[or\]\[\d+\]\[(.+)\]\[equals\]$/)?.[1])
    expect(paths).toEqual(
      expect.arrayContaining([
        'steps.quests.quest',
        'steps.quests.alternatives',
        'steps.needs.quests',
        'completedBy.quest',
        'completedBy.by',
        'soulsQuest',
      ]),
    )
    for (const [key, value] of params) if (key.startsWith('where[or]')) expect(value).toBe('9')
  })
})

describe('shapeUsage', () => {
  const body = {
    totalDocs: 8,
    docs: [
      { id: 1, name: ' Nebuloso ' },
      { id: 'b', name: '' },
    ],
  }

  it('enlaza cada documento a su página del panel y cuenta los que no caben', () => {
    const group = shapeUsage(source('checklists'), body, 'http://x/admin')
    expect(group).toMatchObject({ collection: 'checklists', total: 8, more: 6 })
    expect(group.items[0]).toEqual({
      id: 1,
      title: 'Nebuloso',
      href: 'http://x/admin/collections/checklists/1',
    })
    expect(group.items[1].title).toBe('Sin título')
  })

  it('sin más resultados que los mostrados, no hay «y N más»', () => {
    expect(shapeUsage(source('checklists'), { totalDocs: 2, docs: body.docs }, '/admin').more).toBe(
      0,
    )
  })

  it('un cuerpo raro no rompe: queda vacío', () => {
    expect(shapeUsage(source('quest-guides'), {} as never, '/admin')).toMatchObject({
      total: 0,
      items: [],
      more: 0,
    })
  })
})

describe('dofusSays', () => {
  it('el nombre es el que guarda DofusDB', () => {
    expect(dofusSays('name', { name: 'La búsqueda' })).toBe('La búsqueda')
    expect(dofusSays('name', { name: '  ' })).toBeNull()
  })

  it('el nivel es uno o un rango', () => {
    expect(dofusSays('level', { levelMin: 98, levelMax: 98 })).toBe('98')
    expect(dofusSays('level', { levelMin: 98 })).toBe('98')
    expect(dofusSays('level', { levelMin: 20, levelMax: 40 })).toBe('20 a 40')
    expect(dofusSays('level', {})).toBeNull()
  })
})
