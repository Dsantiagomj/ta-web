import { describe, expect, it } from 'vitest'

import { PROGRESS_KEY, emptyProgress, readProgress } from '@/lib/checklists/progress/store'
import { GUEST_KEY, settleGuest } from '@/lib/progress-sync/guest'

// UX-02: lo apartado ya subido a la cuenta se olvida; si fue al personaje de este navegador, antes
// se junta con su progreso para verlo sin esperar a traerlo.

/** Un localStorage con sitio para `limit` caracteres, como el de verdad cuando se llena. */
function tightStorage(limit: number) {
  const data = new Map<string, string>()
  const used = () => [...data].reduce((sum, [k, v]) => sum + k.length + v.length, 0)
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      const next = used() - (data.get(key)?.length ?? 0) + (data.has(key) ? 0 : key.length)
      if (next + value.length > limit) throw new DOMException('lleno', 'QuotaExceededError')
      data.set(key, value)
    },
    removeItem: (key: string) => void data.delete(key),
    get length() {
      return data.size
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    clear: () => data.clear(),
  }
}

const progress = (prefix: string, count: number) => {
  const p = emptyProgress()
  for (let i = 0; i < count; i++) p.quests[`${prefix}${i}`] = { o: 'done', at: 100 + i }
  return p
}

describe('olvidar lo apartado ya importado', () => {
  it('con el almacenamiento justo, lo apartado deja sitio para juntarlo con el progreso', () => {
    const local = JSON.stringify(progress('1', 20))
    const stash = JSON.stringify(progress('2', 20))
    const storage = tightStorage(
      PROGRESS_KEY.length + local.length + GUEST_KEY.length + stash.length + 50,
    )
    storage.setItem(PROGRESS_KEY, local)
    storage.setItem(GUEST_KEY, stash)
    settleGuest(storage, true)
    expect(storage.getItem(GUEST_KEY)).toBeNull()
    expect(Object.keys(readProgress(storage).quests)).toHaveLength(40)
  })

  it('a otro personaje, el progreso del navegador no cambia', () => {
    const storage = tightStorage(100_000)
    storage.setItem(PROGRESS_KEY, JSON.stringify(progress('1', 2)))
    storage.setItem(GUEST_KEY, JSON.stringify(progress('2', 2)))
    settleGuest(storage, false)
    expect(storage.getItem(GUEST_KEY)).toBeNull()
    expect(Object.keys(readProgress(storage).quests)).toEqual(['10', '11'])
  })
})
