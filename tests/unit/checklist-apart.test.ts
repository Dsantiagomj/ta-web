import { describe, expect, it } from 'vitest'

import type { ChecklistIslandData } from '@/lib/checklists/page'
import { apart, apartView } from '@/lib/checklists/progress/apart'
import { joinAll, keepApart, keepShared } from '@/lib/checklists/progress/join'
import { parseBackup, restoreTo } from '@/lib/checklists/progress/backup'
import {
  checklistModel,
  markFinishedSteps,
  progressPct,
  questState,
  setQuest,
  setStep,
  stepDone,
  type ChecklistModel,
} from '@/lib/checklists/progress/engine'
import { migrateLegacy } from '@/lib/checklists/progress/legacy'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import { isQuestDone, markQuest } from '@/lib/checklists/progress/quest-done'
import { resetChecklist } from '@/lib/checklists/progress/reset'
import { SHARED_FOR_ALL_UNTIL } from '@/lib/checklists/progress/shared-until'
import {
  backupFile,
  emptyProgress,
  parseProgress,
  type Progress,
} from '@/lib/checklists/progress/store'
import { undoTo } from '@/lib/checklists/progress/undo'

// Sin Premium cada checklist lleva sus misiones aparte. Dos checklists que comparten la misión 10:
// en la 7, el paso `a` lleva la 10 y la 11; en la 8, el paso `x` lleva solo la 10.
const island = (checklistId: number, steps: ChecklistIslandData['steps']): ChecklistIslandData => ({
  checklistId,
  slug: `checklist-${checklistId}`,
  version: '',
  steps,
  closes: [],
  optionalDoneBy: [],
  prerequisites: [],
  compositeKeys: [],
  anyOf: [],
  completedBy: [],
  legacy: {},
  weights: steps.map(([, , quests]) => [100, quests.map(() => 100 / quests.length)]),
  objectives: { 10: 4, 11: 2 },
  prereqs: {},
  parents: {},
  checklists: { 7: 'Dofus Nebuloso', 8: 'Dofus de los Hielos' },
  names: {},
  items: [],
  legacyIds: {},
})
const seven = checklistModel(
  island(7, [
    [
      'a',
      1,
      [
        [10, 'mandatory'],
        [11, 'mandatory'],
      ],
    ],
  ]),
)
const eight = checklistModel(island(8, [['x', 1, [[10, 'mandatory']]]]))

const CUT = 1000
const T = CUT + 1000
type Change = (p: Progress, now: number) => Progress
/** Un cambio hecho en la página de `m` sin Premium desde `until`. */
const inside = (p: Progress, m: ChecklistModel, change: Change, now: number, until = CUT) =>
  apart(m, () => until, change)(p, now)
const quest =
  (m: ChecklistModel, id: number, on: boolean): Change =>
  (p, now) =>
    setQuest(p, m, 0, id, on, now)
const step =
  (m: ChecklistModel, on: boolean): Change =>
  (p, now) =>
    setStep(p, m, 0, on, now)
const settle =
  (m: ChecklistModel): Change =>
  (p, now) =>
    markFinishedSteps(p, m, now)
const done = (p: Progress, m: ChecklistModel, id = 10, until = CUT) =>
  questState(apartView(p, m.id, until), m, 0, id).done
const isStep = (p: Progress, m: ChecklistModel) => stepDone(p, m, 0)

