import { describe, expect, it } from 'vitest'

import type { PosterProgressModel, StepsPosterModel } from '@/lib/checklists/poster-progress'
import { SHARED_FOR_ALL_UNTIL } from '@/lib/checklists/progress/shared-until'
import { emptyProgress, type Progress } from '@/lib/checklists/progress/store'
import { adventuresOf } from '@/lib/members/adventures'

// «Las aventuras de …» en el Resumen de /cuenta: por dónde va un personaje en cada checklist. El
// paso exacto es de Premium: sin él ni siquiera sale del servidor.

const steps = (slug: string, id: number, first: number): StepsPosterModel => ({
  kind: 'steps',
  slug,
  id,
  steps: [
    [`${slug}-1`, [[first, 'mandatory']]],
    [`${slug}-2`, [[first + 1, 'mandatory']]],
    [`${slug}-3`, [[first + 2, 'mandatory']]],
    [`${slug}-4`, [[first + 3, 'mandatory']]],
  ],
  weights: [1, 2, 3, 4].map(() => [100, [100]]) as StepsPosterModel['weights'],
  objectives: {},
  prereqs: {},
  anyOf: [],
  completedBy: [],
})
const MODELS: PosterProgressModel[] = [
  steps('hielos', 1, 10),
  steps('nebuloso', 2, 20),
  steps('rush', 3, 30),
  steps('silvestre', 4, 40),
  { kind: 'souls', slug: 'ocre', souls: [1, 2, 3, 4] },
]
const PREMIUM = { premium: true }
const FREE = { premium: false }
const on = (at: number, auto?: true) => ({ done: true, at, ...(auto && { auto }) })
const progress = (some: Partial<Progress>): Progress => ({ ...emptyProgress(), ...some })
const slugs = (p: Progress) => adventuresOf(p, MODELS, PREMIUM).map(({ slug }) => slug)

describe('adventuresOf', () => {
  it('sin nada hecho no hay aventuras', () => {
    expect(adventuresOf(emptyProgress(), MODELS, PREMIUM)).toEqual([])
  })

  it('con Premium lleva el porcentaje y el primer paso sin marcar', () => {
    const p = progress({ steps: { 'hielos-1': on(5), 'hielos-3': on(6) } })
    expect(adventuresOf(p, MODELS, PREMIUM)).toEqual([{ slug: 'hielos', pct: 50, step: 2 }])
  })

  it('sin Premium, solo el porcentaje: ni la clave del paso', () => {
    const p = progress({ steps: { 'hielos-1': on(5) } })
    const [one] = adventuresOf(p, MODELS, FREE)
    expect(Object.keys(one!).sort()).toEqual(['pct', 'slug'])
    expect(one).toEqual({ slug: 'hielos', pct: 25 })
  })

  it('las almas no van por pasos', () => {
    expect(adventuresOf(progress({ souls: { 1: 5 } }), MODELS, PREMIUM)).toEqual([
      { slug: 'ocre', pct: 25 },
    ])
  })

  it('la última que tocó va delante, y como mucho tres', () => {
    const p = progress({
      steps: { 'hielos-1': on(5), 'nebuloso-1': on(9), 'rush-1': on(7), 'silvestre-1': on(6) },
    })
    expect(slugs(p)).toEqual(['nebuloso', 'rush', 'silvestre'])
  })

  it('las que solo avanzan por lo hecho en otras van detrás de las suyas', () => {
    const p = progress({
      quests: {
        // Hecha desde los Hielos; el paso del Nebuloso lo marcó el juego, no el jugador.
        20: { o: 'done', at: 9, by: { c: 1 } },
        10: { o: 'done', at: 3, by: { c: 1 } },
      },
      steps: { 'nebuloso-1': on(9, true) },
    })
    expect(slugs(p)).toEqual(['hielos', 'nebuloso'])
  })

  it('las terminadas van detrás y no dicen paso', () => {
    const all = Object.fromEntries([1, 2, 3, 4].map((n) => [`rush-${n}`, on(50 + n)]))
    const p = progress({ steps: { ...all, 'hielos-1': on(5) } })
    expect(adventuresOf(p, MODELS, PREMIUM)).toEqual([
      { slug: 'hielos', pct: 25, step: 2 },
      { slug: 'rush', pct: 100 },
    ])
  })

  // Lo hecho en una checklist sale en las demás solo con Premium (progress/apart.ts).
  const shared: PosterProgressModel[] = [steps('hielos', 1, 10), steps('silvestre', 4, 10)]
  const after = SHARED_FOR_ALL_UNTIL + 1000

  it('sin Premium, lo hecho en una no adelanta a las demás; con él, sí', () => {
    const p = progress({ quests: { 10: { o: 'done', at: after, by: { c: 1 } } } })
    expect(adventuresOf(p, shared, FREE)).toEqual([{ slug: 'hielos', pct: 25 }])
    expect(adventuresOf(p, shared, PREMIUM).map(({ slug }) => slug)).toEqual([
      'hielos',
      'silvestre',
    ])
  })

  it('a quien se le acabó Premium le sigue contando en todas lo de antes', () => {
    const p = progress({ quests: { 10: { o: 'done', at: after, by: { c: 1 } } } })
    expect(adventuresOf(p, shared, { premium: false, endedAt: after + 1 })).toHaveLength(2)
  })

  it('lo que una checklist guardó aparte cuenta en ella y la pone delante', () => {
    const p = progress({
      quests: {
        20: { o: 'done', at: after, by: { c: 2 } },
        '1:10': { o: 'done', at: after + 5, by: { c: 1 } },
      },
    })
    expect(adventuresOf(p, MODELS, FREE)).toEqual([
      { slug: 'hielos', pct: 25 },
      { slug: 'nebuloso', pct: 25 },
    ])
  })
})
