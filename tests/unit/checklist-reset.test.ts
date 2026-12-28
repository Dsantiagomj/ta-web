import { describe, expect, it } from 'vitest'

import { checklistModel, stepsDone } from '@/lib/checklists/progress/engine'
import { pendingLegacy } from '@/lib/checklists/progress/legacy-keys'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import { questsLeft, resetAll, resetChecklist } from '@/lib/checklists/progress/reset'
import { emptyProgress, type Progress } from '@/lib/checklists/progress/store'
import { restoreTo } from '@/lib/checklists/progress/backup'
import type { ChecklistIslandData } from '@/lib/checklists/page'
import { changedEntries } from '@/lib/progress-sync/entries'

// Los dos reinicios: el de una checklist respeta lo hecho en las demás; el total no deja nada.

const NOW = 1_700_000_000_000
const FULL: Progress = {
  v: 1,
  quests: {
    11: { o: 'done', by: { c: 1, s: 'a' }, at: 10 },
    12: { o: 'done', by: { c: 7, s: 'x' }, at: 11 },
    13: { o: 'done', at: 12 },
    900: { o: 3, by: { c: 7 }, at: 13 },
  },
  steps: { a: { done: true, at: 10 }, x: { done: true, at: 11 }, y: { done: false, at: 13 } },
  prereqs: { '1:nivel': 14, '7:nivel': 14 },
  owned: { '17994#pre': 15, 'x:Un texto#a': 16 },
  souls: { 62: 17, 500: 18 },
  soulCounts: { 62: 5 },
  migrated: { nebuloso: 19 },
  gone: { quests: { 901: 20 }, steps: {}, prereqs: {}, owned: { 44: 21 }, souls: { 501: 22 } },
}
const LIVE = ['quests', 'steps', 'prereqs', 'owned', 'souls'] as const

describe('resetAll', () => {
  const after = resetAll(FULL, [], NOW)

  it('no deja nada marcado, sea de la checklist que sea', () => {
    for (const kind of LIVE) expect(after[kind], kind).toEqual({})
    expect(after.soulCounts).toBeUndefined()
  })

  it('no cambia el progreso que recibe', () => {
    const before = structuredClone(FULL)
    resetAll(FULL, ['silvestre:done'], NOW)
    expect(FULL).toEqual(before)
  })

  it('cada clave deja su marca de borrado, y las de antes se quedan con su hora', () => {
    for (const kind of LIVE) {
      for (const key of Object.keys(FULL[kind])) expect(after.gone![kind][key]).toBe(NOW)
    }
    expect(after.gone!.quests[901]).toBe(20)
  })

  it('mezclado con la copia de otro aparato o de la cuenta, nada vuelve', () => {
    for (const merged of [mergeProgress(after, FULL), mergeProgress(FULL, after)]) {
      for (const kind of LIVE) expect(merged[kind], kind).toEqual({})
    }
  })

  it('manda a la cuenta el borrado de todo lo que había', () => {
    const sent = changedEntries(FULL, after)
    expect(sent).toHaveLength(4 + 3 + 2 + 2 + 2)
    expect(sent.every((entry) => entry.removed && entry.at === NOW)).toBe(true)
  })

  it('lo antiguo de silvestre-checklist que aún no se trajo ya no vuelve al abrir su checklist', () => {
    const keys = [
      'silvestre:done',
      'hielos:questObjective',
      'dofus-checklists:shared',
      'cosecha:done',
      'dofus_ocre_clean_v1',
      'ta-web:progress',
    ]
    const { migrated } = resetAll(FULL, keys, NOW)
    for (const own of [null, 'silvestre', 'hielos', 'cosecha', 'ocre', 'nebuloso']) {
      expect(pendingLegacy(keys, own, FULL.migrated), `antes, ${own}`).toBe(true)
      expect(pendingLegacy(keys, own, migrated), `después, ${own}`).toBe(false)
    }
    expect(migrated.nebuloso).toBe(19)
  })

  it('sin nada guardado sigue vacío', () => {
    expect(resetAll(emptyProgress(), [], NOW)).toEqual(emptyProgress())
  })
})

describe('restoreTo', () => {
  const backup: Progress = { ...FULL, gone: undefined }

  it('la copia le gana a las marcas de borrado de un reinicio total ya enviado', () => {
    const reset = resetAll(FULL, [], NOW)
    const merged = mergeProgress(reset, restoreTo(reset, backup, NOW + 1))
    for (const kind of LIVE)
      expect(Object.keys(merged[kind]).sort(), kind).toEqual(Object.keys(FULL[kind]).sort())
    expect(merged.soulCounts).toEqual(FULL.soulCounts)
  })

  it('no borra de la cuenta lo que la copia no tiene', () => {
    const current: Progress = { ...FULL, souls: { ...FULL.souls, 700: 30 } }
    const restored = restoreTo(current, backup, NOW)
    expect(restored.souls[700]).toBeUndefined()
    expect(changedEntries(current, restored).filter((entry) => entry.removed)).toEqual([])
    expect(mergeProgress(restored, current).souls[700]).toBe(30)
  })
})

describe('questsLeft', () => {
  const model = checklistModel({
    checklistId: 1,
    slug: 'lista',
    version: '1',
    steps: [
      ['a', null, [[11, 'mandatory']]],
      ['b', null, [[12, 'mandatory']]],
      // La 12 se repite: es una sola misión.
      ['c', null, [[12, 'mandatory'], [13, 'mandatory']]], // prettier-ignore
    ],
    closes: [],
    prerequisites: ['nivel'],
    compositeKeys: [],
    optionalDoneBy: [],
    anyOf: [],
    completedBy: [],
    legacy: undefined,
    weights: [],
    objectives: {},
    prereqs: {},
    parents: {},
    checklists: {},
    legacyIds: {},
    names: {},
    items: [],
  } satisfies ChecklistIslandData)
  const steps = { steps: true, prereqs: false, owned: false }

  it('tras reiniciar la checklist cuenta solo lo que se hizo fuera de ella', () => {
    const reset = resetChecklist(FULL, model, steps, [], NOW)
    expect(questsLeft(reset, model)).toBe(1)
    expect(stepsDone(reset, model)).toBe(1)
  })

  it('sin nada de fuera, o borrado todo, no queda ninguna', () => {
    const { 12: _, ...quests } = FULL.quests
    expect(questsLeft(resetChecklist({ ...FULL, quests }, model, steps, [], NOW), model)).toBe(0)
    expect(questsLeft(resetAll(FULL, [], NOW), model)).toBe(0)
  })
})
