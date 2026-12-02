import { describe, expect, it } from 'vitest'

import {
  buildGuidesQuery,
  buildQuestsByIdQuery,
  buildQuestsQuery,
  matchesQuery,
  matchRange,
  moveActive,
  normalizeText,
  searchPattern,
  toQuestOption,
  type QuestOption,
} from '@/components/admin/quest-picker/quest-search'

const option = (id: number, name: string, disabled = false): QuestOption => ({
  id,
  dofusId: id * 10,
  name,
  detail: '',
  disabled,
})

describe('buscar una misión sin tildes ni mayúsculas', () => {
  it('normaliza tildes, eñes y mayúsculas', () => {
    expect(normalizeText('Misión del Ámbito Añejo')).toBe('mision del ambito anejo')
  })

  it('una misión coincide si contiene todas las palabras, en cualquier orden', () => {
    expect(matchesQuery('El Mensajero del rey', 'mensajero rey')).toBe(true)
    expect(matchesQuery('El Mensajero del rey', 'rey mensajero')).toBe(true)
    expect(matchesQuery('El Mensajero del rey', 'MENSAJÉRO')).toBe(true)
    expect(matchesQuery('El Mensajero del rey', 'reina')).toBe(false)
  })

  it('el patrón del servidor deja pasar las vocales con tilde y la eñe (un comodín por letra)', () => {
    // Payload compara con like sin distinguir mayúsculas, pero sí tildes: «_» vale por una letra.
    expect(searchPattern('mision')).toBe('m_s___')
    expect(searchPattern('Emisario del rey')).toBe('_m_s_r__ d_l r_y')
    expect(searchPattern('50%_')).toBe('50')
  })

  it('la consulta a las misiones busca por nombre y por la corrección de Torre', () => {
    const params = new URLSearchParams(buildQuestsQuery({ query: 'mision', locale: 'es' }))
    expect(params.get('where[or][0][name][like]')).toBe('m_s___')
    expect(params.get('where[or][1][correction.name][like]')).toBe('m_s___')
    expect(params.get('depth')).toBe('0')
    expect(params.get('locale')).toBe('es')
    expect(params.get('sort')).toBe('name')
    // Solo lo que enseña la lista.
    expect(params.get('select[levelMin]')).toBe('true')
    expect(params.get('select[achievement][name]')).toBe('true')
    expect(params.get('select[correction][level]')).toBe('true')
  })

  it('las misiones de unos ids se piden de una vez, con los mismos campos', () => {
    const params = new URLSearchParams(buildQuestsByIdQuery([4, 7, 9], 'es'))
    expect(params.get('where[id][in]')).toBe('4,7,9')
    expect(params.get('limit')).toBe('3')
    expect(params.get('locale')).toBe('es')
    expect(params.get('select[zone]')).toBe('true')
  })

  it('sin texto no filtra por nombre', () => {
    const params = new URLSearchParams(buildQuestsQuery({ query: '  ', locale: 'es' }))
    expect([...params.keys()].some((key) => key.startsWith('where'))).toBe(false)
  })

  it('la consulta de guías pide todas las de esas misiones, borradores incluidos', () => {
    const params = new URLSearchParams(buildGuidesQuery([4, 7]))
    expect(params.get('where[quest][in]')).toBe('4,7')
    expect(params.get('draft')).toBe('true')
    expect(params.get('select[_status]')).toBe('true')
    expect(params.get('limit')).toBe('100')
  })
})

describe('toQuestOption: lo que enseña cada fila', () => {
  it('nombre, nivel, zona y logro, con #id de DofusDB', () => {
    expect(
      toQuestOption(
        {
          id: 3,
          dofusId: 1234,
          name: 'Emisario del rey',
          levelMin: 40,
          levelMax: 40,
          zone: 'Astrub',
          achievement: { name: 'El monárquico' },
        },
        new Set(),
      ),
    ).toMatchObject({
      id: 3,
      dofusId: 1234,
      name: 'Emisario del rey',
      detail: 'Nivel 40 · Astrub · logro El monárquico',
    })
  })

  it('el nombre y el nivel que corrigió Torre mandan', () => {
    expect(
      toQuestOption(
        {
          id: 3,
          dofusId: 9,
          name: 'Nombre del juego',
          levelMin: 10,
          levelMax: 20,
          correction: { name: 'Nombre de Torre', level: 15 },
        },
        new Set(),
      ),
    ).toMatchObject({ name: 'Nombre de Torre', detail: 'Nivel 15 · sin logro' })
  })

  it('un rango de niveles y una misión sin zona ni logro', () => {
    expect(
      toQuestOption({ id: 1, dofusId: 1, name: 'A', levelMin: 10, levelMax: 20 }, new Set()).detail,
    ).toBe('Niveles 10 a 20 · sin logro')
  })

  it('una misión que ya está en el logro sale desactivada', () => {
    const doc = { id: 5, dofusId: 1, name: 'A' }
    expect(toQuestOption(doc, new Set([5])).disabled).toBe(true)
    expect(toQuestOption(doc, new Set([6])).disabled).toBe(false)
  })
})

describe('el teclado del selector', () => {
  const options = [option(1, 'A'), option(2, 'B', true), option(3, 'C'), option(4, 'D', true)]

  it('empieza en la primera misión que se puede elegir', () => {
    expect(moveActive(options, -1, 1)).toBe(0)
    expect(moveActive([option(1, 'A', true), option(2, 'B')], -1, 1)).toBe(1)
  })

  it('las flechas saltan las desactivadas y no dan la vuelta', () => {
    expect(moveActive(options, 0, 1)).toBe(2)
    expect(moveActive(options, 2, 1)).toBe(2)
    expect(moveActive(options, 2, -1)).toBe(0)
    expect(moveActive(options, 0, -1)).toBe(0)
  })

  it('sin ninguna que elegir no hay activa', () => {
    expect(moveActive([option(1, 'A', true)], -1, 1)).toBe(-1)
    expect(moveActive([], -1, 1)).toBe(-1)
  })
})

describe('matchRange: la parte del nombre que coincide', () => {
  it('marca la primera palabra, sin tener en cuenta tildes ni mayúsculas', () => {
    expect(matchRange('El Mensajero del rey', 'mensajéro')).toEqual([3, 12])
    expect(matchRange('Misión', 'mision')).toEqual([0, 6])
  })

  it('sin texto o sin coincidencia no marca nada', () => {
    expect(matchRange('El Mensajero', '')).toBeNull()
    expect(matchRange('El Mensajero', 'reina')).toBeNull()
  })
})
