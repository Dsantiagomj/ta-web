import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { parseProgression } from '../../scripts/import/checklists/progression'
import { parseNumbering } from '../../scripts/import/checklists/progression-numbering'
import { planRoute, PROGRESSION_ROUTE } from '../../scripts/import/checklists/progression-route'

const route = {
  first: 2,
  before: [20, 30, 40],
  after: [40, 20, 30],
  texts: [{ key: 40, from: 'Aprende el hechizo.', to: 'Aprende el hechizo y vuelve.' }],
  zones: [{ key: 20, from: 'Niv. 50 · Tofus', to: 'Niv. 55 · Tofus' }],
}
const step = (legacyNumber: number, text = 'Algo.', zone = 'Niv. 50 · Tofus') => ({
  legacyNumber,
  zone,
  segments: [{ kind: 'plain', text }],
  // Un retoque de Torre: tiene que seguir en su paso.
  needs: [`retoque ${legacyNumber}`],
})
const old = () => [step(10), step(20), step(30), step(40, 'Kwoknan. Aprende el hechizo.'), step(50)]

describe('el cambio de ruta de la checklist de progresión', () => {
  it('mueve los pasos y cambia solo sus textos y zonas: el resto de cada paso va con él', () => {
    const plan = planRoute(old(), route)
    expect(plan.problems).toEqual([])
    expect(plan.changed).toEqual([2, 3, 4])
    expect(plan.steps).toEqual([
      step(10),
      step(40, 'Kwoknan. Aprende el hechizo y vuelve.'),
      step(20, 'Algo.', 'Niv. 55 · Tofus'),
      step(30),
      step(50),
    ])
  })

  it('repetirlo no cambia nada', () => {
    const plan = planRoute(planRoute(old(), route).steps, route)
    expect(plan).toMatchObject({ changed: [], problems: [] })
  })

  it('no toca nada si Torre reordenó esos pasos o cambió un texto', () => {
    const moved = old()
    moved.splice(1, 2, moved[2], moved[1])
    expect(planRoute(moved, route).problems).toEqual([
      'Los pasos 2 a 4 no están en el orden de antes ni en el nuevo.',
    ])
    const edited = old()
    edited[3] = step(40, 'Otro texto.')
    expect(planRoute(edited, route).problems).toEqual(['El paso 4 no dice «Aprende el hechizo.».'])
  })

  it('una zona que Torre cambió se respeta', () => {
    const edited = old()
    edited[1] = step(20, 'Algo.', 'Tofus')
    const plan = planRoute(edited, route)
    expect(plan.problems).toEqual([])
    expect(plan.steps[2].zone).toBe('Tofus')
  })

  it('deja la checklist como la ruta de docs/research', () => {
    const file = (name: string) =>
      readFileSync(path.resolve(import.meta.dirname, '../../docs/research', name), 'utf8')
    const { steps } = parseProgression(file('checklist-progresion-1-200.md'))
    const numbering = parseNumbering(file('checklist-progresion-numeracion.json'), steps.length)
    const { first, before, after, texts, zones } = PROGRESSION_ROUTE
    expect(numbering.slice(first - 1, first - 1 + after.length).map((row) => row.key)).toEqual(
      after,
    )
    expect([...before].sort()).toEqual([...after].sort())
    const byKey = new Map(numbering.map((row) => [row.key, steps[row.step - 1]]))
    for (const { key, from, to } of texts) {
      expect(byKey.get(key)!.text).toContain(to)
      expect(byKey.get(key)!.text).not.toContain(from)
    }
    for (const { key, to } of zones) expect(byKey.get(key)!.zone).toBe(to)
  })
})
