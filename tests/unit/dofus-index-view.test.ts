import { describe, expect, it } from 'vitest'

import { dofusCards } from '@/lib/dofus-guides/cards'
import { eggLine } from '@/lib/dofus-guides/egg-line'
import { dofusIndexView, matchesDofus } from '@/lib/dofus-guides/index-view'
import type { DofusListDoc } from '@/lib/dofus-guides/page'
import type { DofusSteps } from '@/lib/dofus-guides/steps'

// El índice /guias-dofus: cada Dofus con guía en el orden de Torre, con lo que dice la colección, y
// aparte los que vienen. Ninguna cifra en los títulos: hoy son 30 y mañana más.

const doc = (overrides: Partial<DofusListDoc>): DofusListDoc => ({
  id: 1,
  name: 'Dofus Abisal',
  slug: 'dofus-abisal',
  state: 'published',
  level: 180,
  achievements: 7,
  quests: 40,
  ...overrides,
})
const esmeralda = doc({
  id: 2,
  name: 'Dofus Esmeralda',
  slug: 'dofus-esmeralda',
  tag: 'primordial',
  color: '#2ecd68',
})
const jyfus = doc({ id: 3, name: 'Jyfus', slug: 'jyfus', state: 'preparing', tag: 'event' })
const zanahowia = doc({
  id: 4,
  name: 'Dofus Zanahowia',
  slug: 'dofus-zanahowia',
  aliases: 'zanahoria',
  achievements: 1,
  quests: 1,
})
const steps: DofusSteps = { title: 'Uno', steps: [{ name: 'a', href: '/x#m1' }], more: 0 }

describe('dofusIndexView', () => {
  const view = dofusIndexView([esmeralda, jyfus, zanahowia], {
    questRows: new Map([
      [2, [[10], [11, 12]]],
      [3, [[20]]],
    ]),
    steps: new Map([[2, steps]]),
    checklists: new Map([[3, '/checklist-jyfus']]),
  })

  it('los que tienen guía la enlazan con lo que hay que hacer; los demás van en camino', () => {
    expect(view.dofus.map(({ name, href, work, level }) => [name, href, work, level])).toEqual([
      ['Dofus Esmeralda', '/dofus-esmeralda', '40 misiones en 7 logros', 'Nivel 180'],
      ['Dofus Zanahowia', '/dofus-zanahowia', '1 misión en 1 logro', 'Nivel 180'],
    ])
    expect(view.soon).toEqual([
      {
        name: 'Jyfus',
        slug: 'jyfus',
        tag: 'event',
        tagLabel: 'Evento',
        search: 'jyfus',
        checklist: '/checklist-jyfus',
      },
    ])
  })

  it('lo que no hay no se escribe: sin logros, sin misiones o con la guía paso a paso', () => {
    const work = (achievements: number, quests: number) =>
      dofusIndexView([doc({ achievements, quests, level: null })]).dofus[0]!
    expect(work(0, 1).work).toBe('1 misión')
    expect(work(2, 0).work).toBe('2 logros')
    expect(work(0, 0).work).toBe('Paso a paso')
    expect(work(0, 0).level).toBeUndefined()
  })

  it('lleva la etiqueta, el color, su lugar y su camino; sin camino leído, el de su guía', () => {
    expect(view.dofus[0]).toMatchObject({
      tag: 'primordial',
      tagLabel: 'Primordial',
      color: '#2ecd68',
      place: { egg: '/img/dofus/huevo-dofus-esmeralda.avif' },
      steps,
    })
    expect(view.dofus[1]!.steps).toEqual({
      title: 'Cómo se consigue',
      steps: [{ name: 'Sigue el paso a paso', href: '/dofus-zanahowia' }],
      more: 0,
    })
  })

  it('lleva sus filas de misiones para el porcentaje de Premium (QUEST-2)', () => {
    expect(view.dofus.map((one) => one.questRows)).toEqual(['10 11,12', undefined])
  })

  it('los filtros solo salen si hay Dofus con esa etiqueta', () => {
    expect(view.filters).toEqual(['all', 'primordial', 'event'])
    expect(dofusIndexView([doc({})]).filters).toEqual([])
  })

  it('se abre con el Vulbis si está; si no, con el primero', () => {
    expect(view.featured).toBe(0)
    const vulbis = doc({ id: 9, slug: 'dofus-vulbis' })
    expect(dofusIndexView([esmeralda, jyfus, vulbis]).featured).toBe(1)
  })
})

describe('dofusCards, las tarjetas del planificador', () => {
  it('una por guía publicada, con sus cifras y el borde a 3:1 en los dos modos', () => {
    const cards = dofusCards([esmeralda, jyfus, zanahowia])
    expect(cards.map(({ slug, meta }) => [slug, meta])).toEqual([
      ['dofus-esmeralda', ['7 logros', '40 misiones', 'Nivel 180']],
      ['dofus-zanahowia', ['1 logro', '1 misión', 'Nivel 180']],
    ])
    expect(cards[0]).toMatchObject({ tagLabel: 'Primordial', line: eggLine('#2ecd68') })
    expect(cards[1]!.line).toBeUndefined()
  })
})

describe('matchesDofus', () => {
  const card = { search: 'dofus zanahowia zanahoria', tag: undefined }

  it('busca sin tildes ni mayúsculas, cada palabra en cualquier orden, también en otros nombres', () => {
    expect(matchesDofus(card, 'ZANAHORIA', 'all')).toBe(true)
    expect(matchesDofus(card, 'zanahowia dofus', 'all')).toBe(true)
    expect(matchesDofus(card, 'ébano', 'all')).toBe(false)
  })

  it('el filtro deja solo los de su etiqueta', () => {
    expect(matchesDofus({ search: 'dofus ocre', tag: 'primordial' }, '', 'primordial')).toBe(true)
    expect(matchesDofus(card, '', 'primordial')).toBe(false)
    expect(matchesDofus(card, '', 'all')).toBe(true)
  })
})
