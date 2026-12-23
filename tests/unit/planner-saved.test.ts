import { describe, expect, it } from 'vitest'

import {
  BEFORE_TIMES,
  mergeSaved,
  parseSaved,
  savedText,
  settle,
  unsentEntries,
  withChanges,
  type PlannerSaved,
} from '@/lib/planner/client/saved'
import {
  emptyState,
  noChanges,
  noteChanges,
  parseState,
  type PlannerState,
} from '@/lib/planner/client/state'
import type { PlannerEntry } from '@/lib/planner/entries'

// Lo del planificador de un personaje con sus horas: lo que se guarda en el navegador, lo que se
// envía y cómo se junta con lo de la cuenta.

const T = BEFORE_TIMES + 1000
const change = (saved: PlannerSaved, next: Partial<PlannerState>, now: number) => {
  const changes = noChanges()
  noteChanges(changes, saved.state, { ...saved.state, ...next })
  return withChanges(saved, changes, now)
}
const nothing = () => parseSaved(null)
const entry = (key: string, at: number, value: PlannerEntry['value'] = true): PlannerEntry => ({
  kind: 'planner',
  key,
  at,
  value,
})
const gone = (key: string, at: number): PlannerEntry => ({
  kind: 'planner',
  key,
  at,
  removed: true,
})
/** Lo que queda en la cuenta tras recibir lo de varios navegadores, en ese orden. */
const account = (...browsers: PlannerSaved[]) =>
  browsers.reduce((all, one) => mergeSaved(all, unsentEntries(one)), nothing())

describe('lo guardado de un personaje', () => {
  it('lo de antes de guardarlo en la cuenta se lee entero y queda por enviar con una hora antigua', () => {
    const saved = parseSaved(
      JSON.stringify({ picks: ['ocre'], runs: ['1+2@3'], owned: { '7': 4 }, dungeons: ['5-6'] }),
    )
    expect(saved.state).toEqual({
      picks: ['ocre'],
      runs: ['1+2@3'],
      owned: { '7': 4 },
      dungeons: ['5-6'],
    })
    expect(unsentEntries(saved)).toEqual([
      entry('pick:ocre', BEFORE_TIMES),
      entry('run:1+2@3', BEFORE_TIMES),
      entry('dungeon:5-6', BEFORE_TIMES),
      entry('owned:7', BEFORE_TIMES, { n: 4 }),
    ])
  })

  it.each([null, 'no es JSON', '[]', '3', '{"at":7,"unsent":{}}'])(
    'ilegible (%s): vacío',
    (text) => {
      expect(parseSaved(text)).toEqual({ state: emptyState(), at: {}, unsent: [] })
    },
  )

  it('se guarda y se lee igual, y una versión anterior de la web lee sus listas', () => {
    const saved = change(
      change(nothing(), { picks: ['ocre', 'purpura'] }, T),
      { picks: ['purpura'] },
      T + 1,
    )
    expect(parseSaved(savedText(saved))).toEqual(saved)
    expect(parseState(savedText(saved))).toEqual({ ...emptyState(), picks: ['purpura'] })
  })

  it('un cambio lleva su hora, siempre después de la que había, y lo que se quita también', () => {
    const picked = change(nothing(), { picks: ['ocre'], owned: { '7': 1 } }, T)
    const later = change(picked, { picks: [], owned: { '7': 2 } }, T - 500)
    expect(later.at).toEqual({ 'pick:ocre': T + 1, 'owned:7': T + 1 })
    expect(unsentEntries(later)).toEqual([
      gone('pick:ocre', T + 1),
      entry('owned:7', T + 1, { n: 2 }),
    ])
  })

  it('lo enviado deja de estar pendiente, menos lo que cambió mientras se enviaba', () => {
    const saved = change(nothing(), { picks: ['ocre'], owned: { '7': 1 } }, T)
    const sent = unsentEntries(saved)
    const changed = change(saved, { owned: { '7': 2 } }, T + 5)
    expect(settle(changed, sent, T + 9).unsent).toEqual(['owned:7'])
  })
})

describe('juntar lo de dos navegadores', () => {
  const old = (state: Partial<PlannerState>) =>
    parseSaved(JSON.stringify({ ...emptyState(), ...state }))

  it('lo de antes de los dos queda entero, con la cantidad mayor, en cualquier orden', () => {
    const one = old({ picks: ['ocre'], runs: ['1@2'], owned: { '7': 9, '8': 1 } })
    const two = old({ picks: ['purpura', 'ocre'], dungeons: ['5'], owned: { '7': 10 } })
    for (const state of [account(one, two).state, account(two, one).state]) {
      expect(state.picks.sort()).toEqual(['ocre', 'purpura'])
      expect(state).toMatchObject({ runs: ['1@2'], dungeons: ['5'], owned: { '7': 10, '8': 1 } })
    }
  })

  it('lo que se quitó en uno no vuelve con el otro, ni aunque llegue el último', () => {
    const one = change(
      old({ picks: ['ocre', 'purpura'], owned: { '7': 3 } }),
      { picks: ['ocre'], owned: {} },
      T,
    )
    const two = old({ picks: ['purpura', 'turquesa'], owned: { '7': 3 } })
    for (const all of [account(one, two), account(two, one)]) {
      expect(all.state.picks.sort()).toEqual(['ocre', 'turquesa'])
      expect(all.state.owned).toEqual({})
    }
    // Y al traerlo de la cuenta, en el segundo navegador también se quita.
    const back = mergeSaved(two, [gone('pick:purpura', T)])
    expect(back.state.picks).toEqual(['turquesa'])
    expect(back.unsent).not.toContain('pick:purpura')
  })

  it('volver a marcar después de quitar vale', () => {
    const saved = mergeSaved(nothing(), [gone('pick:ocre', T)])
    expect(change(saved, { picks: ['ocre'] }, T + 1).at['pick:ocre']).toBe(T + 1)
    expect(mergeSaved(saved, [entry('pick:ocre', T + 1)]).state.picks).toEqual(['ocre'])
  })

  it('lo traído queda en el orden en que se eligió, y lo que no se entiende se salta', () => {
    const all = mergeSaved(nothing(), [
      entry('pick:segundo', T + 1),
      entry('pick:primero', T),
      { kind: 'soul', key: '62', at: T },
      { kind: 'planner', key: 'nuevo:1', at: T },
      { kind: 'planner', key: 'owned:7', at: T, value: { n: -1 } },
      { kind: 'planner', key: 'pick:sin-hora' },
      null,
    ])
    expect(all.state).toEqual({ ...emptyState(), picks: ['primero', 'segundo'] })
  })

  it('sin nada nuevo devuelve lo mismo', () => {
    const saved = change(nothing(), { picks: ['ocre'] }, T)
    expect(mergeSaved(saved, [entry('pick:ocre', T), entry('pick:ocre', T - 1)])).toBe(saved)
  })
})