describe('sin Premium', () => {
  it('una misión hecha en una checklist sigue pendiente en la otra', () => {
    const p = inside(emptyProgress(), seven, quest(seven, 10, true), T)
    expect(done(p, seven)).toBe(true)
    expect(done(p, eight)).toBe(false)
    expect(progressPct(apartView(p, 8, CUT), eight)).toBe(0)
    // Al abrir la otra, tampoco se marca sola.
    expect(inside(p, eight, settle(eight), T + 1)).toBe(p)
  })

  it('un paso completado en una no completa el de la otra', () => {
    const p = inside(emptyProgress(), seven, step(seven, true), T)
    expect(isStep(p, seven)).toBe(true)
    expect(isStep(inside(p, eight, settle(eight), T + 1), eight)).toBe(false)
  })

  it('la misma misión se marca en las dos y se desmarca en cada una sin tocar la otra', () => {
    let p = inside(emptyProgress(), seven, quest(seven, 10, true), T)
    p = inside(p, eight, quest(eight, 10, true), T + 1)
    expect([done(p, seven), done(p, eight), isStep(p, eight)]).toEqual([true, true, true])
    p = inside(p, seven, quest(seven, 10, false), T + 2)
    expect([done(p, seven), done(p, eight), isStep(p, eight)]).toEqual([false, true, true])
  })

  it('lo compartido se desmarca en una también antes de la fecha de corte, y la otra lo conserva', () => {
    // El release sale antes de la fecha de corte: lo que se quita entre los dos días también cuenta.
    const early = SHARED_FOR_ALL_UNTIL - 1000
    const shared = quest(seven, 10, true)(emptyProgress(), early)
    const until = SHARED_FOR_ALL_UNTIL
    const p = inside(shared, seven, quest(seven, 10, false), early + 500, until)
    expect([done(p, seven, 10, until), done(p, eight, 10, until)]).toEqual([false, true])
    // Con Premium y sin él después, lo que se juntó sigue hecho.
    const mine = inside(emptyProgress(), seven, quest(seven, 10, true), early, until)
    expect(done(joinAll(mine), seven, 10, until)).toBe(true)
  })

  it('un cambio que no cambia nada devuelve el mismo progreso', () => {
    const p = inside(emptyProgress(), seven, quest(seven, 10, true), T)
    expect(inside(p, seven, quest(seven, 10, true), T + 1)).toBe(p)
  })

  it('los prerrequisitos, los objetos y las almas se guardan igual que siempre', () => {
    const p = inside(
      emptyProgress(),
      seven,
      (now) => ({ ...now, owned: { 55: T }, prereqs: { '7:l1': T }, souls: { 9: T } }),
      T,
    )
    expect([p.owned, p.prereqs, p.souls]).toEqual([{ 55: T }, { '7:l1': T }, { 9: T }])
  })

  it('«Deshacer» vuelve a lo de antes en esta checklist', () => {
    const before = inside(emptyProgress(), eight, quest(eight, 10, true), T)
    const after = inside(before, seven, quest(seven, 10, true), T + 1)
    const old = apartView(before, 7, CUT)
    const p = inside(after, seven, (current, now) => undoTo(current, old, now), T + 2)
    expect([done(p, seven), done(p, eight)]).toEqual([false, true])
  })

  it('«Deshacer» no se lleva de la cuenta el paso que otra checklist hizo entretanto', () => {
    const old = apartView(emptyProgress(), 7, CUT)
    let p = inside(emptyProgress(), seven, quest(seven, 10, true), T)
    p = inside(p, eight, step(eight, true), T + 1)
    const undone = inside(p, seven, (current, now) => undoTo(current, old, now), T + 2)
    const mixed = mergeProgress(p, undone)
    expect([done(mixed, seven), done(mixed, eight), isStep(mixed, eight)]).toEqual([
      false,
      true,
      true,
    ])
  })

  it('reiniciar una checklist deja la otra como estaba', () => {
    let p = inside(emptyProgress(), seven, step(seven, true), T)
    p = inside(p, eight, quest(eight, 10, true), T + 1)
    const all = { steps: true, prereqs: true, owned: true }
    p = inside(p, seven, (now, at) => resetChecklist(now, seven, all, [], at), T + 2)
    expect([isStep(p, seven), done(p, seven), done(p, seven, 11)]).toEqual([false, false, false])
    expect([isStep(p, eight), done(p, eight)]).toEqual([true, true])
  })

  it('se guarda, se lee y se mezcla con otro aparato sin perder ninguna de las dos', () => {
    const phone = inside(emptyProgress(), seven, quest(seven, 10, true), T)
    const laptop = inside(emptyProgress(), eight, quest(eight, 10, true), T + 5)
    const p = parseProgress(JSON.stringify(mergeProgress(phone, laptop)))
    expect([done(p, seven), done(p, eight)]).toEqual([true, true])
  })
})

