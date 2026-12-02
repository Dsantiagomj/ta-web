import { describe, expect, it } from 'vitest'

import { splitPaths, type QuestRow } from '@/lib/achievements/page'
import {
  addAltRow,
  addPath,
  addQuestRow,
  addSplitRow,
  fillSlot,
  guideStates,
  moveRow,
  planPathChanges,
  planRowChanges,
  readRouteFields,
  removeFromRow,
  removePath,
  removeRow,
  renamePath,
  routeSummary,
  storedRows,
  swapRow,
  togglePaths,
  viewRoute,
  withSlots,
  type RouteRow,
  type RouteState,
} from '@/lib/achievements/route-model'

const row = (id: string, quests: number[], name = ''): RouteRow => ({ id, name, quests })
const state = (rows: RouteRow[], paths: string[] = []): RouteState => ({ rows, paths })
const kinds = (view: ReturnType<typeof viewRoute>) => view.items.map((item) => item.kind)

// El monárquico: dos comunes, tres divididas y la misión de clase al final.
const monarchic = () =>
  state(
    [
      row('a', [1]),
      row('b', [2]),
      row('c', [3, 4]),
      row('d', [5, 6]),
      row('e', [7, 8]),
      row('f', [9]),
    ],
    ['Traidor', 'No traidor'],
  )

