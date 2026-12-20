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
import { undoTo } from '@/lib/checklists/progress/undo'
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

  it('reiniciar los pasos apunta solo los que estaban marcados', () => {
    const p = setStep(emptyProgress(), model, 0, true, T1)
    const reset = resetChecklist(p, model, { steps: true, prereqs: false, owned: false }, [], T2)
    expect(reset.steps).toEqual({})
    expect(gone(reset).steps).toEqual({ a: T2 })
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

describe('desmarcar algo que nunca estuvo marcado no deja marca', () => {
  it('un objeto, un alma, un prerrequisito y una misión sin marcar siguen sin marcas', () => {
    expect(setOwned(emptyProgress(), ['111'], false, T2)).not.toHaveProperty('gone')
    expect(setSoul(emptyProgress(), 928, false, T2)).not.toHaveProperty('gone')
    expect(setPrereq(emptyProgress(), model, 'k', false, T2)).not.toHaveProperty('gone')
    expect(setQuest(emptyProgress(), model, 0, 10, false, T2)).not.toHaveProperty('gone')
  })

  it('desmarcar un hueco apunta solo las claves que estaban marcadas', () => {
    // Como el clic en un hueco: sus partes («k#a») y la entera («k»), de las que solo una existe.
    const owned = setOwned(emptyProgress(), ['k'], true, T1)
    const unticked = setOwned(owned, ['k#a', 'k#b', 'k'], false, T2)
    expect(unticked.owned).toEqual({})
    expect(gone(unticked).owned).toEqual({ k: T2 })
    expect(gone(setOwned(emptyProgress(), ['k#a', 'k'], false, T2))).toEqual({})
  })

  it('un alma que no estaba no se apunta, una que sí, sí', () => {
    const p = setSoul(setSoul(emptyProgress(), 928, true, T1), 147, false, T2)
    expect(p.gone).toBeUndefined()
    expect(gone(setSoul(p, 928, false, T3)).souls).toEqual({ 928: T3 })
  })
})

describe('las claves raras no se cuelan al mezclar', () => {
  const entry = { o: 'done', at: T1 }

  it('«__proto__» se queda como clave, no cambia el prototipo de lo mezclado', () => {
    const a = parseProgress(
      `{"v":1,"quests":{"__proto__":${JSON.stringify(entry)}},"owned":{"__proto__":${T1}},"gone":{"souls":{"__proto__":${T1}}}}`,
    )
    expect(Object.hasOwn(a.quests, '__proto__')).toBe(true)
    for (const merged of [mergeProgress(a, emptyProgress()), mergeProgress(emptyProgress(), a)]) {
      expect(Object.getPrototypeOf(merged.quests)).toBe(Object.prototype)
      expect(Object.keys(merged.quests)).toEqual(['__proto__'])
      expect(Object.keys(merged.owned)).toEqual(['__proto__'])
      expect(Object.keys(merged.gone?.souls ?? {})).toEqual(['__proto__'])
      expect(JSON.parse(JSON.stringify(merged))).toEqual(JSON.parse(JSON.stringify(a)))
    }
  })

  it('«toString» y «hasOwnProperty» son claves como las demás', () => {
    const a = parseProgress(
      `{"v":1,"owned":{"toString":${T1}},"gone":{"owned":{"hasOwnProperty":${T2}},"souls":{"toString":${T1}}},"migrated":{"constructor":${T1}}}`,
    )
    const b = parseProgress(`{"v":1,"souls":{"toString":${T2}},"migrated":{"valueOf":${T1}}}`)
    for (const merged of [mergeProgress(a, b), mergeProgress(b, a)]) {
      expect(Object.keys(merged.owned)).toEqual(['toString'])
      expect(merged.owned.toString).toBe(T1)
      expect(Object.keys(merged.gone?.owned ?? {})).toEqual(['hasOwnProperty'])
      expect(merged.gone?.owned.hasOwnProperty).toBe(T2)
      // El alma «toString» marcada en T2 le gana a su marca de borrado de T1.
      expect(merged.souls.toString).toBe(T2)
      expect(Object.keys(merged.migrated).sort()).toEqual(['constructor', 'valueOf'])
    }
  })

  it('una copia sin esas claves no las inventa', () => {
    const merged = mergeProgress(emptyProgress(), emptyProgress())
    expect(merged.owned).toEqual({})
    expect(merged).not.toHaveProperty('gone')
  })
})

describe('markFinishedSteps al borrar misiones', () => {
  // El paso «a» se marcó solo (`auto`) al terminar la 10 y la 11 en otra checklist; la 11 ya no
  // lo está, así que el paso vuelve a nunca tocado y se va con la 10 que dejó terminada.
  const before: Progress = {
    ...emptyProgress(),
    steps: { a: { done: true, at: T1, auto: true } },
    quests: {
      10: { o: 'done', by: { c: 7, s: 'a' }, at: T1 },
      30: { o: 'done', by: { c: 7, s: 'zz' }, at: T1 },
    },
  }
  const after = markFinishedSteps(before, model, T2)

  it('quita el paso y la misión que dejó, y los apunta', () => {
    expect(after.steps.a).toBeUndefined()
    expect(after.quests[10]).toBeUndefined()
    // La de otro paso, aunque con la misma hora, se queda.
    expect(after.quests[30]).toBeDefined()
    expect(gone(after).steps).toEqual({ a: T2 })
    expect(gone(after).quests).toEqual({ 10: T2 })
  })

  it('mezclar con la copia anterior, en cualquier orden, no los resucita', () => {
    for (const merged of [mergeProgress(after, before), mergeProgress(before, after)]) {
      expect(merged.steps.a).toBeUndefined()
      expect(merged.quests[10]).toBeUndefined()
      expect(merged.quests[30]).toBeDefined()
      expect(gone(merged).steps).toEqual({ a: T2 })
      expect(gone(merged).quests).toEqual({ 10: T2 })
    }
  })
})

describe('deshacer una misión', () => {
  const merges = (a: Progress, b: Progress) => [mergeProgress(a, b), mergeProgress(b, a)]

  it('deshacer un marcado deja una marca de borrado: la copia que lo tiene no lo trae de vuelta', () => {
    const before = emptyProgress()
    const after = setQuest(before, model, 0, 11, true, T2)
    expect(after.quests[11]).toBeDefined()
    const undone = undoTo(after, before, T3)
    expect(undone.quests[11]).toBeUndefined()
    expect(gone(undone).quests).toEqual({ 11: T3 })
    for (const merged of merges(undone, after)) expect(merged.quests[11]).toBeUndefined()
  })

  it('deshacer un desmarcado vuelve a marcar con hora nueva: una marca de borrado ya sincronizada no lo gana', () => {
    const ticked = setQuest(emptyProgress(), model, 0, 11, true, T1)
    const after = setQuest(ticked, model, 0, 11, false, T2)
    const undone = undoTo(after, ticked, T3)
    expect(undone.quests[11]).toMatchObject({ o: 'done', at: T3 })
    for (const merged of merges(undone, after)) {
      expect(merged.quests[11]).toMatchObject({ o: 'done', at: T3 })
      expect(questFinished(merged, model, 11)).toBe(true)
    }
  })

  it('deshacer un desmarcado que arrastró otras claves las devuelve todas, y solo ellas', () => {
    const base = setOwned(setStep(emptyProgress(), model, 0, true, T1), ['111'], true, T1)
    const after = setQuest(base, model, 0, 10, false, T2)
    const undone = undoTo(after, base, T3)
    expect(questFinished(undone, model, 10)).toBe(true)
    expect(stepsDone(undone, model)).toBe(stepsDone(base, model))
    // Lo que el desmarcado no tocó se queda tal cual, con su hora.
    expect(undone.owned).toEqual({ 111: T1 })
    for (const merged of merges(undone, after)) {
      expect(questFinished(merged, model, 10)).toBe(true)
      expect(stepsDone(merged, model)).toBe(stepsDone(base, model))
    }
  })

  it('deshacer mantiene juntas las horas que iban juntas y separadas las que no', () => {
    // Un paso automático y las misiones que dejó terminadas comparten su hora: markFinishedSteps
    // las reconoce por ella al reabrir el paso. Si deshacer solo cambiara la hora de lo
    // devuelto, al reabrir el paso se irían unas misiones y otras no.
    const by = { c: 'x', s: 's1' }
    const snapshot: Progress = {
      ...emptyProgress(),
      steps: { s1: { done: true, at: T1, auto: true } },
      quests: {
        10: { o: 'done', at: T1, by },
        11: { o: 'done', at: T1, by },
        12: { o: 'done', at: T1 - 500 },
      },
    } as Progress
    const current: Progress = {
      ...snapshot,
      steps: {},
      quests: { 10: snapshot.quests[10] },
      gone: { steps: { s1: T2 }, quests: { 11: T2, 12: T2 } },
    } as unknown as Progress

    const undone = undoTo(current, snapshot, T3)
    const step = undone.steps.s1?.at
    expect(undone.quests[10]?.at).toBe(step)
    expect(undone.quests[11]?.at).toBe(step)
    expect(step).toBeGreaterThanOrEqual(T3)
    // Lo que tenía otra hora sigue teniéndola distinta, en el mismo orden.
    expect(undone.quests[12]?.at).toBeGreaterThanOrEqual(T3)
    expect(undone.quests[12]!.at).toBeLessThan(step!)
  })

  it('sin nada que deshacer devuelve el mismo progreso', () => {
    const p = setQuest(emptyProgress(), model, 0, 11, true, T1)
    expect(undoTo(p, p, T2)).toBe(p)
  })
})