describe('lo compartido antes', () => {
  // Hecha en la 7 cuando aún se compartía, o con Premium.
  const shared = setQuest(emptyProgress(), seven, 0, 10, true, CUT)

  it('sigue hecho en las dos', () => {
    expect([done(shared, seven), done(shared, eight)]).toEqual([true, true])
    expect(isStep(inside(shared, eight, settle(eight), T), eight)).toBe(true)
  })

  it('lo hecho después, con la clave de siempre, es solo de su checklist', () => {
    const p = setQuest(emptyProgress(), seven, 0, 10, true, CUT + 1)
    expect([done(p, seven), done(p, eight)]).toEqual([true, false])
  })

  it('desmarcarlo en una lo deja en la otra, y se puede volver a marcar', () => {
    let p = inside(shared, eight, quest(eight, 10, false), T)
    expect([done(p, seven), done(p, eight)]).toEqual([true, false])
    p = inside(p, seven, quest(seven, 10, false), T + 1)
    expect([done(p, seven), done(p, eight)]).toEqual([false, false])
    p = inside(p, eight, quest(eight, 10, true), T + 2)
    expect([done(p, seven), done(p, eight)]).toEqual([false, true])
  })

  it.each([0, 1, -5000])('desmarcarlo vale con la hora de la marca %i ms después', (late) => {
    // También con el reloj por detrás del aparato que la marcó.
    for (const until of [CUT, SHARED_FOR_ALL_UNTIL]) {
      const both = quest(seven, 10, true)(emptyProgress(), until)
      const p = inside(both, seven, quest(seven, 10, false), until + late, until)
      expect([done(p, seven, 10, until), done(p, eight, 10, until)]).toEqual([false, true])
    }
  })

  it('desmarcarlo vale con un reloj que aún no ha llegado al final de Premium', () => {
    const end = SHARED_FOR_ALL_UNTIL + 10_000
    const both = quest(seven, 10, true)(emptyProgress(), end - 5000)
    const p = inside(both, seven, quest(seven, 10, false), end - 4999, end)
    expect([done(p, seven, 10, end), done(p, eight, 10, end)]).toEqual([false, true])
    const again = inside(p, seven, quest(seven, 10, true), end - 4000, end)
    expect(done(again, seven, 10, end)).toBe(true)
  })

  it('desmarcar un paso no desmarca el de la otra checklist', () => {
    const both = markFinishedSteps(setStep(emptyProgress(), seven, 0, true, CUT), eight, CUT)
    const p = inside(both, eight, step(eight, false), T)
    expect([isStep(p, seven), isStep(p, eight)]).toEqual([true, false])
    // Tampoco en la cuenta ni en otro aparato, que aún lo tienen.
    const mixed = mergeProgress(both, inside(both, eight, quest(eight, 10, false), T))
    expect([isStep(mixed, seven), isStep(mixed, eight)]).toEqual([true, false])
    expect([done(mixed, seven), done(mixed, eight)]).toEqual([true, false])
  })

  it('reiniciar una checklist borra aquí también lo compartido, y las demás lo conservan', () => {
    const all = { steps: true, prereqs: true, owned: true }
    const p = inside(shared, eight, (now, at) => resetChecklist(now, eight, all, [], at, true), T)
    expect([done(p, seven), done(p, eight), isStep(p, eight)]).toEqual([true, false, false])
  })

  it('una copia restaurada lo deja en todas, con cualquier hora', () => {
    const p = keepShared(shared, CUT)
    p.quests[10] = { ...p.quests[10]!, at: T }
    expect([done(p, seven), done(p, eight)]).toEqual([true, true])
    expect(keepShared(shared, Infinity)).toBe(shared)
  })

  it('restaurar la propia copia no vuelve a marcar lo que una checklist quitó', () => {
    const p = inside(shared, seven, quest(seven, 10, false), T)
    const file = keepShared(parseBackup(JSON.stringify(backupFile(p, new Date(T + 1))))!, CUT)
    const back = (current: Progress) => keepApart(restoreTo(current, file, T + 9), file, CUT)
    expect([done(back(p), seven), done(back(p), eight)]).toEqual([false, true])
    // También en un navegador vacío.
    const empty = back(emptyProgress())
    expect([done(empty, seven), done(empty, eight)]).toEqual([false, true])
  })

  it('restaurar la copia antes de la hora de corte tampoco vuelve a marcar lo quitado', () => {
    const until = SHARED_FOR_ALL_UNTIL
    const early = until - 1000
    const both = quest(seven, 10, true)(emptyProgress(), early)
    const p = inside(both, seven, quest(seven, 10, false), early + 100, until)
    const file = keepShared(
      parseBackup(JSON.stringify(backupFile(p, new Date(early + 200))))!,
      until,
    )
    for (const current of [p, emptyProgress()]) {
      const back = keepApart(restoreTo(current, file, early + 300), file, until)
      expect([done(back, seven, 10, until), done(back, eight, 10, until)]).toEqual([false, true])
    }
  })

  it('lo que se trae de la web antigua vale en todas', () => {
    const stored: Record<string, string> = {
      'dofus-checklists:shared': JSON.stringify({ hielos: { quests: [10], owned: [] } }),
    }
    const p = migrateLegacy(emptyProgress(), {
      keys: Object.keys(stored),
      read: (key) => stored[key] ?? null,
      data: { ...island(7, []), legacyIds: { hielos: 8 } },
      now: T,
      until: CUT,
    })
    expect([done(p, seven), done(p, eight)]).toEqual([true, true])
  })

  it('lo marcado sin checklist (una guía, lo importado) vale en todas', () => {
    const p = markQuest(emptyProgress(), 10, true, T)
    expect([done(p, seven), done(p, eight)]).toEqual([true, true])
  })
})