describe('viewRoute: lo que enseña el editor es lo que lee splitPaths', () => {
  it('reparte comunes y divididas como splitPaths', () => {
    const view = viewRoute(monarchic())
    expect(view.fork).toBe(2)
    expect(kinds(view)).toEqual(['single', 'single', 'split', 'split', 'split', 'single'])
    expect(view.items.map((item) => item.phase)).toEqual([
      'common',
      'common',
      'split',
      'split',
      'split',
      'shared',
    ])

    // La misma entrada por splitPaths: las comunes, y la misión de cada vía.
    const asRows = (current: RouteState): QuestRow[] =>
      current.rows.map((r) => ({
        name: r.name,
        quests: r.quests.map((id) => ({ id }) as unknown as QuestRow['quests'][number]),
      }))
    const expected = splitPaths(asRows(monarchic()), ['Traidor', 'No traidor'])
    expect(expected.common).toHaveLength(view.fork)
    expected.paths.forEach((path, lane) => {
      const fromView = view.items
        .filter((item) => item.phase !== 'common')
        .map((item) => (item.kind === 'split' ? [item.lanes![lane]] : item.questIds))
      expect(
        path.rows.map((r) => r.quests.map((q) => (q as unknown as { id: number }).id)),
      ).toEqual(fromView)
    })
  })

  it('sin vías, una fila con varias misiones es «a elegir» y no hay división', () => {
    const view = viewRoute(state([row('a', [1]), row('b', [2, 3])]))
    expect(view.fork).toBe(-1)
    expect(kinds(view)).toEqual(['single', 'alt'])
  })

  it('con vías pero sin fila que se divida, tampoco hay división (como splitPaths)', () => {
    const view = viewRoute(state([row('a', [1]), row('b', [2, 3, 4])], ['Uno', 'Dos']))
    expect(view.fork).toBe(-1)
    expect(kinds(view)).toEqual(['single', 'alt'])
  })

  it('numera los pasos desde 1, filas comunes y divididas juntas', () => {
    expect(viewRoute(monarchic()).items.map((item) => item.step)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('una fila con huecos pendientes cuenta como dividida aunque no tenga una misión por vía', () => {
    const view = viewRoute(
      state([row('a', [1]), { ...row('b', [9]), slots: [null, 9] }], ['A', 'B']),
    )
    expect(view.fork).toBe(1)
    expect(view.items[1]).toMatchObject({ kind: 'split', lanes: [null, 9] })
  })
})

describe('mover, quitar y añadir filas', () => {
  it('sube y baja una fila sin tocar sus ids', () => {
    const next = moveRow(monarchic(), 5, 0)
    expect(next.rows.map((r) => r.id)).toEqual(['f', 'a', 'b', 'c', 'd', 'e'])
  })

  it('quita una fila entera', () => {
    expect(removeRow(monarchic(), 0).rows.map((r) => r.id)).toEqual(['b', 'c', 'd', 'e', 'f'])
  })

  it('añade una misión al final, con el nombre vacío', () => {
    const next = addQuestRow(state([row('a', [1])]), 'z', 9)
    expect(next.rows[1]).toEqual({ id: 'z', name: '', quests: [9] })
  })

  it('«Misiones a elegir» añade la fila con la primera y suma la otra después', () => {
    const next = addAltRow(state([row('a', [1])]), 'z', [4, 5])
    expect(next.rows[1]).toEqual({ id: 'z', name: '', quests: [4, 5] })
  })

  it('quitar una misión de una fila de alternativas deja las demás; la última quita la fila', () => {
    const current = state([row('a', [1, 2, 3])])
    expect(removeFromRow(current, 0, 2).rows[0]!.quests).toEqual([1, 3])
    expect(removeFromRow(state([row('a', [1])]), 0, 1).rows).toEqual([])
  })
})

describe('pasos divididos: huecos, intercambio y rotación', () => {
  const two = () => state([row('a', [1]), row('s', [2, 3])], ['Traidor', 'No traidor'])

  it('un paso dividido nuevo nace con un hueco por vía y se guarda vacío', () => {
    const next = addSplitRow(state([row('a', [1])], ['A', 'B', 'C']), 'z')
    expect(next.rows[1]).toEqual({ id: 'z', name: '', quests: [], slots: [null, null, null] })
    expect(storedRows(next)[1]).toEqual({ id: 'z', name: '', quests: [] })
  })

  it('rellenar los huecos de uno en uno guarda lo elegido y, completo, queda como fila normal', () => {
    let current = addSplitRow(state([], ['A', 'B']), 'z')
    current = fillSlot(current, 0, 1, 7)
    expect(current.rows[0]).toMatchObject({ quests: [7], slots: [null, 7] })
    current = fillSlot(current, 0, 0, 6)
    // Completa: ya es una fila con una misión por vía, la que lee splitPaths.
    expect(current.rows[0]).toEqual({ id: 'z', name: '', quests: [6, 7] })
    expect(viewRoute(current).items[0]).toMatchObject({ kind: 'split', lanes: [6, 7] })
  })

  it('con dos vías ⇄ intercambia las misiones del paso', () => {
    expect(swapRow(two(), 1).rows[1]!.quests).toEqual([3, 2])
  })

  it('con tres o cuatro vías rota: la primera pasa al final', () => {
    const three = state([row('s', [1, 2, 3])], ['A', 'B', 'C'])
    expect(swapRow(three, 0).rows[0]!.quests).toEqual([2, 3, 1])
    const four = state([row('s', [1, 2, 3, 4])], ['A', 'B', 'C', 'D'])
    expect(swapRow(swapRow(four, 0), 0).rows[0]!.quests).toEqual([3, 4, 1, 2])
  })

  it('intercambiar un paso con huecos mueve también el hueco', () => {
    const half = state([{ ...row('s', [5]), slots: [5, null] }], ['A', 'B'])
    expect(swapRow(half, 0).rows[0]).toMatchObject({ quests: [5], slots: [null, 5] })
  })

  it('en una fila que no se divide, ⇄ no hace nada', () => {
    const current = state([row('a', [1, 2, 3])], ['A', 'B'])
    expect(swapRow(current, 0)).toEqual(current)
  })

  it('quitar la misión de una vía deja su hueco, no una fila de menos misiones sin avisar', () => {
    const next = removeFromRow(two(), 1, 2)
    expect(next.rows[1]).toMatchObject({ quests: [3], slots: [null, 3] })
  })

  it('withSlots recupera los huecos solo si siguen valiendo para lo guardado', () => {
    const rows = [row('s', [3])]
    expect(withSlots(rows, { s: [null, 3] })[0]!.slots).toEqual([null, 3])
    expect(withSlots(rows, { s: [4, null] })[0]!.slots).toBeUndefined()
  })
})

describe('añadir y quitar vías mantienen las filas divididas', () => {
  it('añadir una vía suma un hueco a cada paso dividido, sin tocar las demás filas', () => {
    const next = addPath(monarchic(), 'Neutral')
    expect(next.paths).toEqual(['Traidor', 'No traidor', 'Neutral'])
    expect(next.rows[2]).toEqual({ id: 'c', name: '', quests: [3, 4], slots: [3, 4, null] })
    expect(next.rows[0]).toEqual(row('a', [1]))
    expect(next.rows[5]).toEqual(row('f', [9]))
    // Los pasos siguen siendo divididos y el reparto sigue empezando en el mismo sitio.
    const view = viewRoute(next)
    expect(view.fork).toBe(2)
    expect(view.items[2]!.lanes).toEqual([3, 4, null])
  })

  it('no pasa de cuatro vías', () => {
    const four = state([], ['A', 'B', 'C', 'D'])
    expect(addPath(four, 'E')).toEqual(four)
  })

  it('quitar una vía quita su misión de cada paso y los pasos siguen divididos', () => {
    const three = state([row('a', [1]), row('s', [2, 3, 4])], ['A', 'B', 'C'])
    const next = removePath(three, 1)
    expect(next.paths).toEqual(['A', 'C'])
    expect(next.rows[1]).toEqual(row('s', [2, 4]))
    expect(viewRoute(next).items[1]).toMatchObject({ kind: 'split', lanes: [2, 4] })
  })

  it('quitar una vía de un paso con huecos conserva los huecos que quedan', () => {
    const withHole = addPath(state([row('s', [2, 3])], ['A', 'B']), 'C') // [2,3,null]
    const next = removePath(withHole, 2)
    expect(next.rows[0]).toEqual(row('s', [2, 3]))
    const other = removePath(withHole, 0)
    expect(other.rows[0]).toMatchObject({ quests: [3], slots: [3, null] })
  })

  it('con dos vías no se quita ninguna: una sola no divide nada', () => {
    const two = state([], ['A', 'B'])
    expect(removePath(two, 0)).toEqual(two)
  })

  it('renombra una vía', () => {
    expect(renamePath(monarchic(), 1, 'Fiel').paths).toEqual(['Traidor', 'Fiel'])
  })
})

describe('el interruptor «El logro se divide en vías»', () => {
  it('apagarlo vacía las vías y, al volver a encenderlo, vuelven con sus nombres', () => {
    const off = togglePaths(monarchic(), false, [])
    expect(off.state.paths).toEqual([])
    expect(off.saved).toEqual(['Traidor', 'No traidor'])
    // Las misiones no se pierden: las filas de dos son ahora «a elegir».
    expect(kinds(viewRoute(off.state))).toEqual(['single', 'single', 'alt', 'alt', 'alt', 'single'])
    const on = togglePaths(off.state, true, off.saved)
    expect(on.state.paths).toEqual(['Traidor', 'No traidor'])
    expect(viewRoute(on.state).fork).toBe(2)
  })

  it('encenderlo sin nombres guardados propone «Vía 1» y «Vía 2»', () => {
    expect(togglePaths(state([row('a', [1])]), true, []).state.paths).toEqual(['Vía 1', 'Vía 2'])
  })

  it('apagarlo quita los huecos pendientes: queda lo elegido', () => {
    const pending = addSplitRow(state([], ['A', 'B']), 'z')
    expect(togglePaths(fillSlot(pending, 0, 0, 4), false, []).state.rows[0]).toEqual(row('z', [4]))
  })
})

describe('qué guardar en el formulario', () => {
  it('lee las filas y las vías del formulario de Payload', () => {
    const read = readRouteFields({
      quests: { value: 2, rows: [{ id: 'r1' }, { id: 'r2' }] },
      'quests.0.id': { value: 'r1' },
      'quests.0.name': { value: 'Intro' },
      'quests.0.quests': { value: [1, { relationTo: 'quests', value: 2 }] },
      'quests.1.id': { value: 'r2' },
      'quests.1.name': { value: null },
      'quests.1.quests': { value: [] },
      paths: { value: 2, rows: [{ id: 'p1' }, { id: 'p2' }] },
      'paths.0.name': { value: 'Traidor' },
      'paths.1.name': { value: 'No traidor' },
    })
    expect(read).toEqual({
      rows: [row('r1', [1, 2], 'Intro'), row('r2', [])],
      paths: ['Traidor', 'No traidor'],
    })
  })

  it('un formulario sin filas ni vías da un estado vacío', () => {
    expect(readRouteFields({})).toEqual({ rows: [], paths: [] })
  })

  it('planRowChanges: mover una fila es un movimiento, no quitar y volver a crear', () => {
    const prev = storedRows(monarchic())
    const next = storedRows(moveRow(monarchic(), 0, 1))
    expect(planRowChanges(prev, next)).toEqual([{ op: 'move', from: 1, to: 0 }])
  })

  it('planRowChanges: quitar, añadir y cambiar misiones', () => {
    const prev = [row('a', [1]), row('b', [2, 3])]
    const next = [row('b', [3, 2]), row('n', [9], 'Nueva')]
    const ops = planRowChanges(prev, next)
    expect(applyRowOps(prev, ops)).toEqual(next)
    expect(ops.filter((o) => o.op === 'remove')).toHaveLength(1)
    expect(ops.filter((o) => o.op === 'add')).toHaveLength(1)
  })

  it('planRowChanges: sin cambios no hace nada', () => {
    expect(planRowChanges(storedRows(monarchic()), storedRows(monarchic()))).toEqual([])
  })

  it('planPathChanges lleva unas vías a otras', () => {
    expect(planPathChanges(['A', 'B'], ['A', 'B', 'C'])).toEqual([
      { op: 'add', index: 2, name: 'C' },
    ])
    expect(planPathChanges(['A', 'B', 'C'], ['A', 'C'])).toEqual([
      { op: 'set', index: 1, name: 'C' },
      { op: 'remove', index: 2 },
    ])
    expect(planPathChanges(['A', 'B'], [])).toEqual([
      { op: 'remove', index: 1 },
      { op: 'remove', index: 0 },
    ])
    expect(planPathChanges(['A', 'B'], ['A', 'B'])).toEqual([])
  })
})

describe('el estado de la guía de cada misión', () => {
  it('publicada, en borrador o sin guía', () => {
    const states = guideStates([
      { id: 10, quest: 1, _status: 'published' },
      { id: 11, quest: { id: 2 }, _status: 'draft' },
    ])
    expect(states.get(1)).toEqual({ state: 'published', guideId: 10 })
    expect(states.get(2)).toEqual({ state: 'draft', guideId: 11 })
    expect(states.get(3)).toBeUndefined()
  })

  it('con dos guías para una misión gana la publicada', () => {
    const states = guideStates([
      { id: 11, quest: 1, _status: 'draft' },
      { id: 10, quest: 1, _status: 'published' },
    ])
    expect(states.get(1)).toEqual({ state: 'published', guideId: 10 })
  })
})

describe('«Así se verá»', () => {
  const guides = new Map([[1, { state: 'published' as const, guideId: 5 }]])

  it('cuenta las comunes y lista las misiones de cada vía, con las compartidas', () => {
    const summary = routeSummary(monarchic(), guides)
    expect(summary.common).toBe(2)
    expect(summary.paths).toEqual([
      { name: 'Traidor', steps: [[3], [5], [7], [9]] },
      { name: 'No traidor', steps: [[4], [6], [8], [9]] },
    ])
  })

  it('sin vías no reparte nada y cuenta los pasos', () => {
    const summary = routeSummary(state([row('a', [1]), row('b', [2, 3])]), guides)
    expect(summary).toMatchObject({ steps: 2, paths: [], common: 2 })
  })

  it('cuenta las misiones distintas sin guía publicada', () => {
    // Nueve misiones distintas en el logro, una con guía publicada.
    expect(routeSummary(monarchic(), guides).withoutGuide).toBe(8)
  })
})

// Aplica a mano lo que planRowChanges pide: lo que haría el formulario, sin Payload.
function applyRowOps(prev: RouteRow[], ops: ReturnType<typeof planRowChanges>): RouteRow[] {
  const rows = prev.map((r) => ({ ...r }))
  for (const op of ops) {
    if (op.op === 'remove') rows.splice(op.index, 1)
    else if (op.op === 'move') rows.splice(op.to, 0, rows.splice(op.from, 1)[0]!)
    else if (op.op === 'add') rows.splice(op.index, 0, { ...op.row })
    else {
      const target = rows[op.index]!
      if (op.name !== undefined) target.name = op.name
      if (op.quests !== undefined) target.quests = op.quests
    }
  }
  return rows
}
