import type { Payload } from 'payload'
import { describe, expect, it } from 'vitest'

import { readQuestGraph } from '@/lib/checklists/queries'

// Lo que el progreso necesita de las misiones de una checklist y de las que estas piden, hasta
// el final de la cadena, leyendo solo esas misiones por su ID: nunca la tabla entera, que son
// miles de filas en cada fallo de la caché.

type Doc = { id: number; dofusId: number; prerequisites: number[]; stages?: unknown[] }

function fakePayload(docs: Doc[]) {
  const calls: (number[] | undefined)[] = []
  let read = 0
  const payload = {
    find: async ({ where }: { where?: { id?: { in: number[] } } }) => {
      calls.push(where?.id?.in)
      const wanted = where?.id?.in
      const found = wanted ? docs.filter((doc) => wanted.includes(doc.id)) : docs
      read += found.length
      return { docs: found }
    },
  } as unknown as Payload
  return { payload, calls, rows: () => read }
}

describe('readQuestGraph', () => {
  // La 12 pide la 11, que pide la 10… hasta la 1: once niveles fuera de la checklist
  const chain: Doc[] = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    dofusId: 1000 + i + 1,
    prerequisites: i ? [i] : [],
  }))
  // Misiones guardadas que ninguna de la checklist pide, ni de lejos.
  const others: Doc[] = Array.from({ length: 500 }, (_, i) => ({
    id: 100 + i,
    dofusId: 5000 + i,
    prerequisites: i ? [100 + i - 1] : [],
  }))
  const docs = [...chain, ...others]

  it('sigue la cadena entera sin leer ninguna misión que no sea de ella', async () => {
    const { payload, calls, rows } = fakePayload(docs)
    const graph = await readQuestGraph(payload, [12])
    expect(calls.every((ids) => Array.isArray(ids))).toBe(true)
    expect(rows()).toBe(12)
    expect(graph[12].prerequisites).toEqual([1011])
    expect(graph[1].prerequisites).toEqual([])
    expect(Object.keys(graph)).toHaveLength(12)
    expect(Object.keys(graph).every((id) => Number(id) <= 12)).toBe(true)
  })

  it('pide cada misión una sola vez, también con una cadena que se cruza', async () => {
    const diamond: Doc[] = [
      { id: 1, dofusId: 11, prerequisites: [2, 3] },
      { id: 2, dofusId: 12, prerequisites: [4] },
      { id: 3, dofusId: 13, prerequisites: [4, 1] },
      { id: 4, dofusId: 14, prerequisites: [] },
    ]
    const { payload, calls } = fakePayload(diamond)
    const graph = await readQuestGraph(payload, [1])
    expect(calls.flat()).toEqual([1, 2, 3, 4])
    expect(graph[3].prerequisites).toEqual([14, 11])
  })

  it('sin nada que pedir fuera de la checklist, una sola consulta', async () => {
    const { payload, calls } = fakePayload(docs)
    await readQuestGraph(payload, [1])
    expect(calls).toHaveLength(1)
  })
})
