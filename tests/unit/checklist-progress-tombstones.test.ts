import { describe, expect, it } from 'vitest'

import {
  checklistModel,
  markFinishedSteps,
  progressPct,
  questFinished,
  resetChecklist,
  setOwned,
  setPrereq,
  setQuest,
  setStep,
  stepsDone,
} from '@/lib/checklists/progress/engine'
import { migrateLegacy } from '@/lib/checklists/progress/legacy'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import { resetSouls, setSoul } from '@/lib/checklists/progress/souls'
import {
  backupFile,
  emptyProgress,
  parseBackup,
  parseProgress,
  PROGRESS_KEY,
  readProgress,
  writeProgress,
  type Gone,
  type Progress,
} from '@/lib/checklists/progress/store'
import type { ChecklistIslandData } from '@/lib/checklists/page'
import type { SoulsIslandData } from '@/lib/checklists/souls'

// Desmarcar deja una marca de borrado (`gone`: tipo → clave → cuándo), no un hueco: así mezclar
// con una copia más antigua, donde seguía marcado, no lo resucita. Lo que se lee (porcentajes,
// pasos, almas, carteles) solo mira lo marcado, así que una marca de borrado es como no haber
// marcado nunca.

const data: ChecklistIslandData = {
  checklistId: 7,
  slug: 'checklist-nebuloso',
  version: '2026-11-13T00:00:00.000Z',
  steps: [
    [
      'a',
      1,
      [
        [10, 'mandatory'],
        [11, 'mandatory'],
        [12, 'optional'],
      ],
    ],
    [
      'b',
      2,
      [
        [20, 'mandatory', 1],
        [10, 'mandatory'],
      ],
    ],
    ['c', 3, [[20, 'mandatory']]],
    ['d', 4, []],
  ],
  closes: [['c', ['b']]],
  optionalDoneBy: [],
  prerequisites: [],
  compositeKeys: [],
  anyOf: [],
  completedBy: [],
  legacy: { prefix: 'nebuloso:', guideVersion: 1 },
  weights: [
    [150, [50, 100, 0]],
    [250, [200, 50]],
    [200, [200]],
    [1, []],
  ],
  objectives: { 10: 4, 11: 2, 12: 1, 20: 3 },
  prereqs: { 11: [10] },
  parents: {},
  checklists: {},
  legacyIds: {},
}
const model = checklistModel(data)
const souls: SoulsIslandData = {
  checklistId: 9,
  slug: 'lista-ocre',
  version: '1',
  legacy: { prefix: 'cosecha:' },
  souls: [928, 147],
}
const T1 = 1_700_000_000_000
const T2 = T1 + 1000
const T3 = T1 + 2000

const gone = (p: Progress): Partial<Gone> => p.gone ?? {}