describe('con Premium', () => {
  const free = () => {
    const p = inside(emptyProgress(), seven, quest(seven, 10, true), T)
    return inside(p, seven, quest(seven, 11, true), T + 1)
  }

  it('la vista es el progreso tal cual', () => {
    const p = free()
    expect(apartView(p, 8, Infinity)).toBe(p)
  })

  it('al empezar se junta lo hecho en cada una, también para las guías', () => {
    const p = joinAll(free())
    expect(isQuestDone(p, 10)).toBe(true)
    expect(questState(p, eight, 0, 10).done).toBe(true)
    expect(Object.keys(p.quests).sort()).toEqual(['10', '11'])
    expect(joinAll(p)).toBe(p)
  })

  it('lo que quitó la checklist que lo marcó no vuelve al juntar; lo que quitó otra, se queda', () => {
    const shared = setQuest(emptyProgress(), seven, 0, 10, true, CUT)
    const mine = joinAll(inside(shared, seven, quest(seven, 10, false), T))
    expect(mine.quests).toEqual({})
    expect(joinAll(mine)).toBe(mine)
    const other = inside(shared, eight, quest(eight, 10, false), T)
    expect(isQuestDone(joinAll(other), 10)).toBe(true)
    // Vuelta a marcar en otra, sigue hecha.
    let p = inside(shared, seven, quest(seven, 10, false), T)
    p = inside(p, eight, quest(eight, 10, false), T + 1)
    p = inside(p, eight, quest(eight, 10, true), T + 2)
    expect(isQuestDone(joinAll(p), 10)).toBe(true)
  })

  it('juntar dos veces, con otra temporada sin Premium en medio, no pierde lo de la primera', () => {
    const end = T + 100
    let p = joinAll(free())
    p = inside(p, eight, quest(eight, 10, false), end + 1, end)
    p = inside(p, seven, quest(seven, 11, false), end + 2, end)
    p = joinAll(p)
    expect([isQuestDone(p, 10), isQuestDone(p, 11)]).toEqual([true, false])
  })

  it('juntar gana a una copia de antes de juntar', () => {
    const p = joinAll(free())
    const mixed = mergeProgress(free(), p)
    expect(isQuestDone(mixed, 10)).toBe(true)
    expect(Object.keys(mixed.quests).sort()).toEqual(['10', '11'])
  })

  it('una terminada gana a una a medias, y una a medias no quita una terminada', () => {
    const half = { o: 1, by: { c: 8, s: 'x' }, at: T + 5 }
    const p = free()
    const later = joinAll({ ...p, quests: { ...p.quests, 10: half } })
    expect(later.quests[10]?.o).toBe('done')
    expect(later.quests[10]!.at).toBeGreaterThan(half.at)
    // También al mezclar con lo que juntó un aparato que solo tenía la que se quedó a medias.
    const phone = joinAll({ ...emptyProgress(), quests: { '8:10': half } })
    expect(joinAll(mergeProgress(phone, p)).quests[10]?.o).toBe('done')
    const other = joinAll({ ...p, quests: { 10: p.quests['7:10']!, '8:10': half } })
    expect(other.quests[10]?.o).toBe('done')
  })

  it('un aparato atrasado que junta después no devuelve lo que se desmarcó con Premium', () => {
    const phone = joinAll(free())
    const off = setQuest(phone, seven, 0, 10, false, T + 50)
    // El otro sigue con lo de antes: lo junta más tarde, antes o después de traer lo de la cuenta.
    expect(isQuestDone(mergeProgress(joinAll(free()), off), 10)).toBe(false)
    expect(isQuestDone(joinAll(mergeProgress(free(), off)), 10)).toBe(false)
    expect(isQuestDone(joinAll(mergeProgress(free(), off)), 11)).toBe(true)
  })

  it('dos aparatos que juntan por su lado acaban con lo mismo, sin nada más que juntar', () => {
    const laptop = inside(emptyProgress(), eight, quest(eight, 10, true), T + 7)
    const a = mergeProgress(joinAll(free()), joinAll(laptop))
    const b = joinAll(mergeProgress(laptop, free()))
    expect(a.quests).toEqual(b.quests)
    expect(joinAll(a)).toBe(a)
    expect(joinAll(b)).toBe(b)
  })

  it('un paso completado aparte se puede reabrir después de juntar', () => {
    let p = joinAll(inside(emptyProgress(), seven, step(seven, true), T))
    p = setStep(p, seven, 0, false, T + 50)
    expect([isStep(p, seven), done(p, seven, 10, Infinity)]).toEqual([
      false,
      done(setStep(setStep(emptyProgress(), seven, 0, true, T), seven, 0, false, T + 50), seven),
    ])
  })

  it('lo marcado sin checklist se queda aunque una lo quitara: en las demás sigue hecho', () => {
    const p = inside(markQuest(emptyProgress(), 10, true, T), seven, quest(seven, 10, false), T + 5)
    expect([done(p, seven), done(p, eight)]).toEqual([false, true])
    expect(isQuestDone(joinAll(p), 10)).toBe(true)
  })

  it.each([CUT, SHARED_FOR_ALL_UNTIL + 100])(
    'si lo junta un aparato que aún se creía con Premium, sigue hecho donde se marcó (acabó en %s)',
    (end) => {
      const mine = inside(emptyProgress(), seven, quest(seven, 10, true), end + 50, end)
      const mixed = mergeProgress(mine, joinAll(mine))
      expect([done(mixed, seven, 10, end), done(mixed, eight, 10, end)]).toEqual([true, false])
      // Y desmarcarla después vale.
      const off = inside(mixed, seven, quest(seven, 10, false), end + 60, end)
      expect(done(off, seven, 10, end)).toBe(false)
    },
  )

  it('al perderlo, lo juntado sigue en todas y lo nuevo ya no; al volver, se junta otra vez', () => {
    // Un Premium que acaba después de la fecha de corte.
    const end = SHARED_FOR_ALL_UNTIL + 100
    let p = joinAll(free())
    expect([done(p, seven, 10, end), done(p, eight, 10, end)]).toEqual([true, true])
    p = inside(p, eight, quest(eight, 10, false), end + 1, end)
    expect([done(p, seven, 10, end), done(p, eight, 10, end)]).toEqual([true, false])
    // Otra vez con Premium: se junta, y el desmarcado de la 8 no manda en la 7.
    p = joinAll(p)
    expect(questState(p, eight, 0, 10).done).toBe(true)
    // Y al volver a perderlo, lo que estaba junto se queda.
    expect(done(p, eight, 10, end + 100)).toBe(true)
  })
})
