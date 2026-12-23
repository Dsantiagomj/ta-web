import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import { readDofusQuestRows } from '@/lib/dofus-guides/queries'

// El porcentaje de las tarjetas de /guias-dofus: todo lo que lee va con los permisos de un visitante.
describe('readDofusQuestRows', () => {
  it('cada lectura es la de un visitante', async () => {
    const docs: Record<string, object[]> = {
      'dofus-guides': [
        { id: 1, parts: [{ blockType: 'dofusQuests', quests: [{ guide: 2 }] }] },
        { id: 3, parts: [{ blockType: 'dofusAchievement', achievement: 4 }] },
      ],
      'quest-guides': [{ id: 2, quest: 5 }],
      'achievement-pages': [{ id: 4, quests: [{ quests: [6] }] }],
      quests: [
        { id: 5, dofusId: 50 },
        { id: 6, dofusId: 60 },
      ],
    }
    const find = vi.fn(
      async ({ collection }: { collection: string; overrideAccess?: boolean }) => ({
        docs: docs[collection] ?? [],
      }),
    )
    await readDofusQuestRows({ find } as unknown as Payload)
    const reads = find.mock.calls.map(([args]) => [args.collection, args.overrideAccess])
    expect(reads.map(([collection]) => collection)).toContain('quests')
    expect(reads.filter(([, overrideAccess]) => overrideAccess !== false)).toEqual([])
  })
})