describe('desmarcar deja una marca de borrado', () => {
  it('una misión desmarcada sale de lo marcado y queda apuntada con su hora', () => {
    const ticked = setQuest(emptyProgress(), model, 0, 10, true, T1)
    const unticked = setQuest(ticked, model, 0, 10, false, T2)
    expect(unticked.quests[10]).toBeUndefined()
    expect(gone(unticked).quests).toEqual({ 10: T2 })
  })

  it('un prerrequisito, un objeto y un alma, igual', () => {
    const pre = setPrereq(setPrereq(emptyProgress(), model, 'k', true, T1), model, 'k', false, T2)
    expect(pre.prereqs).toEqual({})
    expect(gone(pre).prereqs).toEqual({ '7:k': T2 })

    const owned = setOwned(setOwned(emptyProgress(), ['111'], true, T1), ['111'], false, T2)
    expect(owned.owned).toEqual({})
    expect(gone(owned).owned).toEqual({ '111': T2 })

    const soul = setSoul(setSoul(emptyProgress(), 928, true, T1), 928, false, T2)
    expect(soul.souls).toEqual({})
    expect(gone(soul).souls).toEqual({ 928: T2 })
  })

  it('reiniciar la checklist apunta cada misión, prerrequisito y objeto que borra', () => {
    let p = setQuest(emptyProgress(), model, 0, 10, true, T1)
    p = setPrereq(p, model, 'k', true, T1)
    p = setOwned(p, ['111'], true, T1)
    const reset = resetChecklist(p, model, { steps: true, prereqs: true, owned: true }, ['111'], T2)
    expect(reset.quests).toEqual({})
    expect(gone(reset).quests).toEqual({ 10: T2 })
    expect(gone(reset).prereqs).toEqual({ '7:k': T2 })
    expect(gone(reset).owned).toEqual({ '111': T2 })
  })

  it('reiniciar las almas apunta las que quita y deja las demás', () => {
    let p = setSoul(setSoul(emptyProgress(), 928, true, T1), 7, true, T1)
    p = resetSouls(p, souls, T2)
    expect(p.souls).toEqual({ 7: T1 })
    expect(gone(p).souls).toEqual({ 928: T2 })
  })

  it('desmarcar un paso apunta las misiones que había terminado', () => {
    const ticked = setStep(emptyProgress(), model, 0, true, T1)
    expect(ticked.quests[10]).toBeDefined()
    const unticked = setStep(ticked, model, 0, false, T2)
    expect(unticked.quests[10]).toBeUndefined()
    expect(gone(unticked).quests).toMatchObject({ 10: T2, 11: T2 })
  })

  it('un paso marcado solo que deja de estarlo vuelve a nunca tocado, y queda apuntado', () => {
    // La 20 la terminó otra checklist (c: 99): el paso «c» se marca solo (`auto`).
    const elsewhere: Progress = {
      ...emptyProgress(),
      quests: { 20: { o: 'done', by: { c: 99, s: 'zz' }, at: T1 } },
    }
    const auto = markFinishedSteps(elsewhere, model, T2)
    expect(auto.steps.c).toMatchObject({ done: true, auto: true })
    // La desmarcan allí: aquí el paso deja de estar hecho.
    const reopened = markFinishedSteps({ ...auto, quests: {} }, model, T3)
    expect(reopened.steps.c).toBeUndefined()
    expect(gone(reopened).steps).toEqual({ c: T3 })
  })

  it('una marca de borrado se guarda, se lee y viaja en la copia de seguridad', () => {
    const unticked = setSoul(setSoul(emptyProgress(), 928, true, T1), 928, false, T2)
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    }
    expect(writeProgress(storage, unticked)).toBe(true)
    expect(readProgress(storage)).toEqual(unticked)
    expect(parseBackup(JSON.stringify(backupFile(unticked, new Date(T3))))).toEqual(unticked)
  })

  it('lo que no se entiende de las marcas se descarta', () => {
    const parsed = parseProgress(
      JSON.stringify({ v: 1, gone: { quests: { 10: T1, 11: 'no' }, owned: 'no', otro: { x: 1 } } }),
    )
    expect(parsed.gone?.quests).toEqual({ 10: T1 })
    expect(parsed.gone?.owned).toEqual({})
    expect(parsed.gone).not.toHaveProperty('otro')
  })

  it('traer lo antiguo no pierde las marcas', () => {
    const unticked = setSoul(setSoul(emptyProgress(), 928, true, T1), 928, false, T2)
    const migrated = migrateLegacy(unticked, {
      keys: ['nebuloso:done'],
      read: () => '{}',
      data,
      now: T3,
    })
    expect(migrated.gone).toEqual(unticked.gone)
  })
})

