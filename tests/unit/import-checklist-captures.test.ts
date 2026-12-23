import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  planCaptures,
  PROGRESSION_CAPTURES,
  type CaptureEntry,
} from '../../scripts/import/checklists/progression-captures'
import { parseProgression } from '../../scripts/import/checklists/progression'

const entries: CaptureEntry[] = [
  { n: 1, says: 'Mazmorra de las Larvas', bosses: [457] },
  { n: 2, says: 'La Gelexta Dimensión', bosses: [58, 85] },
]
const step = (text: string, captures: number[] = []) => ({ segments: [{ text }], captures })
const monsters = new Map([
  [457, 1],
  [58, 2],
  [85, 3],
])

describe('las almas de la checklist de progresión', () => {
  it('cada paso con los suyos, por su ID en Payload', () => {
    const plan = planCaptures(
      [step('Mazmorra de las Larvas (Shin Larva).'), step('La Gelexta Dimensión.')],
      monsters,
      entries,
    )
    expect(plan).toEqual({
      fill: new Map([
        [0, [1]],
        [1, [2, 3]],
      ]),
      kept: [],
      problems: [],
    })
  })

  it('un paso que ya tiene almas no se toca', () => {
    const plan = planCaptures(
      [step('Mazmorra de las Larvas.', [9]), step('La Gelexta Dimensión.')],
      monsters,
      entries,
    )
    expect([...plan.fill.keys()]).toEqual([1])
    expect(plan.kept).toEqual([1])
  })

  it('avisa de un paso que ya no dice lo mismo y de un monstruo que falta', () => {
    const plan = planCaptures(
      [step('Otra cosa.'), step('La Gelexta Dimensión.')],
      new Map([[58, 2]]),
      entries,
    )
    expect(plan.fill.size).toBe(0)
    expect(plan.problems).toEqual([
      'El paso 1 no dice «Mazmorra de las Larvas».',
      'Paso 2: sin datos del juego de los monstruos 85.',
    ])
  })

  it('están los 51 jefes de «La eterna cosecha», y ningún paso dos veces', () => {
    expect(new Set(PROGRESSION_CAPTURES.flatMap((entry) => entry.bosses)).size).toBe(51)
    expect(new Set(PROGRESSION_CAPTURES.map((entry) => entry.n)).size).toBe(
      PROGRESSION_CAPTURES.length,
    )
  })

  describe('sobre la ruta de verdad', () => {
    const { steps } = parseProgression(
      readFileSync(
        path.resolve(import.meta.dirname, '../../docs/research/checklist-progresion-1-200.md'),
        'utf8',
      ),
    )

    it('cada paso de la tabla dice lo que tiene que decir', () => {
      for (const { n, says } of PROGRESSION_CAPTURES) {
        expect({ n, text: steps[n - 1].text }).toEqual({ n, text: expect.stringContaining(says) })
      }
    })

    it('ningún alma se pide antes del Kwoknan, donde se aprende Captura de Almas', () => {
      const spell = steps.find((step) => step.text.includes('aprende Captura de Almas'))!.n
      expect(PROGRESSION_CAPTURES.filter(({ n }) => n < spell)).toEqual([])
    })

    it('las mazmorras de antes del Kwoknan se repiten en su paso', () => {
      const spell = steps.find((step) => step.text.includes('aprende Captura de Almas'))!
      const entry = PROGRESSION_CAPTURES.find(({ n }) => n === spell.n)
      expect(entry?.bosses).toEqual([799, 147, 928])
      for (const boss of ['Girasol Hambriento', 'Jalató Real', 'Mob Lasponja', 'Boostacho'])
        expect(spell.text).toContain(boss)
    })
  })
})
