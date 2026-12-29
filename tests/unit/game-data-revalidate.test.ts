import { afterEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  revalidateTag,
}))

import { Achievements } from '@/collections/Achievements'
import { Dungeons } from '@/collections/Dungeons'
import { Items } from '@/collections/Items'
import { Monsters } from '@/collections/Monsters'
import { Npcs } from '@/collections/Npcs'
import { Quests } from '@/collections/Quests'
import { gameDataRefreshResponse } from '@/endpoints/game-data-refresh'
import { ACHIEVEMENT_PAGES_TAG } from '@/lib/achievements/cache'
import { ALMANAX_TAG } from '@/lib/almanax/cache'
import { CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { DOFUS_GUIDES_TAG } from '@/lib/dofus-guides/cache'
import { GUIDE_PAGES_TAG } from '@/lib/guides/cache'
import { dataTag } from '@/lib/site/doc-tag'
import type { GameDataRefresh } from '@/payload-types'

// Lo leído de Postgres dura un día en caché (src/lib/site/data-cache.ts): todo lo que Torre
// cambia desde el panel tiene que caducar las etiquetas, o no lo vería hasta el día siguiente.

afterEach(() => revalidateTag.mockReset())

// Las listas y los datos de cada página: los datos del juego salen dentro de las dos.
const TAGS = [
  GUIDE_PAGES_TAG,
  dataTag('quest-guides'),
  ACHIEVEMENT_PAGES_TAG,
  dataTag('achievement-pages'),
  DOFUS_GUIDES_TAG,
  dataTag('dofus-guides'),
  CHECKLISTS_TAG,
  dataTag('checklists'),
  ALMANAX_TAG,
]
const expired = () => revalidateTag.mock.calls.map(([tag]) => tag).sort()

type Hook = (args: { doc: unknown; req: { user?: unknown } }) => unknown

describe('una «Corrección de Torre» guardada en el panel', () => {
  const collections = { Quests, Items, Monsters, Npcs, Achievements, Dungeons }

  for (const [name, collection] of Object.entries(collections)) {
    it(`${name}: caduca las páginas que enseñan datos del juego`, () => {
      const doc = { id: 1 }
      for (const hook of (collection.hooks?.afterChange ?? []) as unknown as Hook[]) {
        expect(hook({ doc, req: { user: { id: 1 } } })).toBe(doc)
      }
      expect(expired()).toEqual([...TAGS].sort())
    })

    it(`${name}: un script sin cuenta (el refresco, que escribe miles) no caduca nada`, () => {
      for (const hook of (collection.hooks?.afterChange ?? []) as unknown as Hook[]) {
        hook({ doc: { id: 1 }, req: {} })
      }
      expect(revalidateTag).not.toHaveBeenCalled()
    })
  }
})

describe('«Traer ahora»', () => {
  const run: GameDataRefresh = {
    id: 7,
    startedAt: '2026-11-15T10:00:00.000Z',
    status: 'running',
    trigger: 'panel',
    updatedAt: '2026-11-15T10:00:00.000Z',
    createdAt: '2026-11-15T10:00:00.000Z',
  }

  it('al acabar el refresco, caduca las páginas que enseñan datos del juego', async () => {
    let finish = () => {}
    const done = new Promise<GameDataRefresh>((resolve) => (finish = () => resolve(run)))
    const later: Array<() => Promise<void>> = []

    const response = await gameDataRefreshResponse({
      user: { id: 1, role: 'admin' },
      start: async () => ({ status: 'started', run, done, cut: false }),
      afterResponse: (work) => later.push(work),
    })

    expect(response.status).toBe(202)
    expect(later).toHaveLength(1)
    const pending = later[0]()
    expect(revalidateTag).not.toHaveBeenCalled()
    finish()
    await pending
    expect(expired()).toEqual([...TAGS].sort())
  })

  it('con otro en marcha no deja nada pendiente', async () => {
    const later: Array<() => Promise<void>> = []
    await gameDataRefreshResponse({
      user: { id: 1, role: 'admin' },
      start: async () => ({ status: 'busy', running: run, cut: false }),
      afterResponse: (work) => later.push(work),
    })
    expect(later).toEqual([])
  })
})
