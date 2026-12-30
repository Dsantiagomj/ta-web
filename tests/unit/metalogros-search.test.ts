import { describe, expect, it } from 'vitest'

import {
  filterZone,
  markMatches,
  searchIndex,
  searchWords,
  type IndexSearchData,
} from '@/lib/achievements/metalogros-search'

const data: IndexSearchData = {
  z: [
    ['Misiones de Mundo', 'misiones-de-mundo', '22 logros · 151 misiones'],
    ['Astrub', 'astrub', '7 logros · 50 misiones'],
    ['Misiones de templo', 'misiones-de-templo', '39 misiones', 1],
  ],
  a: [
    ['La ocasión hace al ladrón', 'Astrub', '/la-ocasion-hace-al-ladron', 3],
    ['La gran biblioteca', 'Astrub', '/la-gran-biblioteca', 4, 1],
  ],
  q: [
    ['Esto hace aguas', 1, 0],
    ['Seis pies bajo tierra', 2, 0],
  ],
  g: [
    ['Entrenamiento con Tarche', '/entrenamiento-con-tarche', 'Alineamiento'],
    ['La leyenda del bosque', '/la-leyenda-del-bosque', ''],
  ],
}

describe('searchWords', () => {
  it('pliega tildes y mayúsculas y quita las palabras pequeñas', () => {
    expect(searchWords('Misiones DEL múndo')).toEqual(['misiones', 'mundo'])
  })

  it('si solo hay palabras pequeñas, las usa', () => {
    expect(searchWords('de la')).toEqual(['de', 'la'])
  })
})

describe('searchIndex', () => {
  it('«misiones del mundo» encuentra «Misiones de Mundo»', () => {
    expect(searchIndex(data, 'misiones del mundo').map((r) => r.name)).toEqual([
      'Misiones de Mundo',
    ])
  })

  it('zonas, logros y misiones, en ese orden; una misión lleva a su logro', () => {
    const results = searchIndex(data, 'ocasion')
    expect(results).toEqual([
      expect.objectContaining({
        kind: 'achievement',
        name: 'La ocasión hace al ladrón',
        href: '/la-ocasion-hace-al-ladron',
      }),
    ])
    const quest = searchIndex(data, 'aguas')[0]!
    expect(quest).toMatchObject({ kind: 'quest', href: '/la-ocasion-hace-al-ladron' })
    expect(quest.meta).toBe('En «La ocasión hace al ladrón», Astrub')
    expect(searchIndex(data, 'astrub')[0]).toMatchObject({ kind: 'zone', href: '#astrub' })
  })

  it('lo que está En preparación sale, marcado como no elegible', () => {
    expect(searchIndex(data, 'templo')[0]).toMatchObject({ name: 'Misiones de templo', off: true })
    expect(searchIndex(data, 'biblioteca')[0]).toMatchObject({ off: true })
  })

  it('una guía que no está en un logro se encuentra y lleva a su guía', () => {
    expect(searchIndex(data, 'tarche')).toEqual([
      {
        kind: 'quest',
        name: 'Entrenamiento con Tarche',
        href: '/entrenamiento-con-tarche',
        meta: 'Alineamiento',
        zone: 'Alineamiento',
        off: false,
      },
    ])
    expect(searchIndex(data, 'leyenda bosque')[0]).toMatchObject({
      href: '/la-leyenda-del-bosque',
      meta: 'Guía de misión',
    })
  })

  it('las misiones van de la que mejor encaja a la que peor: la exacta no se queda fuera', () => {
    const many: IndexSearchData = {
      ...data,
      q: Array.from({ length: 9 }, (_, i) => [`Bajo las aguas ${i + 1}`, i + 1, 0]),
      g: [['Aguas turbias', '/aguas-turbias', '']],
    }
    const names = searchIndex(many, 'aguas turbias').map((r) => r.name)
    expect(names).toEqual(['Aguas turbias'])
    const ranked = searchIndex(many, 'aguas').map((r) => r.name)
    expect(ranked).toHaveLength(7)
    expect(ranked[0]).toBe('Aguas turbias')
    expect(ranked[1]).toBe('Bajo las aguas 1')
  })

  it('con menos de dos letras, nada', () => {
    expect(searchIndex(data, 'a')).toEqual([])
  })
})

describe('markMatches', () => {
  it('marca cada coincidencia sin tildes y escapa el resto', () => {
    expect(markMatches('La ocasión <b>', ['ocasion'])).toBe('La <mark>ocasión</mark> &lt;b&gt;')
  })
})

describe('buscar dentro de una zona', () => {
  const rows = [
    { name: 'Jugar a los médicos', quests: ['Paciente cero', 'Un médico para Frigost'] },
    { name: 'Frío al cubo', quests: ['Hielo y fuego'] },
  ]

  it('encuentra el logro por su nombre, sin tildes', () => {
    expect(filterZone(rows, 'medicos')).toEqual([{ shown: true }, { shown: false }])
  })

  it('y por una de sus misiones, que dice cuál es', () => {
    expect(filterZone(rows, 'hielo')).toEqual([
      { shown: false },
      { shown: true, quest: 'Hielo y fuego' },
    ])
  })

  it('sin nada escrito salen todos', () => {
    expect(filterZone(rows, '  ')).toEqual([{ shown: true }, { shown: true }])
  })
})
