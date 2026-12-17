import { describe, expect, it } from 'vitest'

import { MAX_CLOCK_SKEW_MS, clampFutureTimes, mergeProgress } from '@/lib/checklists/progress/merge'
import { GONE_KINDS, emptyProgress, type Progress } from '@/lib/checklists/progress/store'

// La misma mezcla corre en el navegador y en el servidor: el resultado no puede
// depender del orden en que llegan las copias ni de cuántas veces se mezcla lo mismo.

/** Generador con semilla (mulberry32): las mismas copias en cada ejecución. */
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const KEYS = ['1', '2', '3', '4']
const TIMES = [100, 200, 300]

function randomProgress(random: () => number): Progress {
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)]!
  const progress = emptyProgress()
  const gone: NonNullable<Progress['gone']> = {
    quests: {},
    steps: {},
    prereqs: {},
    owned: {},
    souls: {},
  }
  for (const kind of GONE_KINDS) {
    for (const key of KEYS) {
      const roll = random()
      const at = pick(TIMES)
      if (roll < 0.35) {
        if (kind === 'quests') progress.quests[key] = { o: pick([1, 2, 'done' as const]), at }
        else if (kind === 'steps') progress.steps[key] = { done: random() < 0.5, at }
        else progress[kind][key] = at
      } else if (roll < 0.6) {
        gone[kind][key] = at
      }
    }
  }
  if (random() < 0.5) progress.migrated.nebuloso = pick(TIMES)
  if (GONE_KINDS.some((kind) => Object.keys(gone[kind]).length > 0)) progress.gone = gone
  return progress
}

describe('mergeProgress, propiedades', () => {
  const random = seeded(20261210)
  const triples = Array.from({ length: 300 }, () => [
    randomProgress(random),
    randomProgress(random),
    randomProgress(random),
  ])

  it('no depende del orden de las dos copias', () => {
    for (const [a, b] of triples) {
      expect(mergeProgress(a!, b!)).toEqual(mergeProgress(b!, a!))
    }
  })

  it('no depende de cómo se agrupen tres copias', () => {
    for (const [a, b, c] of triples) {
      expect(mergeProgress(mergeProgress(a!, b!), c!)).toEqual(
        mergeProgress(a!, mergeProgress(b!, c!)),
      )
    }
  })

  it('mezclar otra vez lo ya mezclado no cambia nada', () => {
    for (const [a, b] of triples) {
      const once = mergeProgress(a!, b!)
      expect(mergeProgress(once, b!)).toEqual(once)
      expect(mergeProgress(once, once)).toEqual(once)
    }
  })
})

describe('clampFutureTimes', () => {
  const now = 1_000_000_000
  const future = now + MAX_CLOCK_SKEW_MS + 1

  it('trae a ahora las horas de más de cinco minutos en el futuro, también las de borrado', () => {
    const progress: Progress = {
      ...emptyProgress(),
      quests: { '10': { o: 'done', by: { c: 3 }, at: future } },
      steps: { s1: { done: true, at: future, auto: true } },
      prereqs: { 'c:1': future },
      owned: { '200': future },
      souls: { '300': future },
      migrated: { nebuloso: future },
      gone: {
        quests: { '11': future },
        steps: { s2: future },
        prereqs: { 'c:2': future },
        owned: { '201': future },
        souls: { '301': future },
      },
    }

    expect(clampFutureTimes(progress, now)).toEqual({
      ...emptyProgress(),
      quests: { '10': { o: 'done', by: { c: 3 }, at: now } },
      steps: { s1: { done: true, at: now, auto: true } },
      prereqs: { 'c:1': now },
      owned: { '200': now },
      souls: { '300': now },
      migrated: { nebuloso: now },
      gone: {
        quests: { '11': now },
        steps: { s2: now },
        prereqs: { 'c:2': now },
        owned: { '201': now },
        souls: { '301': now },
      },
    })
  })

  it('deja igual lo que está dentro del margen y no cambia la copia que recibe', () => {
    const edge = now + MAX_CLOCK_SKEW_MS
    const progress: Progress = {
      ...emptyProgress(),
      quests: { '10': { o: 2, at: edge } },
      owned: { '200': now - 1 },
      gone: { quests: {}, steps: {}, prereqs: {}, owned: { '201': future }, souls: {} },
    }
    const before = structuredClone(progress)

    const clamped = clampFutureTimes(progress, now)

    expect(clamped.quests).toEqual({ '10': { o: 2, at: edge } })
    expect(clamped.owned).toEqual({ '200': now - 1 })
    expect(clamped.gone?.owned).toEqual({ '201': now })
    expect(progress).toEqual(before)
  })

  it('sin marcas de borrado no añade `gone`', () => {
    const progress: Progress = { ...emptyProgress(), owned: { '200': future } }
    expect(clampFutureTimes(progress, now)).toEqual({ ...emptyProgress(), owned: { '200': now } })
  })
})

describe('mezclar el contador de almas', () => {
  const withSoul = (at: number, n?: number): Progress => ({
    ...emptyProgress(),
    souls: { 1: at },
    ...(n && { soulCounts: { 1: n } }),
  })

  it('el contador viaja con la copia que gana la alma, sea la que sea', () => {
    expect(mergeProgress(withSoul(100, 3), withSoul(200, 5)).soulCounts).toEqual({ 1: 5 })
    expect(mergeProgress(withSoul(200, 5), withSoul(100, 3)).soulCounts).toEqual({ 1: 5 })
    // La más nueva no tiene contador (una): el de la antigua no sobrevive.
    expect(mergeProgress(withSoul(100, 3), withSoul(200)).soulCounts).toBeUndefined()
    expect(mergeProgress(withSoul(200), withSoul(100, 3)).soulCounts).toBeUndefined()
  })

  it('si gana el borrado no queda contador; si gana la alma marcada, el suyo', () => {
    const gone = { ...emptyProgress(), gone: { ...emptyProgress().gone!, souls: { 1: 300 } } }
    const tomb = {
      ...gone,
      gone: { quests: {}, steps: {}, prereqs: {}, owned: {}, souls: { 1: 300 } },
    }
    expect(mergeProgress(withSoul(200, 4), tomb).soulCounts).toBeUndefined()
    expect(mergeProgress(withSoul(400, 4), tomb).soulCounts).toEqual({ 1: 4 })
  })

  it('en un empate de hora gana el contador mayor, en cualquier orden', () => {
    expect(mergeProgress(withSoul(100, 3), withSoul(100, 5)).soulCounts).toEqual({ 1: 5 })
    expect(mergeProgress(withSoul(100, 5), withSoul(100, 3)).soulCounts).toEqual({ 1: 5 })
    expect(mergeProgress(withSoul(100), withSoul(100, 3)).soulCounts).toEqual({ 1: 3 })
  })

  it('sin contadores el resultado es el de siempre, sin la clave', () => {
    const merged = mergeProgress(withSoul(100), withSoul(200))
    expect(merged.souls).toEqual({ 1: 200 })
    expect('soulCounts' in merged).toBe(false)
  })

  it('clampFutureTimes conserva los contadores', () => {
    const now = 1_000_000
    const clamped = clampFutureTimes(withSoul(now + 10 * MAX_CLOCK_SKEW_MS, 3), now)
    expect(clamped.souls).toEqual({ 1: now })
    expect(clamped.soulCounts).toEqual({ 1: 3 })
    expect('soulCounts' in clampFutureTimes(withSoul(5), now)).toBe(false)
  })
})
