import type { Payload } from 'payload'
import { describe, expect, it } from 'vitest'

import { ensureAchievementPages } from '@/lib/achievements/ensure-pages'
import { MAX_ROW_FAILURES } from '@/lib/dofusdb/refresh-quests'

// Un metalogro o una página de logro que no se puede crear no tira el refresco: se cuenta
// como fallido, se dice cuál, y los demás se crean. Así el refresco llega a las imágenes.

type Data = { category?: number; achievement?: number }

function fakePayload(options: { categories: number; achievements: number; failing: Set<number> }) {
  const created: { collection: string; data: Data }[] = []
  // La categoría 1 es Misiones (dofusId 8); de ella cuelgan las demás.
  const categories = [
    { id: 1, dofusId: 8, name: 'Misiones', parent: null },
    ...Array.from({ length: options.categories }, (_, index) => ({
      id: 100 + index,
      dofusId: 1000 + index,
      name: `Categoría ${index}`,
      parent: 1,
    })),
  ]
  const achievements = Array.from({ length: options.achievements }, (_, index) => ({
    id: 200 + index,
    dofusId: 2000 + index,
    name: `Logro ${index}`,
    category: 100,
    quests: [{ quests: [1] }],
  }))
  const docs: Record<string, unknown[]> = {
    'achievement-categories': categories,
    'achievement-groups': [],
    achievements,
    'achievement-pages': [],
  }
  const payload = {
    find: async ({ collection }: { collection: string }) => ({ docs: docs[collection] ?? [] }),
    create: async ({ collection, data }: { collection: string; data: Data }) => {
      const id = data.category ?? data.achievement ?? 0
      if (options.failing.has(id)) throw new Error(`El campo «name» es obligatorio (${id}).`)
      created.push({ collection, data })
      return { id }
    },
  }
  return { payload: payload as unknown as Payload, created }
}

describe('ensureAchievementPages con filas que fallan', () => {
  it('cuenta el metalogro y la página que no se crean y crea los demás', async () => {
    const { payload, created } = fakePayload({
      categories: 3,
      achievements: 3,
      failing: new Set([101, 201]),
    })
    const log: string[] = []

    const counts = await ensureAchievementPages(payload, { log: (line) => log.push(line) })

    expect(counts).toEqual({ groups: 2, pages: 2, failed: 2 })
    expect(created.map((row) => row.data.category ?? row.data.achievement)).toEqual([
      100, 102, 200, 202,
    ])
    expect(log.join('\n')).toMatch(/Metalogros: la fila 1001 de DofusDB no se pudo guardar/)
    expect(log.join('\n')).toMatch(/Páginas de logro: la fila 2001 de DofusDB no se pudo guardar/)
  })

  it('demasiados fallos en una colección paran el refresco', async () => {
    const failing = new Set(Array.from({ length: MAX_ROW_FAILURES + 1 }, (_, index) => 100 + index))
    const { payload } = fakePayload({
      categories: MAX_ROW_FAILURES + 1,
      achievements: 0,
      failing,
    })

    await expect(ensureAchievementPages(payload)).rejects.toThrow(
      new RegExp(`Metalogros: más de ${MAX_ROW_FAILURES} filas`),
    )
  })
})
