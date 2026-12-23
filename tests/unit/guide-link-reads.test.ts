import type { Payload } from 'payload'
import { describe, expect, it } from 'vitest'

import { findNextQuest, findPublishedGuideLinks, findQuestGiver } from '@/lib/guides/queries'

// Lo que enlaza una guía (los prerrequisitos, la misión siguiente y el PNJ) se lee como un
// visitante y pidiendo lo publicado a la vista, sin contar con lo que Payload haga si falta.

function recordingPayload(docs: Record<string, unknown[]> = {}) {
  const reads: Record<string, unknown>[] = []
  const payload = {
    find: async (args: { collection: string }) => {
      reads.push(args)
      return { docs: docs[args.collection] ?? [] }
    },
  } as unknown as Payload
  return { payload, reads }
}

const asVisitor = (collection: string) =>
  expect.objectContaining({ collection, draft: false, overrideAccess: false })

describe('lo que enlaza una guía', () => {
  it('las guías de sus prerrequisitos', async () => {
    const { payload, reads } = recordingPayload()
    await findPublishedGuideLinks(payload, [1, 2])
    expect(reads).toEqual([asVisitor('quest-guides')])
  })

  it('la misión siguiente y su guía', async () => {
    const { payload, reads } = recordingPayload({ quests: [{ id: 3 }] })
    await findNextQuest(payload, { dofusId: 5, position: 1 })
    expect(reads).toEqual([asVisitor('quests'), asVisitor('quest-guides')])
  })

  it('el PNJ que da la misión', async () => {
    const { payload, reads } = recordingPayload()
    await findQuestGiver(payload, 7)
    expect(reads).toEqual([asVisitor('npcs')])
  })
})
