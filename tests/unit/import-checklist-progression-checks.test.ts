import { describe, expect, it } from 'vitest'

import type { AnchorResult } from '../../scripts/import/checklists/progression-anchors'
import {
  progressionProblems,
  referenceProblems,
} from '../../scripts/import/checklists/progression-checks'
import type { ProgressionStep } from '../../scripts/import/checklists/progression'
import type { NewChecklistDraft, StepDraft } from '../../scripts/import/checklists/to-checklist'

// Lo que impide importar la checklist de progresión: un paso sin misiones, prerrequisitos, una
// parada que no casa, un «Cierra el N» que no cierra nada o una misión parada que nadie termina.

const step = (legacyNumber: number, quests: number[]): StepDraft => ({
  legacyNumber,
  segments: [{ kind: 'plain', text: `Paso ${legacyNumber}.` }],
  note: null,
  achievements: [],
  quests: quests.map((quest) => ({ quest, kind: 'mandatory', note: null, optionalDoneBy: null })),
  needs: [],
  closes: [],
  updates: [],
  figure: null,
  bosses: [],
  icon: null,
  banner: null,
  zone: 'Niv. 1 · Incarnam',
  dofus: [],
})

const draft = (steps: StepDraft[], groups = 0): NewChecklistDraft => ({
  slug: 'checklist-progresion',
  name: 'Checklist',
  description: '',
  order: 6,
  legacyHref: '',
  prerequisites: {
    intro: '',
    groups: Array.from({ length: groups }, () => ({ title: 'Oficios', rows: [] })),
    notes: [],
    needs: [],
  },
  steps,
  completedBy: [],
})

const anchors = (report: Partial<AnchorResult['report']> = {}): AnchorResult => ({
  steps: new Map(),
  report: {
    unresolvedStops: [],
    outOfOrder: [],
    textOnly: [],
    unfinished: [],
    closesNothing: [],
    ...report,
  },
})

describe('progressionProblems', () => {
  it('sin nada que decir, no hay problemas', () => {
    expect(progressionProblems(draft([step(1, [10]), step(2, [11])]), anchors())).toEqual([])
  })

  it('un paso sin misiones, por su número en el Markdown', () => {
    expect(progressionProblems(draft([step(1, [10]), step(7, [])]), anchors())).toEqual([
      'El paso 2 no tiene ninguna misión.',
    ])
  })

  it('los prerrequisitos no pueden volver', () => {
    expect(progressionProblems(draft([step(1, [10])], 1), anchors())).toEqual([
      'La checklist lleva prerrequisitos: cada requisito va en el paso que lo pide.',
    ])
  })

  it('una parada que no casa, un cierre vacío y una misión parada sin final', () => {
    expect(
      progressionProblems(
        draft([step(1, [10])]),
        anchors({
          unresolvedStops: [{ step: 1, quest: 10, target: 'el botín' }],
          closesNothing: [{ step: 3, closes: 2 }],
          unfinished: [{ step: 4, quest: 12 }],
        }),
      ),
    ).toEqual([
      'Paso 1: «hasta el botín» no casa con ningún objetivo de la misión 10.',
      'Paso 3: «Cierra el 002» no cierra nada que el 002 deje a medias.',
      'Paso 4: la misión 12 se para y ningún paso posterior la termina.',
    ])
  })
})

describe('referenceProblems', () => {
  const text = (n: number, value: string): ProgressionStep => ({
    n,
    zone: 'Niv. 1 · Incarnam',
    text: value,
    dofus: [],
    closes: [],
    partialCloses: [],
  })
  const anchored = (rows: Record<number, number[]>): AnchorResult => ({
    ...anchors(),
    steps: new Map(
      Object.entries(rows).map(([n, quests]) => [
        Number(n),
        {
          quests: quests.map((quest) => ({ quest, kind: 'mandatory' as const })),
          stops: [],
          achievements: [],
          spans: [],
        },
      ]),
    ),
  })
  const names = new Map([
    ['A', 10],
    ['B', 11],
  ])

  it('«X» (paso N) y «Cierra el N («X»)» piden que el paso N lleve la misión X', () => {
    const steps = [
      text(1, 'Haz «A».'),
      text(2, 'Lanza «B».'),
      text(3, '«A» (paso 001) y «B» (paso 001). Cierra el 002 («A»).'),
    ]
    expect(referenceProblems(steps, anchored({ 1: [10], 2: [11], 3: [] }), names)).toEqual([
      'Paso 3: «B» (paso 001), pero el 001 no lleva esa misión.',
      'Paso 3: «Cierra el 002 («A»)», pero el 002 no lleva esa misión.',
    ])
  })

  it('una referencia a un paso que no existe', () => {
    expect(referenceProblems([text(1, '«A» (paso 007).')], anchored({ 1: [10] }), names)).toEqual([
      'Paso 1: «A» (paso 007), pero no hay paso 007.',
    ])
  })
})
