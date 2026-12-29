import { describe, expect, it } from 'vitest'

import { lineupSheet } from '@/lib/checklists/lineup'
import type { ChecklistView, RoadStopView, StepView } from '@/lib/checklists/page'
import type { SoulsView } from '@/lib/checklists/souls'

// Lo que enseña de cada checklist su hoja en la portada: el camino de sus Dofus si da varios,
// cómo empieza si da uno, o sus primeras almas. Siempre lo publicado, nunca una lista a mano.

const egg = (name: string) => ({ src: `/media/${name}.webp`, width: 128, height: 128 })
const stop = (n: number, ...names: string[]): RoadStopView => ({
  stepId: `s${n}`,
  n,
  dofus: names.map((name) => ({ name, egg: egg(name) })),
})
const step = (n: number, label: string, zone?: string) =>
  ({ stepId: `s${n}`, n, label, ...(zone && { zone }) }) as StepView
const steps = (over: Partial<ChecklistView>) =>
  ({ slug: 'x', steps: [], ...over }) as unknown as ChecklistView

describe('la hoja de una checklist en la portada', () => {
  it('con varios Dofus, en qué paso se consigue cada uno; un paso que da dos sale dos veces', () => {
    const road = [stop(7, 'Dofawa'), stop(13, 'Plateado'), stop(19, 'Zanahowia', 'Dokoko')]
    expect(lineupSheet(steps({ road }))).toEqual({
      kind: 'road',
      stops: [
        { n: 7, name: 'Dofawa', egg: egg('Dofawa') },
        { n: 13, name: 'Plateado', egg: egg('Plateado') },
        { n: 19, name: 'Zanahowia', egg: egg('Zanahowia') },
        { n: 19, name: 'Dokoko', egg: egg('Dokoko') },
      ],
    })
  })

  it('un Dofus sin huevo no sale en el camino', () => {
    const road = [stop(1, 'a', 'b', 'c', 'd'), { stepId: 's2', n: 2, dofus: [{ name: 'e' }] }]
    const sheet = lineupSheet(steps({ road }))
    expect(sheet.kind === 'road' && sheet.stops.map((s) => s.name)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('con uno o dos Dofus, sus primeros seis pasos y las zonas por las que pasa, sin repetir', () => {
    const list = [
      step(1, 'De un mundo a otro', 'Cania'),
      step(2, 'Las puertas', 'Cania'),
      step(3, 'Favores', 'Anutropía'),
      step(4, 'Sin zona'),
      step(5, 'Cinco', 'Sramvil'),
      step(6, 'Seis', 'Cania'),
      step(7, 'Siete', 'Xelorium'),
    ]
    const sheet = lineupSheet(
      steps({ road: [stop(3, 'Vigilante'), stop(7, 'Nebuloso')], steps: list }),
    )
    expect(sheet).toEqual({
      kind: 'steps',
      steps: [
        { n: 1, label: 'De un mundo a otro', zone: 'Cania' },
        { n: 2, label: 'Las puertas', zone: 'Cania' },
        { n: 3, label: 'Favores', zone: 'Anutropía' },
        { n: 4, label: 'Sin zona' },
        { n: 5, label: 'Cinco', zone: 'Sramvil' },
        { n: 6, label: 'Seis', zone: 'Cania' },
      ],
      zones: ['Cania', 'Anutropía', 'Sramvil', 'Xelorium'],
    })
  })

  it('una lista de almas, las doce primeras de su primera etapa, con su dibujo', () => {
    const souls = Array.from({ length: 15 }, (_, i) => ({
      id: i,
      name: `Alma ${i}`,
      ...(i !== 2 && { image: egg(`m${i}`) }),
    }))
    const view = {
      souls,
      stages: [{ key: '1', souls: souls.map((soul) => soul.id) }],
    } as unknown as SoulsView
    const sheet = lineupSheet(view)
    expect(sheet.kind === 'souls' && sheet.souls.map((soul) => soul.id)).toEqual([
      0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ])
    expect(sheet.kind === 'souls' && sheet.souls[0]).toEqual({
      id: 0,
      name: 'Alma 0',
      image: egg('m0'),
    })
  })
})