describe('mezclar con una copia más antigua', () => {
  const older = setQuest(emptyProgress(), model, 0, 10, true, T1)
  const newer = setQuest(older, model, 0, 10, false, T2)

  it('lo desmarcado sigue desmarcado, mezcle en el orden que mezcle', () => {
    for (const merged of [mergeProgress(newer, older), mergeProgress(older, newer)]) {
      expect(merged.quests[10]).toBeUndefined()
      expect(gone(merged).quests).toEqual({ 10: T2 })
      expect(questFinished(merged, model, 10)).toBe(false)
    }
  })

  it('volver a marcarlo después gana a la marca de borrado', () => {
    const again = setQuest(newer, model, 0, 10, true, T3)
    for (const merged of [mergeProgress(newer, again), mergeProgress(again, newer)]) {
      expect(merged.quests[10]).toMatchObject({ o: 'done', at: T3 })
      expect(gone(merged).quests ?? {}).toEqual({})
    }
  })

  it('un paso, un prerrequisito, un objeto y un alma desmarcados tampoco vuelven', () => {
    let base = setStep(emptyProgress(), model, 3, true, T1)
    base = setPrereq(base, model, 'k', true, T1)
    base = setOwned(base, ['111'], true, T1)
    base = setSoul(base, 928, true, T1)
    let now = setStep(base, model, 3, false, T2)
    now = setPrereq(now, model, 'k', false, T2)
    now = setOwned(now, ['111'], false, T2)
    now = setSoul(now, 928, false, T2)
    const merged = mergeProgress(base, now)
    expect(merged.steps.d).toEqual({ done: false, at: T2 })
    expect(merged.prereqs).toEqual({})
    expect(merged.owned).toEqual({})
    expect(merged.souls).toEqual({})
  })

  it('en un empate de hora gana lo marcado, en cualquier orden', () => {
    const live = setOwned(emptyProgress(), ['1'], true, T2)
    const removed = setOwned(setOwned(emptyProgress(), ['1'], true, T1), ['1'], false, T2)
    for (const merged of [mergeProgress(live, removed), mergeProgress(removed, live)]) {
      expect(merged.owned).toEqual({ 1: T2 })
      expect(merged.gone).toBeUndefined()
    }
  })

  it('sin marcas de borrado, mezclar suma lo de las dos y gana lo más reciente', () => {
    const a = setOwned(emptyProgress(), ['1'], true, T1)
    const b = setOwned(setOwned(emptyProgress(), ['1'], true, T2), ['2'], true, T2)
    const merged = mergeProgress(a, b)
    expect(merged.owned).toEqual({ 1: T2, 2: T2 })
    expect(merged).not.toHaveProperty('gone')
  })
})

describe('lo que se lee ignora las marcas de borrado', () => {
  it('el porcentaje, los pasos y las misiones salen como si nunca se hubiera marcado', () => {
    let p = setQuest(emptyProgress(), model, 0, 10, true, T1)
    p = setStep(p, model, 3, true, T1)
    p = setQuest(p, model, 0, 10, false, T2)
    p = setStep(p, model, 3, false, T2)
    expect(gone(p).quests).toEqual({ 10: T2 })
    const never = emptyProgress()
    expect(progressPct(p, model)).toBe(progressPct(never, model))
    expect(stepsDone(p, model)).toBe(stepsDone(never, model))
    expect(questFinished(p, model, 10)).toBe(false)
    // Un paso desmarcado a mano ya era una marca de borrado: no vuelve a marcarse solo.
    expect(markFinishedSteps(p, model, T3)).toBe(p)
    expect(markFinishedSteps(never, model, T3)).toBe(never)
  })

  it('las almas desmarcadas no cuentan en el porcentaje del Ocre', async () => {
    const { soulsPct } = await import('@/lib/checklists/progress/souls')
    const p = setSoul(setSoul(emptyProgress(), 928, true, T1), 928, false, T2)
    expect(soulsPct(p, souls)).toBe(0)
  })
})

describe('lo guardado antes de esto sigue valiendo', () => {
  // Lo que escribía origin/main (setQuest, setStep, setPrereq, setOwned, setSoul y
  // markFinishedSteps, sin una sola marca de borrado) y lo que de él se leía.
  const stored =
    '{"v":1,"quests":{"10":{"o":"done","by":{"c":7,"s":"a"},"at":1000},"20":{"o":1,"by":{"c":7,"s":"b"},"at":3000}},"steps":{"d":{"done":true,"at":2000},"b":{"done":true,"at":3000}},"prereqs":{"7:k":4000},"owned":{"111":5000,"x:texto":5000},"souls":{"77":6000},"migrated":{}}'

  it('se lee igual y se vuelve a guardar byte a byte', () => {
    const p = parseProgress(stored)
    expect(p).not.toHaveProperty('gone')
    expect(JSON.stringify(p)).toBe(stored)
  })

  it('da los mismos porcentajes, pasos y misiones que daba', () => {
    const p = parseProgress(stored)
    expect(progressPct(p, model)).toBe(50.1)
    expect(stepsDone(p, model)).toBe(2)
    expect([10, 11, 20].map((id) => questFinished(p, model, id))).toEqual([true, false, false])
    expect(markFinishedSteps(p, model, T3)).toBe(p)
  })

  it('tocarlo sin desmarcar nada no le añade marcas', () => {
    let p = parseProgress(stored)
    p = setQuest(p, model, 0, 11, true, T3)
    p = setOwned(p, ['222'], true, T3)
    expect(p).not.toHaveProperty('gone')
    expect(PROGRESS_KEY).toBe('ta-web:progress')
  })
})
